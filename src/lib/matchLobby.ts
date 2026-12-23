/**
 * DTT Space Galaxy lobby rules: stations, playlists and the Alpha/Bravo roster. Pure, so they can be tested.
 * Real pilots come from the separate game backend; open slots are always filled by computer pilots.
 */
import { CRAFT, type CraftId } from "@/lib/shipBuild";
import { GAME, newPilot, type GameMode } from "@/lib/dogfight";

/** After a match is found the pilot gets `countdown` seconds to check stats or a creator feed; the last `beeps` seconds sound a tick. */
export const LOBBY = { size: 8, fillMs: 4500, countdown: 60, beeps: 5 } as const;
/** Every playlist is a real game with its own way to win (rules in lib/dogfight); `help` names the line that explains it. */
export const MODES = [
  { id: "tdm", name: "TEAM DOGFIGHT", tag: "4v4", help: "howTdm" },
  { id: "ctf", name: "CAPTURE THE BEACON", tag: "CTF", help: "howCtf" },
  { id: "hardpoint", name: "ORBITAL HARDPOINT", tag: "HP", help: "howHardpoint" },
  { id: "cvf", name: "CREATORS VS FANS", tag: "10v10", help: "howCvf" },
] as const satisfies readonly { id: GameMode; name: string; tag: string; help: string }[];
export type ModeId = GameMode;
/** Seats in a match: ten a side for creators against fans, four a side otherwise. */
export const seatsFor = (mode: ModeId): number => (mode === "cvf" ? GAME.teamSize * 2 : LOBBY.size);
export const GLOBAL_STATION = "GLOBAL";
const STATIONS = ["US", "JP", "GB", GLOBAL_STATION] as const;
/** The pilot's own country station comes first, then the standing stations and Global Orbit. */
export function stationsFor(home?: string | null): string[] {
  const own = home && /^[A-Z]{2}$/.test(home) ? [home] : [];
  return [...new Set([...own, ...STATIONS])];
}

export type LobbyPilot = { id: string; callsign: string; badge: "creator" | "fan"; craft: CraftId; rank: number; country: string; ai: boolean; /** Set when the roster locks: 0 is this pilot's own team, 1 the other team. */ side?: 0 | 1 };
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

/** How many computer wingmen from the pilot's own country join their team outside creators against fans. */
export const HOME_WINGMEN = 2;
/**
 * Where the first computer pilots are from. Seats are dealt other team, own team, so the odd places are this pilot's wingmen:
 * they fly the pilot's own flag, so there is always a same-country jet to link with. Creators vs Fans keeps five and five:
 * the pilot's country (USA when unknown) on their side, USA and Canada across.
 */
export function seedCountries(mode: ModeId, home?: string | null): (string | undefined)[] {
  const own = home && /^[A-Z]{2}$/.test(home) ? home : null;
  if (mode === "cvf") {
    const mates = own ?? "US", foes = mates === "US" ? ["CA"] : mates === "CA" ? ["US"] : ["US", "CA"];
    return Array.from({ length: 10 }, (_, place) => (place % 2 ? mates : foes[(place >> 1) % foes.length]));
  }
  return own ? Array.from({ length: HOME_WINGMEN * 2 }, (_, place) => (place % 2 ? own : undefined)) : [];
}

/** Computer pilots waiting to fill open slots. They are labelled as computer pilots and never carry a creator badge. */
export function aiPool(random: () => number, count: number = LOBBY.size - 1, mode: ModeId = "tdm", home?: string | null): LobbyPilot[] {
  const pool: LobbyPilot[] = [], used = new Set<string>();
  const seededCountries = seedCountries(mode, home);
  for (let guard = 0; pool.length < count && guard < 200; guard++) {
    const pilot = newPilot(random); if (used.has(pilot.name)) continue; used.add(pilot.name);
    const country = seededCountries[pool.length] ?? pilot.country;
    pool.push({ id: `ai-${pool.length}`, callsign: pilot.name, badge: "fan", craft: CRAFT[Math.min(CRAFT.length - 1, Math.floor(random() * CRAFT.length))].id, rank: 1 + Math.min(4, Math.floor(random() * 5)), country, ai: true });
  }
  return pool;
}

/**
 * The locked roster: this pilot, then real pilots, then computer pilots until every seat is taken. Alpha is this pilot's team.
 * Seats alternate Alpha, Bravo, except creators against fans: there real pilots sit with their own kind (creators on one team, fans on
 * the other), and computer pilots fill both teams without ever carrying a creator badge.
 */
export function buildRoster(me: LobbyPilot, real: LobbyPilot[], pool: LobbyPilot[], mode: ModeId = "tdm"): { all: LobbyPilot[]; alpha: LobbyPilot[]; bravo: LobbyPilot[] } {
  const size = seatsFor(mode), half = size / 2, seen = new Set([me.id]), names = new Set([me.callsign]);
  const alpha: LobbyPilot[] = [{ ...me, side: 0 }], bravo: LobbyPilot[] = [];
  const seat = (pilot: LobbyPilot, mine: boolean) => { const team = mine ? alpha : bravo; if (team.length >= half) return false; names.add(pilot.callsign); team.push({ ...pilot, side: mine ? 0 : 1 }); return true; };
  /** Outside creators against fans the next pilot takes the emptier team, which alternates the seats. */
  const even = () => alpha.length <= bravo.length;
  for (const pilot of real) { if (pilot.ai || seen.has(pilot.id)) continue; if (seat(pilot, mode === "cvf" ? pilot.badge === me.badge : even())) seen.add(pilot.id); }
  for (const pilot of pool) { if (alpha.length + bravo.length >= size) break; if (names.has(pilot.callsign)) continue; seat(pilot, alpha.length < half && (bravo.length >= half || even())); }
  const all: LobbyPilot[] = [];
  for (let row = 0; row < half; row++) { if (alpha[row]) all.push(alpha[row]); if (bravo[row]) all.push(bravo[row]); }
  return { all, alpha, bravo };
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
