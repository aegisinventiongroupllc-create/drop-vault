/**
 * The game's own backend, separate from the main DTT backend, used only for the multiplayer lobby table.
 * It never touches DTT sign-in, profiles, media or payments. Only publishable values belong here.
 * Until the owner supplies them, the lobby runs locally with computer pilots.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { parseLobbyRow, type LobbyPilot, type ModeId } from "@/lib/matchLobby";

export const DOGFIGHT_BACKEND = { url: "https://aqfuaeestlexmgnekzsc.supabase.co", publishableKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFxZnVhZWVzdGxleG1nbmVrenNjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxMzg3NDEsImV4cCI6MjExMjcxNDc0MX0.rfxlY91-B5jrJpt_uc79f_jyDFuV3Mx-27xyTT0WGYw" };
const TABLE = "dogfight_lobby_players";

export const dogfightSupabase: SupabaseClient | null = DOGFIGHT_BACKEND.url && DOGFIGHT_BACKEND.publishableKey
  ? createClient(DOGFIGHT_BACKEND.url, DOGFIGHT_BACKEND.publishableKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "dtt-dogfight" } })
  : null;

export type LobbySeat = { ping: number | null; leave: () => void };
const LOCAL: LobbySeat = { ping: null, leave: () => undefined };

/** Join a station queue and hear about other pilots searching the same playlist. Any failure falls back to the local lobby. */
export async function joinLobby(me: LobbyPilot, station: string, mode: ModeId, onPilot: (pilot: LobbyPilot) => void): Promise<LobbySeat> {
  const db = dogfightSupabase; if (!db) return LOCAL;
  let open = true;
  const take = (row: unknown) => { const pilot = parseLobbyRow(row); if (open && pilot && pilot.id !== me.id) onPilot(pilot); };
  const channel = db.channel(`lobby:${station}:${mode}:${me.id}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: TABLE, filter: `station=eq.${station}` }, change => { if ((change.new as { mode?: string }).mode === mode) take(change.new); })
    .subscribe();
  const leave = () => { open = false; void db.removeChannel(channel); };
  try {
    const began = performance.now();
    const { error } = await db.from(TABLE).insert({ session_id: me.id, station, mode, callsign: me.callsign, badge: me.badge, craft: me.craft, pilot_rank: me.rank, country: me.country });
    if (error) throw error;
    const ping = Math.round(performance.now() - began);
    const { data } = await db.from(TABLE).select("session_id,callsign,badge,craft,pilot_rank,country").eq("station", station).eq("mode", mode).order("joined_at", { ascending: false }).limit(12);
    (data ?? []).forEach(take);
    return { ping, leave };
  } catch { leave(); return LOCAL; }
}
