import { hexToHsl } from "@/lib/userTheme";

/** Clear white modules kept around the code before the colored globe starts. */
export const GLOBE_QR_QUIET = 4;

/** Light, mid and deep shades of a chosen globe color, for a glossy sphere. Each is "h s% l%". */
export function globeQrShades(hex: string) {
  const [h, s] = hexToHsl(hex).split(" ").map(part => parseFloat(part));
  const shade = (l: number) => `${h} ${s}% ${l}%`;
  return { light: shade(72), mid: shade(50), deep: shade(20) };
}

/** The round globe that holds a square code of `count` modules, in module units with the code at 0..count. */
export function globeQrGeometry(count: number) {
  const center = count / 2;
  const tile = center + GLOBE_QR_QUIET;
  const radius = tile * Math.SQRT2 + 0.8;
  const margin = Math.ceil(radius - center) + 1;
  return { center, tile, radius, margin, total: count + margin * 2 };
}
