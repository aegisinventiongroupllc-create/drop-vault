import { loadFlagArt } from "@/lib/flagArt";

/** Cosmic color set for one country's Explore galaxy sky, stars, dust and rim light. */
export interface CountrySkyPalette {
  /** Three cosmic colors used to paint the seamless 360-degree country nebula. */
  colors: readonly [string, string, string];
  /** Main flag accent for the rim light and feed-tower glow. */
  primary: string;
  /** Second flag accent for starlight and nebula contrast. */
  secondary: string;
  /** Bright highlight used for speed-dust streaks and hemisphere sky bounce. */
  glow: string;
}

/** DTT's signature pink galaxy: used in all combat modes, Global Orbit and as fallback. */
export const DTT_SKY_PALETTE: CountrySkyPalette = {
  colors: ["#ff2d95", "#d81b7a", "#8a2be2"],
  primary: "#ff2d95",
  secondary: "#ff6ac1",
  glow: "#ffd6ee",
};

const cache = new Map<string, CountrySkyPalette>();
const pending = new Map<string, Promise<CountrySkyPalette>>();

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn), d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return [h, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const hex = (n: number) => Math.round(Math.min(255, Math.max(0, (n + m) * 255))).toString(16).padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

/** Lift dark flag shades (like navy or forest green) so they glow richly against black space. */
function liftForSpace(r: number, g: number, b: number): string {
  const [h, s, l] = rgbToHsl(r, g, b);
  const sat = Math.min(0.96, Math.max(0.72, s));
  const minL = h >= 200 && h <= 265 ? 0.52 : h >= 42 && h <= 70 ? 0.52 : 0.46;
  const light = Math.min(0.64, Math.max(minL, l));
  return hslToHex(h, sat, light);
}

/** Brighten a cosmic hex color toward white for dust streaks and soft sky light. */
function makeGlow(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (v: number) => Math.round(v * 0.42 + 255 * 0.58).toString(16).padStart(2, "0");
  return `#${mix((n >> 16) & 255)}${mix((n >> 8) & 255)}${mix(n & 255)}`;
}

function hueGap(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/**
 * Extract up to three vivid cosmic colors from raw RGBA flag pixels.
 * Preserves real flag hues, ignores black (space itself provides black), and pairs
 * white-heavy flags (like Japan, Canada, USA, France) with bright starlight silver-white.
 */
export function extractFlagPalette(rgba: Uint8ClampedArray, width: number, height: number): CountrySkyPalette {
  const total = width * height;
  if (total <= 0 || rgba.length < total * 4) return DTT_SKY_PALETTE;
  const bins = Array.from({ length: 24 }, () => ({ count: 0, r: 0, g: 0, b: 0 }));
  let white = 0, opaque = 0;
  for (let i = 0; i < total * 4; i += 4) {
    if (rgba[i + 3] < 128) continue;
    opaque += 1;
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    const [h, s, l] = rgbToHsl(r, g, b);
    if (l > 0.82 && s < 0.18) { white += 1; continue; }
    if (s < 0.22 || l < 0.1 || l > 0.9) continue;
    const idx = Math.floor(((h + 7.5) % 360) / 15) % 24;
    bins[idx].count += 1;
    bins[idx].r += r;
    bins[idx].g += g;
    bins[idx].b += b;
  }
  if (opaque === 0) return DTT_SKY_PALETTE;
  const ranked = bins
    .map((bin, idx) => ({ ...bin, hue: idx * 15 }))
    .filter(bin => bin.count / opaque >= 0.015)
    .sort((a, b) => b.count - a.count);

  const picked: { hue: number; hex: string }[] = [];
  for (const bin of ranked) {
    if (picked.some(p => hueGap(p.hue, bin.hue) < 32)) continue;
    picked.push({ hue: bin.hue, hex: liftForSpace(bin.r / bin.count, bin.g / bin.count, bin.b / bin.count) });
    if (picked.length === 3) break;
  }
  if (picked.length === 0) return DTT_SKY_PALETTE;

  const hasWhite = white / opaque >= 0.1;
  const starlight = "#eef4ff";
  if (picked.length >= 3) {
    return {
      colors: [picked[0].hex, picked[1].hex, picked[2].hex],
      primary: picked[0].hex,
      secondary: picked[1].hex,
      glow: makeGlow(picked[0].hex),
    };
  }
  if (picked.length === 2) {
    return {
      colors: hasWhite ? [picked[0].hex, starlight, picked[1].hex] : [picked[0].hex, picked[1].hex, picked[0].hex],
      primary: picked[0].hex,
      secondary: picked[1].hex,
      glow: hasWhite ? starlight : makeGlow(picked[0].hex),
    };
  }
  const main = picked[0].hex;
  const second = hasWhite ? starlight : makeGlow(main);
  return {
    colors: [main, second, main],
    primary: main,
    secondary: second,
    glow: second,
  };
}

/** Return a cached palette immediately when already loaded for this country code. */
export function cachedCountryPalette(code: string | null | undefined): CountrySkyPalette | null {
  if (!code || !/^[A-Z]{2}$/.test(code)) return null;
  return cache.get(code) ?? null;
}

/** Load one country's SVG flag, sample its real colors on a tiny offscreen canvas, and cache the result. */
export function loadCountryPalette(code: string | null | undefined): Promise<CountrySkyPalette> {
  const key = code?.toUpperCase();
  if (!key || !/^[A-Z]{2}$/.test(key)) return Promise.resolve(DTT_SKY_PALETTE);
  const hit = cache.get(key);
  if (hit) return Promise.resolve(hit);
  const inflight = pending.get(key);
  if (inflight) return inflight;

  const task = loadFlagArt(key).then(url => new Promise<CountrySkyPalette>(resolve => {
    if (!url || typeof document === "undefined") { resolve(DTT_SKY_PALETTE); return; }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const w = 48, h = 32;
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) { resolve(DTT_SKY_PALETTE); return; }
        ctx.drawImage(img, 0, 0, w, h);
        const palette = extractFlagPalette(ctx.getImageData(0, 0, w, h).data, w, h);
        cache.set(key, palette);
        resolve(palette);
      } catch {
        resolve(DTT_SKY_PALETTE);
      }
    };
    img.onerror = () => resolve(DTT_SKY_PALETTE);
    img.src = url;
  })).finally(() => { pending.delete(key); });

  pending.set(key, task);
  return task;
}

const TURN = Math.PI * 2;
/** Three hex colours as red, green, blue numbers (0-255). */
export function flagRgb(colors: readonly [string, string, string]): [number, number, number][] {
  return colors.map(hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as [number, number, number]; });
}
/** The colour at `at` on the endless loop first -> second -> third -> first (one colour per whole number), eased so each melts into the next. */
export function blendFlag(rgb: readonly (readonly [number, number, number])[], at: number): [number, number, number] {
  const turn = ((at % 3) + 3) % 3, a = Math.floor(turn) % 3, b = (a + 1) % 3, mix = turn - Math.floor(turn), ease = mix * mix * (3 - 2 * mix);
  return [rgb[a][0] + (rgb[b][0] - rgb[a][0]) * ease, rgb[a][1] + (rgb[b][1] - rgb[a][1]) * ease, rgb[a][2] + (rgb[b][2] - rgb[a][2]) * ease];
}
/**
 * Where the sky sits on the three-colour loop at (u across, v down), both 0-1: flowing ribbons that fold into each other instead of
 * straight bands, and the left edge meets the right edge exactly so the wrapped sky has no seam.
 */
export function skyFlow(u: number, v: number): number {
  const fold = 0.55 * Math.sin(TURN * (u * 2 + 0.35 * Math.sin(TURN * v * 1.5))) + 0.35 * Math.sin(TURN * (v * 2.2 + u));
  return (((u * 3 + fold + v * 0.9) % 3) + 3) % 3;
}
/**
 * Where a wormhole sits on the three-colour loop at (x, y) from its middle (edge at 0.5): every colour winds round twice and
 * leans further the nearer it gets to the middle, so the colours spiral into each other.
 */
export function swirlFlow(x: number, y: number, lean = 1.6): number {
  const angle = Math.atan2(y, x) / TURN, reach = Math.hypot(x, y);
  return (((angle * 6 + lean * Math.log(reach * 8 + 1)) % 3) + 3) % 3;
}
