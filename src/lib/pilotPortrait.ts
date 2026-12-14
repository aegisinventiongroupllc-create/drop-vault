/**
 * The pilot's portrait for DTT Space Galaxy, made from a photo of the pilot in the look they chose:
 * a look-alike, a discreet cartoon, or their own photo unchanged.
 * It is kept on this device only, under the account that made it, and never sent to the game lobby.
 */
export const PILOT_LOOKS = ["lookalike", "discreet", "real"] as const;
export type PilotLook = (typeof PILOT_LOOKS)[number];
/** Only the unchanged photo is made on the device; the other looks are drawn for signed-in pilots. */
export const lookNeedsAccount = (look: PilotLook) => look !== "real";
/** A visitor's own-photo portrait is kept apart from every account's. */
export const GUEST_PILOT = "guest";
const PREFIX = "dtt-galaxy-pilot:";
const SAFE = /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
/** About 300 KB of picture: far more than the small portrait needs, small enough for device storage. */
const MAX_LENGTH = 400_000;
export const validPortrait = (value: unknown): value is string => typeof value === "string" && value.length <= MAX_LENGTH && SAFE.test(value);

let shown: string | null = null;
const listeners = new Set<() => void>();
const show = (value: string | null) => { shown = value; listeners.forEach(listener => listener()); };
export const subscribePilot = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
/** The portrait on screen right now: the signed-in account's own, or none. */
export const shownPilot = () => shown;

/** Shows the portrait saved by this account on this device; another account or a visitor never sees it. */
export function openPilotPortrait(userId: string): string | null {
  let saved: string | null = null;
  try { const raw = window.localStorage.getItem(PREFIX + userId); saved = validPortrait(raw) ? raw : null; } catch { /* private browsing */ }
  show(saved);
  return saved;
}
export function savePilotPortrait(userId: string, dataUrl: string): boolean {
  if (!userId || !validPortrait(dataUrl)) return false;
  try { window.localStorage.setItem(PREFIX + userId, dataUrl); } catch { /* storage full or private browsing: the portrait lasts for this visit */ }
  show(dataUrl);
  return true;
}
export function clearPilotPortrait(userId: string): void {
  try { window.localStorage.removeItem(PREFIX + userId); } catch { /* nothing saved */ }
  show(null);
}

/** Crops the finished portrait to a small square so it fits device storage. */
export async function shrinkPortrait(dataUrl: string, side = 320): Promise<string> {
  const image = new Image();
  await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("unreadable")); image.src = dataUrl; });
  const canvas = document.createElement("canvas"), cut = Math.min(image.naturalWidth, image.naturalHeight);
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext("2d");
  if (!ctx || !cut) throw new Error("unreadable");
  ctx.drawImage(image, (image.naturalWidth - cut) / 2, (image.naturalHeight - cut) / 2, cut, cut, 0, 0, side, side);
  return canvas.toDataURL("image/jpeg", 0.86);
}
