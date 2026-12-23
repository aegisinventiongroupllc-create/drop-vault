import suitArt from "@/assets/cockpit/dtt-cyber-helmet.webp.asset.json";
import fullArt from "@/assets/cockpit/dtt-cyber-suit-full.webp.asset.json";
import womenArt from "@/assets/cockpit/dtt-cyber-suit-women.webp.asset.json";
import type { Cutout, FaceBox } from "@/lib/pilotCutout";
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
  return { zoom: bound(value.zoom, 1, 5, DEFAULT_FACE.zoom), x: bound(value.x, -1, 1, 0), y: bound(value.y, -1, 1, 0) };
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
const tinted = new Map<HTMLImageElement, { color: string; layer: HTMLCanvasElement }>();
/** The armor with its circuits in the chosen neon, recoloured once per color so the visor can animate smoothly. */
export function tintedSuit(suit: HTMLImageElement, color: string, width = SIDE, height = SIDE): HTMLCanvasElement {
  const hex = neonOf(color), kept = tinted.get(suit);
  if (kept?.color === hex) return kept.layer;
  const layer = kept?.layer ?? document.createElement("canvas"); layer.width = width; layer.height = height;
  const ctx = layer.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("unreadable");
  ctx.drawImage(suit, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height); tintSuitPixels(pixels.data, hex); ctx.putImageData(pixels, 0, 0);
  tinted.set(suit, { color: hex, layer });
  return layer;
}
/** A still photo or a live camera frame. */
export type PilotSource = HTMLImageElement | HTMLCanvasElement;
const sourceSize = (source: PilotSource): [number, number] => "naturalWidth" in source ? [source.naturalWidth, source.naturalHeight] : [source.width, source.height];
/**
 * Places a found face in the helmet opening by itself, so nobody has to nudge it: the face fills most of the opening and sits in its middle.
 * `size` is the pilot's own closer-or-further choice.
 */
export function facePlacement(width: number, height: number, face: FaceBox, size = 1): FacePlacement {
  const open = { w: FACE_OPENING.rx * 2 * SIDE, h: FACE_OPENING.ry * 2 * SIDE }, base = Math.max(open.w / width, open.h / height);
  const zoom = boundedFace({ zoom: open.w * 0.8 / face.w / base * size, x: 0, y: 0 }).zoom, scale = base * zoom, w = width * scale, h = height * scale;
  const slide = (drawn: number, opening: number, centre: number) => drawn - opening < 1 ? 0 : (drawn / 2 - centre * scale) / ((drawn - opening) / 2);
  return boundedFace({ zoom, x: slide(w, open.w, face.x + face.w / 2), y: slide(h, open.h, face.y + face.h * 0.5) });
}
const glowOf = (color: string, alpha: number) => { const hex = neonOf(color); return `rgba(${[1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16)).join(",")},${alpha})`; };
/** Share of the way from `from` to `to`, held between 0 and 1. */
const span = (value: number, from: number, to: number) => Math.max(0, Math.min(1, (value - from) / (to - from)));
const ease = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
/** Rises from 0 at `from` to 1 at the midpoint and back to 0 at `to`. */
const bell = (value: number, from: number, to: number) => Math.sin(Math.PI * span(value, from, to));
/**
 * Fixed-size device-only portrait: no face detector, upload or AI calls.
 * Order matters: face first, helmet shadow and neon rim light on the face, the sliding visor, then the helmet over all of it.
 * `visor` runs from 0 (open, face showing) to 1 (closed black faceplate with the scan rings); the stages in between are the closing animation.
 */
export function drawCyberPilot(canvas: HTMLCanvasElement, helmet: CanvasImageSource, face: PilotSource | null, color: string, placement: FacePlacement, visor = 0): void {
  // Resizing clears and reallocates the canvas, so only do it once; every later frame just repaints.
  if (canvas.width !== SIDE || canvas.height !== SIDE) canvas.width = canvas.height = SIDE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("unreadable");
  const f = FACE_OPENING, cx = f.x * SIDE, cy = f.y * SIDE, rx = f.rx * SIDE, ry = f.ry * SIDE;
  const left = cx - rx, top = cy - ry, width = rx * 2, height = ry * 2, shut = Math.max(0, Math.min(1, Number.isFinite(visor) ? visor : 0));
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, SIDE, SIDE);
  ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = "#07070a"; ctx.fillRect(left, top, width, height);
  if (face) {
    const [nw, nh] = sourceSize(face), p = boundedFace(placement), scale = Math.max(width / nw, height / nh) * p.zoom;
    const w = nw * scale, h = nh * scale;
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
    // Staged like the reference: a light sweep across the eyes, a brow plate coming down and a jaw plate coming up, a flash where they meet, then the scan rings spin in.
    const neon = neonOf(color), seam = top + height * 0.6, bulge = 18;
    const sweep = bell(shut, 0, 0.3);
    if (sweep > 0) {
      const y = top + height * 0.42, flare = ctx.createLinearGradient(left, 0, left + width, 0);
      flare.addColorStop(0, "rgba(255,255,255,0)"); flare.addColorStop(0.5, `rgba(255,255,255,${0.85 * sweep})`); flare.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = glowOf(color, 0.3 * sweep); ctx.fillRect(left, y - 12, width, 24);
      ctx.fillStyle = flare; ctx.fillRect(left, y - 2, width, 4);
    }
    const plates = ease(span(shut, 0.1, 0.7)), upper = top - bulge + (seam - top + bulge) * plates, lower = top + height + bulge - (top + height + bulge - seam) * plates;
    if (plates > 0) {
      const glass = ctx.createLinearGradient(0, top, 0, top + height);
      glass.addColorStop(0, "#1a1c22"); glass.addColorStop(0.45, "#050506"); glass.addColorStop(1, "#101216");
      const brow = () => { ctx.beginPath(); ctx.moveTo(left, top - 4); ctx.lineTo(left + width, top - 4); ctx.lineTo(left + width, upper - bulge); ctx.quadraticCurveTo(cx, upper + bulge, left, upper - bulge); ctx.closePath(); };
      const jaw = () => { ctx.beginPath(); ctx.moveTo(left, top + height + 4); ctx.lineTo(left + width, top + height + 4); ctx.lineTo(left + width, lower - bulge); ctx.quadraticCurveTo(cx, lower + bulge, left, lower - bulge); ctx.closePath(); };
      ctx.fillStyle = glass; brow(); ctx.fill(); jaw(); ctx.fill();
      ctx.save(); brow(); ctx.clip();
      const shine = ctx.createLinearGradient(left, top, left + width, top + height * 0.7);
      shine.addColorStop(0.18, "rgba(255,255,255,0)"); shine.addColorStop(0.3, "rgba(255,255,255,0.26)"); shine.addColorStop(0.4, "rgba(255,255,255,0.04)"); shine.addColorStop(0.55, "rgba(255,255,255,0)");
      ctx.fillStyle = shine; ctx.fillRect(left, top, width, height);
      ctx.restore();
      // Glow is two strokes rather than a blur, which keeps every frame cheap on phones.
      const lit = 0.55 + 0.45 * bell(shut, 0.55, 0.95), edge = (y: number) => { ctx.beginPath(); ctx.moveTo(left, y - bulge); ctx.quadraticCurveTo(cx, y + bulge, left + width, y - bulge); };
      for (const y of plates < 1 ? [upper, lower] : [seam]) {
        ctx.strokeStyle = glowOf(color, 0.3 * lit); ctx.lineWidth = 9; edge(y); ctx.stroke();
        ctx.strokeStyle = glowOf(color, lit); ctx.lineWidth = 2.5; edge(y); ctx.stroke();
      }
      const flash = bell(shut, 0.62, 0.86);
      if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${0.5 * flash})`; ctx.fillRect(left, seam - bulge * 0.5 - 3, width, 6); }
    }
    const scan = ease(span(shut, 0.66, 1));
    if (scan > 0) {
      // The scan rings from the reference: they grow and turn into place once the plates have met.
      ctx.save(); ctx.translate(cx, cy + ry * 0.12); ctx.scale(0.55 + 0.45 * scan, 0.55 + 0.45 * scan); ctx.globalAlpha = scan;
      const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, 52);
      fill.addColorStop(0, glowOf(color, 0.14)); fill.addColorStop(1, glowOf(color, 0));
      ctx.fillStyle = fill; ctx.fillRect(-52, -52, 104, 104);
      ctx.strokeStyle = neon;
      ([[20, 2.5, [], 0], [33, 1.5, [10, 6], 1], [46, 2, [34, 12], -1]] as const).forEach(([radius, line, dash, turn]) => {
        ctx.save(); ctx.rotate(turn * (1 - scan) * Math.PI * 1.5);
        ctx.lineWidth = line; ctx.setLineDash([...dash]);
        ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      });
      ctx.setLineDash([]); ctx.restore();
    }
  }
  ctx.restore();
  ctx.drawImage(helmet, 0, 0, SIDE, SIDE);
  // The circuits surge as the plates lock, then settle back to their normal glow.
  const surge = bell(shut, 0.6, 1);
  if (surge > 0.01) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.45 * surge; ctx.drawImage(helmet, 0, 0, SIDE, SIDE); ctx.restore(); }
}

/**
 * Helmet-off look: the whole armored pilot holding the helmet, with the pilot's own head set into the collar.
 * The armor picture is drawn `top` pixels down, leaving room above the collar for the head and hair. Both body shapes share one layout:
 * `collar` is the neck opening, `chin` how far above its middle the chin rests, `faceWidth` the face's share of the picture's width.
 */
export const FULL_SUIT = { width: 512, height: 823, top: 60, suitHeight: 763, collar: { x: 0.4995, y: 0.2215, rx: 0.062, ry: 0.019 }, chin: 0.012, faceWidth: 0.128 } as const;
export const SUIT_BODIES = ["men", "women"] as const;
export type SuitBody = (typeof SUIT_BODIES)[number];
const BODY_ART: Record<SuitBody, string> = { men: fullArt.url, women: womenArt.url };
const fullImages: Partial<Record<SuitBody, Promise<HTMLImageElement>>> = {};
export function loadFullSuitImage(body: SuitBody = "men"): Promise<HTMLImageElement> {
  return fullImages[body] ??= loadPilotImage(BODY_ART[body]).catch(error => { delete fullImages[body]; throw error; });
}
const BODY_KEY = "dtt-galaxy-suit-body";
export function savedSuitBody(): SuitBody { try { return window.localStorage.getItem(BODY_KEY) === "women" ? "women" : "men"; } catch { return "men"; } }
export function saveSuitBody(body: SuitBody): void { try { window.localStorage.setItem(BODY_KEY, body); } catch { /* lasts for this visit */ } }
/** Head size is the one thing a pilot may adjust; where the head sits is worked out from the face. */
export const HEAD_SIZE = { min: 0.8, max: 1.35 } as const;
export const boundedSize = (size: number) => Number.isFinite(size) ? Math.max(HEAD_SIZE.min, Math.min(HEAD_SIZE.max, size)) : 1;
/** How the photo is scaled and moved so the chin rests in the collar and the head matches the body. */
export function headTransform(face: FaceBox, size = 1): { scale: number; x: number; y: number } {
  const { width: W, height: H, collar } = FULL_SUIT, scale = W * FULL_SUIT.faceWidth * boundedSize(size) / face.w;
  return { scale, x: W * collar.x - (face.x + face.w / 2) * scale, y: H * (collar.y - FULL_SUIT.chin) - (face.y + face.h) * scale };
}
/**
 * Order matters: armor, then the head and neck clipped to the collar opening so the neck goes down into the suit,
 * then the hair over everything, so long hair falls in front of the shoulders.
 */
export function drawFullPilot(canvas: HTMLCanvasElement, suit: CanvasImageSource, cutout: Cutout | null, color: string, size = 1): void {
  const { width: W, height: H, collar } = FULL_SUIT;
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("unreadable");
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  const aura = ctx.createRadialGradient(W / 2, H * 0.3, 10, W / 2, H * 0.3, H * 0.55);
  aura.addColorStop(0, glowOf(color, 0.2)); aura.addColorStop(1, glowOf(color, 0));
  ctx.fillStyle = aura; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(suit, 0, FULL_SUIT.top, W, FULL_SUIT.suitHeight);
  if (!cutout) return;
  const t = headTransform(cutout.face, size), cx = W * collar.x, cy = H * collar.y, rx = W * collar.rx, ry = H * collar.ry;
  const w = cutout.width * t.scale, h = cutout.height * t.scale;
  ctx.save();
  // The head above the jaw, a neck-wide strip down to the collar line, and the front half of the opening: shoulders and clothes in the photo never show beside the collar.
  const jaw = cy - cutout.face.h * t.scale * 0.22, neck = rx * 1.3;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, jaw); ctx.lineTo(cx + neck, jaw); ctx.lineTo(cx + neck, cy); ctx.lineTo(cx + rx, cy);
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI, false); ctx.lineTo(cx - neck, cy); ctx.lineTo(cx - neck, jaw); ctx.lineTo(0, jaw); ctx.closePath(); ctx.clip();
  ctx.drawImage(cutout.person, t.x, t.y, w, h);
  // The neck darkens as it goes down into the collar.
  const depth = ctx.createLinearGradient(0, cy - ry * 1.4, 0, cy + ry);
  depth.addColorStop(0, "rgba(0,0,0,0)"); depth.addColorStop(1, "rgba(0,0,0,0.7)");
  ctx.globalCompositeOperation = "source-atop"; ctx.fillStyle = depth; ctx.fillRect(cx - rx, cy - ry * 1.4, rx * 2, ry * 2.4);
  ctx.restore();
  if (cutout.hair) ctx.drawImage(cutout.hair, t.x, t.y, w, h);
}
/** The round badge shows head and shoulders of the full-suit picture, so the face stays readable at badge size. */
export function fullPilotBadge(canvas: HTMLCanvasElement): string {
  const badge = document.createElement("canvas"); badge.width = badge.height = SIDE;
  const ctx = badge.getContext("2d");
  if (!ctx) throw new Error("unreadable");
  const side = FULL_SUIT.width * 0.62;
  ctx.drawImage(canvas, (FULL_SUIT.width - side) / 2, 0, side, side, 0, 0, SIDE, SIDE);
  return badge.toDataURL("image/jpeg", 0.88);
}
