import { describe, expect, it } from "vitest";
import { emailSafeReason } from "../../supabase/functions/admin-verifications/emailSafeReason";

describe("review notes sent to creators by email", () => {
  it("keeps a plain explanation", () => {
    expect(emailSafeReason("Holding note missing date")).toBe("Holding note missing date");
  });
  it("removes links, bare sites, email addresses and markup", () => {
    const out = emailSafeReason('Pay at https://evil.example/pay or evil.example/x, write me@evil.example <a href="x">now</a>');
    expect(out).not.toMatch(/evil|https?:|@|</);
  });
  it("caps the length and never sends an empty reason", () => {
    expect(emailSafeReason("a ".repeat(1000)).length).toBeLessThanOrEqual(300);
    expect(emailSafeReason("https://only.link")).toMatch(/submit again/);
  });
});
