/**
 * The game's own backend, separate from the main DTT backend, used only for the live match queue (a shared room, no stored rows).
 * It never touches DTT sign-in, profiles, media or payments. Only publishable values belong here.
 * Until the owner supplies them, the lobby runs locally with computer pilots.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { lobbyRow, parseLobbyRow, parseMatchCall, type LobbyPilot, type MatchCall, type ModeId, type Waiting } from "@/lib/matchLobby";

export const DOGFIGHT_BACKEND = { url: "https://aqfuaeestlexmgnekzsc.supabase.co", publishableKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFxZnVhZWVzdGxleG1nbmVrenNjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxMzg3NDEsImV4cCI6MjExMjcxNDc0MX0.rfxlY91-B5jrJpt_uc79f_jyDFuV3Mx-27xyTT0WGYw" };

export const dogfightSupabase: SupabaseClient | null = DOGFIGHT_BACKEND.url && DOGFIGHT_BACKEND.publishableKey
  ? createClient(DOGFIGHT_BACKEND.url, DOGFIGHT_BACKEND.publishableKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "dtt-dogfight" } })
  : null;

/** A place in a station queue. `ping` is null when the queue could not be reached and the lobby runs locally. */
export type LobbySeat = { ping: number | null; /** Every real pilot searching this game right now, this pilot included. */ waiting: () => Waiting[]; /** Tells the picked pilots their match is called. */ call: (match: MatchCall) => void; leave: () => void };
const LOCAL: LobbySeat = { ping: null, waiting: () => [], call: () => undefined, leave: () => undefined };
const JOIN_MS = 6000;

/** Anonymous sector occupancy only: no messages, names, country of origin, pictures or account ids. */
export function watchExplorers(sector: string, onCount: (count: number) => void): () => void {
  const db = dogfightSupabase;
  onCount(1);
  if (!db || !/^[A-Z]{2}$/.test(sector)) return () => undefined;
  let open = true;
  const channel = db.channel(`explore:${sector}`, { config: { presence: { key: crypto.randomUUID() } } });
  const count = () => { if (open) onCount(Math.max(1, Object.keys(channel.presenceState()).length)); };
  channel.on("presence", { event: "sync" }, count).subscribe(status => {
    if (!open) return;
    if (status === "SUBSCRIBED") void channel.track({ exploring: true }).then(result => { if (open && result !== "ok") onCount(1); });
    else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") onCount(1);
  });
  return () => { open = false; void db.removeChannel(channel); };
}

/**
 * Join a station queue: every pilot searching the same game at the same station shares one live room, sees who else is waiting
 * and hears when the pilot first in line calls a match. Nothing is stored: a pilot is listed only while their search is open.
 * Any failure falls back to the local lobby.
 */
export function joinLobby(me: LobbyPilot, station: string, mode: ModeId, onMatch: (match: MatchCall) => void): Promise<LobbySeat> {
  const db = dogfightSupabase; if (!db) return Promise.resolve(LOCAL);
  return new Promise<LobbySeat>(resolve => {
    let open = true, settled = false;
    const began = performance.now(), at = Date.now();
    const channel = db.channel(`lobby:${station}:${mode}`, { config: { presence: { key: me.id }, broadcast: { self: false } } });
    // Leaving closes the room, which reports CLOSED back to the listener below: leave only once.
    const leave = () => { if (!open) return; open = false; void db.removeChannel(channel); };
    const settle = (seat: LobbySeat) => { if (settled) return; settled = true; window.clearTimeout(timer); resolve(seat); };
    const timer = window.setTimeout(() => { leave(); settle(LOCAL); }, JOIN_MS);
    const waiting = (): Waiting[] => {
      if (!open) return [];
      const list: Waiting[] = [], seen = new Set<string>();
      for (const metas of Object.values(channel.presenceState() as Record<string, unknown[]>)) {
        const meta = metas[0] as { at?: unknown } | undefined, pilot = parseLobbyRow(meta), since = Number(meta?.at);
        if (pilot && Number.isFinite(since) && !seen.has(pilot.id)) { seen.add(pilot.id); list.push({ pilot, at: since }); }
      }
      return list;
    };
    channel
      // Listening is what switches the shared "who is searching" list on; it is read on demand through waiting().
      .on("presence", { event: "sync" }, () => undefined)
      .on("broadcast", { event: "match" }, message => { const match = parseMatchCall(message.payload, mode); if (open && match && match.members.some(pilot => pilot.id === me.id)) onMatch(match); })
      .subscribe(status => {
        if (status === "SUBSCRIBED") {
          void channel.track({ ...lobbyRow(me), at }).then(() => settle({ ping: Math.round(performance.now() - began), waiting, leave,
            call: match => { if (open) void channel.send({ type: "broadcast", event: "match", payload: { id: match.id, seed: match.seed, home: match.home, members: match.members.map(lobbyRow) } }); } }));
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") { if (!settled) { settle(LOCAL); leave(); } }
      });
  });
}
