import { isBlockedCountry } from "@/lib/restrictedCountries";

/** The country station a visitor arrives from (`?station=CA`), or null. Anything that is not an open two-letter country is ignored. */
export function stationVisit(search: string): string | null {
  const code = (new URLSearchParams(search).get("station") ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) && !isBlockedCountry(code) ? code : null;
}
/** The link from a station to its country's creator feed. It only chooses the country: sign-in, 18+ and paid entry still apply. */
export function stationFeedLink(code: string | null | undefined): string {
  const station = stationVisit(`?station=${code ?? ""}`);
  return station ? `/?nointro=1&station=${station}` : "/?nointro=1";
}
/** The countries the wormholes of a sector lead to: the pilot's own first, never the sector they are already in or a blocked country. */
export function gateCountries(current: string, home: string | null | undefined, count: number): string[] {
  return [...new Set([...(home ? [home] : []), "US", "CA", "GB", "JP", "BR", "MX", "FR", "DE", "AU"])].filter(code => /^[A-Z]{2}$/.test(code) && code !== current && !isBlockedCountry(code)).slice(0, count);
}
