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
    { radarY: 0.672, radarScale: 0.65, dashX: 0.25, dashY: 0.672, dashW: 0.09, powerY: 0.79, muzzleX: 0.115, muzzleY: 0.44 },
    { radarY: 0.713, radarScale: 0.65, dashX: 0.265, dashY: 0.713, dashW: 0.14, powerY: 0.82, muzzleX: 0.3, muzzleY: 0.59 },
  ],
  viper: [
    { radarY: 0.812, radarScale: 0.85, dashX: 0.185, dashY: 0.83, dashW: 0.085, powerY: 0.955, muzzleX: 0.11, muzzleY: 0.592 },
    { radarY: 0.74, radarScale: 1.55, dashX: 0.285, dashY: 0.74, dashW: 0.15, powerY: 0.865, muzzleX: 0.148, muzzleY: 0.578 },
  ],
  storm: [
    { radarY: 0.808, radarScale: 0.85, dashX: 0.19, dashY: 0.815, dashW: 0.09, powerY: 0.96, muzzleX: 0, muzzleY: 0.44 },
    { radarY: 0.789, radarScale: 1.55, dashX: 0.265, dashY: 0.772, dashW: 0.14, powerY: 0.905, muzzleX: 0, muzzleY: 0.5 },
  ],
  solnova: [
    { radarY: 0.84, radarScale: 0.62, dashX: 0.165, dashY: 0.865, dashW: 0.06, powerY: 0.965, muzzleX: 0.25, muzzleY: 0.645 },
    { radarY: 0.79, radarScale: 1.15, dashX: 0.24, dashY: 0.795, dashW: 0.11, powerY: 0.9, muzzleX: 0.23, muzzleY: 0.64 },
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
  aegis: [{ x: 0.23, y: 0.82, rx: 0.12, ry: 0.2 }, { x: 0.22, y: 0.88, rx: 0.19, ry: 0.13 }],
  solnova: [{ x: 0.17, y: 0.87, rx: 0.1, ry: 0.17 }, { x: 0.15, y: 0.89, rx: 0.16, ry: 0.12 }],
  storm: [{ x: 0.16, y: 0.88, rx: 0.11, ry: 0.16 }, { x: 0.14, y: 0.87, rx: 0.16, ry: 0.13 }],
  viper: [{ x: 0.15, y: 0.87, rx: 0.1, ry: 0.16 }, { x: 0.15, y: 0.85, rx: 0.16, ry: 0.13 }],
};
/** The gunner seat picture has no gloves to move. */
const NO_HANDS: HandSpot = { x: -1, y: -1, rx: 0.01, ry: 0.01 };
export const handSpot = (craft: string, portrait: boolean): HandSpot => craft === GUNNER_SEAT ? NO_HANDS : (HANDS[craft] ?? HANDS.aegis)[portrait ? 1 : 0];

/** What the pilot is doing this instant, as the cockpit needs it. Speeds and turn rates are -1..1 or 0..1. */
export type PilotAct = { throttle: number; boosting: boolean; braking: boolean; pitch: number; yaw: number; firing: boolean; /** 1 right after a missile leaves, fading to 0. */ launch: number; t: number };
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

export type CockpitLayout = ReturnType<typeof cockpitLayout>;
export function cockpitLayout(width: number, height: number, craft = "aegis") {
  const aspect = width / Math.max(1, height), portrait = aspect < 0.85;
  const imageAspect = portrait ? 9 / 16 : 16 / 9, fov = baseCockpitFov(aspect);
  const viewH = 2 * COCKPIT_DISTANCE * Math.tan(fov * Math.PI / 360), viewW = viewH * aspect;
  const imageW = Math.max(viewW, viewH * imageAspect), imageH = imageW / imageAspect;
  const holoW = imageW * (portrait ? 0.24 : 0.16), spot = (SPOTS[craft] ?? SPOTS.aegis)[portrait ? 1 : 0];
  return {
    craft: SPOTS[craft] ? craft : "aegis", portrait, fov, imageW, imageH,
    holoX: imageW * 0.225, holoY: imageH * 0.27, holoW, holoH: holoW * 0.5,
    radarY: imageH * (0.5 - spot.radarY), radarScale: imageW * spot.radarScale,
    dashX: imageW * spot.dashX, dashY: imageH * (0.5 - spot.dashY), dashW: imageW * spot.dashW,
    powerY: imageH * (0.5 - spot.powerY), powerW: imageW * (portrait ? 0.047 : 0.036),
    muzzleX: imageW * spot.muzzleX, muzzleY: imageH * (0.5 - spot.muzzleY),
  };
}
