import { supabase } from "@/integrations/supabase/client";

/**
 * The free demo of DTT Space Galaxy: three flights on this device without an account. After them, flying again needs a DTT account.
 * The count is kept on the device only; it is a courtesy gate, not a payment or access control.
 */
export const FREE_FLIGHTS = 3;
const FLOWN = "dtt-galaxy-demo-flights", OLD_FLOWN = "dtt-galaxy-demo-flown", WELCOMED = "dtt-galaxy-welcomed:";
/** Free flights already used on this device. A visitor who used the earlier single free flight has used one. */
export const demoFlights = (): number => {
  try {
    const saved = Number(window.localStorage.getItem(FLOWN));
    if (Number.isFinite(saved) && saved > 0) return Math.min(FREE_FLIGHTS, Math.floor(saved));
    return window.localStorage.getItem(OLD_FLOWN) === "1" ? 1 : 0;
  } catch { return 0; }
};
/** Counts one more free flight as used and returns the new count. */
export const markDemoFlown = (): number => {
  const used = Math.min(FREE_FLIGHTS, demoFlights() + 1);
  try { window.localStorage.setItem(FLOWN, String(used)); } catch { /* private browsing: the flight is still free */ }
  return used;
};
export const demoLeft = (used: number): number => Math.max(0, FREE_FLIGHTS - used);
/** A signed-in pilot always flies; a visitor flies three times. */
export const demoLocked = (signedIn: boolean, used: number): boolean => !signedIn && used >= FREE_FLIGHTS;

/** Asks for the welcome email once per account on this device; the server sends it only once per account whatever the device. */
export async function welcomePilot(userId: string): Promise<void> {
  try {
    if (window.localStorage.getItem(WELCOMED + userId)) return;
    const { data, error } = await supabase.functions.invoke("galaxy-welcome", { body: {} });
    if (!error && data?.ok) window.localStorage.setItem(WELCOMED + userId, "1");
  } catch { /* the welcome never blocks the game */ }
}
