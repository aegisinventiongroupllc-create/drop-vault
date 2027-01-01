import type { Dogfight, DogfightInput, Power } from "@/lib/dogfight";
import type { DogfightAudio } from "@/lib/dogfightAudio";
import type { DogfightEvent } from "@/lib/dogfight";

/** Raw control state written by event handlers; the game loop reads it once per frame. */
export type Controls = {
  keys: Set<string>;
  /** Mouse flight stick, -1..1. x right, y up. */
  stick: { x: number; y: number };
  /** Touch thumb stick, -1..1. x right, y up. */
  pad: { x: number; y: number };
  /** Dashboard radar steering pad, -1..1. x right, y up; independent of the thumb stick. */
  radar: { x: number; y: number };
  mouseFire: boolean; fireBtn: boolean; altBtn: boolean; boostBtn: boolean;
  /** Boost locked on by a double tap: it stays on with no finger on it until the next double tap. */
  boostLock: boolean;
  /** When boost was last pressed, for telling a double tap from two presses. */
  boostTap: number;
  /** Held to stop and stand still. */
  brakeBtn: boolean;
  /** STOP switched on by its button: the craft stays stopped with no finger on it until the button is pressed again. */
  brakeLock: boolean;
  /** The target sight, switched on and off by its button; holding Z does the same on a keyboard. */
  zoomBtn: boolean;
  /** Held to open the rear view. View only: it never changes the fight. */
  rearBtn: boolean;
  missileQ: boolean; powerQ: Power | null;
  /** One press of the spin control, read once. */
  spinQ: boolean;
  /** One press of the backflip control, read once. */
  flipQ: boolean;
  /** One press of the link-jets control, read once. */
  linkQ: boolean;
  touch: boolean; locked: boolean;
  /** Speed wanted by tilting the phone, 0..1; null when the phone gives no tilt. */
  tilt: number | null;
  /** Speed the pilot set on the speed bar, 0..1: used as is without tilt, and as the resting speed tilt adjusts from. */
  cruise: number;
};
const TOUCH_CRUISE = 0.72;
export const newControls = (touch = false): Controls => ({ keys: new Set(), stick: { x: 0, y: 0 }, pad: { x: 0, y: 0 }, radar: { x: 0, y: 0 }, mouseFire: false, fireBtn: false, altBtn: false, boostBtn: false, boostLock: false, boostTap: -1e9, brakeBtn: false, brakeLock: false, zoomBtn: false, rearBtn: false, missileQ: false, powerQ: null, spinQ: false, flipQ: false, linkQ: false, touch, locked: false, tilt: null, cruise: TOUCH_CRUISE });

/** Everything the 3D scene and the page share for one visit. */
export type Rig = {
  state: Dogfight; controls: Controls; calm: boolean; audio: DogfightAudio | null;
  flag: HTMLImageElement | null; flagVersion: number;
  /** The flag of the station being visited, when it is not the pilot's own country; the station flies it instead of the pilot's flag. */
  stationFlag?: HTMLImageElement | null;
  /** Filming view: the look-back mirror and the globe's countdown are not drawn. It changes nothing about the fight. */
  clean?: boolean;
  /** Where the player watches from: the pilot's seat, or above and behind the craft. View only: it never changes the fight. */
  view: "cockpit" | "aerial";
  /** On-screen frame the rear view is drawn into; the scene shows and hides it. */
  rearFrame: HTMLElement | null;
  /** On-screen readings that step aside while the rear view is open. */
  gaugeBox?: HTMLElement | null;
  /** Explore flight: the country each wormhole leads to (in the order of state.gates) and the painted feed screen. The versions rise when either changes. Looks only. */
  explore?: { codes: string[]; version: number; screen: HTMLCanvasElement | null; strip?: HTMLCanvasElement | null; screenVersion: number };
  /** Extra view angle during a light-speed jump, set by the wormhole effect. Looks only. */
  warpFov?: number;
  /** The line to the referee server during a shared match with real pilots; absent in every other flight. */
  live?: import("@/lib/liveClient").LiveLink | null;
  onEvent: (event: DogfightEvent, state: Dogfight) => void;
};

/** One press of STOP: the craft stops and stays stopped until the next press. Returns whether it is now stopped. */
export function tapBrake(c: Pick<Controls, "brakeLock">): boolean { c.brakeLock = !c.brakeLock; return c.brakeLock; }
/** Two presses of boost closer together than this are a double tap. */
export const DOUBLE_TAP = 450;
/** One press of boost at time `now` (ms). A double tap locks boost on; the next double tap lets it go. Returns whether it is locked. */
export function tapBoost(c: Pick<Controls, "boostLock" | "boostTap">, now: number): boolean {
  if (now - c.boostTap < DOUBLE_TAP) { c.boostLock = !c.boostLock; c.boostTap = -1e9; } else c.boostTap = now;
  return c.boostLock;
}

const curve = (value: number) => Math.sign(value) * Math.pow(Math.min(1, Math.abs(value)), 1.4);
const axis = (keys: Set<string>, plus: string[], minus: string[]) => (plus.some(k => keys.has(k)) ? 1 : 0) - (minus.some(k => keys.has(k)) ? 1 : 0);

/** The pilot is holding the look-back control: the large look-back. Without it the look-back opens by itself as a small mirror. */
export const rearHeld = (c: Controls) => c.rearBtn || c.keys.has("KeyC");
/** The rear view opens while its button or C is held, or while asteroid debris closes on an interceptor behind the fighter. */
export const rearOpen = (c: Controls, state: Pick<Dogfight, "phase" | "rearView">) => state.phase === "fight" && (state.rearView > 0 || c.rearBtn || c.keys.has("KeyC"));

/** One merged input per frame from mouse, keyboard, touch and the radar pad. Up on any stick lifts the nose; right turns right. */
export function readInput(c: Controls, state: Pick<Dogfight, "throttle">, dt: number): DogfightInput {
  // A locked mouse stick drifts back to centre so the fighter settles when the hand rests.
  if (c.locked) { const back = Math.exp(-1.3 * dt); c.stick.x *= back; c.stick.y *= back; }
  const input: DogfightInput = {
    pitch: curve(c.stick.y + c.pad.y + c.radar.y) + axis(c.keys, ["ArrowUp"], ["ArrowDown"]),
    yaw: curve(c.stick.x + c.pad.x + c.radar.x) + axis(c.keys, ["ArrowRight"], ["ArrowLeft"]),
    roll: axis(c.keys, ["KeyE"], ["KeyQ"]),
    throttle: c.touch && !c.keys.size ? Math.max(-1, Math.min(1, ((c.tilt ?? c.cruise) - state.throttle) * 4)) : axis(c.keys, ["KeyW"], ["KeyS"]),
    strafe: axis(c.keys, ["KeyD"], ["KeyA"]),
    boost: c.boostLock || c.boostBtn || c.keys.has("ShiftLeft") || c.keys.has("ShiftRight"),
    fire: c.fireBtn || c.mouseFire || c.keys.has("Space"),
    alt: c.altBtn || c.keys.has("KeyR"),
    missile: c.missileQ, spin: c.spinQ, brake: c.brakeLock || c.brakeBtn || c.keys.has("KeyB"), flip: c.flipQ, power: c.powerQ, link: c.linkQ, zoom: c.zoomBtn || c.keys.has("KeyZ"),
  };
  c.missileQ = false; c.spinQ = false; c.flipQ = false; c.linkQ = false; c.powerQ = null;
  return input;
}

/** Move the mouse stick. Locked: add the movement. Free: the pointer's offset from the screen centre is the stick. */
export function mouseStick(c: Controls, event: { movementX: number; movementY: number; clientX: number; clientY: number }, width: number, height: number): void {
  if (c.locked) { c.stick.x += event.movementX * 0.0028; c.stick.y -= event.movementY * 0.0028; }
  else { const reach = Math.min(width, height) * 0.38; c.stick.x = (event.clientX - width / 2) / reach; c.stick.y = -(event.clientY - height / 2) / reach; }
  const size = Math.hypot(c.stick.x, c.stick.y);
  if (size > 1) { c.stick.x /= size; c.stick.y /= size; }
}

/** Thumb stick: dragging `reach` pixels from where the thumb landed is full deflection. */
export function thumbStick(c: Controls, dx: number, dy: number, reach = 56): void {
  let x = dx / reach, y = -dy / reach; const size = Math.hypot(x, y);
  if (size > 1) { x /= size; y /= size; }
  c.pad.x = x; c.pad.y = y;
}

/** Radar pad: x/y are offsets from its centre in the -1..1 range. Release by passing zeroes. */
export function radarStick(c: Controls, x: number, y: number): void {
  const size = Math.hypot(x, y), scale = size > 1 ? 1 / size : 1;
  c.radar.x = x * scale; c.radar.y = y * scale;
}

/** How far the screen leans back, in degrees: 90 lying flat face-up, 0 standing upright. Works sideways or upright. */
export function screenLean(beta: number, gamma: number): number {
  const rad = Math.PI / 180;
  return Math.asin(Math.max(-1, Math.min(1, Math.cos(beta * rad) * Math.cos(gamma * rad)))) / rad;
}
/** Lean from the pull of gravity through the screen (devicemotion), for phones that report no orientation. `flip` for phones that report the pull the other way round (iPhones). */
export function gravityLean(x: number, y: number, z: number, flip = false): number | null {
  const pull = Math.hypot(x, y, z);
  return pull < 1 ? null : Math.asin(Math.max(-1, Math.min(1, (flip ? -z : z) / pull))) * 180 / Math.PI;
}
/** `range` degrees of lean either way from the starting hold covers the whole speed scale, so a small wrist movement is clearly felt. */
export const TILT = { rest: 0.6, range: 14 } as const;
/** Bringing the top of the phone toward the body (less lean than at the start) speeds up; leaning it away slows down. `rest` is the speed at the starting hold. */
export function tiltThrottle(lean: number, startLean: number, rest: number = TILT.rest): number {
  const turn = Math.max(-1, Math.min(1, (startLean - lean) / TILT.range));
  return turn >= 0 ? rest + turn * (1 - rest) : rest + turn * rest;
}
