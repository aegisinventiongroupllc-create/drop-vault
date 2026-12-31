import type { DogfightEvent } from "@/lib/dogfight";

/** Phone vibration, in milliseconds (buzz, pause, buzz...), for the moments the pilot's own craft is hit or scores a kill. */
export const BUZZ: Partial<Record<DogfightEvent, number | number[]>> = {
  shield: 25,              // a bullet stopped by the shield
  hull: 45,                // a bullet biting the hull
  crash: 70,               // an asteroid or its debris
  torpHit: [80, 40, 80],   // a missile impact
  down: [150, 60, 250],    // the craft is destroyed
  boom: 30,                // an enemy blown up
  shardHit: 30,            // debris took out a chaser
  // The light-speed jump: a hard rumble that builds for the whole trip (it ends just before the jump does), then the thump of arriving.
  warpIn: [180, 40, 260, 35, 360, 30, 480, 25, 620, 20, 760, 15, 1100],
  warpOut: [260, 50, 420],
  gate: [40, 30, 90],       // through a speed gate
  shatter: 30,             // a crystal or target drone bursts
};
/** Light bullet buzzes are spaced out so rapid fire does not become one long hum; heavy hits always come through. */
const GAP = 70;
let last = 0;

/**
 * Vibrates the phone for a game event. Silent where the browser has no vibration (iPhones, computers),
 * with reduced motion, and while the page is hidden. Returns whether a buzz was asked for.
 */
export function buzz(event: DogfightEvent, calm: boolean, now = Date.now()): boolean {
  const pattern = BUZZ[event];
  if (pattern === undefined || calm || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return false;
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return false;
  if (typeof pattern === "number" && now - last < GAP) return false;
  last = now;
  try { return navigator.vibrate(pattern); } catch { return false; }
}

/** A vibration that belongs to no game event, such as the New Year fireworks. Same rules as buzz(): silent with reduced motion, on a hidden page, or where the browser cannot vibrate. */
export function rumble(pattern: number | readonly number[], calm: boolean): boolean {
  if (calm || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return false;
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return false;
  try { return navigator.vibrate(pattern as number | number[]); } catch { return false; }
}
