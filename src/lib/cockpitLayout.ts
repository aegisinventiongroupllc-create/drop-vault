/** Screen-filling cockpit artwork and the positions of its live instruments. */
export const COCKPIT_DISTANCE = 0.62;

export function baseCockpitFov(aspect: number) {
  const designHalfWidth = Math.tan(46 * Math.PI / 180);
  return Math.min(88, Math.max(40, 2 * Math.atan(designHalfWidth / Math.max(0.2, aspect)) * 180 / Math.PI));
}

export type CockpitLayout = ReturnType<typeof cockpitLayout>;
export function cockpitLayout(width: number, height: number) {
  const aspect = width / Math.max(1, height), portrait = aspect < 0.85;
  const imageAspect = portrait ? 9 / 16 : 16 / 9, fov = baseCockpitFov(aspect);
  const viewH = 2 * COCKPIT_DISTANCE * Math.tan(fov * Math.PI / 360), viewW = viewH * aspect;
  const imageW = Math.max(viewW, viewH * imageAspect), imageH = imageW / imageAspect;
  const holoW = imageW * (portrait ? 0.24 : 0.16);
  return {
    portrait, fov, imageW, imageH,
    holoX: imageW * 0.225, holoY: imageH * 0.27, holoW, holoH: holoW * 0.5,
    radarY: imageH * (0.5 - (portrait ? 0.713 : 0.672)), radarScale: imageW * 0.65,
    dashX: imageW * (portrait ? 0.265 : 0.25), dashW: imageW * (portrait ? 0.14 : 0.09),
    powerY: imageH * (0.5 - (portrait ? 0.82 : 0.79)), powerW: imageW * (portrait ? 0.047 : 0.036),
    muzzleX: imageW * (portrait ? 0.3 : 0.115), muzzleY: imageH * (0.5 - (portrait ? 0.59 : 0.44)),
  };
}
