import { supabase } from "@/integrations/supabase/client";

/** One country's line in the Galaxy Fighter record: totals only, never who the pilots are. */
export type CountryRecord = { country: string; pilots: number; creators: number; fans: number; flights: number; wins: number; kills: number };
export type RankedRecord = CountryRecord & { rank: number; home: boolean };

/** The lines to show: the leading countries, plus the pilot's own country with its true rank when it is further down. */
export function standingsFor(records: CountryRecord[], home: string | undefined, top = 5): RankedRecord[] {
  const mine = home?.toUpperCase();
  const ranked = records.map((record, index) => ({ ...record, rank: index + 1, home: record.country === mine }));
  const shown = ranked.slice(0, top), own = ranked.find(record => record.home);
  if (own && own.rank > top) shown.push(own);
  return shown;
}

/** Adds a finished flight to the signed-in pilot's country. Visitors who are not signed in are not recorded. */
export async function saveFlight(country: string | undefined, kills: number, won: boolean): Promise<"saved" | "guest" | "skipped"> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return "guest";
  if (!country) return "skipped";
  const { data: saved, error } = await supabase.rpc("record_galaxy_flight", { _country: country, _kills: Math.max(0, Math.floor(kills)), _won: won });
  return !error && saved ? "saved" : "skipped";
}

export async function loadStandings(): Promise<CountryRecord[]> {
  const { data, error } = await supabase.rpc("galaxy_country_standings");
  if (error || !data) return [];
  return data.map(row => ({ country: row.country, pilots: Number(row.pilots), creators: Number(row.creators), fans: Number(row.fans), flights: Number(row.flights), wins: Number(row.wins), kills: Number(row.kills) }));
}
