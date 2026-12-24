/** The sandbox trial template. The live template comes from the PERSONA_TEMPLATE_ID secret. */
export const PERSONA_TEMPLATE_ID = "itmpl_AumByMZxSSuxYs2VB1NxDAPVHSNib7";
export type PersonaEnvironment = "sandbox" | "live";
const states = ["created", "pending", "completed", "approved", "declined", "failed", "expired", "needs_review"];

export interface PersonaLiveInput { apiKey?: string; webhookSecret?: string; templateId?: string; approved?: string }
/** A key alone never opens live checks: it must be a production key, with a webhook secret, a live template and the owner's go-ahead. Anything missing fails closed to the sandbox trial. */
export function personaLiveReady(input: PersonaLiveInput): boolean {
  return /^persona_production_[A-Za-z0-9_-]{16,}$/.test(input.apiKey ?? "")
    && (input.webhookSecret ?? "").trim().length >= 24
    && /^itmpl_[A-Za-z0-9]+$/.test(input.templateId ?? "")
    && input.approved === "true";
}

/** A Persona result is evidence for DTT's review. It never approves an account, publishes drafts or opens game chat by itself. */
export function inquirySummary(body: unknown, userId: string, expectedId?: string, environment: PersonaEnvironment = "sandbox") {
  const resource = (body as { data?: { id?: unknown; attributes?: Record<string, unknown> } } | null)?.data;
  if (!resource || typeof resource.id !== "string" || !/^inq_[A-Za-z0-9]+$/.test(resource.id) || (expectedId && resource.id !== expectedId)) throw new Error("Invalid inquiry response");
  if (resource.attributes?.["reference-id"] !== userId) throw new Error("Inquiry ownership mismatch");
  const status = resource.attributes?.status;
  if (typeof status !== "string" || !states.includes(status)) throw new Error("Unknown inquiry status");
  return { inquiryId: resource.id, status, environment, grantsCreatorApproval: false as const };
}
export function safeOneTimeLink(body: unknown) {
  const link = (body as { meta?: Record<string, unknown> } | null)?.meta?.["one-time-link"];
  if (typeof link !== "string") throw new Error("Persona did not provide a verification link");
  const url = new URL(link);
  if (url.protocol !== "https:" || !["withpersona.com", "inquiry.withpersona.com"].includes(url.hostname) || url.port || url.pathname !== "/verify" || url.username || url.password) throw new Error("Invalid verification link");
  return url.toString();
}

/** A check that ended without a usable result may be started again; a finished or reviewed one may not. */
export function canRestart(status: string) { return status === "expired" || status === "failed"; }

const rank = (status: string) => status === "created" ? 0 : status === "pending" ? 1 : status === "completed" ? 2 : 3;
/** Notices can arrive late or twice: never move a decided check back to an earlier step. */
export function nextStatus(saved: string, incoming: string) { return rank(incoming) >= rank(saved) ? incoming : saved; }

const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
/** Persona signs `${t}.${body}` with the webhook secret (HMAC-SHA256); during a secret rotation the header carries several space-separated sets. */
export async function verifyPersonaSignature(header: string | null, rawBody: string, secret: string, nowSeconds = Date.now() / 1000) {
  if (!header || secret.trim().length < 24) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  for (const group of header.trim().split(/\s+/)) {
    const parts = Object.fromEntries(group.split(",").map(part => { const at = part.indexOf("="); return [part.slice(0, at), part.slice(at + 1)]; }));
    const t = parts.t, v1 = parts.v1;
    if (!t || !v1 || !/^\d{1,12}$/.test(t) || !/^[0-9a-f]{64}$/.test(v1)) continue;
    if (Math.abs(nowSeconds - Number(t)) > 300) continue;
    if (sameText(hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${rawBody}`))), v1)) return true;
  }
  return false;
}

/** Reads only the check's id, owner and status from a signed notice; names, birth dates and documents are never read or stored. */
export function webhookInquiry(body: unknown) {
  const event = (body as { data?: { attributes?: { name?: unknown; payload?: { data?: { type?: unknown; id?: unknown; attributes?: Record<string, unknown> } } } } } | null)?.data?.attributes;
  const inquiry = event?.payload?.data;
  if (typeof event?.name !== "string" || !event.name.startsWith("inquiry.") || !inquiry) return null;
  const attributes = inquiry.attributes ?? {};
  const userId = attributes["reference-id"] ?? attributes["reference_id"] ?? attributes["referenceId"];
  const status = attributes.status;
  if (typeof inquiry.id !== "string" || !/^inq_[A-Za-z0-9]+$/.test(inquiry.id)) return null;
  if (typeof userId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) return null;
  if (typeof status !== "string" || !states.includes(status)) return null;
  return { inquiryId: inquiry.id, userId, status };
}
