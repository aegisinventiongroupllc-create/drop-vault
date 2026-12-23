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
/** The face's share of the opening's width: wide enough that the helmet's padding rests on the cheeks. */
export const FACE_FILL = 0.88;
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
export function tintedSuit(suit: HTMLImageElement, color: string, width = SIDE, height = SIDE): HTMLCanvasElement {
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
export function drawCyberPilot(canvas: HTMLCanvasElement, helmet: CanvasImageSource, face: PilotSource | null, color: string, placement: FacePlacement, visor = 0, seconds?: number): void {
  // Resizing clears and reallocates the canvas, so only do it once; every later frame just repaints.
  if (canvas.width !== SIDE || canvas.height !== SIDE) canvas.width = canvas.height = SIDE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("unreadable");
  const f = FACE_OPENING, cx = f.x * SIDE, cy = f.y * SIDE, rx = f.rx * SIDE, ry = f.ry * SIDE;
  const m = pilotMotion(seconds), left = cx - rx, top = cy - ry, width = rx * 2, height = ry * 2, shut = Math.max(0, Math.min(1, Number.isFinite(visor) ? visor : 0));
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, SIDE, SIDE);
  ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = "#07070a"; ctx.fillRect(left, top, width, height);
  if (face) {
    const [nw, nh] = sourceSize(face), p = boundedFace(placement), scale = Math.max(width / nw, height / nh) * p.zoom;
    const w = nw * scale, h = nh * scale;
    // The pilot breathes: the face rises and settles a little inside the padding.
    ctx.drawImage(face, cx - w / 2 + p.x * (w - width) / 2, cy - h / 2 + p.y * (h - height) / 2 + m.breath * 1.2, w, h);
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
  // The helmet's padding wraps the head: a cushioned ring resting on the forehead and cheeks, thicker under the chin, so the face is held rather than floating in the opening.
  const pad = { x: cx, y: cy - ry * 0.05, rx: rx * 0.83, ry: ry * 0.84 };
  ctx.beginPath(); ctx.ellipse(cx, cy, rx * 1.05, ry * 1.05, 0, 0, Math.PI * 2); ctx.ellipse(pad.x, pad.y, pad.rx, pad.ry, 0, 0, Math.PI * 2);
  const cushion = ctx.createRadialGradient(pad.x, pad.y, pad.ry * 0.8, pad.x, pad.y, ry * 1.1);
  cushion.addColorStop(0, "#26282e"); cushion.addColorStop(0.35, "#0c0d10"); cushion.addColorStop(1, "#000");
  ctx.fillStyle = cushion; ctx.fill("evenodd");
  // Where the padding presses on the skin: a soft shadow on the face, then the suit's light along the padding's lip.
  for (const [line, ink] of [[14, "rgba(0,0,0,0.22)"], [7, "rgba(0,0,0,0.4)"], [2, glowOf(color, 0.3 + 0.35 * (m.moving ? m.pulse : VEIN_REST))]] as const) {
    ctx.strokeStyle = ink; ctx.lineWidth = line; ctx.beginPath(); ctx.ellipse(pad.x, pad.y, pad.rx, pad.ry, 0, 0, Math.PI * 2); ctx.stroke();
  }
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
  lightVeins(ctx, helmet, 0, 0, SIDE, SIDE, m.moving ? m.pulse : VEIN_REST);
  // The circuits surge as the plates lock, then settle back to their normal glow.
  const surge = bell(shut, 0.6, 1);
  if (surge > 0.01) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.45 * surge; ctx.drawImage(helmet, 0, 0, SIDE, SIDE); ctx.restore(); }
}

/**
 * Helmet-off look: the whole armored pilot holding the helmet, with the pilot's own head set into the collar.
 * The armor picture is drawn `top` pixels down, leaving room above the collar for the head and hair. Both body shapes share one layout:
 * `collar` is the neck opening, `neck` how much neck shows between the chin and the ring, as a share of the face's height (the neck then runs down
 * into the ring behind its front edge, so the head is joined to the body rather than resting on it), `faceWidth` the face's share of the picture's width, sized against the armor's shoulders.
 * `loop` is the length in seconds of the idle movement; every movement repeats inside it, so a recording of one loop plays seamlessly.
 */
export const FULL_SUIT = { width: 512, height: 823, top: 60, suitHeight: 763, collar: { x: 0.4995, y: 0.2215, rx: 0.062, ry: 0.019 }, neck: 0.14, faceWidth: 0.155, loop: 4 } as const;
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
export const HEAD_SIZE = { min: 0.8, max: 1.2 } as const;
export const boundedSize = (size: number) => Number.isFinite(size) ? Math.max(HEAD_SIZE.min, Math.min(HEAD_SIZE.max, size)) : 1;
/** How the photo is scaled and moved so the chin rests in the collar and the head matches the body. */
export function headTransform(face: FaceBox, size = 1): { scale: number; x: number; y: number } {
  const { width: W, height: H, collar } = FULL_SUIT, scale = W * FULL_SUIT.faceWidth * boundedSize(size) / face.w;
  return { scale, x: W * collar.x - (face.x + face.w / 2) * scale, y: H * collar.y - face.h * scale * FULL_SUIT.neck - (face.y + face.h) * scale };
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
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("unreadable");
  ctx.globalCompositeOperation = "source-over"; ctx.clearRect(0, 0, width, height);
  return ctx;
}
const part = (n: number) => n - Math.floor(n);
/**
 * Order matters: armor, the head's shadow on the collar, then the head cut to its own outline (no shoulders or clothes from the photo)
 * with its chin tucked inside the neck ring, then the hair over everything, so long hair falls in front of the shoulders.
 * With `seconds` the pilot is alive: breathing, shifting weight, turning the head a little, circuits pulsing, a glint crossing the lacquer and sparks rising.
 */
export function drawFullPilot(canvas: HTMLCanvasElement, suit: CanvasImageSource, cutout: Cutout | null, color: string, size = 1, seconds?: number): void {
  const { width: W, height: H, collar } = FULL_SUIT, m = pilotMotion(seconds);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("unreadable");
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  const aura = ctx.createRadialGradient(W / 2, H * 0.3, 10, W / 2, H * 0.3, H * 0.55);
  aura.addColorStop(0, glowOf(color, 0.2 + 0.08 * m.pulse)); aura.addColorStop(1, glowOf(color, 0));
  ctx.fillStyle = aura; ctx.fillRect(0, 0, W, H);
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
      ctx.globalAlpha = 1; ctx.drawImage(glint.canvas, 0, FULL_SUIT.top);
    }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  }
  if (cutout) {
    const t = headTransform(cutout.face, size), cx = W * collar.x, cy = H * collar.y, rx = W * collar.rx, ry = H * collar.ry;
    const w = cutout.width * t.scale, h = cutout.height * t.scale, face = cutout.face;
    const fx = t.x + (face.x + face.w / 2) * t.scale, fw = face.w * t.scale, fh = face.h * t.scale, chin = t.y + (face.y + face.h) * t.scale, ear = chin - fh * 0.45, neck = Math.min(fw * 0.31, rx * 0.86), floor = cy + ry + 2, seal = chin + (cy - chin) * 0.55;
    const head = layer("head", W, H);
    head.save();
    // Hair room above the ears, the jaw narrowing to the chin, then only the neck: shoulders and shirt in the photo are left out.
    head.beginPath(); head.moveTo(fx - fw * 1.6, 0); head.lineTo(fx + fw * 1.6, 0); head.lineTo(fx + fw * 1.6, ear); head.lineTo(fx + fw * 0.68, ear);
    head.quadraticCurveTo(fx + fw * 0.62, chin - fh * 0.06, fx + neck, chin + fh * 0.03); head.lineTo(cx + rx * 0.95, floor); head.lineTo(cx - rx * 0.95, floor); head.lineTo(fx - neck, chin + fh * 0.03);
    head.quadraticCurveTo(fx - fw * 0.62, chin - fh * 0.06, fx - fw * 0.68, ear); head.lineTo(fx - fw * 1.6, ear); head.closePath(); head.clip();
    // Behind the neck, the suit's black under-layer, so there is never a gap between the jaw and the ring.
    head.fillStyle = "#08080a"; head.fillRect(fx - neck, chin - fh * 0.12, neck * 2, H);
    head.drawImage(cutout.person, t.x, t.y, w, h);
    head.globalCompositeOperation = "source-atop";
    // The jaw shades the neck below it, and catches the suit's neon from below.
    const under = head.createLinearGradient(0, chin - fh * 0.02, 0, seal);
    under.addColorStop(0, "rgba(0,0,0,0)"); under.addColorStop(1, "rgba(0,0,0,0.55)");
    head.fillStyle = under; head.fillRect(0, chin - fh * 0.02, W, H);
    // The suit's neck seal rises out of the ring and closes around the neck: glossy black, ribbed, with a lit lip.
    head.globalCompositeOperation = "source-over";
    const gloss = head.createLinearGradient(cx - rx, 0, cx + rx, 0);
    gloss.addColorStop(0, "#020203"); gloss.addColorStop(0.24, "#3a3e47"); gloss.addColorStop(0.42, "#0a0b0d"); gloss.addColorStop(0.7, "#07080a"); gloss.addColorStop(0.84, "#2b2e35"); gloss.addColorStop(1, "#020203");
// Seen from the front its rim dips in the middle, like the ring below it.
    const dip = (floor - seal) * 0.22, rim = (y: number) => { head.beginPath(); head.moveTo(cx - rx, y); head.quadraticCurveTo(cx, y + dip * 2, cx + rx, y); };
    rim(seal); head.lineTo(cx + rx, H); head.lineTo(cx - rx, H); head.closePath();
    head.fillStyle = gloss; head.fill();
    const sink = head.createLinearGradient(0, seal, 0, floor);
    sink.addColorStop(0, "rgba(0,0,0,0)"); sink.addColorStop(1, "rgba(0,0,0,0.7)");
    head.fillStyle = sink; head.fill();
    head.strokeStyle = "rgba(0,0,0,0.55)"; head.lineWidth = 1; for (let rib = 1; rib < 4; rib++) { rim(seal + (floor - seal) * rib / 4); head.stroke(); }
    head.strokeStyle = glowOf(color, 0.25 + 0.3 * level); head.lineWidth = 5; rim(seal); head.stroke();
    head.strokeStyle = glowOf(color, 0.75 + 0.25 * level); head.lineWidth = 1.5; rim(seal); head.stroke();
    head.globalCompositeOperation = "source-atop";
    const lit = head.createRadialGradient(fx, chin + fh * 0.1, 0, fx, chin + fh * 0.1, fw * 0.6);
    lit.addColorStop(0, glowOf(color, 0.12 + 0.06 * m.pulse)); lit.addColorStop(1, glowOf(color, 0));
    head.fillStyle = lit; head.fillRect(0, 0, W, H);
    head.restore();
    // The head's shadow on the neck ring seats it in the suit.
    ctx.save(); ctx.translate(cx, cy); ctx.scale(rx * 1.9, ry * 2.6);
    const seat = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 1);
    seat.addColorStop(0, "rgba(0,0,0,0.75)"); seat.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = seat; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
    // The head turns a little about the neck.
    ctx.translate(cx, cy); ctx.rotate(m.tilt * 0.026); ctx.translate(-cx, -cy);
    ctx.save();
    // Everything above the ring, plus the front half of its opening: the ring's front edge stays in front of the neck.
    ctx.beginPath(); ctx.moveTo(-W, -H); ctx.lineTo(W * 2, -H); ctx.lineTo(W * 2, cy); ctx.lineTo(cx + rx, cy);
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI, false); ctx.lineTo(-W, cy); ctx.closePath(); ctx.clip();
    ctx.drawImage(head.canvas, 0, 0);
    ctx.restore();
    if (cutout.hair) ctx.drawImage(cutout.hair, t.x, t.y, w, h);
  }
  ctx.restore();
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
