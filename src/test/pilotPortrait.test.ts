import { beforeEach, describe, expect, it } from "vitest";
import { GUEST_PILOT, PILOT_LOOKS, clearPilotPortrait, lookNeedsAccount, openPilotPortrait, savePilotPortrait, shownPilot, validPortrait } from "@/lib/pilotPortrait";

const PICTURE = "data:image/jpeg;base64,AAAA";

describe("pilot portrait", () => {
  beforeEach(() => { localStorage.clear(); openPilotPortrait(GUEST_PILOT); });

  it("offers three looks; only the unchanged photo works without an account", () => {
    expect([...PILOT_LOOKS]).toEqual(["lookalike", "discreet", "real"]);
    expect(PILOT_LOOKS.filter(look => !lookNeedsAccount(look))).toEqual(["real"]);
  });

  it("accepts only a small embedded picture", () => {
    expect(validPortrait(PICTURE)).toBe(true);
    for (const bad of ["https://example.com/face.jpg", "javascript:alert(1)", "data:text/html;base64,AAAA", "data:image/svg+xml;base64,AAAA", `data:image/jpeg;base64,${"A".repeat(500_000)}`, null, 4]) expect(validPortrait(bad)).toBe(false);
    expect(savePilotPortrait("pilot-one", "https://example.com/face.jpg")).toBe(false);
    expect(shownPilot()).toBeNull();
  });

  it("keeps each account's portrait to that account on this device", () => {
    expect(savePilotPortrait("pilot-one", PICTURE)).toBe(true);
    expect(shownPilot()).toBe(PICTURE);
    expect(openPilotPortrait("pilot-two")).toBeNull();
    expect(openPilotPortrait(GUEST_PILOT)).toBeNull();
    expect(shownPilot()).toBeNull();
    expect(openPilotPortrait("pilot-one")).toBe(PICTURE);
    clearPilotPortrait("pilot-one");
    expect(openPilotPortrait("pilot-one")).toBeNull();
  });
});
