import suitArt from "@/assets/cockpit/dtt-cyber-helmet-real.webp.asset.json";
import fullArt from "@/assets/cockpit/dtt-cyber-suit-men-real.webp.asset.json";
import womenArt from "@/assets/cockpit/dtt-cyber-suit-women-real.webp.asset.json";
import type { Cutout, FaceBox } from "@/lib/pilotCutout";
import { neonOf } from "@/lib/shipBuild";

/** Close-up photographed-looking carbon helmet whose padded face opening is transparent, so the pilot's face sits behind the padding. */
export const SUIT_ART = suitArt.url;
const SIDE = 512;
/** Every pilot picture is drawn at this many pixels per layout unit, so a face stays sharp on a phone screen. All measurements below are in layout units. */
export const PILOT_SCALE = 2;
const K = PILOT_SCALE;
let suitImage: Promise<HTMLImageElement> | undefined;
export function loadSuitImage(): Promise<HTMLImageElement> {
  return suitImage ??= loadPilotImage(SUIT_ART).catch(error => { suitImage = undefined; throw error; });
}
/** A little larger than the cut-out in the artwork, so the helmet rim always overlaps the face. */
export const FACE_OPENING = { x: 0.5, y: 0.4, rx: 0.19, ry: 0.225 } as const;
/** The face's share of the opening's width: snug enough that the leather cheek pads hug the cheeks with no floating side gaps. */
export const FACE_FILL = 0.86;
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
/** The armor's neon veins alone and their soft bloom, kept beside each tinted armor so the lights can pulse without recolouring anything. */
const suitLights = new WeakMap<object, { veins: HTMLCanvasElement; bloom: HTMLCanvasElement }>();
/** How bright the veins are when the pilot stands still. */
export const VEIN_REST = 0.6;
/** Lays the veins' light over armor already drawn in the same place. `level` runs from 0 (dim) to 1 (brightest). */
function lightVeins(ctx: CanvasRenderingContext2D, suit: CanvasImageSource, x: number, y: number, w: number, h: number, level: number): void {
  const lights = suitLights.get(suit as object); if (!lights) return;
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.3 + 0.4 * level; ctx.drawImage(lights.bloom, x, y, w, h);
  ctx.globalAlpha = 0.25 + 0.75 * level; ctx.drawImage(lights.veins, x, y, w, h);
  ctx.globalAlpha = 0.35 * level; ctx.drawImage(lights.bloom, x, y, w, h);
  ctx.restore();
}
/** The armor with its circuits in the chosen neon, recoloured once per color so the visor can animate smoothly. */
export function tintedSuit(suit: HTMLImageElement, color: string, width = SIDE * K, height = SIDE * K): HTMLCanvasElement {
  const hex = neonOf(color), kept = tinted.get(suit);
  if (kept?.color === hex) return kept.layer;
  const layer = kept?.layer ?? document.createElement("canvas"); layer.width = width; layer.height = height;
  const ctx = layer.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("unreadable");
  ctx.drawImage(suit, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height), data = pixels.data, lit = new Uint8ClampedArray(data.length / 4);
  for (let i = 0; i < lit.length; i++) lit[i] = Math.max(0, Math.min(1, (Math.min(data[i * 4 + 1], data[i * 4 + 2]) - data[i * 4] - 12) / 65)) * data[i * 4 + 3];
  tintSuitPixels(data, hex); ctx.putImageData(pixels, 0, 0);
  // The veins on their own, then blurred by shrinking and growing them, which every phone browser can do.
  const lights = suitLights.get(layer), veins = lights?.veins ?? document.createElement("canvas"), bloom = lights?.bloom ?? document.createElement("canvas"), small = document.createElement("canvas");
  veins.width = bloom.width = width; veins.height = bloom.height = height; small.width = Math.ceil(width / 8); small.height = Math.ceil(height / 8);
  const v = veins.getContext("2d"), b = bloom.getContext("2d"), sm = small.getContext("2d");
  if (v && b && sm) {
    for (let i = 0; i < lit.length; i++) data[i * 4 + 3] = lit[i];
    v.putImageData(pixels, 0, 0);
    sm.drawImage(veins, 0, 0, small.width, small.height);
    b.imageSmoothingEnabled = true; b.imageSmoothingQuality = "high";
    for (let pass = 0; pass < 2; pass++) b.drawImage(small, 0, 0, width, height);
    suitLights.set(layer, { veins, bloom });
  }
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
  const zoom = boundedFace({ zoom: open.w * FACE_FILL / face.w / base * size, x: 0, y: 0 }).zoom, scale = base * zoom, w = width * scale, h = height * scale;
  const slide = (drawn: number, opening: number, centre: number) => drawn - opening < 1 ? 0 : (drawn / 2 - centre * scale) / ((drawn - opening) / 2);
  return boundedFace({ zoom, x: slide(w, open.w, face.x + face.w / 2), y: slide(h, open.h, face.y + face.h * 0.44) });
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
export function drawCyberPilot(canvas: HTMLCanvasElement, helmet: CanvasImageSource, face: PilotSource | null, color: string, placement: FacePlacement, visor = 0, seconds?: number): void {
  // Resizing clears and reallocates the canvas, so only do it once; every later frame just repaints.
  if (canvas.width !== SIDE * K || canvas.height !== SIDE * K) canvas.width = canvas.height = SIDE * K;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("unreadable");
  ctx.setTransform(K, 0, 0, K, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  const f = FACE_OPENING, cx = f.x * SIDE, cy = f.y * SIDE, rx = f.rx * SIDE, ry = f.ry * SIDE;
  const m = pilotMotion(seconds), left = cx - rx, top = cy - ry, width = rx * 2, height = ry * 2, shut = Math.max(0, Math.min(1, Number.isFinite(visor) ? visor : 0));
  const level = m.moving ? m.pulse : VEIN_REST;
  paintPinkGalaxy(ctx, SIDE, SIDE, m.moving ? m.phase : null);
  ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = "#06070a"; ctx.fillRect(left, top, width, height);
  if (face) {
    const [nw, nh] = sourceSize(face), p = boundedFace(placement), scale = Math.max(width / nw, height / nh) * p.zoom;
    const w = nw * scale, h = nh * scale, dx = cx - w / 2 + p.x * (w - width) / 2, dy = cy - h / 2 + p.y * (h - height) / 2 + m.breath * 1.2;
    // Relight the face on its own surface to match the dark gunmetal helmet before laying it inside the padding.
    const gain = exposureFor(faceTone(face, { x: Math.max(0, (left - dx) / scale), y: Math.max(0, (top - dy) / scale), w: Math.min(nw, width / scale), h: Math.min(nh, height / scale) })) * 0.88;
    const skin = layer("helmetFace", SIDE, SIDE);
    relit(skin, face, { x: dx, y: dy, w, h }, cx, cy, width * 0.78, height * 0.82, gain, color, level, false);
    ctx.drawImage(skin.canvas, 0, 0, SIDE, SIDE);
  }
  // Cast a contoured 3D shadow from the helmet's own leather cheek pads and overhanging brow directly onto the face.
  ctx.save();
  ctx.shadowColor = "rgba(2,4,10,0.9)"; ctx.shadowBlur = 26; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 10;
  ctx.drawImage(helmet, 0, 0, SIDE, SIDE);
  ctx.shadowColor = "rgba(0,0,0,0.95)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  ctx.drawImage(helmet, 0, 0, SIDE, SIDE);
  ctx.restore();
  // Subtle depth roll-off inside the cavity plus directional neon bounce from the lower jaw/cheek vents (never a flat halo ring).
  ctx.save(); ctx.translate(cx, cy); ctx.scale(rx / ry, 1);
  const recess = ctx.createRadialGradient(0, -ry * 0.04, ry * 0.42, 0, 0, ry * 0.92);
  recess.addColorStop(0, "rgba(0,0,0,0)"); recess.addColorStop(0.64, "rgba(2,4,10,0.34)"); recess.addColorStop(1, "rgba(0,0,0,0.88)");
  ctx.fillStyle = recess; ctx.fillRect(-ry * 1.2, -ry * 1.2, ry * 2.4, ry * 2.4);
  ctx.restore();
  const brow = ctx.createLinearGradient(0, top + height * 0.04, 0, top + height * 0.4);
  brow.addColorStop(0, "rgba(2,4,10,0.74)"); brow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = brow; ctx.fillRect(left, top, width, height * 0.4);
  // Chin-guard shadow so the lower neck settles smoothly into the dark collar cavity.
  const chinShadow = ctx.createLinearGradient(0, top + height * 0.72, 0, top + height);
  chinShadow.addColorStop(0, "rgba(0,0,0,0)"); chinShadow.addColorStop(1, "rgba(2,4,10,0.82)");
  ctx.fillStyle = chinShadow; ctx.fillRect(left, top + height * 0.72, width, height * 0.28);
  // Moody ambient neon spill from the nearby helmet veins onto the skin midtones.
  ctx.save(); ctx.globalCompositeOperation = "soft-light";
  const spill = ctx.createRadialGradient(cx, cy + ry * 0.15, width * 0.12, cx, cy + ry * 0.15, width * 0.72);
  spill.addColorStop(0, glowOf(color, 0.08 + 0.05 * level)); spill.addColorStop(1, glowOf(color, 0.26 + 0.1 * level));
  ctx.fillStyle = spill; ctx.fillRect(left, top, width, height);
  ctx.restore();
  // Directional neon bounce from the cheek and chin vents, breathing with the helmet's veins.
  ctx.save(); ctx.globalCompositeOperation = "screen";
  const jawBounce = ctx.createRadialGradient(cx, top + height * 0.94, width * 0.08, cx, top + height * 0.94, width * 0.56);
  jawBounce.addColorStop(0, glowOf(color, 0.13 + 0.06 * level)); jawBounce.addColorStop(0.5, glowOf(color, 0.03 + 0.03 * level)); jawBounce.addColorStop(1, glowOf(color, 0));
  ctx.fillStyle = jawBounce; ctx.fillRect(left, top, width, height);
  // Subtle curved optical glass sheen at the upper visor rim so the face and helmet share one photographic lens.
  const sheen = ctx.createLinearGradient(left + width * 0.14, top + height * 0.06, left + width * 0.62, top + height * 0.42);
  sheen.addColorStop(0, "rgba(215,232,255,0.13)"); sheen.addColorStop(0.35, "rgba(215,232,255,0.04)"); sheen.addColorStop(0.7, "rgba(215,232,255,0)");
  ctx.fillStyle = sheen; ctx.fillRect(left, top, width, height * 0.46);
  ctx.restore();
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
  lightVeins(ctx, helmet, 0, 0, SIDE, SIDE, level);
  // The circuits surge as the plates lock, then settle back to their normal glow.
  const surge = bell(shut, 0.6, 1);
  if (surge > 0.01) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.45 * surge; ctx.drawImage(helmet, 0, 0, SIDE, SIDE); ctx.restore(); }
}

/**
 * Helmet-off look: the whole armored pilot holding the helmet, with the pilot's own head standing inside the suit's tall neck ring.
 * The armor picture is drawn `top` units down. `neck` is how much neck shows between the chin and the ring's front lip, as a share of the face's height.
 * `loop` is the length in seconds of the idle movement; every movement repeats inside it, so a recording of one loop plays seamlessly.
 */
export const FULL_SUIT = { width: 512, height: 823, top: 60, suitHeight: 763, neck: 0.08, loop: 4 } as const;
export const SUIT_BODIES = ["men", "women"] as const;
export type SuitBody = (typeof SUIT_BODIES)[number];
/**
 * Where each armor's neck ring opens, as shares of the picture: the front lip is a U, `wide` across at `top` and `narrow` across at `bottom`.
 * The head stands behind that lip, so the suit itself covers the join; `faceWidth` sizes the face against that armor's shoulders.
 */
export const SUIT_FIT: Record<SuitBody, { x: number; top: number; bottom: number; wide: number; narrow: number; faceWidth: number }> = {
  men: { x: 0.5, top: 0.2196, bottom: 0.2508, wide: 0.086, narrow: 0.032, faceWidth: 0.164 },
  women: { x: 0.503, top: 0.1866, bottom: 0.2196, wide: 0.088, narrow: 0.048, faceWidth: 0.155 },
};
const BODY_ART: Record<SuitBody, string> = { men: fullArt.url, women: womenArt.url };
const fullImages: Partial<Record<SuitBody, Promise<HTMLImageElement>>> = {};
export function loadFullSuitImage(body: SuitBody = "men"): Promise<HTMLImageElement> {
  return fullImages[body] ??= loadPilotImage(BODY_ART[body]).catch(error => { delete fullImages[body]; throw error; });
}
const BODY_KEY = "dtt-galaxy-suit-body";
export function savedSuitBody(): SuitBody { try { return window.localStorage.getItem(BODY_KEY) === "women" ? "women" : "men"; } catch { return "men"; } }
export function saveSuitBody(body: SuitBody): void { try { window.localStorage.setItem(BODY_KEY, body); } catch { /* lasts for this visit */ } }
/** Head size is the one thing a pilot may adjust; where the head sits is worked out from the face. */
export const HEAD_SIZE = { min: 0.85, max: 1.35 } as const;
export const boundedSize = (size: number) => Number.isFinite(size) ? Math.max(HEAD_SIZE.min, Math.min(HEAD_SIZE.max, size)) : 1;
/** How the photo is scaled and moved so the chin stands just above the ring's front lip and the head matches the body. */
export function headTransform(face: FaceBox, size = 1, body: SuitBody = "men"): { scale: number; x: number; y: number } {
  const { width: W, height: H } = FULL_SUIT, fit = SUIT_FIT[body], scale = W * fit.faceWidth * boundedSize(size) / face.w;
  return { scale, x: W * fit.x - (face.x + face.w / 2) * scale, y: H * fit.bottom - face.h * scale * FULL_SUIT.neck - (face.y + face.h) * scale };
}
/** Where the idle movement is at a moment: each value swings between -1 and 1 (pulse and phase between 0 and 1; the pulse is one slow swell per loop). Without a time the pilot stands still. */
export type PilotMotion = { moving: boolean; breath: number; sway: number; tilt: number; pulse: number; phase: number };
const STILL: PilotMotion = { moving: false, breath: 0, sway: 0, tilt: 0, pulse: 0, phase: 0 };
export function pilotMotion(seconds?: number): PilotMotion {
  if (seconds === undefined || !Number.isFinite(seconds)) return STILL;
  const phase = ((seconds % FULL_SUIT.loop) + FULL_SUIT.loop) % FULL_SUIT.loop / FULL_SUIT.loop, turn = phase * Math.PI * 2;
  return { moving: true, breath: Math.sin(turn), sway: Math.sin(turn + 1.1), tilt: Math.sin(turn + 2.3) * 0.8 + Math.sin(turn * 2) * 0.2, pulse: 0.5 - 0.5 * Math.cos(turn), phase };
}
const layers: Record<string, HTMLCanvasElement> = {};
/** A cleared off-screen drawing surface, kept between frames so movement does not allocate. */
function layer(name: string, width: number, height: number): CanvasRenderingContext2D {
  const canvas = layers[name] ??= document.createElement("canvas");
  if (canvas.width !== width * K || canvas.height !== height * K) { canvas.width = width * K; canvas.height = height * K; }
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("unreadable");
  ctx.setTransform(K, 0, 0, K, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.globalCompositeOperation = "source-over"; ctx.clearRect(0, 0, width, height);
  return ctx;
}
const part = (n: number) => n - Math.floor(n);

/**
 * How the pilot's own picture is relit to belong in the armor's picture, so the head reads as photographed with the suit rather than
 * pasted on it. The armor is shot dark and cool under one light from above: the face is brought to `key` brightness (never changed by
 * more than `swing`), cooled and given the same hard contrast, shaded away from the light and toward its edges, and edged with the
 * suit's own neon. Nothing is blurred or reshaped, so the face stays sharp and the pilot's own.
 */
export const RELIGHT = { key: 0.39, swing: 0.44, desat: 0.26, cool: 0.22, warmKey: 0.14, contrast: 0.38, fall: 0.48, edge: 0.54, rim: 0.26, fresh: 1000 } as const;
const tones = new WeakMap<object, { at: number; lum: number }>();
let probe: HTMLCanvasElement | undefined;
/** Average brightness of the face in the picture, 0 to 1; read again at most once a second, since a live camera picture keeps changing. */
export function faceTone(picture: PilotSource, face: { x: number; y: number; w: number; h: number }, now = typeof performance === "undefined" ? 0 : performance.now()): number {
  const kept = tones.get(picture);
  if (kept && now - kept.at < RELIGHT.fresh) return kept.lum;
  let lum: number = RELIGHT.key;
  try {
    const small = probe ??= document.createElement("canvas"); small.width = small.height = 12;
    const ctx = small.getContext("2d", { willReadFrequently: true });
    if (ctx) {
      ctx.clearRect(0, 0, 12, 12); ctx.drawImage(picture, face.x + face.w * 0.15, face.y + face.h * 0.15, face.w * 0.7, face.h * 0.7, 0, 0, 12, 12);
      const data = ctx.getImageData(0, 0, 12, 12).data; let sum = 0, seen = 0;
      for (let i = 0; i < data.length; i += 4) { if (data[i + 3] < 128) continue; sum += (data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) / 255; seen += 1; }
      if (seen) lum = sum / seen;
    }
  } catch { /* a picture that cannot be read keeps its own brightness */ }
  tones.set(picture, { at: now, lum });
  return lum;
}
/** How much the picture is darkened (below 1) or lifted (above 1) to reach the armor's brightness. */
export const exposureFor = (lum: number): number => Math.max(1 - RELIGHT.swing, Math.min(1 + RELIGHT.swing, RELIGHT.key / Math.max(0.05, lum)));
/**
 * Draws `picture` (head or hair, already cut out) into `into` (a surface of its own, so no edge of a cut shows) relit for the armor. `box` is where the picture lands, `fx`, `fy`, `fw`, `fh` the
 * face's middle and size on the canvas. Every step only touches the picture's own rectangle and is cut back to the picture's outline at the end.
 */
function relit(into: CanvasRenderingContext2D, picture: PilotSource, box: { x: number; y: number; w: number; h: number }, fx: number, fy: number, fw: number, fh: number, gain: number, rimLight: string | null, level: number, fadeTop = true): void {
  const { x, y, w, h } = box, fill = (style: string | CanvasGradient, mode: GlobalCompositeOperation, alpha = 1) => { into.globalCompositeOperation = mode; into.globalAlpha = alpha; into.fillStyle = style; into.fillRect(x, y, w, h); };
  into.globalCompositeOperation = "source-over"; into.globalAlpha = 1; into.drawImage(picture, x, y, w, h);
  // Exposure: a bright selfie comes down into the armor's cool moody light, a dark one lifts cleanly.
  if (gain < 1) { const g = Math.round(255 * gain); fill(`rgb(${Math.max(0, g - 8)},${Math.max(0, g - 3)},${Math.min(255, g + 8)})`, "multiply"); }
  else if (gain > 1) { const g = Math.round(255 * (1 - 1 / gain)); fill(`rgb(${g},${g},${g})`, "screen"); }
  // Pull back warm indoor saturation so skin reads as real film photography beside dark gunmetal armor.
  fill("rgb(128,128,128)", "saturation", RELIGHT.desat);
  // Cinematic studio grade: sculpted contrast, cool steel ambient shadows, and a flattering warm key light on eyes and cheekbones.
  into.globalCompositeOperation = "soft-light"; into.globalAlpha = RELIGHT.contrast; into.drawImage(picture, x, y, w, h);
  fill("#5d78b0", "soft-light", RELIGHT.cool);
  if (rimLight) {
    const keyGlow = into.createRadialGradient(fx, fy - fh * 0.08, fw * 0.06, fx, fy - fh * 0.04, fw * 0.72);
    keyGlow.addColorStop(0, `rgba(255,214,196,${RELIGHT.warmKey})`); keyGlow.addColorStop(0.65, `rgba(255,198,180,${RELIGHT.warmKey * 0.35})`); keyGlow.addColorStop(1, "rgba(255,198,180,0)");
    fill(keyGlow, "soft-light", 1);
  }
  // One light from above: the brow keeps it, the jaw and neck fall away from it.
  const fall = into.createLinearGradient(0, fy - fh * 0.45, 0, fy + fh * 0.7), low = Math.round(255 * (1 - RELIGHT.fall * (rimLight ? 1 : 0.45)));
  fall.addColorStop(0, "rgb(255,255,255)"); fall.addColorStop(0.58, "rgb(228,228,236)"); fall.addColorStop(1, `rgb(${low},${low},${low + 16})`);
  fill(fall, "multiply");
  // The head is round: it darkens toward both sides, where the suit's neon then catches it. Hair lying wide over the armor keeps its own light.
  const side = into.createLinearGradient(fx - fw * 0.72, 0, fx + fw * 0.72, 0), dark = Math.round(255 * (1 - RELIGHT.edge));
  side.addColorStop(0, `rgb(${dark},${dark},${dark + 14})`); side.addColorStop(0.28, "rgb(255,255,255)"); side.addColorStop(0.72, "rgb(255,255,255)"); side.addColorStop(1, `rgb(${dark},${dark},${dark + 14})`);
  if (rimLight) fill(side, "multiply");
  if (rimLight) {
    // Only the head's own edges catch the neon; long hair lying over the armor keeps its own colour.
    const rim = into.createLinearGradient(fx - fw * 0.66, 0, fx + fw * 0.66, 0), lit = RELIGHT.rim * (0.7 + 0.3 * level);
    rim.addColorStop(0, glowOf(rimLight, lit)); rim.addColorStop(0.18, glowOf(rimLight, 0)); rim.addColorStop(0.82, glowOf(rimLight, 0)); rim.addColorStop(1, glowOf(rimLight, lit));
    fill(rim, "screen");
  }
  // Back to the picture's own outline; a picture cut off by its own top edge fades out there instead of ending in a straight line.
  into.globalCompositeOperation = "destination-in"; into.globalAlpha = 1; into.drawImage(picture, x, y, w, h);
  if (fadeTop) {
    const top = into.createLinearGradient(0, y, 0, y + h * 0.05);
    top.addColorStop(0, "rgba(0,0,0,1)"); top.addColorStop(1, "rgba(0,0,0,0)");
    into.globalCompositeOperation = "destination-out"; into.fillStyle = top; into.fillRect(x, y, w, h * 0.05);
  }
  into.globalCompositeOperation = "source-over";
}

const GALAXY_SIDE = 512;
let galaxyArt: HTMLCanvasElement | null = null;
/** DTT's pink galaxy, painted once: violet space, pink clouds along a band, a bright core and stars. The same for every pilot, whatever their colours. */
function pinkGalaxy(): HTMLCanvasElement | null {
  if (galaxyArt) return galaxyArt;
  const art = document.createElement("canvas"); art.width = art.height = GALAXY_SIDE;
  // A device that cannot paint the galaxy keeps plain dark space behind the pilot.
  let g: CanvasRenderingContext2D | null = null;
  try { g = art.getContext("2d"); } catch { g = null; }
  if (!g) return null;
  const S = GALAXY_SIDE, deep = g.createRadialGradient(S / 2, S * 0.42, 0, S / 2, S / 2, S * 0.75);
  deep.addColorStop(0, "#3a0a34"); deep.addColorStop(0.55, "#16031c"); deep.addColorStop(1, "#050108");
  g.fillStyle = deep; g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 46; i++) {
    // Clouds gather along a tilted band, brightest near the middle.
    const along = part(i * 0.618), across = (part(i * 0.377) - 0.5) * 0.34, x = S * (0.02 + 0.96 * along), y = S * (0.72 - 0.5 * along + across), r = S * (0.08 + 0.14 * part(i * 0.271));
    const near = 1 - Math.abs(along - 0.5) * 1.5, cloud = g.createRadialGradient(x, y, 0, x, y, r), hue = 318 + 26 * part(i * 0.53);
    cloud.addColorStop(0, `hsla(${hue}, 100%, ${56 + 14 * part(i * 0.19)}%, ${0.05 + 0.1 * Math.max(0, near)})`); cloud.addColorStop(1, `hsla(${hue}, 100%, 50%, 0)`);
    g.fillStyle = cloud; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const core = g.createRadialGradient(S / 2, S * 0.47, 0, S / 2, S * 0.47, S * 0.2);
  core.addColorStop(0, "rgba(255,214,240,0.5)"); core.addColorStop(0.4, "rgba(255,70,170,0.2)"); core.addColorStop(1, "rgba(255,40,150,0)");
  g.fillStyle = core; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 150; i++) {
    const x = S * part(i * 0.7548), y = S * part(i * 0.5698), big = part(i * 0.913) > 0.9;
    g.fillStyle = `rgba(255,${200 + Math.floor(55 * part(i * 0.31))},${235 + Math.floor(20 * part(i * 0.47))},${0.35 + 0.6 * part(i * 0.123)})`;
    g.beginPath(); g.arc(x, y, big ? 1.5 : 0.75, 0, Math.PI * 2); g.fill();
  }
  return (galaxyArt = art);
}
/**
 * The backdrop behind every pilot picture: the pink galaxy, drifting slowly round one small circle per loop so a recorded loop stays seamless,
 * with a few stars twinkling. `phase` null draws it still (reduced motion and saved stills).
 */
function paintPinkGalaxy(ctx: CanvasRenderingContext2D, W: number, H: number, phase: number | null): void {
  const turn = (phase ?? 0) * Math.PI * 2, side = Math.max(W, H) * 1.16, drift = side * 0.03;
  ctx.fillStyle = "#050108"; ctx.fillRect(0, 0, W, H);
  const art = pinkGalaxy(); if (!art) return;
  ctx.drawImage(art, (W - side) / 2 + Math.cos(turn) * drift, (H - side) / 2 + Math.sin(turn) * drift * 0.7, side, side);
  if (phase === null) return;
  for (let i = 0; i < 14; i++) {
    const glow = 0.5 + 0.5 * Math.sin(turn * (1 + (i % 2)) + i * 1.7);
    ctx.fillStyle = `rgba(255,225,245,${0.75 * glow})`; ctx.beginPath(); ctx.arc(W * part(i * 0.618 + 0.11), H * part(i * 0.414 + 0.07), 0.8 + glow, 0, Math.PI * 2); ctx.fill();
  }
}
/**
 * Order matters: armor, the head's shadow inside the neck ring, then the head cut to its own outline (no shoulders or clothes from the photo)
 * and kept behind the ring's front lip, so the suit itself closes over the neck, then the hair over everything, so long hair falls in front of the shoulders.
 * With `seconds` the pilot is alive: breathing, shifting weight, turning the head a little, circuits pulsing, a glint crossing the armor and sparks rising.
 */
export function drawFullPilot(canvas: HTMLCanvasElement, suit: CanvasImageSource, cutout: Cutout | null, color: string, size = 1, seconds?: number, body: SuitBody = "men", backdrop?: CanvasImageSource): void {
  const { width: W, height: H } = FULL_SUIT, fit = SUIT_FIT[body], m = pilotMotion(seconds);
  if (canvas.width !== W * K || canvas.height !== H * K) { canvas.width = W * K; canvas.height = H * K; }
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("unreadable");
  ctx.setTransform(K, 0, 0, K, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  if (backdrop) ctx.drawImage(backdrop, 0, 0, W, H);
  else paintPinkGalaxy(ctx, W, H, m.moving ? m.phase : null);
  if (m.moving) for (let i = 0; i < 16; i++) {
    // Sparks rise behind the pilot; each one's path repeats with the loop.
    const life = part(m.phase + i * 0.37), x = W * (0.1 + 0.8 * part(i * 0.618)) + Math.sin((life + i) * 6.283) * 6;
    ctx.fillStyle = glowOf(color, 0.55 * Math.sin(Math.PI * life)); ctx.beginPath(); ctx.arc(x, H * (0.96 - life * 0.8), 1 + part(i * 0.77) * 1.5, 0, Math.PI * 2); ctx.fill();
  }
  // The suit's light pools on the floor under the boots.
  const level = m.moving ? m.pulse : VEIN_REST;
  ctx.save(); ctx.translate(W / 2, H * 0.965); ctx.scale(W * 0.34, H * 0.03);
  const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  pool.addColorStop(0, glowOf(color, 0.3 + 0.3 * level)); pool.addColorStop(1, glowOf(color, 0));
  ctx.fillStyle = pool; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  ctx.save();
  // The whole pilot leans from the boots and the chest rises with each breath; the head rides on the collar.
  ctx.translate(W / 2, H * 0.97); ctx.rotate(m.sway * 0.006); ctx.scale(1, 1 + m.breath * 0.004); ctx.translate(-W / 2, -H * 0.97);
  ctx.drawImage(suit, 0, FULL_SUIT.top, W, FULL_SUIT.suitHeight);
  lightVeins(ctx, suit, 0, FULL_SUIT.top, W, FULL_SUIT.suitHeight, level);
  if (m.moving) {
    ctx.globalCompositeOperation = "lighter";
    if (m.phase < 0.5) {
      // A glint crosses the lacquer once per loop, kept to the armor's own shape.
      const glint = layer("glint", W, FULL_SUIT.suitHeight), at = -0.3 * W + m.phase / 0.5 * 1.6 * W, band = glint.createLinearGradient(at - 60, 0, at + 60, 42);
      band.addColorStop(0, "rgba(255,255,255,0)"); band.addColorStop(0.5, "rgba(255,255,255,0.3)"); band.addColorStop(1, "rgba(255,255,255,0)");
      glint.fillStyle = band; glint.fillRect(0, 0, W, FULL_SUIT.suitHeight);
      glint.globalCompositeOperation = "destination-in"; glint.drawImage(suit, 0, 0, W, FULL_SUIT.suitHeight);
      ctx.globalAlpha = 1; ctx.drawImage(glint.canvas, 0, FULL_SUIT.top, W, FULL_SUIT.suitHeight);
    }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  }
  if (cutout) {
    const t = headTransform(cutout.face, size, body), cx = W * fit.x, top = H * fit.top, lip = H * fit.bottom, wide = W * fit.wide, narrow = W * fit.narrow;
    const w = cutout.width * t.scale, h = cutout.height * t.scale, face = cutout.face;
    const fx = t.x + (face.x + face.w / 2) * t.scale, fw = face.w * t.scale, fh = face.h * t.scale, chin = t.y + (face.y + face.h) * t.scale, ear = chin - fh * 0.45, neck = fw * 0.3;
    const head = layer("head", W, H);
    head.save();
    // Hair room above the ears, the jaw narrowing to the chin, then only the neck: shoulders and shirt in the photo are left out.
    head.beginPath(); head.moveTo(fx - fw * 1.6, 0); head.lineTo(fx + fw * 1.6, 0); head.lineTo(fx + fw * 1.6, ear); head.lineTo(fx + fw * 0.68, ear);
    head.quadraticCurveTo(fx + fw * 0.62, chin - fh * 0.06, fx + neck, chin + fh * 0.03); head.lineTo(fx + neck, H); head.lineTo(fx - neck, H); head.lineTo(fx - neck, chin + fh * 0.03);
    head.quadraticCurveTo(fx - fw * 0.62, chin - fh * 0.06, fx - fw * 0.68, ear); head.lineTo(fx - fw * 1.6, ear); head.closePath(); head.clip();
    const gain = exposureFor(faceTone(cutout.person, face)), box = { x: t.x, y: t.y, w, h }, fy = chin - fh / 2;
    const skin = layer("skin", W, H); relit(skin, cutout.person, box, fx, fy, fw, fh, gain, color, level);
    head.drawImage(skin.canvas, 0, 0, W, H);
    head.globalCompositeOperation = "source-atop";
    // The jaw shades the neck below it, the ring's lip shades it further, and the suit's neon catches the jaw from below.
    const under = head.createLinearGradient(0, chin - fh * 0.04, 0, lip + 2);
    under.addColorStop(0, "rgba(0,0,0,0)"); under.addColorStop(1, "rgba(2,4,10,0.84)");
    head.fillStyle = under; head.fillRect(0, chin - fh * 0.04, W, H);
    const lit = head.createRadialGradient(fx, lip, 0, fx, lip, fw * 0.78);
    lit.addColorStop(0, glowOf(color, 0.12 + 0.07 * level)); lit.addColorStop(1, glowOf(color, 0));
    head.fillStyle = lit; head.fillRect(0, 0, W, H);
    head.restore();
    // The head's shadow falls into the ring behind and below it.
    ctx.save(); ctx.translate(cx, (top + lip) / 2); ctx.scale(wide * 1.25, (lip - top) * 1.6);
    const seat = ctx.createRadialGradient(0, 0, 0.15, 0, 0, 1);
    seat.addColorStop(0, "rgba(0,0,0,0.8)"); seat.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = seat; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
    // The head turns a little about the neck.
    ctx.translate(cx, lip); ctx.rotate(m.tilt * 0.022); ctx.translate(-cx, -lip);
    ctx.save();
    // Everything above the ring's front lip: the lip and the ring's sides stay in front of the neck and jaw.
    ctx.beginPath(); ctx.moveTo(-W, -H); ctx.lineTo(W * 2, -H); ctx.lineTo(W * 2, top); ctx.lineTo(cx + wide, top);
    ctx.bezierCurveTo(cx + wide, top + (lip - top) * 0.7, cx + narrow + (wide - narrow) * 0.5, lip, cx + narrow, lip); ctx.lineTo(cx - narrow, lip);
    ctx.bezierCurveTo(cx - narrow - (wide - narrow) * 0.5, lip, cx - wide, top + (lip - top) * 0.7, cx - wide, top); ctx.lineTo(-W, top); ctx.closePath(); ctx.clip();
    ctx.drawImage(head.canvas, 0, 0, W, H);
    ctx.restore();
    // The hair over the armor is lit the same way as the head it belongs to.
    if (cutout.hair) { const hair = layer("hair", W, H); relit(hair, cutout.hair, box, fx, fy, fw, fh, gain, null, level); ctx.drawImage(hair.canvas, 0, 0, W, H); }
  }
  ctx.restore();
}
/** The round badge shows head and shoulders of the full-suit picture, so the face stays readable at badge size. */
export function fullPilotBadge(canvas: HTMLCanvasElement): string {
  const side = FULL_SUIT.width * 0.62 * K;
  return badgeOf(canvas, (FULL_SUIT.width * K - side) / 2, FULL_SUIT.height * K * 0.03, side);
}
/** The helmet close-up at badge size. */
export const helmetBadge = (canvas: HTMLCanvasElement): string => badgeOf(canvas, 0, 0, canvas.width);
function badgeOf(canvas: HTMLCanvasElement, x: number, y: number, side: number): string {
  const badge = document.createElement("canvas"); badge.width = badge.height = SIDE;
  const ctx = badge.getContext("2d");
  if (!ctx) throw new Error("unreadable");
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, x, y, side, side, 0, 0, SIDE, SIDE);
  return badge.toDataURL("image/jpeg", 0.88);
}
