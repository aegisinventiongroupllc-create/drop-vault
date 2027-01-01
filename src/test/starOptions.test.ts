import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { DEFAULT_STAR_STYLE, validateTheme } from "@/lib/userTheme";
import { diamondBrightness, diamondStar, gameSkyPicture, SKY_BACKDROPS } from "@/lib/skyBackdrops";

describe("star comparison", () => {
  it("twinkles independently and slowly without exceeding original star brightness", () => {
    const phases = new Set<number>(), periods = new Set<number>();
    for (let i = 0; i < 48; i++) {
      const star = diamondStar(i);
      phases.add(star.phase); periods.add(star.period);
      expect(star.period).toBeGreaterThanOrEqual(4.5);
      expect(star.period).toBeLessThan(8.5);
      expect(diamondBrightness(i, 0)).not.toBe(diamondBrightness(i, 1));
      for (let t = 0; t < 20; t += 0.25) {
        expect(diamondBrightness(i, t)).toBeGreaterThanOrEqual(0.72);
        expect(diamondBrightness(i, t)).toBeLessThanOrEqual(1);
      }
    }
    expect(phases.size).toBe(48); expect(periods.size).toBe(48);
  });
  it("holds stars steady under reduced motion", () => {
    expect(diamondBrightness(1, 0, true)).toBe(0.86);
    expect(diamondBrightness(1, 10, true)).toBe(0.86);
  });
  it("keeps the existing default unless Diamond Dust is explicitly picked", () => {
    expect(DEFAULT_STAR_STYLE).toBe("cluster");
    for (const query of ["", "?stars=cluster", "?stars=unknown", "?explore=BR"]) {
      expect(gameSkyPicture(query)).toBe(SKY_BACKDROPS.cluster);
    }
    expect(gameSkyPicture("?explore=BR&stars=diamond")).toBe(SKY_BACKDROPS.diamond);
    expect(SKY_BACKDROPS.diamond).not.toBe(SKY_BACKDROPS.cluster);
  });
  it("accepts the new sky without changing saved colors", () => {
    expect(validateTheme({ brbStyle: "diamond", galaxy: "#ff007f", globe: "#ff007f" })).toEqual({ brbStyle: "diamond", galaxy: "#ff007f", globe: "#ff007f" });
  });
});