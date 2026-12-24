import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { canRestart, inquirySummary, personaLiveReady, safeOneTimeLink, PERSONA_TEMPLATE_ID, type PersonaEnvironment } from "../_shared/personaRules.ts";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const schema = z.object({ action: z.enum(["start", "status"]) }).strict();
class ProviderError extends Error { constructor(public status: number, public templateNotDeployed = false) { super("Persona request failed"); } }
/** Live checks use DTT's own Persona production key; the sandbox trial keeps using the connected test account. */
async function persona(environment: PersonaEnvironment, path: string, method = "GET", body?: unknown, idempotency?: string) {
  let target: string, auth: Record<string, string>;
  if (environment === "live") {
    const apiKey = Deno.env.get("PERSONA_API_KEY");
    if (!apiKey) throw new Error("Persona connection unavailable");
    target = "https://api.withpersona.com/api/v1"; auth = { Authorization: `Bearer ${apiKey}` };
  } else {
    const apiKey = Deno.env.get("UDC_PERSONA_2_API_KEY"), lovableKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey || !lovableKey) throw new Error("Persona connection unavailable");
    target = "https://connector-gateway.lovable.dev/udc_persona_2/api/v1"; auth = { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": apiKey };
  }
  const response = await fetch(`${target}${path}`, {
    method, headers: { ...auth, "Content-Type": "application/json", "Persona-Version": "2025-10-27", "Key-Inflection": "kebab", ...(idempotency ? { "Idempotency-Key": idempotency } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  // Never log raw provider responses: they can contain IDs, selfies or session credentials.
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const templateNotDeployed = Array.isArray(body?.errors) && body.errors.some((item: { details?: unknown }) => item.details === "Inquiry template is not deployed to this environment");
    throw new ProviderError(response.status, templateNotDeployed);
  }
  return response.json();
}
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const live = personaLiveReady({ apiKey: Deno.env.get("PERSONA_API_KEY"), webhookSecret: Deno.env.get("PERSONA_WEBHOOK_SECRET"), templateId: Deno.env.get("PERSONA_TEMPLATE_ID"), approved: Deno.env.get("DTT_PERSONA_LIVE_APPROVED") });
  const environment: PersonaEnvironment = live ? "live" : "sandbox";
  try {
    const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return json({ error: "Verification service unavailable" }, 503);
    const token = req.headers.get("Authorization")?.replace(/^Bearer /, "");
    if (!token) return json({ error: "Sign in to verify your age" }, 401);
    const db = createClient(url, key);
    const { data: claims, error: authError } = await db.auth.getClaims(token);
    const userId = claims?.claims?.sub;
    if (authError || typeof userId !== "string") return json({ error: "Sign in to verify your age" }, 401);
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return json({ error: "Invalid verification request" }, 400);
    // The sandbox trial stays limited to creators and DTT administrators; live checks are for every signed-in adult-side account.
    if (!live) {
      const { data: roles, error: roleError } = await db.from("user_roles").select("role").eq("user_id", userId).in("role", ["creator", "admin"]);
      if (roleError || !roles?.length) return json({ error: "A creator or DTT administrator account is required" }, 403);
    }
    const { data: ban, error: banError } = await db.from("account_bans").select("user_id").eq("user_id", userId).maybeSingle();
    if (banError) return json({ error: "Account check unavailable" }, 503);
    if (ban) return json({ error: "Account locked" }, 403);
    const { data: record, error: readError } = await db.from("persona_inquiries").select("inquiry_id,status,environment,dtt_decision").eq("user_id", userId).maybeSingle();
    if (readError) throw new Error("Inquiry record unavailable");
    // A real check is never replaced by a sandbox trial, and a sandbox trial never counts as a real check.
    if (record?.environment === "live" && !live) return json({ connected: true, environment: "live", status: record.status, dttDecision: record.dtt_decision ?? null, grantsCreatorApproval: false });
    const saved = record?.environment === environment ? record : null;
    if (!saved && parsed.data.action === "status") return json({ connected: true, environment, status: "not_started", dttDecision: null, grantsCreatorApproval: false });
    const retry = live && saved && parsed.data.action === "start" && canRestart(saved.status);
    const template = live ? Deno.env.get("PERSONA_TEMPLATE_ID") : PERSONA_TEMPLATE_ID;
    const resource = saved && !retry
      ? await persona(environment, `/inquiries/${encodeURIComponent(saved.inquiry_id)}`)
      : await persona(environment, "/inquiries", "POST", { data: { attributes: { "inquiry-template-id": template, "reference-id": userId } } }, `dtt-persona-${environment}-${userId}${retry ? `-${saved.inquiry_id}` : ""}`);
    const summary = inquirySummary(resource, userId, saved && !retry ? saved.inquiry_id : undefined, environment);
    const { error: saveError } = await db.from("persona_inquiries").upsert({ user_id: userId, inquiry_id: summary.inquiryId, status: summary.status, environment, checked_at: new Date().toISOString() });
    if (saveError) throw new Error("Could not save inquiry");
    // This endpoint deliberately never writes profiles, creator_verifications, customer age decisions or content clearance.
    let verificationUrl: string | undefined;
    if (parsed.data.action === "start" && ["created", "pending"].includes(summary.status)) {
      verificationUrl = safeOneTimeLink(await persona(environment, `/inquiries/${summary.inquiryId}/generate-one-time-link`, "POST", {}));
    }
    // DTT's own decision is read back for display only; it is written solely by an administrator through review_persona_check.
    return json({ connected: true, environment, status: summary.status, dttDecision: saved && !retry ? saved.dtt_decision ?? null : null, grantsCreatorApproval: false, ...(verificationUrl ? { verificationUrl } : {}) });
  } catch (error) {
    if (error instanceof ProviderError) return json({ error: live ? "Persona could not start your check right now. Please try again shortly or contact DTT support." : error.templateNotDeployed ? "Your Persona template is not deployed to Sandbox. Open Persona → Inquiries → Templates and deploy this template to Sandbox, then retry here." : `Persona could not process the test (HTTP ${error.status}). Check the sandbox template and API permissions in Persona.`, providerStatus: error.status }, error.status >= 500 ? 502 : 400);
    return json({ error: "Could not open Persona verification. Please retry or contact DTT support." }, 503);
  }
});
