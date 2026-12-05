import { hexToHsl } from "@/lib/userTheme";

/** Clear modules kept around the code before any globe decoration starts. */
export const GLOBE_QR_QUIET = 3;
const MAX_INK_LIGHTNESS = 34;

/** A chosen globe color darkened until phone cameras can read it on white. Returns "h s% l%". */
export function globeQrInk(hex: string): string {
  const [h, s, l] = hexToHsl(hex).split(" ").map(part => parseFloat(part));
  return `${h} ${s}% ${Math.min(l, MAX_INK_LIGHTNESS)}%`;
}

/** The round globe that holds a square code of `count` modules, in module units with the code at 0..count. */
export function globeQrGeometry(count: number) {
  const center = count / 2;
  const radius = (center + GLOBE_QR_QUIET) * Math.SQRT2 + 0.5;
  const margin = Math.ceil(radius - center) + 1;
  return { center, radius, margin, total: count + margin * 2 };
}

/** Decorative dots that round the square code out into a globe; never inside the code or its quiet zone. */
export function globeQrDots(count: number) {
  const { center, radius, margin } = globeQrGeometry(count);
  const dots: { x: number; y: number }[] = [];
  for (let y = -margin; y < count + margin; y++) {
    for (let x = -margin; x < count + margin; x++) {
      const inQuiet = x >= -GLOBE_QR_QUIET && x < count + GLOBE_QR_QUIET && y >= -GLOBE_QR_QUIET && y < count + GLOBE_QR_QUIET;
      if (inQuiet || Math.hypot(x + 0.5 - center, y + 0.5 - center) > radius - 1.2) continue;
      if ((((x * 73856093) ^ (y * 19349663)) >>> 0) % 100 < 42) dots.push({ x: x + 0.5, y: y + 0.5 });
    }
  }
  return dots;
}
