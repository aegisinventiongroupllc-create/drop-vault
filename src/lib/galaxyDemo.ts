import { supabase } from "@/integrations/supabase/client";

/**
 * The free demo of DTT Space Galaxy: one flight on this device without an account. After it, flying again needs a DTT account.
 * The count is kept on the device only; it is a courtesy gate, not a payment or access control.
 */
const FLOWN = "dtt-galaxy-demo-flown", WELCOMED = "dtt-galaxy-welcomed:";
export const demoFlown = (): boolean => { try { return window.localStorage.getItem(FLOWN) === "1"; } catch { return false; } };
export const markDemoFlown = (): void => { try { window.localStorage.setItem(FLOWN, "1"); } catch { /* private browsing: the flight is still free */ } };
/** A signed-in pilot always flies; a visitor flies once. */
export const demoLocked = (signedIn: boolean, flown: boolean): boolean => !signedIn && flown;

/** Asks for the welcome email once per account on this device; the server sends it only once per account whatever the device. */
export async function welcomePilot(userId: string): Promise<void> {
  try {
    if (window.localStorage.getItem(WELCOMED + userId)) return;
    const { data, error } = await supabase.functions.invoke("galaxy-welcome", { body: {} });
    if (!error && data?.ok) window.localStorage.setItem(WELCOMED + userId, "1");
  } catch { /* the welcome never blocks the game */ }
}
