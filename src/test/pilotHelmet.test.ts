import { describe, expect, it } from "vitest";
import { helmetView, validPilotLooks, type PilotLooks } from "@/lib/pilotHelmet";
import { choosePilotView, savePilotLooks, shownPilotLooks, pilotLookUrl, clearPilotClip } from "@/lib/pilotClip";

const clip = () => new Blob(["sample"], { type: "video/webm" });
const looks = (): PilotLooks => ({ version: 1, view: "full", alwaysHelmet: false, clips: { full: clip(), open: clip(), closed: clip() }, badges: {} });
describe("live-face helmet choices", () => {
  it("keeps all three looks from the same recording", () => {
    expect(validPilotLooks(looks())).toBe(true);
    expect(validPilotLooks({ ...looks(), clips: { open: new Blob(["bad"], { type: "text/html" }) } })).toBe(false);
  });
  it("always-helmet hides the bare-head look without stopping the owner lifting the visor", () => {
    expect(helmetView("full", true)).toBe("closed");
    expect(helmetView("open", true)).toBe("open");
    expect(helmetView("full", false)).toBe("full");
  });
  it("refuses unknown looks and invalid badges", () => {
    expect(validPilotLooks({ ...looks(), view: "public" })).toBe(false);
    expect(validPilotLooks({ ...looks(), badges: { open: "https://external/face" } })).toBe(false);
    expect(validPilotLooks({ ...looks(), clips: { public: clip() } })).toBe(false);
    expect(validPilotLooks({ ...looks(), clips: {} })).toBe(false);
  });
  it("switches the saved look, preserving both face clips", async () => {
    const make = URL.createObjectURL, revoke = URL.revokeObjectURL;
    URL.createObjectURL = () => "blob:private"; URL.revokeObjectURL = () => {};
    try {
      expect(await savePilotLooks("helmet-test", looks())).toBe(true);
      await choosePilotView("closed", true);
      expect(shownPilotLooks()?.view).toBe("closed");
      expect(shownPilotLooks()?.alwaysHelmet).toBe(true);
      await choosePilotView("open");
      expect(shownPilotLooks()?.view).toBe("open");
      expect(pilotLookUrl("open")).toBe("blob:private");
      expect(shownPilotLooks()?.clips.full).toBeInstanceOf(Blob);
      await clearPilotClip("helmet-test");
      expect(shownPilotLooks()).toBeNull();
      expect(pilotLookUrl("open")).toBeNull();
    } finally { URL.createObjectURL = make; URL.revokeObjectURL = revoke; }
  });
});
