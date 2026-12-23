/**
 * The pilot's own neon picks for the suit's veins and the halo ring round their picture. The jet's neon lives in the ship build.
 * Null means "same as the jet", so one tap on the jet colour lights all three until the pilot picks otherwise. Kept on this device only.
 */
const KEYS = { suit: "dtt-galaxy-neon-suit", halo: "dtt-galaxy-neon-halo" } as const;
export type NeonPart = keyof typeof KEYS;
const HEX = /^#[0-9a-f]{6}$/i;
export const validNeon = (value: unknown): value is string => typeof value === "string" && HEX.test(value);

let picks: Record<NeonPart, string | null> | null = null;
const listeners = new Set<() => void>();
function load(): Record<NeonPart, string | null> {
  if (picks) return picks;
  const read = (part: NeonPart) => { try { const saved = window.localStorage.getItem(KEYS[part]); return validNeon(saved) ? saved.toLowerCase() : null; } catch { return null; } };
  return (picks = { suit: read("suit"), halo: read("halo") });
}
export const subscribeNeon = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const shownSuit = () => load().suit;
export const shownHalo = () => load().halo;
/** Saves one pick; null (or anything that is not a colour) goes back to matching the jet. */
export function setNeonPart(part: NeonPart, hex: string | null): void {
  const next = validNeon(hex) ? hex.toLowerCase() : null;
  picks = { ...load(), [part]: next };
  try { if (next) window.localStorage.setItem(KEYS[part], next); else window.localStorage.removeItem(KEYS[part]); } catch { /* lasts for this visit */ }
  listeners.forEach(listener => listener());
}
/** For tests: forget what was read from the device. */
export function resetNeonParts(): void { picks = null; }
