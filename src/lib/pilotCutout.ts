/**
 * Cuts a pilot's head and hair out of their own photo or camera frame, on this device only.
 * The three small models and their runtime are served by DTT itself and loaded on first use; no picture ever leaves the device.
 */
import faceModel from "@/assets/cockpit/pilot-face.tflite.asset.json";
import personModel from "@/assets/cockpit/pilot-selfie.tflite.asset.json";
import hairModel from "@/assets/cockpit/pilot-hair.tflite.asset.json";
import runtimeLoader from "@/assets/cockpit/vision-wasm-loader.js.asset.json";
import runtimeBinary from "@/assets/cockpit/vision-wasm.wasm.asset.json";
import type { ImageSegmenter as Segmenter } from "@mediapipe/tasks-vision";

/** The face in the source's own pixels: cheek to cheek, forehead to chin. */
export type FaceBox = { x: number; y: number; w: number; h: number };
export type Cutout = {
  width: number; height: number; face: FaceBox;
  /** The source picture, for the helmet opening. */
  source: HTMLCanvasElement;
  /** Head, neck and shoulders with the room removed. */
  person: HTMLCanvasElement;
  /** Hair alone, drawn over the armor so long hair falls in front of it; absent when the cutter could not run. */
  hair: HTMLCanvasElement | null;
  /** True when the cutter could not run and the picture is only a soft oval. */
  rough: boolean;
};
export type Cutter = (source: HTMLCanvasElement, reuse?: Cutout | null, options?: { hair?: boolean }) => Cutout;

/** Where a face usually is in a selfie, used when no face is found. */
export const guessFace = (width: number, height: number): FaceBox => { const w = Math.min(width * 0.42, height * 0.34); return { x: (width - w) / 2, y: height * 0.42 - w * 0.62, w, h: w * 1.25 }; };
const blank = (width: number, height: number) => { const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height; return canvas; };
const sized = (canvas: HTMLCanvasElement, width: number, height: number) => { if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; } return canvas; };
/** Sharpens a 0..1 confidence into an edge that is soft for only a few pixels. */
export const maskAlpha = (confidence: number): number => { const t = Math.max(0, Math.min(1, (confidence - 0.3) / 0.4)); return Math.round(t * t * (3 - 2 * t) * 255); };

/** Segmentation may mistake skin for background. Keep the detected face solid,
 * feathering only outside its oval; the model still controls hair and surroundings. */
export function protectedFaceAlpha(confidence: number, x: number, y: number, face: FaceBox): number {
  const dx = (x - face.x - face.w / 2) / (face.w * 0.62);
  const dy = (y - face.y - face.h * 0.48) / (face.h * 0.68);
  const edge = Math.max(0, Math.min(1, (1.08 - Math.hypot(dx, dy)) / 0.16));
  return Math.max(maskAlpha(confidence), Math.round(edge * edge * (3 - 2 * edge) * 255));
}

let softCopy: HTMLCanvasElement | undefined;
/**
 * Draws the picture with a studio finish, the same for every pilot: a soft copy's light folded back in for richer colour and a gentle glow, and a touch of warmth.
 * The picture itself is never blurred (the owner found a smoothed face too soft) and nothing is reshaped, so the face stays sharp and the pilot's own.
 */
export function drawGlamour(ctx: CanvasRenderingContext2D, source: HTMLCanvasElement, width: number, height: number): void {
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.drawImage(source, 0, 0, width, height);
  const small = softCopy = sized(softCopy ?? blank(1, 1), Math.max(1, Math.ceil(width / 7)), Math.max(1, Math.ceil(height / 7))), soft = small.getContext("2d");
  if (!soft) return;
  soft.drawImage(source, 0, 0, small.width, small.height);
  ctx.imageSmoothingEnabled = true;
  if (GLAMOUR.smooth) { ctx.globalAlpha = GLAMOUR.smooth; ctx.drawImage(small, 0, 0, width, height); }
  ctx.globalCompositeOperation = "soft-light"; ctx.globalAlpha = GLAMOUR.glow; ctx.drawImage(small, 0, 0, width, height);
  ctx.globalAlpha = GLAMOUR.warmth; ctx.fillStyle = "#ff8f6b"; ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
}
/** Strength of each step of the finish, 0 to 1. */
export const GLAMOUR = { smooth: 0, glow: 0.4, warmth: 0.07 } as const;
const masks = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/** Paints `source` into `layer` keeping only what the mask marks; the mask is kept beside the layer so a later frame can reuse it. */
function keep(layer: HTMLCanvasElement, source: HTMLCanvasElement, mask: { data: Float32Array; width: number; height: number } | null, fadeBottom: boolean, face?: FaceBox): void {
  let small = masks.get(layer);
  if (mask) {
    small = sized(small ?? blank(mask.width, mask.height), mask.width, mask.height); masks.set(layer, small);
    const ctx = small.getContext("2d"); if (!ctx) throw new Error("unreadable");
    const pixels = ctx.createImageData(mask.width, mask.height);
    for (let i = 0; i < mask.data.length; i++) {
      const x = (i % mask.width + 0.5) * source.width / mask.width;
      const y = (Math.floor(i / mask.width) + 0.5) * source.height / mask.height;
      pixels.data[i * 4 + 3] = face ? protectedFaceAlpha(mask.data[i], x, y, face) : maskAlpha(mask.data[i]);
    }
    ctx.putImageData(pixels, 0, 0);
  }
  const ctx = layer.getContext("2d"); if (!ctx) throw new Error("unreadable");
  ctx.globalCompositeOperation = "source-over"; ctx.clearRect(0, 0, layer.width, layer.height);
  if (!small) return;
  drawGlamour(ctx, source, layer.width, layer.height);
  ctx.globalCompositeOperation = "destination-in"; ctx.imageSmoothingEnabled = true;
  ctx.drawImage(small, 0, 0, layer.width, layer.height);
  if (fadeBottom) {
    // Hair running off the bottom of the picture fades out instead of ending in a straight line.
    // One fill over the whole layer: this blend erases everything outside what it paints.
    const fade = ctx.createLinearGradient(0, 0, 0, layer.height);
    fade.addColorStop(0, "rgba(0,0,0,1)"); fade.addColorStop(0.86, "rgba(0,0,0,1)"); fade.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = fade; ctx.fillRect(0, 0, layer.width, layer.height);
  }
  ctx.globalCompositeOperation = "source-over";
}

/** With no cutter: the whole picture under a soft oval around the guessed face, and no separate hair. */
export function roughCutout(source: HTMLCanvasElement): Cutout {
  const { width, height } = source, face = guessFace(width, height), person = blank(width, height), ctx = person.getContext("2d");
  if (!ctx) throw new Error("unreadable");
  drawGlamour(ctx, source, width, height);
  ctx.globalCompositeOperation = "destination-in";
  ctx.save(); ctx.translate(face.x + face.w / 2, face.y + face.h * 0.45); ctx.scale(face.w * 1.25, face.h * 1.25);
  const soft = ctx.createRadialGradient(0, 0, 0.6, 0, 0, 1);
  soft.addColorStop(0, "rgba(0,0,0,1)"); soft.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = soft; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  return { width, height, face, source, person, hair: null, rough: true };
}

let cutter: Promise<Cutter> | undefined;
/** Loads the cutter once. It rejects where the browser cannot run it; callers then fall back to `roughCutout`. */
export function loadCutter(): Promise<Cutter> {
  return cutter ??= (async (): Promise<Cutter> => {
    const { FaceDetector, ImageSegmenter } = await import("@mediapipe/tasks-vision");
    const files = { wasmLoaderPath: runtimeLoader.url, wasmBinaryPath: runtimeBinary.url };
    const model = (path: string) => ({ baseOptions: { modelAssetPath: path, delegate: "CPU" as const }, runningMode: "IMAGE" as const });
    const [faces, people, hairs] = await Promise.all([
      FaceDetector.createFromOptions(files, model(faceModel.url)),
      ImageSegmenter.createFromOptions(files, { ...model(personModel.url), outputCategoryMask: false, outputConfidenceMasks: true }),
      ImageSegmenter.createFromOptions(files, { ...model(hairModel.url), outputCategoryMask: false, outputConfidenceMasks: true }),
    ]);
    const read = (segmenter: Segmenter, source: HTMLCanvasElement) => {
      const result = segmenter.segment(source), all = result.confidenceMasks ?? [], last = all[all.length - 1];
      // Copied out, because the runtime reuses the mask's memory for its next picture.
      const mask = last ? { data: last.getAsFloat32Array().slice(), width: last.width, height: last.height } : null;
      result.close();
      return mask;
    };
    return (source, reuse, options) => {
      const { width, height } = source, same = reuse && !reuse.rough && reuse.width === width && reuse.height === height ? reuse : null;
      const box = faces.detect(source).detections[0]?.boundingBox;
      const face = box ? { x: box.originX, y: box.originY, w: box.width, h: box.height } : same?.face ?? guessFace(width, height);
      const person = same?.person ?? blank(width, height), hair = same?.hair ?? blank(width, height);
      keep(person, source, read(people, source), false, face);
      keep(hair, source, options?.hair === false && same ? null : read(hairs, source), true);
      return { width, height, face, source, person, hair, rough: false };
    };
  })().catch(error => { cutter = undefined; throw error; });
}
