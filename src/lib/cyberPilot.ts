import suitArt from "@/assets/cockpit/dtt-cyber-suit.webp.asset.json";
import { neonOf } from "@/lib/shipBuild";

export const SUIT_ART = suitArt.url;
let suitImage: Promise<HTMLImageElement> | undefined;
export function loadSuitImage(): Promise<HTMLImageElement> {
  return suitImage ??= loadPilotImage(SUIT_ART).catch(error => { suitImage = undefined; throw error; });
}
export const FACE_OPENING = { x: 0.5, y: 0.159, rx: 0.113, ry: 0.13 } as const;
export type FacePlacement = { zoom: number; x: number; y: number };
export const DEFAULT_FACE: FacePlacement = { zoom: 1, x: 0, y: 0 };
export function boundedFace(value: FacePlacement): FacePlacement {
  const bound = (n: number, low: number, high: number, fallback: number) => Number.isFinite(n) ? Math.max(low, Math.min(high, n)) : fallback;
  return { zoom: bound(value.zoom, 1, 3, 1), x: bound(value.x, -1, 1, 0), y: bound(value.y, -1, 1, 0) };
}
/** Only cyan circuit pixels change. Black lacquer and neutral reflections remain intact. */
export function tintSuitPixels(pixels: Uint8ClampedArray, color: string): void {
  const hex = neonOf(color), rgb = [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16));
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const strength = Math.max(0, Math.min(1, (Math.min(g, b) - r - 12) / 65));
    if (!strength) continue;
    const brightness = Math.max(g, b) / 255;
    for (let channel = 0; channel < 3; channel++) pixels[i + channel] = Math.round(pixels[i + channel] * (1 - strength) + rgb[channel] * brightness * strength);
  }
}
export function loadPilotImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => { const image = new Image(); image.crossOrigin = "anonymous"; image.onload = () => resolve(image); image.onerror = () => reject(new Error("unreadable")); image.src = src; });
}
/** Fixed-size device-only portrait: no face detector, upload or AI calls. */
export function drawCyberPilot(canvas: HTMLCanvasElement, suit: HTMLImageElement, face: HTMLImageElement | null, color: string, placement: FacePlacement): void {
  const side = 512; canvas.width = canvas.height = side;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("unreadable");
  ctx.drawImage(suit, 0, 0, side, side);
  const pixels = ctx.getImageData(0, 0, side, side); tintSuitPixels(pixels.data, color); ctx.putImageData(pixels, 0, 0);
  if (!face) return;
  const p = boundedFace(placement), f = FACE_OPENING;
  const width = f.rx * 2 * side, height = f.ry * 2 * side;
  const scale = Math.max(width / face.naturalWidth, height / face.naturalHeight) * p.zoom;
  const w = face.naturalWidth * scale, h = face.naturalHeight * scale;
  ctx.save(); ctx.beginPath(); ctx.ellipse(f.x * side, f.y * side, f.rx * side, f.ry * side, 0, 0, Math.PI * 2); ctx.clip();
  ctx.drawImage(face, f.x * side - w / 2 + p.x * (w - width) / 2, f.y * side - h / 2 + p.y * (h - height) / 2, w, h);
  ctx.restore();
}