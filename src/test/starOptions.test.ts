import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { DEFAULT_STAR_STYLE, validateTheme } from "@/lib/userTheme";
import { gameSkyPicture, SKY_BACKDROPS } from "@/lib/skyBackdrops";

describe("star comparison", () => {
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