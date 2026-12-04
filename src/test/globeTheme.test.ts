import { describe, expect, it } from "vitest";
import { DEFAULT_STAR_STYLE, activeTheme, loadTheme, previewTheme, resolveIdleBillboardTheme, resolveIdleSky, saveTheme, validateTheme, welcomePopupEnabled, readableOnDark } from "@/lib/userTheme";

describe("personal globe preferences", () => {
  it("persists the exact box outline wheel color separately from fills and highlights", () => {
    saveTheme({ outline: "#14b8a6", card: "#202020", primary: "#ff0080" });
    expect(loadTheme()).toEqual({ outline: "#14b8a6", card: "#202020", primary: "#ff0080" });
    expect(validateTheme({ outline: "url(unsafe)" }).outline).toBeUndefined();
    saveTheme({});
  });
  it("matches idle ships to the member's dashboard highlights, panels and text", () => {
    expect(resolveIdleBillboardTheme({ primary: "#14b8a6", card: "#202020", foreground: "#fafafa", galaxy: "#ff0080" }, true))
      .toEqual({ primary: "#14b8a6", card: "#202020", foreground: "#fafafa" });
  });
  it("keeps visitor ships in original DTT colors despite a stale saved member theme", () => {
    expect(resolveIdleBillboardTheme({ primary: "#14b8a6", card: "#202020" }, false)).toEqual({});
  });
  it("rejects unsafe ship color values", () => {
    expect(resolveIdleBillboardTheme({ primary: "url(unsafe)" }, true).primary).toBeUndefined();
  });
  it("saves optional twinkling dashboard stars and the chosen wheel color without changing the galaxy", () => {
    saveTheme({ dashboardStars: true, dashboardStarTone: "#14b8a6", galaxy: "#ff0080" });
    expect(loadTheme()).toEqual({ dashboardStars: true, dashboardStarTone: "#14b8a6", galaxy: "#ff0080" });
    saveTheme({});
  });
  it("rejects unsafe star colors and requires explicit dashboard star opt-in", () => {
    expect(validateTheme({ dashboardStars: "true", dashboardStarTone: "url(unsafe)" })).toEqual({});
    expect(validateTheme({ dashboardStars: false }).dashboardStars).toBe(false);
  });
  it("uses the customer's or creator's main galaxy and color on idle when no separate sky was saved", () => {
    expect(resolveIdleSky({ starStyle: "blueMeteor", galaxy: "#14b8a6" })).toEqual({ style: "blueMeteor", tone: "#14b8a6" });
  });
  it("preserves a separately saved idle sky and its color", () => {
    expect(resolveIdleSky({ starStyle: "blueMeteor", galaxy: "#14b8a6", brbStyle: "cosmicGold", brbTone: "#ff0080" })).toEqual({ style: "cosmicGold", tone: "#ff0080" });
  });
  it("keeps original sky colors when explicitly saved without an idle tint", () => {
    expect(resolveIdleSky({ galaxy: "#14b8a6", brbStyle: "goldenMoon" })).toEqual({ style: "goldenMoon", tone: undefined });
  });
  it("keeps idle sky choices separate from the normal globe backdrop", () => {
    saveTheme({ brbStyle: "cosmicGold", brbTone: "#14b8a6" });
    expect(loadTheme().brbStyle).toBe("cosmicGold");
    expect(loadTheme().brbTone).toBe("#14b8a6");
    expect(loadTheme().starStyle).toBeUndefined();
    expect(loadTheme().galaxy).toBeUndefined();
    expect(loadTheme().dashboardSky).toBeUndefined();
    saveTheme({});
  });
  it("requires explicit dashboard opt-in and validates idle sky settings", () => {
    expect(validateTheme({ dashboardSky: "true", brbStyle: "invalid", brbTone: "url(unsafe)" })).toEqual({});
    expect(validateTheme({ dashboardSky: true, brbStyle: "goldenMoon", brbTone: "#ff0080" })).toEqual({ dashboardSky: true, brbStyle: "goldenMoon", brbTone: "#ff0080" });
  });
  it("uses the third photograph, Star cluster, as the default", () => {
    expect(DEFAULT_STAR_STYLE).toBe("cluster");
  });
  it("persists a personal galaxy tint with the Star cluster photograph", () => {
    saveTheme({ starStyle: "cluster", galaxy: "#14b8a6" });
    expect(loadTheme()).toEqual({ starStyle: "cluster", galaxy: "#14b8a6" });
    expect(document.documentElement.style.getPropertyValue("--galaxy-tone")).toBe("173 80% 40%");
    expect(validateTheme({ galaxy: "url(unsafe)" }).galaxy).toBeUndefined();
    saveTheme({});
    expect(document.documentElement.style.getPropertyValue("--galaxy-tone")).toBe("");
  });
  it("shows a galaxy color example on screen without saving it", () => {
    saveTheme({});
    previewTheme({ galaxy: "#ef4444" });
    expect(document.documentElement.style.getPropertyValue("--galaxy-tone")).toBe("0 84% 60%");
    expect(loadTheme()).toEqual({});
    expect(activeTheme().galaxy).toBe("#ef4444");
    saveTheme({});
    expect(activeTheme()).toEqual({});
  });
  it("retains a chosen six-digit globe tone and rejects invalid input", () => {
    expect(validateTheme({ globe: "#22c55e" }).globe).toBe("#22c55e");
    expect(validateTheme({ globe: "url(unsafe)" }).globe).toBeUndefined();
  });
  it("persists the optional multicolor choice with the personal tone", () => {
    saveTheme({ globe: "#ff0080", globeNeon: true });
    expect(loadTheme()).toEqual({ globe: "#ff0080", globeNeon: true });
    saveTheme({});
    expect(loadTheme()).toEqual({});
  });
  it("accepts neon mode only as an explicit boolean", () => {
    expect(validateTheme({ globeNeon: "true" }).globeNeon).toBeUndefined();
    expect(validateTheme({ globeNeon: false }).globeNeon).toBe(false);
  });
  it("shows the welcome-back popup by default and only hides it after the creator switches it off", () => {
    expect(welcomePopupEnabled({})).toBe(true);
    expect(welcomePopupEnabled({ welcomePopup: false })).toBe(false);
    expect(welcomePopupEnabled({ welcomePopup: true })).toBe(true);
    expect(validateTheme({ welcomePopup: "no" }).welcomePopup).toBeUndefined();
  });
  it("lifts dark text and highlight colors on dark pages without touching bright or light-page choices", () => {
    expect(readableOnDark("220 80% 20%", "0 0% 0%")).toBe("220 80% 60%");
    expect(readableOnDark("330 100% 59%", "0 0% 0%")).toBe("330 100% 59%");
    expect(readableOnDark("220 80% 20%", "0 0% 95%")).toBe("220 80% 20%");
  });
});