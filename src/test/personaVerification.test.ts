import { describe, it, expect } from "vitest";
import { createHmac } from "node:crypto";
import { livePersonaMessage } from "@/components/PersonaVerification";
import { canRestart, inquirySummary, nextStatus, personaLiveReady, safeOneTimeLink, verifyPersonaSignature, webhookInquiry } from "../../supabase/functions/_shared/personaRules";
const owner = "c6fe5d3a-0000-4000-8000-000000000001";
const inquiry = (status: string, reference = owner) => ({ data: { id: "inq_Example123", attributes: { status, "reference-id": reference, "name-first": "Private", birthdate: "1990-01-01" } } });
describe("Persona sandbox protections", () => {
  it("approved sandbox results never grant creator approval", () => {
    expect(inquirySummary(inquiry("approved"), owner)).toEqual({ inquiryId: "inq_Example123", status: "approved", environment: "sandbox", grantsCreatorApproval: false });
  });
  it("rejects another account's inquiry", () => { expect(() => inquirySummary(inquiry("completed", "another-account"), owner)).toThrow("ownership"); });
  it("rejects substitution of a saved inquiry", () => { expect(() => inquirySummary(inquiry("completed"), owner, "inq_Different")).toThrow("Invalid inquiry"); });
  it("does not project private identity fields", () => { expect(Object.keys(inquirySummary(inquiry("completed"), owner))).toEqual(["inquiryId", "status", "environment", "grantsCreatorApproval"]); });
  it("allows only Persona HTTPS one-time verification links", () => {
    expect(safeOneTimeLink({ meta: { "one-time-link": "https://withpersona.com/verify?code=synthetic" } })).toBe("https://withpersona.com/verify?code=synthetic");
    expect(safeOneTimeLink({ meta: { "one-time-link": "https://inquiry.withpersona.com/verify?code=example" } })).toBe("https://inquiry.withpersona.com/verify?code=example");
    for (const link of ["https://evil.example/verify", "http://inquiry.withpersona.com/verify", "https://inquiry.withpersona.com.evil.example/verify", "https://withpersona.com.evil.example/verify", "https://withpersona.com:444/verify", "https://user@withpersona.com/verify"]) expect(() => safeOneTimeLink({ meta: { "one-time-link": link } })).toThrow();
  });
});

describe("Persona live readiness", () => {
  const ready = { apiKey: "persona_production_0123456789abcdef0123", webhookSecret: "wbhsec_0123456789abcdef01234567", templateId: "itmpl_LiveTemplate123", approved: "true" };
  it("opens live checks only with a production key, webhook secret, live template and the owner's go-ahead", () => {
    expect(personaLiveReady(ready)).toBe(true);
    expect(personaLiveReady({ ...ready, apiKey: "persona_sandbox_0123456789abcdef0123" })).toBe(false);
    expect(personaLiveReady({ ...ready, apiKey: undefined })).toBe(false);
    expect(personaLiveReady({ ...ready, webhookSecret: "short" })).toBe(false);
    expect(personaLiveReady({ ...ready, templateId: undefined })).toBe(false);
    expect(personaLiveReady({ ...ready, approved: undefined })).toBe(false);
    expect(personaLiveReady({ ...ready, approved: "yes" })).toBe(false);
  });
  it("an approved live result still never approves an account by itself", () => {
    expect(inquirySummary(inquiry("approved"), owner, undefined, "live")).toEqual({ inquiryId: "inq_Example123", status: "approved", environment: "live", grantsCreatorApproval: false });
  });
  it("only an expired or failed check can be started again", () => {
    expect(["expired", "failed"].map(canRestart)).toEqual([true, true]);
    expect(["approved", "declined", "needs_review", "completed", "pending"].some(canRestart)).toBe(false);
  });
  it("a late notice never moves a decided check back", () => {
    expect(nextStatus("approved", "pending")).toBe("approved");
    expect(nextStatus("declined", "completed")).toBe("declined");
    expect(nextStatus("pending", "completed")).toBe("completed");
    expect(nextStatus("needs_review", "approved")).toBe("approved");
  });
});

describe("Persona webhook notices", () => {
  const secret = "wbhsec_0123456789abcdef01234567", now = 1_800_000_000;
  const body = JSON.stringify({ data: { type: "event", attributes: { name: "inquiry.approved", payload: { data: { type: "inquiry", id: "inq_Example123", attributes: { status: "approved", "reference-id": owner, "name-first": "Private", birthdate: "1990-01-01" } } } } } });
  const sign = (text: string, t = now, key = secret) => `t=${t},v1=${createHmac("sha256", key).update(`${t}.${text}`).digest("hex")}`;
  it("accepts only a notice signed with the webhook secret", async () => {
    expect(await verifyPersonaSignature(sign(body), body, secret, now)).toBe(true);
    expect(await verifyPersonaSignature(`${sign(body, now, "wbhsec_an_old_rotated_secret_000")} ${sign(body)}`, body, secret, now)).toBe(true);
    expect(await verifyPersonaSignature(sign(body, now, "wbhsec_someone_elses_secret_0000"), body, secret, now)).toBe(false);
    expect(await verifyPersonaSignature(sign(body), body.replace("approved", "declined"), secret, now)).toBe(false);
    expect(await verifyPersonaSignature(null, body, secret, now)).toBe(false);
    expect(await verifyPersonaSignature(sign(body), body, "", now)).toBe(false);
  });
  it("rejects a replayed old notice", async () => { expect(await verifyPersonaSignature(sign(body, now - 3600), body, secret, now)).toBe(false); });
  it("reads only the check, its owner and its status", () => {
    expect(webhookInquiry(JSON.parse(body))).toEqual({ inquiryId: "inq_Example123", userId: owner, status: "approved" });
  });
  it("ignores other notices and unowned checks", () => {
    expect(webhookInquiry({ data: { attributes: { name: "account.created", payload: { data: { id: "act_1" } } } } })).toBeNull();
    expect(webhookInquiry({ data: { attributes: { name: "inquiry.approved", payload: { data: { id: "inq_Example123", attributes: { status: "approved" } } } } } })).toBeNull();
    expect(webhookInquiry({ data: { attributes: { name: "inquiry.approved", payload: { data: { id: "inq_Example123", attributes: { status: "made-up", "reference-id": owner } } } } } })).toBeNull();
  });
});

describe("What a member is told about a live Persona check", () => {
  it("a Persona pass alone reads as waiting for DTT, never as approved", () => {
    expect(livePersonaMessage("approved", null)).toMatch(/Waiting for DTT/);
    expect(livePersonaMessage("approved", null)).not.toMatch(/You are verified/);
  });
  it("reads as approved only after DTT approves a Persona pass", () => {
    expect(livePersonaMessage("approved", "approved")).toMatch(/Approved by DTT/);
    expect(livePersonaMessage("declined", "approved")).not.toMatch(/Approved by DTT/);
    expect(livePersonaMessage("approved", "rejected")).toMatch(/could not approve/);
  });
});
