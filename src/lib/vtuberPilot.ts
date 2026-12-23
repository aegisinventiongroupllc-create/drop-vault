import faceModel from "@/assets/cockpit/pilot-face.tflite.asset.json";
import loader from "@/assets/cockpit/vision-wasm-loader.js.asset.json";
import binary from "@/assets/cockpit/vision-wasm.wasm.asset.json";
import type { FaceBox } from "@/lib/pilotCutout";

/** Bounded head movement for a flat avatar; this is not a rigged eye/mouth animation. */
export function avatarPose(face: FaceBox | null, width: number, height: number) {
  const clamp = (n: number) => Math.max(-1, Math.min(1, n));
  if (!face || width <= 0 || height <= 0 || !Object.values(face).every(Number.isFinite)) return { x: 0, y: 0 };
  return { x: -clamp(((face.x + face.w / 2) / width - 0.5) * 4) * 24, y: clamp(((face.y + face.h / 2) / height - 0.5) * 4) * 18 };
}
export async function createAvatarTracker() {
  const { FaceDetector } = await import("@mediapipe/tasks-vision");
  return FaceDetector.createFromOptions({ wasmLoaderPath: loader.url, wasmBinaryPath: binary.url }, {
    baseOptions: { modelAssetPath: faceModel.url, delegate: "CPU" }, runningMode: "IMAGE",
  });
}