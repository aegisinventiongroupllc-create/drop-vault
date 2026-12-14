import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: vi.fn() } } }));
import { FREE_FLIGHTS, demoFlights, demoLeft, demoLocked, markDemoFlown } from "@/lib/galaxyDemo";

describe("free game demo", () => {
  beforeEach(() => localStorage.clear());
  it("lets a visitor fly three times, then asks for an account; a signed-in pilot always flies", () => {
    expect(FREE_FLIGHTS).toBe(3);
    expect(demoLocked(false, demoFlights())).toBe(false);
    markDemoFlown(); markDemoFlown();
    expect(demoLeft(demoFlights())).toBe(1);
    expect(demoLocked(false, demoFlights())).toBe(false);
    expect(markDemoFlown()).toBe(3);
    expect(demoLocked(false, demoFlights())).toBe(true);
    expect(demoLocked(true, demoFlights())).toBe(false);
  });
  it("counts the earlier single free flight as one of the three", () => {
    localStorage.setItem("dtt-galaxy-demo-flown", "1");
    expect(demoFlights()).toBe(1);
    expect(demoLeft(demoFlights())).toBe(2);
  });
});
