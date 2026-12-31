import { describe, expect, it } from "vitest";
import { DTT_SKY_PALETTE, extractFlagPalette } from "@/lib/countryColors";

/** Build a synthetic RGBA flag image from horizontal or vertical color bands. */
function makeFlag(bands: readonly (readonly [number, number, number])[], w = 48, h = 32): Uint8ClampedArray {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const band = bands[Math.min(bands.length - 1, Math.floor((y / h) * bands.length))];
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      data[i] = band[0];
      data[i + 1] = band[1];
      data[i + 2] = band[2];
      data[i + 3] = 255;
    }
  }
  return data;
}

function hexToHue(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d === 0) return -1;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

describe("countryColors", () => {
  it("extracts three distinct cosmic hues for tricolor flags like Brazil (green, gold, blue)", () => {
    const brazil = makeFlag([[0, 156, 59], [255, 223, 0], [0, 39, 118]]);
    const palette = extractFlagPalette(brazil, 48, 32);
    const hues = palette.colors.map(hexToHue);
    expect(hues.some(h => h >= 100 && h <= 165)).toBe(true); // green
    expect(hues.some(h => h >= 40 && h <= 70)).toBe(true); // gold
    expect(hues.some(h => h >= 200 && h <= 250)).toBe(true); // blue
  });

  it("preserves red, white starlight and lifted blue for flags like the United States", () => {
    const usa = makeFlag([[178, 34, 52], [255, 255, 255], [60, 59, 110]]);
    const palette = extractFlagPalette(usa, 48, 32);
    expect(palette.colors).toContain("#eef4ff");
    const hues = palette.colors.map(hexToHue);
    expect(hues.some(h => h >= 340 || (h >= 0 && h <= 20))).toBe(true); // red
    expect(hues.some(h => h >= 210 && h <= 265)).toBe(true); // blue
  });

  it("pairs single-color white flags like Japan with bright starlight", () => {
    const japan = makeFlag([[255, 255, 255], [255, 255, 255], [188, 0, 45]]);
    const palette = extractFlagPalette(japan, 48, 32);
    const primaryHue = hexToHue(palette.primary);
    expect(primaryHue >= 330 || (primaryHue >= 0 && primaryHue <= 15)).toBe(true);
    expect(palette.secondary).toBe("#eef4ff");
  });

  it("ignores black stripes so flags like Germany glow crimson and gold against dark space", () => {
    const germany = makeFlag([[0, 0, 0], [221, 0, 0], [255, 206, 0]]);
    const palette = extractFlagPalette(germany, 48, 32);
    const hues = [hexToHue(palette.primary), hexToHue(palette.secondary)];
    expect(hues.some(h => h >= 345 || (h >= 0 && h <= 15))).toBe(true); // red
    expect(hues.some(h => h >= 35 && h <= 65)).toBe(true); // gold
  });

  it("falls back to DTT pink when given empty or monochrome dark pixels", () => {
    expect(extractFlagPalette(new Uint8ClampedArray(0), 0, 0)).toEqual(DTT_SKY_PALETTE);
    const blank = makeFlag([[0, 0, 0]]);
    expect(extractFlagPalette(blank, 48, 32)).toEqual(DTT_SKY_PALETTE);
  });
});
describe("recolorNeon", () => {
  it("gives coloured light the country's colours and leaves grey metal and empty space alone", async () => {
    const { recolorNeon } = await import("@/lib/dogfightArt");
    // One row: DTT pink neon, grey hull metal, black space, a fully clear pixel.
    const data = new Uint8ClampedArray([255, 45, 149, 255, 120, 124, 130, 255, 0, 0, 0, 255, 255, 45, 149, 0]);
    recolorNeon(data, 4, 1, ["#00c853", "#ffd600", "#2962ff"]);
    expect(data[1]).toBeGreaterThan(data[0]); // the pink light is now green
    expect(data[1]).toBeGreaterThan(data[2]);
    expect([...data.slice(4, 8)]).toEqual([120, 124, 130, 255]);
    expect([...data.slice(8, 12)]).toEqual([0, 0, 0, 255]);
    expect([...data.slice(12, 16)]).toEqual([255, 45, 149, 0]);
  });
});

describe("country colour flow", () => {
  it("wraps the sky with no seam and runs through all three colours", async () => {
    const { skyFlow, blendFlag, flagRgb } = await import("@/lib/countryColors");
    const seen = new Set<number>();
    for (let v = 0.05; v < 1; v += 0.1) {
      const gap = Math.abs(skyFlow(0, v) - skyFlow(1, v));
      expect(Math.min(gap, 3 - gap)).toBeLessThan(1e-6);
      for (let u = 0; u < 1; u += 0.02) seen.add(Math.floor(skyFlow(u, v)));
    }
    expect([...seen].sort()).toEqual([0, 1, 2]);
    const rgb = flagRgb(["#ff0000", "#00ff00", "#0000ff"]);
    expect(blendFlag(rgb, 1)).toEqual([0, 255, 0]);
    expect(blendFlag(rgb, 3)).toEqual([255, 0, 0]);
    expect(blendFlag(rgb, 2.5)[0]).toBeCloseTo(127.5, 0);
  });
  it("winds every colour round a wormhole and joins up after a full turn", async () => {
    const { swirlFlow } = await import("@/lib/countryColors");
    const seen = new Set<number>();
    for (let a = 0; a < Math.PI * 2; a += 0.05) seen.add(Math.floor(swirlFlow(0.3 * Math.cos(a), 0.3 * Math.sin(a))));
    expect([...seen].sort()).toEqual([0, 1, 2]);
    const before = swirlFlow(-0.3, 1e-9), after = swirlFlow(-0.3, -1e-9), gap = Math.abs(before - after);
    expect(Math.min(gap, 3 - gap)).toBeLessThan(1e-3);
  });
});
