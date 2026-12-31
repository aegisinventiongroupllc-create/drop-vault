/** Screen-filling cockpit artwork and the positions of its live instruments. */
export const COCKPIT_DISTANCE = 0.62;

export function baseCockpitFov(aspect: number) {
  const designHalfWidth = Math.tan(46 * Math.PI / 180);
  return Math.min(88, Math.max(40, 2 * Math.atan(designHalfWidth / Math.max(0.2, aspect)) * 180 / Math.PI));
}

/**
 * Where each craft's painted instruments sit, as fractions of its artwork: [wide, upright].
 * radar: centre height and size of the round display; dash: side screen offset from centre, height and width;
 * power: height of the three keys; muzzle: where the gun barrels end (x from centre, height); one: a single centre barrel.
 */
type Spots = { radarY: number; radarScale: number; dashX: number; dashY: number; dashW: number; powerY: number; muzzleX: number; muzzleY: number };
const SPOTS: Record<string, [Spots, Spots]> = {
  aegis: [
    { radarY: 0.645, radarScale: 0.8, dashX: 0.226, dashY: 0.613, dashW: 0.075, powerY: 0.9, muzzleX: 0.2, muzzleY: 0.45 },
    { radarY: 0.654, radarScale: 1.4, dashX: 0.375, dashY: 0.638, dashW: 0.15, powerY: 0.805, muzzleX: 0.3, muzzleY: 0.53 },
  ],
  viper: [
    { radarY: 0.628, radarScale: 0.77, dashX: 0.222, dashY: 0.61, dashW: 0.075, powerY: 0.89, muzzleX: 0.2, muzzleY: 0.425 },
    { radarY: 0.632, radarScale: 1.18, dashX: 0.352, dashY: 0.625, dashW: 0.15, powerY: 0.79, muzzleX: 0.3, muzzleY: 0.5 },
  ],
  storm: [
    { radarY: 0.628, radarScale: 0.8, dashX: 0.244, dashY: 0.61, dashW: 0.075, powerY: 0.89, muzzleX: 0, muzzleY: 0.415 },
    { radarY: 0.601, radarScale: 1.5, dashX: 0.352, dashY: 0.573, dashW: 0.15, powerY: 0.765, muzzleX: 0, muzzleY: 0.45 },
  ],
  solnova: [
    { radarY: 0.632, radarScale: 0.8, dashX: 0.222, dashY: 0.6, dashW: 0.075, powerY: 0.89, muzzleX: 0.2, muzzleY: 0.425 },
    { radarY: 0.622, radarScale: 1.6, dashX: 0.361, dashY: 0.612, dashW: 0.15, powerY: 0.79, muzzleX: 0.3, muzzleY: 0.5 },
  ],
};
/** The glass gunner seat under a linked pair: its own interior, used for any craft while the jets are joined. Its side screen is left out. */
export const GUNNER_SEAT = "gunner";
SPOTS[GUNNER_SEAT] = [
  { radarY: 0.635, radarScale: 0.26, dashX: 0, dashY: 0.635, dashW: 0, powerY: 0.74, muzzleX: 0, muzzleY: 0.5 },
  { radarY: 0.555, radarScale: 0.5, dashX: 0, dashY: 0.555, dashW: 0, powerY: 0.64, muzzleX: 0, muzzleY: 0.5 },
];
export const COCKPIT_CRAFT = Object.keys(SPOTS).filter(craft => craft !== GUNNER_SEAT);

/**
 * Where the pilot's left glove and control sit in each craft's artwork, as fractions from the top-left: centre and half-size, [wide, upright].
 * The right hand mirrors it. The cockpit shader slides this patch of the picture, so the painted arm itself moves.
 */
export type HandSpot = { x: number; y: number; rx: number; ry: number };
export const HANDS: Record<string, [HandSpot, HandSpot]> = {
  aegis: [{ x: 0.13, y: 0.83, rx: 0.12, ry: 0.17 }, { x: 0.13, y: 0.85, rx: 0.15, ry: 0.1 }],
  solnova: [{ x: 0.15, y: 0.84, rx: 0.12, ry: 0.16 }, { x: 0.11, y: 0.83, rx: 0.14, ry: 0.1 }],
  storm: [{ x: 0.15, y: 0.8, rx: 0.12, ry: 0.17 }, { x: 0.13, y: 0.81, rx: 0.15, ry: 0.1 }],
  viper: [{ x: 0.146, y: 0.82, rx: 0.12, ry: 0.17 }, { x: 0.134, y: 0.81, rx: 0.15, ry: 0.1 }],
};
/** The gunner seat picture has no gloves to move. */
const NO_HANDS: HandSpot = { x: -1, y: -1, rx: 0.01, ry: 0.01 };
export const handSpot = (craft: string, portrait: boolean): HandSpot => craft === GUNNER_SEAT ? NO_HANDS : (HANDS[craft] ?? HANDS.aegis)[portrait ? 1 : 0];

/** What the pilot is doing this instant, as the cockpit needs it. Speeds and turn rates are -1..1 or 0..1. */
export type PilotAct = { throttle: number; boosting: boolean; braking: boolean; pitch: number; yaw: number; firing: boolean; spin?: number; flip?: number; armed?: boolean; /** 1 right after a missile leaves, fading to 0. */ launch: number; t: number };
/**
 * Where the pilot's hands go, as fractions of the artwork (x right, y up). Left hand on the throttle: forward (up) with speed and boost,
 * pulled back when braking. Right hand on the stick: follows pitch and yaw, kicks with every burst of the guns, and jabs forward as a
 * missile leaves. `drive` (0..1) is how hard the engines are pushed; the cabin lights answer to it.
 */
export function cockpitPose(act: PilotAct) {
  const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
  const throttle = clamp(act.throttle, 0, 1), pitch = clamp(act.pitch, -1, 1), yaw = clamp(act.yaw, -1, 1), launch = clamp(act.launch, 0, 1);
  const leftY = act.braking ? -0.026 : -0.012 + throttle * 0.026 + (act.boosting ? 0.014 : 0);
  // The gun kick: a small fast shudder, the same from frame to frame for a given time so it never drifts.
  const kick = act.firing ? Math.sin(act.t * 95) * 0.0035 : 0;
  return {
    left: { x: act.braking ? -0.004 : throttle * 0.006 + (act.boosting ? 0.004 : 0), y: leftY },
    right: { x: yaw * 0.014 + kick * 0.5, y: pitch * 0.012 - Math.abs(kick) + launch * 0.012 },
    drive: act.braking ? 0 : clamp(throttle * 0.6 + (act.boosting ? 0.4 : 0), 0, 1),
  };
}

/** Lower the photographed deck without shrinking the edge-to-edge canopy. Inverse of the shader's deck projection. */
export const deckY = (y: number) => y < 0.58 ? y * 0.42 / 0.58 : 0.42 + (y - 0.58) * 0.58 / 0.42;

/** Halo gestures are visual only: they never fire a weapon or change flight rules. */
export function haloPose(act: PilotAct) {
  const clamp = (n: number) => Math.max(-1, Math.min(1, n));
  const spin = clamp(act.spin ?? 0), flip = Math.max(0, Math.min(1, act.flip ?? 0));
  const x = clamp(act.yaw) * 0.035 + spin * 0.065;
  const y = clamp(act.pitch) * 0.024 + flip * 0.07;
  const launch = Math.max(0, Math.min(1, act.launch));
  const weapon = launch > 0 || (!!act.armed && !act.firing);
  return {
    left: { x: act.braking ? 0.135 : x, y: act.braking ? 0.075 : y, turn: act.braking ? -0.28 : -spin * 0.5, pose: act.braking ? 2 : act.firing ? 1 : 0 },
    right: { x: weapon ? -0.115 : x, y: weapon ? 0.065 + launch * 0.015 : y, turn: weapon ? 0.28 : -spin * 0.5, pose: weapon ? 2 : act.firing ? 1 : 0 },
    stop: act.braking, weapon,
  };
}

/**
 * How much larger than its resting size the cockpit picture must be drawn so it still covers the whole screen while it leans by `roll`
 * radians, with `margin` spare for its small tilt and shake. Never under `least`. Looks only.
 */
export function cockpitCover(layout: { viewW: number; viewH: number; imageW: number; imageH: number }, roll: number, least = 1.07, margin = 1.06) {
  const turn = Math.min(Math.PI / 2, Math.abs(roll)), c = Math.cos(turn), s = Math.sin(turn);
  return Math.max(least, margin * Math.max((layout.viewW * c + layout.viewH * s) / layout.imageW, (layout.viewH * c + layout.viewW * s) / layout.imageH));
}

export type CockpitLayout = ReturnType<typeof cockpitLayout>;
export function cockpitLayout(width: number, height: number, craft = "aegis") {
  const aspect = width / Math.max(1, height), portrait = aspect < 0.85;
  const imageAspect = portrait ? 9 / 16 : 16 / 9, fov = baseCockpitFov(aspect);
  const viewH = 2 * COCKPIT_DISTANCE * Math.tan(fov * Math.PI / 360), viewW = viewH * aspect;
  const imageW = Math.max(viewW, viewH * imageAspect), imageH = imageW / imageAspect;
  const holoW = imageW * (portrait ? 0.24 : 0.16), spot = (SPOTS[craft] ?? SPOTS.aegis)[portrait ? 1 : 0];
  return {
    craft: SPOTS[craft] ? craft : "aegis", portrait, fov, viewW, viewH, imageW, imageH,
    holoX: imageW * 0.225, holoY: imageH * 0.27, holoW, holoH: holoW * 0.5,
    radarY: imageH * ((craft === GUNNER_SEAT ? 1 - spot.radarY : deckY(1 - spot.radarY)) - 0.5), radarScale: imageW * spot.radarScale * (craft === GUNNER_SEAT ? 1 : 0.85),
    dashX: imageW * spot.dashX, dashY: imageH * ((craft === GUNNER_SEAT ? 1 - spot.dashY : deckY(1 - spot.dashY)) - 0.5), dashW: imageW * spot.dashW,
    powerY: imageH * ((craft === GUNNER_SEAT ? 1 - spot.powerY : deckY(1 - spot.powerY)) - 0.5), powerW: imageW * (portrait ? 0.047 : 0.036),
    muzzleX: imageW * spot.muzzleX, muzzleY: imageH * (0.5 - spot.muzzleY),
  };
}
