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
  // Long glowing beams: owner's pick across all four craft, keeping each craft's signature accent tint.
  aegis: { main: { wide: 1.45, long: 5.2, tint: "#ffffff", mix: 0.58, pulse: 0.08 }, side: { wide: 1.65, long: 3.4, tint: "#ff9a3d", mix: 0.35, pulse: 0.18 }, flash: { size: 1.35, rate: 29, tint: "#fff1d6", mix: 0.5 } },
  viper: { main: { wide: 1.2, long: 5.8, tint: "#7df3ff", mix: 0.48, pulse: 0.06 }, side: { wide: 1.1, long: 3.6, tint: "#c9a2ff", mix: 0.4, pulse: 0.08 }, flash: { size: 1.15, rate: 53, tint: "#7df3ff", mix: 0.45 } },
  storm: { main: { wide: 2.15, long: 5.0, tint: "#86b8ff", mix: 0.45, pulse: 0.14 }, side: { wide: 1.9, long: 3.2, tint: "#ffd36e", mix: 0.5, pulse: 0.22 }, flash: { size: 1.65, rate: 19, tint: "#bcd4ff", mix: 0.45 } },
  solnova: { main: { wide: 1.55, long: 4.9, tint: "#ffd36e", mix: 0.42, pulse: 0.2 }, side: { wide: 1.35, long: 3.8, tint: "#ff9a3d", mix: 0.5, pulse: 0.12 }, flash: { size: 1.3, rate: 41, tint: "#ffd36e", mix: 0.5 } },
};
const PLAIN: CraftLook = { main: { wide: 1.45, long: 4.8, tint: "#ffffff", mix: 0.4, pulse: 0.08 }, side: { wide: 1.3, long: 3.4, tint: "#ffffff", mix: 0.3, pulse: 0.08 }, flash: { size: 1.2, rate: 37, tint: "#ffffff", mix: 0.4 } };
export const gunLook = (craft: string): CraftLook => (GUN_LOOKS as Record<string, CraftLook>)[craft] ?? PLAIN;
