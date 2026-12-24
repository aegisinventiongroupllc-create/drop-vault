import { createClient } from "npm:@supabase/supabase-js@2";
import { nextStatus, verifyPersonaSignature, webhookInquiry } from "../_shared/personaRules.ts";

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

/**
 * Persona calls this when a live check changes. Only a correctly signed notice is read, and only the check's status is saved:
 * it never approves an account, and names, birth dates and documents are never stored or logged.
 */
Deno.serve(async req => {
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  const secret = Deno.env.get("PERSONA_WEBHOOK_SECRET") ?? "";
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (secret.trim().length < 24 || !url || !key) return reply({ error: "Webhook not configured" }, 503);
  const raw = await req.text();
  if (raw.length > 2_000_000 || !(await verifyPersonaSignature(req.headers.get("Persona-Signature"), raw, secret))) return reply({ error: "Forbidden" }, 403);
  let notice: ReturnType<typeof webhookInquiry> = null;
  try { notice = webhookInquiry(JSON.parse(raw)); } catch { return reply({ error: "Invalid notice" }, 400); }
  if (!notice) return reply({ ok: true, ignored: true });
  const db = createClient(url, key);
  const { data: saved, error } = await db.from("persona_inquiries").select("status").eq("inquiry_id", notice.inquiryId).eq("user_id", notice.userId).eq("environment", "live").maybeSingle();
  if (error) return reply({ error: "Record unavailable" }, 500);
  if (!saved) return reply({ ok: true, ignored: true });
  const status = nextStatus(saved.status, notice.status);
  const { error: saveError } = await db.from("persona_inquiries").update({ status, checked_at: new Date().toISOString() }).eq("inquiry_id", notice.inquiryId).eq("user_id", notice.userId).eq("environment", "live");
  if (saveError) return reply({ error: "Could not save" }, 500);
  return reply({ ok: true });
});
