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
export const COCKPIT_CRAFT = Object.keys(SPOTS);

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
