import { describe, expect, it } from "vitest";
import { LAUNCH_AT, countdownDigits } from "@/lib/launchCountdown";
import { BUILD_AT, CYCLE_SECONDS, FINALE_AT, FINALE_END, HOME_ZONE, NEW_YEAR_ZONES, REPLAY_MS, SHOW_SECONDS, dropSecondsLeft, flagsShown, greetingOrder, liveShow, partyNight, setRehearsal, shellsPerSecond, showPhase } from "@/lib/newYearShow";
import { savedUiTranslations } from "@/lib/uiTranslation";
import publicCatalog from "@/i18n/publicCatalog.json";

describe("New Year ball drop and fireworks", () => {
  it("drops the ball over the last ten seconds before New York midnight and starts the show at zero", () => {
    expect(showPhase(LAUNCH_AT - 10_001)).toBe("idle");
    expect(showPhase(LAUNCH_AT - 10_000)).toBe("drop");
    expect(dropSecondsLeft(LAUNCH_AT - 10_000)).toBe(10);
    expect(dropSecondsLeft(LAUNCH_AT - 1)).toBe(1);
    expect(showPhase(LAUNCH_AT)).toBe("show");
  });
  it("keeps the fireworks for New Year's Day arrivals only", () => {
    expect(showPhase(LAUNCH_AT + REPLAY_MS - 1)).toBe("show");
    expect(showPhase(LAUNCH_AT + REPLAY_MS)).toBe("idle");
  });
  it("builds to a grand finale and then stops", () => {
    expect(shellsPerSecond(BUILD_AT)).toBeGreaterThan(shellsPerSecond(0));
    expect(shellsPerSecond(FINALE_AT)).toBeGreaterThan(shellsPerSecond(BUILD_AT) * 2);
    expect(shellsPerSecond(FINALE_END)).toBe(0);
  });
  it("runs for a whole minute, the same set three times over and bigger each time", () => {
    expect(SHOW_SECONDS).toBe(60);
    expect(shellsPerSecond(59.9)).toBe(0);
    expect(shellsPerSecond(60)).toBe(0);
    expect(shellsPerSecond(CYCLE_SECONDS + 1)).toBeGreaterThan(shellsPerSecond(1));
    expect(shellsPerSecond(2 * CYCLE_SECONDS + FINALE_AT)).toBeGreaterThan(shellsPerSecond(FINALE_AT));
    expect(shellsPerSecond(58)).toBeGreaterThan(0);
  });
  it("goes off at each country's own midnight, with that hour's flags", () => {
    const at = (iso: string) => liveShow(Date.parse(iso));
    expect(HOME_ZONE.at).toBe(LAUNCH_AT);
    expect(at("2027-01-01T00:00:00-05:00")?.zone.countries).toEqual(expect.arrayContaining(["US", "CA", "CO", "JM"]));
    expect(at("2027-01-01T00:00:30+09:00")?.zone.countries).toEqual(expect.arrayContaining(["JP", "KR"]));
    expect(at("2027-01-01T00:00:00+05:30")?.zone.countries).toEqual(["IN", "LK"]);
    expect(at("2027-01-01T00:00:59+00:00")?.zone.countries).toEqual(expect.arrayContaining(["GB", "IE", "GH"]));
    expect(at("2027-01-01T00:00:00+13:00")?.zone.countries).toContain("NZ");
    // Not a moment early, and over after the minute.
    expect(at("2026-12-31T23:59:59+09:00")).toBeNull();
    expect(at("2027-01-01T00:01:00+09:00")).toBeNull();
    expect(at("2027-01-01T00:30:00+01:00")).toBeNull();
  });
  it("lists every midnight east to west and never a country DTT does not serve", () => {
    for (let i = 1; i < NEW_YEAR_ZONES.length; i++) expect(NEW_YEAR_ZONES[i].at).toBeGreaterThan(NEW_YEAR_ZONES[i - 1].at);
    const all = NEW_YEAR_ZONES.flatMap(zone => zone.countries);
    for (const blocked of ["CU", "IR", "KP", "SY"]) expect(all).not.toContain(blocked);
    for (const zone of NEW_YEAR_ZONES) expect(zone.countries.length).toBeGreaterThan(0);
    expect(all).toEqual(expect.arrayContaining(["AU", "BR", "DE", "FR", "MX", "NG", "ZA", "PH"]));
  });
  it("gathers the jets on New Year's night only, and lets the owner rehearse without touching the real clock", () => {
    expect(partyNight(Date.parse("2026-12-30T12:00:00Z"))).toBe(false);
    expect(partyNight(Date.parse("2026-12-31T22:00:00Z"))).toBe(true);
    expect(partyNight(Date.parse("2027-01-02T12:00:00Z"))).toBe(false);
    const now = Date.parse("2026-12-23T12:00:00Z");
    expect(liveShow(now)).toBeNull();
    setRehearsal(now);
    expect(liveShow(now + 30_000)?.start).toBe(now);
    expect(liveShow(now + 60_000)).toBeNull();
    setRehearsal(null);
    expect(liveShow(now + 30_000)).toBeNull();
  });
  it("greets in the visitor's language first, then every other, and turns through all the flags", () => {
    expect(greetingOrder(["en", "es", "fr"], "fr")).toEqual(["fr", "en", "es"]);
    expect(greetingOrder(["en", "es", "pt"], "pt-br")[0]).toBe("pt");
    expect(greetingOrder(["en", "es"], "xx")).toEqual(["en", "es"]);
    const many = ["A", "B", "C", "D", "E", "F", "G", "H"];
    expect(flagsShown(["IN", "LK"], 10)).toEqual(["IN", "LK"]);
    expect(flagsShown(many, 0)).toEqual(["A", "B", "C", "D", "E", "F"]);
    expect(flagsShown(many, 2.5)).toEqual(["G", "H", "A", "B", "C", "D"]);
  });
  it("shows countdown numbers in the numerals of the picked language", () => {
    expect(countdownDigits(5, "en")).toBe("05");
    expect(countdownDigits(27, "ja")).toBe("27");
    expect(countdownDigits(5, "ar-EG")).toBe("٠٥");
    expect(countdownDigits(2027, "en", 1)).toBe("2027");
  });
  it("has the countdown words and the New Year greeting saved in every menu language", () => {
    for (const language of Object.keys(publicCatalog).filter(code => code !== "en")) {
      const saved = savedUiTranslations(language);
      for (const line of ["DAYS", "HOURS", "MINUTES", "SECONDS", "HAPPY NEW YEAR!", "PICK A JET AND WATCH FROM SPACE"]) expect(saved[line], `${language}: ${line}`).toBeTruthy();
    }
  });
});
