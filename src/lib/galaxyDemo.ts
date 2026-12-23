import { supabase } from "@/integrations/supabase/client";

/**
 * DTT Space Galaxy is free to fly for everyone, as often as they like, with no account. Guest scores stay on the device;
 * country records, standings, stop-and-talk and station feeds need a DTT account and its own checks.
 */
const WELCOMED = "dtt-galaxy-welcomed:";

/** Asks for the welcome email once per account on this device; the server sends it only once per account whatever the device. */
export async function welcomePilot(userId: string): Promise<void> {
  try {
    if (window.localStorage.getItem(WELCOMED + userId)) return;
    const { data, error } = await supabase.functions.invoke("galaxy-welcome", { body: {} });
    if (!error && data?.ok) window.localStorage.setItem(WELCOMED + userId, "1");
  } catch { /* the welcome never blocks the game */ }
}
