import { supabase } from "@/integrations/supabase/client";
import { creatorHandle } from "@/lib/creatorSharing";

/** A creator the owner hand-picked to fly through the footer sky: profile picture, country and handle only. */
export type ShootingStar = { handle: string; country: string | null; photo: string };

export const STAR_COPY = {
  hint: "Catch a shooting star to meet the first stars of DTT in your country, then jump on their teaser feed to show support.",
  caught: "You caught a star",
  first: "One of the first stars of DTT",
  profile: "SEE THEIR PROFILE",
  gate: "18+ only. Sign in and confirm your age to visit their profile, watch their latest teaser feed posts, and unlock their private vault.",
  none: "The first stars are still being chosen. Check back soon.",
  still: "CATCH A STAR",
} as const;

/** Pictures are shown only on a device where the 18+ entry confirmation was already given. */
export function canCatchStars(): boolean {
  try { return Boolean(localStorage.getItem("dtt_age_consent_receipt")); } catch { return false; }
}

/** Region of the device language, used only to prefer nearby stars; never stored. */
export function visitorCountryHint(language = typeof navigator === "undefined" ? "" : navigator.language): string | undefined {
  const region = /[-_]([A-Za-z]{2})\b/.exec(language ?? "")?.[1];
  return region ? region.toUpperCase() : undefined;
}

let located: string | undefined;
/** The region check already knows where the device is; kept in memory for this visit only, never stored. */
export function rememberVisitorCountry(code?: string | null): void {
  located = code && /^[A-Za-z]{2}$/.test(code) ? code.toUpperCase() : undefined;
}
/** Where the device is when known, otherwise the region of its language. */
export const visitorCountry = (): string | undefined => located ?? visitorCountryHint();

export function parseStars(payload: unknown): ShootingStar[] {
  const rows = (payload as { stars?: unknown })?.stars;
  if (!Array.isArray(rows)) return [];
  return rows.flatMap(row => {
    const handle = creatorHandle((row as ShootingStar)?.handle);
    const photo = (row as ShootingStar)?.photo;
    const country = (row as ShootingStar)?.country;
    if (!handle || typeof photo !== "string" || !photo.startsWith("https://")) return [];
    return [{ handle, photo, country: typeof country === "string" && /^[A-Za-z]{2}$/.test(country) ? country.toUpperCase() : null }];
  });
}

/** Stars from the visitor's country come first; the same star is not handed out twice in a row when another exists. */
export function pickStar(stars: ShootingStar[], lastHandle?: string | null, country?: string, random: () => number = Math.random): ShootingStar | null {
  const fresh = stars.filter(star => star.handle !== lastHandle);
  const pool = fresh.length ? fresh : stars;
  const local = country ? pool.filter(star => star.country === country) : [];
  const choices = local.length ? local : pool;
  return choices.length ? choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))] : null;
}

const KEEP_MS = 4 * 60 * 1000; // picture links last five minutes
let cache: { at: number; stars: ShootingStar[] } | undefined;
export async function loadShootingStars(now = Date.now()): Promise<ShootingStar[]> {
  if (cache && now - cache.at < KEEP_MS) return cache.stars;
  const country = visitorCountry();
  const { data, error } = await supabase.functions.invoke("shooting-stars", { body: country ? { country } : {} });
  if (error) throw error;
  cache = { at: now, stars: parseStars(data) };
  return cache.stars;
}
export const forgetShootingStars = () => { cache = undefined; };
