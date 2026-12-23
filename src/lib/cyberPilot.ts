import suitArt from "@/assets/cockpit/dtt-cyber-helmet.webp.asset.json";
import { neonOf } from "@/lib/shipBuild";

/** Close-up shiny-black helmet whose face opening is transparent, so the pilot's face sits behind the rim. */
export const SUIT_ART = suitArt.url;
const SIDE = 512;
let suitImage: Promise<HTMLImageElement> | undefined;
export function loadSuitImage(): Promise<HTMLImageElement> {
  return suitImage ??= loadPilotImage(SUIT_ART).catch(error => { suitImage = undefined; throw error; });
}
/** A little larger than the cut-out in the artwork, so the helmet rim always overlaps the face. */
export const FACE_OPENING = { x: 0.5, y: 0.4, rx: 0.19, ry: 0.225 } as const;
export type FacePlacement = { zoom: number; x: number; y: number };
/** A selfie shows head and shoulders; this starting zoom fills the helmet with the face itself. */
export const DEFAULT_FACE: FacePlacement = { zoom: 1.6, x: 0, y: 0 };
export function boundedFace(value: FacePlacement): FacePlacement {
  const bound = (n: number, low: number, high: number, fallback: number) => Number.isFinite(n) ? Math.max(low, Math.min(high, n)) : fallback;
  return { zoom: bound(value.zoom, 1, 3, DEFAULT_FACE.zoom), x: bound(value.x, -1, 1, 0), y: bound(value.y, -1, 1, 0) };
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
let tinted: { suit: HTMLImageElement; color: string; layer: HTMLCanvasElement } | undefined;
/** The helmet with its circuits in the chosen neon, recoloured once per color so the visor can animate smoothly. */
export function tintedSuit(suit: HTMLImageElement, color: string): HTMLCanvasElement {
  const hex = neonOf(color);
  if (tinted?.suit === suit && tinted.color === hex) return tinted.layer;
  const layer = document.createElement("canvas"); layer.width = layer.height = SIDE;
  const ctx = layer.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("unreadable");
  ctx.drawImage(suit, 0, 0, SIDE, SIDE);
  const pixels = ctx.getImageData(0, 0, SIDE, SIDE); tintSuitPixels(pixels.data, hex); ctx.putImageData(pixels, 0, 0);
  tinted = { suit, color: hex, layer };
  return layer;
}
const glowOf = (color: string, alpha: number) => { const hex = neonOf(color); return `rgba(${[1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16)).join(",")},${alpha})`; };
/**
 * Fixed-size device-only portrait: no face detector, upload or AI calls.
 * Order matters: face first, helmet shadow and neon rim light on the face, the sliding visor, then the helmet over all of it.
 * `visor` runs from 0 (open, face showing) to 1 (closed black visor with the scan ring).
 */
export function drawCyberPilot(canvas: HTMLCanvasElement, helmet: CanvasImageSource, face: HTMLImageElement | null, color: string, placement: FacePlacement, visor = 0): void {
  canvas.width = canvas.height = SIDE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("unreadable");
  const f = FACE_OPENING, cx = f.x * SIDE, cy = f.y * SIDE, rx = f.rx * SIDE, ry = f.ry * SIDE;
  const left = cx - rx, top = cy - ry, width = rx * 2, height = ry * 2, shut = Math.max(0, Math.min(1, Number.isFinite(visor) ? visor : 0));
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, SIDE, SIDE);
  ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = "#07070a"; ctx.fillRect(left, top, width, height);
  if (face) {
    const p = boundedFace(placement), scale = Math.max(width / face.naturalWidth, height / face.naturalHeight) * p.zoom;
    const w = face.naturalWidth * scale, h = face.naturalHeight * scale;
    ctx.drawImage(face, cx - w / 2 + p.x * (w - width) / 2, cy - h / 2 + p.y * (h - height) / 2, w, h);
  }
  // The face sits inside the helmet: darker toward the rim, shaded under the brow, lit at the edges by the suit's neon.
  ctx.save(); ctx.translate(cx, cy); ctx.scale(rx / ry, 1);
  const recess = ctx.createRadialGradient(0, 0, ry * 0.5, 0, 0, ry * 1.02);
  recess.addColorStop(0, "rgba(0,0,0,0)"); recess.addColorStop(0.7, "rgba(0,0,0,0.38)"); recess.addColorStop(1, "rgba(0,0,0,0.9)");
  ctx.fillStyle = recess; ctx.fillRect(-ry * 1.2, -ry * 1.2, ry * 2.4, ry * 2.4);
  ctx.globalCompositeOperation = "screen";
  const rim = ctx.createRadialGradient(0, 0, ry * 0.62, 0, 0, ry);
  rim.addColorStop(0, glowOf(color, 0)); rim.addColorStop(1, glowOf(color, 0.4));
  ctx.fillStyle = rim; ctx.fillRect(-ry * 1.2, -ry * 1.2, ry * 2.4, ry * 2.4);
  ctx.restore();
  const brow = ctx.createLinearGradient(0, top, 0, top + height * 0.34);
  brow.addColorStop(0, "rgba(0,0,0,0.62)"); brow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = brow; ctx.fillRect(left, top, width, height * 0.34);
  if (shut > 0) {
    const edge = top + (height + 26) * shut - 26, bulge = 26;
    ctx.beginPath(); ctx.moveTo(left, top - 4); ctx.lineTo(left + width, top - 4); ctx.lineTo(left + width, edge); ctx.quadraticCurveTo(cx, edge + bulge, left, edge); ctx.closePath();
    const glass = ctx.createLinearGradient(0, top, 0, top + height);
    glass.addColorStop(0, "#1a1c22"); glass.addColorStop(0.45, "#050506"); glass.addColorStop(1, "#101216");
    ctx.fillStyle = glass; ctx.fill();
    ctx.save(); ctx.clip();
    const shine = ctx.createLinearGradient(left, top, left + width, top + height * 0.7);
    shine.addColorStop(0.18, "rgba(255,255,255,0)"); shine.addColorStop(0.3, "rgba(255,255,255,0.26)"); shine.addColorStop(0.4, "rgba(255,255,255,0.04)"); shine.addColorStop(0.55, "rgba(255,255,255,0)");
    ctx.fillStyle = shine; ctx.fillRect(left, top, width, height);
    ctx.restore();
    ctx.strokeStyle = neonOf(color); ctx.shadowColor = neonOf(color); ctx.shadowBlur = 14; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(left, edge); ctx.quadraticCurveTo(cx, edge + bulge, left + width, edge); ctx.stroke();
    if (shut > 0.6) {
      // The scan ring from the reference: it appears once the visor is nearly shut.
      ctx.globalAlpha = (shut - 0.6) / 0.4; ctx.shadowBlur = 10;
      [[20, 2.5, []], [33, 1.5, [10, 6]], [46, 2, [34, 12]]].forEach(([radius, line, dash]) => {
        ctx.lineWidth = line as number; ctx.setLineDash(dash as number[]);
        ctx.beginPath(); ctx.arc(cx, cy + ry * 0.12, radius as number, 0, Math.PI * 2); ctx.stroke();
      });
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    ctx.shadowBlur = 0;
  }
  ctx.restore();
  ctx.drawImage(helmet, 0, 0, SIDE, SIDE);
}
