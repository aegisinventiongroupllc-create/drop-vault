/**
 * DTT Space Galaxy lobby rules: stations, playlists and the Alpha/Bravo roster. Pure, so they can be tested.
 * Real pilots come from the separate game backend; open slots are always filled by computer pilots.
 */
import { CRAFT, type CraftId } from "@/lib/shipBuild";
import { newPilot } from "@/lib/dogfight";

export const LOBBY = { size: 8, fillMs: 4500, countdown: 5 } as const;
export const MODES = [
  { id: "tdm", name: "TEAM DOGFIGHT", tag: "4v4" },
  { id: "ctf", name: "CAPTURE THE BEACON", tag: "CTF" },
  { id: "hardpoint", name: "ORBITAL HARDPOINT", tag: "HP" },
] as const;
export type ModeId = (typeof MODES)[number]["id"];
export const GLOBAL_STATION = "GLOBAL";
const STATIONS = ["US", "JP", "GB", GLOBAL_STATION] as const;
/** The pilot's own country station comes first, then the standing stations and Global Orbit. */
export function stationsFor(home?: string | null): string[] {
  const own = home && /^[A-Z]{2}$/.test(home) ? [home] : [];
  return [...new Set([...own, ...STATIONS])];
}

export type LobbyPilot = { id: string; callsign: string; badge: "creator" | "fan"; craft: CraftId; rank: number; country: string; ai: boolean };
const CALLSIGN = /^[A-Z]{3,8}-\d{2}$/;

export type RosterGroup = { country: string; pilots: LobbyPilot[] };
/**
 * Everyone in the match grouped by where they are from, highest rank first: inside each country, and between countries by their best pilot.
 * Pilots with no country are listed last.
 */
export function rosterByCountry(pilots: LobbyPilot[]): RosterGroup[] {
  const groups = new Map<string, LobbyPilot[]>();
  for (const pilot of pilots) groups.set(pilot.country, [...(groups.get(pilot.country) ?? []), pilot]);
  return [...groups.entries()].map(([country, list]) => ({ country, pilots: [...list].sort((a, b) => b.rank - a.rank || a.callsign.localeCompare(b.callsign)) }))
    .sort((a, b) => Number(!a.country) - Number(!b.country) || b.pilots[0].rank - a.pilots[0].rank || b.pilots.length - a.pilots.length || a.country.localeCompare(b.country));
}

/** A row from the game backend is outside data: anything malformed is dropped. */
export function parseLobbyRow(row: unknown): LobbyPilot | null {
  const r = row as Record<string, unknown> | null;
  if (!r || typeof r.session_id !== "string" || typeof r.callsign !== "string" || !CALLSIGN.test(r.callsign)) return null;
  const craft = CRAFT.find(item => item.id === r.craft); if (!craft) return null;
  const rank = Number(r.pilot_rank);
  return { id: r.session_id, callsign: r.callsign, badge: r.badge === "creator" ? "creator" : "fan", craft: craft.id, rank: rank >= 1 && rank <= 5 ? Math.floor(rank) : 1,
    country: typeof r.country === "string" && /^[A-Z]{2}$/.test(r.country) ? r.country : "", ai: false };
}

/** Computer pilots waiting to fill open slots. They are labelled as computer pilots and never carry a creator badge. */
export function aiPool(random: () => number, count: number = LOBBY.size - 1): LobbyPilot[] {
  const pool: LobbyPilot[] = [], used = new Set<string>();
  for (let guard = 0; pool.length < count && guard < 200; guard++) {
    const pilot = newPilot(random); if (used.has(pilot.name)) continue; used.add(pilot.name);
    pool.push({ id: `ai-${pool.length}`, callsign: pilot.name, badge: "fan", craft: CRAFT[Math.min(CRAFT.length - 1, Math.floor(random() * CRAFT.length))].id, rank: 1 + Math.min(4, Math.floor(random() * 5)), country: pilot.country, ai: true });
  }
  return pool;
}

/** The locked roster: this pilot, then real pilots, then computer pilots until all eight seats are taken. Seats alternate Alpha, Bravo. */
export function buildRoster(me: LobbyPilot, real: LobbyPilot[], pool: LobbyPilot[]): { all: LobbyPilot[]; alpha: LobbyPilot[]; bravo: LobbyPilot[] } {
  const seen = new Set([me.id]), names = new Set([me.callsign]), all = [me];
  for (const pilot of real) { if (all.length >= LOBBY.size) break; if (pilot.ai || seen.has(pilot.id)) continue; seen.add(pilot.id); names.add(pilot.callsign); all.push(pilot); }
  for (const pilot of pool) { if (all.length >= LOBBY.size) break; if (names.has(pilot.callsign)) continue; names.add(pilot.callsign); all.push(pilot); }
  return { all, alpha: all.filter((_, seat) => seat % 2 === 0), bravo: all.filter((_, seat) => seat % 2 === 1) };
}

/** How many seats show after this long searching: the roster fills evenly across the search. */
export const revealed = (elapsedMs: number, total: number = LOBBY.size): number => Math.max(1, Math.min(total, 1 + Math.floor((elapsedMs / LOBBY.fillMs) * (total - 1))));

const KEY = "dtt-galaxy-callsign";
export function myCallsign(): string {
  try { const saved = window.localStorage.getItem(KEY); if (saved && CALLSIGN.test(saved)) return saved; } catch { /* private browsing */ }
  const name = newPilot(Math.random).name;
  try { window.localStorage.setItem(KEY, name); } catch { /* lasts for this visit */ }
  return name;
}
