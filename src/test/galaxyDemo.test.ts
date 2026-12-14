import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: vi.fn() } } }));
import { demoFlown, demoLocked, markDemoFlown } from "@/lib/galaxyDemo";

describe("free game demo", () => {
  beforeEach(() => localStorage.clear());
  it("lets a visitor fly once, then asks for an account; a signed-in pilot always flies", () => {
    expect(demoLocked(false, demoFlown())).toBe(false);
    markDemoFlown();
    expect(demoLocked(false, demoFlown())).toBe(true);
    expect(demoLocked(true, demoFlown())).toBe(false);
  });
});
