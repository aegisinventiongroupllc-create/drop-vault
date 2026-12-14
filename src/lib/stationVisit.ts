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
