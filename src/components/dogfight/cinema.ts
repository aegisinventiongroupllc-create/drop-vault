import * as THREE from "three";
import { BlendFunction, BloomEffect, type Effect, ChromaticAberrationEffect, EffectComposer, EffectPass, HueSaturationEffect, NoiseEffect, RenderPass, ToneMappingEffect, ToneMappingMode, VignetteEffect } from "postprocessing";

/**
 * The film finish over the whole game: light blooms off anything bright (neon, lasers, engines, blasts), highlights roll off like a camera's,
 * the edges of the frame fall dark, and a fine grain sits over the picture. It is one look for every view, so nothing has to opt in.
 * Named values are the taste of the look; change these rather than individual lights.
 */
export const CINEMA = {
  bloom: { threshold: 0.42, smoothing: 0.3, intensity: 0.75, radius: 0.72 },
  grade: { saturation: -0.06 },
  vignette: { offset: 0.32, darkness: 0.5 },
  grain: 0.2,
  fringe: 0.0007,
  /** A device that cannot hold this frame time with the finish on gets the plain picture instead of a slow game. */
  slow: 1 / 22, patience: 3, settle: 4,
} as const;

const KEY = "dtt-cinema";
/** `?cinema=on` or `?cinema=off` in the address forces the finish for a look or a comparison. */
function forced(): boolean | null {
  try {
    const asked = new URLSearchParams(window.location.search).get("cinema");
    if (asked === "on") return true;
    if (asked === "off") return false;
    return sessionStorage.getItem(KEY) === "off" ? false : null;
  } catch { return null; }
}

export interface Cinema { draw(delta: number): boolean; resize(width: number, height: number): void; dispose(): void }

/** Decides whether a device keeps the finish: `seconds` of slow frames in a row after the scene has settled turn it off. Plain numbers, so it can be tested. */
export function tooSlow(memo: { age: number; slow: number }, delta: number): boolean {
  if (delta > 0.25) return false; // a hidden tab or a stall, not a slow device
  memo.age += delta;
  if (memo.age < CINEMA.settle) return false;
  memo.slow = delta > CINEMA.slow ? memo.slow + delta : 0;
  return memo.slow >= CINEMA.patience;
}

export function makeCinema(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, options: { phone: boolean; calm: boolean }): Cinema {
  const choice = forced();
  let off = choice === false, composer: EffectComposer | null = null;
  const memo = { age: 0, slow: 0 };
  if (!off) {
    try {
      const clears = gl.autoClear;
      composer = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: options.phone ? 0 : 4 });
      gl.autoClear = clears; // the look-back mirror is drawn straight to the screen afterwards and still clears its own corner
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: CINEMA.bloom.threshold, luminanceSmoothing: CINEMA.bloom.smoothing, intensity: CINEMA.bloom.intensity, radius: CINEMA.bloom.radius, levels: options.phone ? 5 : 7 });
      const effects: Effect[] = [bloom, new HueSaturationEffect({ saturation: CINEMA.grade.saturation }), new VignetteEffect({ offset: CINEMA.vignette.offset, darkness: CINEMA.vignette.darkness })];
      // Moving grain is motion: visitors who asked for less of it get a clean picture.
      if (!options.calm) { const grain = new NoiseEffect({ blendFunction: BlendFunction.SOFT_LIGHT, premultiply: false }); grain.blendMode.opacity.value = CINEMA.grain; effects.push(grain); }
      // Neutral keeps the photographed artwork's own colours and only rolls off the highlights.
      effects.push(new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }));
      composer.addPass(new EffectPass(camera, ...effects));
      // A touch of lens fringe toward the corners; it needs a pass of its own, so phones go without.
      if (!options.phone) composer.addPass(new EffectPass(camera, new ChromaticAberrationEffect({ offset: new THREE.Vector2(CINEMA.fringe, CINEMA.fringe * 0.6), radialModulation: true, modulationOffset: 0.35 })));
    } catch { composer = null; off = true; }
  }
  return {
    draw(delta) {
      if (off || !composer) return false;
      if (choice === null && tooSlow(memo, delta)) { off = true; try { sessionStorage.setItem(KEY, "off"); } catch { /* this flight only */ } return false; }
      composer.render(delta);
      return true;
    },
    resize(width, height) { composer?.setSize(width, height, false); },
    dispose() { composer?.dispose(); composer = null; },
  };
}
