import { createClient } from "npm:@supabase/supabase-js@2";
import { validTokenReceiptPrice } from "../_shared/tokenPricing.ts";
import { entryPriceFor } from "../_shared/customerLaunch.ts";

// CCBill webhooks are unsigned, so we (1) only accept CCBill's published IP ranges,
// (2) re-check the billed amount against our own price catalog, and
// (3) credit idempotently by CCBill transaction id.
const CCBILL_RANGES = ["64.38.212.", "64.38.215.", "64.38.240.", "64.38.241."];

const ok = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return ok({ error: "method not allowed" }, 405);

  // Forwarded headers can be spoofed, so every notice must also carry the private
  // webhook secret configured in CCBill's webhook URL. Fail closed when unset.
  const secret = Deno.env.get("CCBILL_WEBHOOK_SECRET") ?? "";
  if (secret.length < 24) return ok({ error: "webhook not configured" }, 503);
  const given = new URL(req.url).searchParams.get("key") ?? req.headers.get("x-dtt-webhook-key") ?? "";
  if (given !== secret) return ok({ error: "forbidden" }, 403);

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  if (!CCBILL_RANGES.some((r) => ip.startsWith(r))) {
    console.warn("ccbill webhook rejected: source not allowed");
    return ok({ error: "forbidden" }, 403);
  }

  const url = new URL(req.url);
  const eventType = url.searchParams.get("eventType") ?? "";
  const payload: Record<string, string> = {};
  const ct = req.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) Object.assign(payload, await req.json());
  else for (const [k, v] of (await req.formData()).entries()) payload[k] = String(v);

  if (eventType === "Chargeback") {
    const txId = payload.transactionId ?? "";
    if (!txId) return ok({ error: "missing transaction" }, 400);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await sb.rpc("handle_chargeback", { _payment_id: `ccbill-${txId}`, _reason: "chargeback" });
    if (error) { console.error("handle_chargeback error", error); return ok({ error: "chargeback failed" }, 500); }
    return ok({ ok: true, locked: data });
  }
  if (eventType !== "NewSaleSuccess") return ok({ ok: true, ignored: eventType });

  const field = (k: string) => payload[k] ?? payload[`X-${k}`] ?? payload[`x-${k}`] ?? "";
  const userId = field("dtt_user");
  const tokens = parseInt(field("dtt_tokens"), 10);
  const transactionId = payload.transactionId ?? payload.subscriptionId ?? "";
  const billed = parseFloat(payload.billedInitialPrice ?? payload.accountingInitialPrice ?? "0");

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Card kept on file: store the processor's customer reference (never raw card data)
  // so returning customers can pay in one click. Applies to pass and token sales alike.
  const customerRef = payload.customerRef ?? payload.customer_ref ?? "";
  if (customerRef) {
    const last4 = typeof payload.creditCardNum === "string" && payload.creditCardNum.length >= 4
      ? payload.creditCardNum.slice(-4)
      : null;
    await supabase
      .from("saved_payment_methods")
      .upsert(
        {
          user_id: userId,
          processor: "ccbill",
          processor_token: String(customerRef),
          last4,
          brand: payload.creditCardType ?? null,
        },
        { onConflict: "user_id" }
      );
  }

  // Vault Entry Pass sales: $20 flat, no tokens.
  if (field("dtt_pkg") === "entry_pass") {
    if (!/^[0-9a-f-]{36}$/i.test(userId) || !transactionId) return ok({ error: "invalid sale" }, 400);
    if (!Number.isFinite(billed) || ![10,20].includes(billed) || (billed === 10 && await entryPriceFor(supabase, userId) !== 10)) {
      console.error("ccbill pass amount mismatch", { transactionId, billed });
      return ok({ error: "amount mismatch" }, 400);
    }
    const { error: receiptError } = await supabase.from("entry_pass_payment_receipts").upsert({
      payment_id: `ccbill-${transactionId}`, order_id: `ccbill-${transactionId}`,
      user_id: userId, amount_usd: billed, currency: "USD", method: "card",
      verified_at: new Date().toISOString(),
    }, { onConflict: "payment_id", ignoreDuplicates: true });
    if (receiptError) return ok({ error: "payment receipt failed" }, 500);
    const { error } = await supabase.rpc("credit_entry_pass", {
      _user_id: userId,
      _payment_id: `ccbill-${transactionId}`,
      _amount_usd: billed,
      _method: "card",
    });
    if (error) {
      console.error("credit_entry_pass error", error);
      return ok({ error: "credit failed" }, 500);
    }
    return ok({ ok: true, entry_pass: true });
  }

  if (!/^[0-9a-f-]{36}$/i.test(userId) || !Number.isInteger(tokens) || tokens < 1 || tokens > 100 || !transactionId) return ok({ error: "invalid sale" }, 400);
  if (!validTokenReceiptPrice(tokens, billed)) {
    console.error("ccbill amount mismatch", { transactionId, tokens, billed });
    return ok({ error: "amount mismatch" }, 400);
  }

  const { data, error } = await supabase.rpc("credit_tokens", {
    _user_id: userId,
    _payment_id: `ccbill-${transactionId}`,
    _tokens: tokens,
    _amount_usd: billed,
  });
  if (error) {
    console.error("credit_tokens error", error);
    return ok({ error: "credit failed" }, 500);
  }
  return ok({ ok: true, tokens_credited: data });
});
