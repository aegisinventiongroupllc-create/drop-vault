import { describe, expect, it } from "vitest";
import { LAUNCH_AT, countdownDigits } from "@/lib/launchCountdown";
import { BUILD_AT, FINALE_AT, FINALE_END, REPLAY_MS, dropSecondsLeft, shellsPerSecond, showPhase } from "@/lib/newYearShow";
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
  it("shows countdown numbers in the numerals of the picked language", () => {
    expect(countdownDigits(5, "en")).toBe("05");
    expect(countdownDigits(27, "ja")).toBe("27");
    expect(countdownDigits(5, "ar-EG")).toBe("٠٥");
    expect(countdownDigits(2027, "en", 1)).toBe("2027");
  });
  it("has the countdown words and the New Year greeting saved in every menu language", () => {
    for (const language of Object.keys(publicCatalog).filter(code => code !== "en")) {
      const saved = savedUiTranslations(language);
      for (const line of ["DAYS", "HOURS", "MINUTES", "SECONDS", "HAPPY NEW YEAR!"]) expect(saved[line], `${language}: ${line}`).toBeTruthy();
    }
  });
});
