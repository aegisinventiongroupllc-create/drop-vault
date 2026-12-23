import type { CraftId } from "@/lib/shipBuild";

/**
 * How each craft's gunfire is drawn. Looks only: damage, rate, reach and heat come from the shared loadout in
 * lib/shipBuild and are the same for every craft, so nothing here may change what a shot does.
 */
export type GunLook = {
  /** Streak thickness and length, as multiples of the plain tracer. */
  wide: number; long: number;
  /** Accent colour blended into the pilot's neon by `mix` (0 keeps the neon, 1 is all accent). */
  tint: string; mix: number;
  /** Share of the thickness that throbs along the shot's flight; still with reduced motion. */
  pulse: number;
};
export type CraftLook = { main: GunLook; side: GunLook; flash: { size: number; rate: number; tint: string; mix: number } };

export const GUN_LOOKS: Record<CraftId, CraftLook> = {
  // Twin lasers: long white-hot beams. Plasma turret: short fat pulses.
  aegis: { main: { wide: 1.15, long: 3.2, tint: "#ffffff", mix: 0.55, pulse: 0 }, side: { wide: 1.9, long: 0.75, tint: "#ff9a3d", mix: 0.3, pulse: 0.25 }, flash: { size: 1.25, rate: 29, tint: "#fff1d6", mix: 0.5 } },
  // Ion repeaters: needle-thin beams. Pulse lasers: quick slim dashes.
  viper: { main: { wide: 0.85, long: 4.4, tint: "#7df3ff", mix: 0.4, pulse: 0 }, side: { wide: 0.75, long: 1.5, tint: "#c9a2ff", mix: 0.35, pulse: 0 }, flash: { size: 0.95, rate: 53, tint: "#7df3ff", mix: 0.45 } },
  // Particle lance: a heavy thick bolt. EMP pulses: short glowing bursts.
  storm: { main: { wide: 2.7, long: 2.5, tint: "#5c9bff", mix: 0.35, pulse: 0.18 }, side: { wide: 2.5, long: 0.5, tint: "#ffd36e", mix: 0.5, pulse: 0.4 }, flash: { size: 1.6, rate: 19, tint: "#bcd4ff", mix: 0.4 } },
  // Siphon blasters: throbbing plasma. Fusion cannons: hot gold bolts.
  solnova: { main: { wide: 1.7, long: 1.6, tint: "#ffd36e", mix: 0.3, pulse: 0.45 }, side: { wide: 1.4, long: 2.1, tint: "#ff9a3d", mix: 0.5, pulse: 0.1 }, flash: { size: 1.15, rate: 41, tint: "#ffd36e", mix: 0.5 } },
};
const PLAIN: CraftLook = { main: { wide: 1.5, long: 1.7, tint: "#ffffff", mix: 0, pulse: 0 }, side: { wide: 1.2, long: 1.7, tint: "#ffffff", mix: 0, pulse: 0 }, flash: { size: 1, rate: 37, tint: "#ffffff", mix: 0 } };
export const gunLook = (craft: string): CraftLook => (GUN_LOOKS as Record<string, CraftLook>)[craft] ?? PLAIN;
