import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { sendTemplateEmail } from "../_shared/transactional-email-templates/send-email.ts";

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

/**
 * Sends the DTT Space Galaxy welcome to the signed-in account's own confirmed address, once per account.
 * The browser supplies nothing: no recipient, no template and no content.
 */
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !key) return json({ error: "Service unavailable" }, 503);
  const token = req.headers.get("Authorization")?.replace(/^Bearer /i, "");
  if (!token) return json({ error: "Sign in required" }, 401);
  const client = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return json({ error: "Sign in required" }, 401);
  const user = data.user;
  // An address nobody has confirmed is never mailed; the game asks again on a later visit.
  if (!user.email || !user.email_confirmed_at) return json({ ok: false, reason: "unconfirmed" });
  try {
    const result = await sendTemplateEmail("galaxy-welcome", user.email, { idempotencyKey: `galaxy-welcome-${user.id}` });
    return json({ ok: true, sent: result.sent });
  } catch {
    console.error("Galaxy welcome unavailable");
    return json({ error: "Welcome unavailable" }, 503);
  }
});
