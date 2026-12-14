import { supabase } from "@/integrations/supabase/client";
import type { StationCount } from "@/lib/galaxyStations";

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

/** Tells the server a signed-in pilot's flight has begun; a score is only accepted for a flight started this way. Visitors cause no request. */
export async function beginFlight(): Promise<void> {
  try { const { data } = await supabase.auth.getSession(); if (data.session) await supabase.rpc("begin_galaxy_flight"); } catch { /* the flight still flies; it just is not recorded */ }
}

/** The signed-in pilot's saved totals across every country they flew for, or null for a visitor. */
export async function loadMyRecord(): Promise<{ xp: number; flights: number; wins: number; kills: number; deaths: number; best: number } | null> {
  const { data: auth } = await supabase.auth.getSession(); if (!auth.session) return null;
  const { data, error } = await supabase.from("galaxy_pilot_records").select("xp, flights, wins, kills, deaths, best").eq("user_id", auth.session.user.id);
  if (error || !data?.length) return null;
  return data.reduce((sum, row) => ({ xp: sum.xp + row.xp, flights: sum.flights + row.flights, wins: sum.wins + row.wins, kills: sum.kills + row.kills, deaths: sum.deaths + row.deaths, best: Math.max(sum.best, row.best) }), { xp: 0, flights: 0, wins: 0, kills: 0, deaths: 0, best: 0 });
}

/** Active members per country, for the country stations. Totals only. */
export async function loadStations(): Promise<StationCount[]> {
  const { data, error } = await supabase.rpc("galaxy_station_population");
  if (error || !data) return [];
  return data.map(row => ({ country: row.country, members: Number(row.members), creators: Number(row.creators), fans: Number(row.fans) }));
}

export async function loadStandings(): Promise<CountryRecord[]> {
  const { data, error } = await supabase.rpc("galaxy_country_standings");
  if (error || !data) return [];
  return data.map(row => ({ country: row.country, pilots: Number(row.pilots), creators: Number(row.creators), fans: Number(row.fans), flights: Number(row.flights), wins: Number(row.wins), kills: Number(row.kills) }));
}
