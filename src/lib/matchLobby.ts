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
export type ModeId = Exclude<GameMode, "explore">;
/** Seats in a match: ten a side for creators against fans, four a side otherwise. */
export const seatsFor = (mode: ModeId): number => (mode === "cvf" ? GAME.teamSize * 2 : LOBBY.size);
export const GLOBAL_STATION = "GLOBAL";
const STATIONS = ["US", "JP", "GB", GLOBAL_STATION] as const;
/** The pilot's own country station comes first, then the standing stations and Global Orbit. */
export function stationsFor(home?: string | null): string[] {
  const own = home && /^[A-Z]{2}$/.test(home) ? [home] : [];
  return [...new Set([...own, ...STATIONS])];
}

export type LobbyPilot = { id: string; callsign: string; badge: "creator" | "fan"; craft: CraftId; rank: number; country: string; ai: boolean; /** A short-lived public profile picture link for this match, never a storage path. */ photo?: string; /** The profile color used by this pilot's jet. */ glow?: string; /** Hidden skill number used only to find fair matches; never shown and separate from rank. */ skill?: number; /** Set when the roster locks: 0 is this pilot's own team, 1 the other team. */ side?: 0 | 1 };
// Generated guest call signs remain valid; signed-in pilots use their public DTT profile name.
const CALLSIGN = /^(?:[A-Z]{3,8}-\d{2}|[A-Za-z0-9_][A-Za-z0-9_.]{2,23})$/;
const PHOTO = /^https:\/\/[^\s]+$/i;
const GLOW = /^#[0-9a-f]{6}$/i;

/**
 * The hidden skill number: every pilot starts at `start`, it moves after each finished match (nextSkill) and is kept on the device.
 * It only decides who is matched with whom and how teams are split. It comes from the device, so nothing may ever be won with it.
 */
export const SKILL = { start: 1000, min: 100, max: 3000, k: 32, killBonus: 8 } as const;
/** Any skill value from storage or another device is outside data: out-of-range or malformed values become the starting skill. */
export const cleanSkill = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) && value >= SKILL.min && value <= SKILL.max ? Math.round(value) : SKILL.start);
/** A pilot's skill for matching; a computer pilot's follows its rank bars. */
export const skillOf = (pilot: Pick<LobbyPilot, "skill" | "rank" | "ai">): number => (pilot.ai || pilot.skill === undefined ? 700 + 100 * pilot.rank : cleanSkill(pilot.skill));
/**
 * Skill after one finished match: a win against stronger opponents raises it most, a loss against weaker ones lowers it most,
 * and each jet shot down adds a point (up to killBonus), so a hard-fought loss costs less.
 */
export function nextSkill(skill: number, won: boolean, kills: number, foes: number): number {
  const mine = cleanSkill(skill), expected = 1 / (1 + 10 ** ((cleanSkill(foes) - mine) / 400));
  const shots = Math.max(0, Math.min(SKILL.killBonus, Math.floor(Number.isFinite(kills) ? kills : 0)));
  return Math.max(SKILL.min, Math.min(SKILL.max, Math.round(mine + SKILL.k * ((won ? 1 : 0) - expected) + shots)));
}
/** The average skill of the other team in a locked roster (side 1); the starting skill when there is none. */
export function foeSkill(roster: LobbyPilot[] | undefined): number {
  const foes = (roster ?? []).filter(pilot => pilot.side === 1);
  return foes.length ? Math.round(foes.reduce((sum, pilot) => sum + skillOf(pilot), 0) / foes.length) : SKILL.start;
}
const SKILL_KEY = "dtt-galaxy-skill";
export function readSkill(): number { try { const saved = window.localStorage.getItem(SKILL_KEY); return saved === null ? SKILL.start : cleanSkill(Number(saved)); } catch { return SKILL.start; } }
/** Records one finished match against this roster and returns the new hidden skill. */
export function recordSkill(won: boolean, kills: number, roster: LobbyPilot[] | undefined): number {
  const next = nextSkill(readSkill(), won, kills, foeSkill(roster));
  try { window.localStorage.setItem(SKILL_KEY, String(next)); } catch { /* lasts for this visit */ }
  return next;
}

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
    country: typeof r.country === "string" && /^[A-Z]{2}$/.test(r.country) ? r.country : "", ai: false,
    photo: typeof r.photo === "string" && r.photo.length <= 2048 && PHOTO.test(r.photo) ? r.photo : undefined,
    glow: typeof r.glow === "string" && GLOW.test(r.glow) ? r.glow : undefined, skill: cleanSkill(r.skill) };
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

/** Live matchmaking: how long a pilot who is not first in line waits for the pilot ahead to call the match before calling it themselves. */
/**
 * The matchmaking pulse: the pilot first in line sweeps the queue every `pulse` ms and takes only pilots within the allowed skill gap.
 * The gap starts at `gap`, widens by `widen` each pulse, and from `open` ms anyone is taken; at `max` ms a pilot who was never
 * called starts their own match, so nobody waits in a dead queue.
 */
export const MATCH = { pulse: 5000, gap: 150, widen: 150, open: 15000, max: 20000 } as const;
/** The skill difference allowed after this long in the queue. */
export const skillGap = (waitMs: number): number => (waitMs >= MATCH.open ? Infinity : MATCH.gap + MATCH.widen * Math.floor(Math.max(0, waitMs) / MATCH.pulse));
/** A real pilot searching right now, with the moment they started. */
export type Waiting = { pilot: LobbyPilot; at: number };
/** The line: who started searching first, ties by id, so every device agrees on the order. */
export const queueOrder = (a: Waiting, b: Waiting) => a.at - b.at || a.pilot.id.localeCompare(b.pilot.id);
/** The first pilot in line calls the match for everyone behind them. */
export const isHost = (meId: string, waiting: Waiting[]) => [...waiting].sort(queueOrder)[0]?.pilot.id === meId;
/** One match called by its host: the same real pilots, home flag and seed for every device in it. */
export type MatchCall = { id: string; seed: number; home: string; members: LobbyPilot[] };

/**
 * The real pilots the host takes into one match, in line order, up to the seats of the game. Creators against fans keeps at most
 * half the seats per kind. Everyone left over stays in line for the next match; empty seats go to computer pilots.
 */
export function pickMatch(host: LobbyPilot, waiting: Waiting[], mode: ModeId, /** With a clock, only pilots inside the skill gap are taken; whoever has waited longer sets the gap. */ clock?: { now: number; since: number }): LobbyPilot[] {
  const size = seatsFor(mode), half = size / 2, out = [host], seen = new Set([host.id]);
  let same = 1, other = 0;
  for (const { pilot, at } of [...waiting].sort(queueOrder)) {
    if (out.length >= size) break;
    if (pilot.ai || seen.has(pilot.id)) continue;
    if (clock && Math.abs(skillOf(pilot) - skillOf(host)) > skillGap(Math.max(clock.now - clock.since, clock.now - at))) continue;
    if (mode === "cvf") { const mine = pilot.badge === host.badge; if (mine ? same >= half : other >= half) continue; if (mine) same++; else other++; }
    seen.add(pilot.id); out.push(pilot);
  }
  return out;
}

/** A match call from another device is outside data: anything malformed is dropped. */
export function parseMatchCall(raw: unknown, mode: ModeId): MatchCall | null {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r.id !== "string" || !/^[\w-]{8,64}$/.test(r.id) || !Number.isInteger(r.seed) || !Array.isArray(r.members)) return null;
  const members = r.members.map(parseLobbyRow).filter((pilot): pilot is LobbyPilot => !!pilot);
  if (!members.length || members.length !== r.members.length || members.length > seatsFor(mode) || new Set(members.map(pilot => pilot.id)).size !== members.length) return null;
  return { id: r.id, seed: r.seed as number, home: typeof r.home === "string" && /^[A-Z]{2}$/.test(r.home) ? r.home : "", members };
}
/** What a pilot sends about themselves and inside a match call: the same fields a lobby row has. */
export const lobbyRow = (pilot: LobbyPilot) => ({ session_id: pilot.id, callsign: pilot.callsign, badge: pilot.badge, craft: pilot.craft, pilot_rank: pilot.rank, country: pilot.country,
  ...(pilot.photo ? { photo: pilot.photo } : {}), ...(pilot.glow ? { glow: pilot.glow } : {}), skill: skillOf(pilot) });

/** The same numbers on every device from one seed, so every pilot in a match sees the same computer pilots. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * The roster of a called match as this pilot sees it: the same two teams on every device, with this pilot's own team as Alpha and
 * themselves first. Real pilots are split so both teams carry close to the same total skill (creators against fans: creators on one team, fans on the other);
 * computer pilots from the match seed fill every empty seat. Null when this pilot has no seat in the call.
 */
/** The two teams of a called match with only its real pilots seated: the same on every device, before computer pilots fill in. */
function dealReal(call: MatchCall, mode: ModeId): { teams: [LobbyPilot[], LobbyPilot[]]; names: Set<string> } {
  const size = seatsFor(mode), half = size / 2, teams: [LobbyPilot[], LobbyPilot[]] = [[], []], names = new Set<string>();
  // Outside creators against fans the strongest pilots are dealt first, each to the team with less total skill, so both sides come out close.
  const total = [0, 0], order = mode === "cvf" ? call.members : call.members.map((pilot, place) => ({ pilot, place })).sort((a, b) => skillOf(b.pilot) - skillOf(a.pilot) || a.place - b.place).map(item => item.pilot);
  order.forEach(pilot => {
    const want = mode === "cvf" ? (pilot.badge === "creator" ? 0 : 1) : total[0] !== total[1] ? (total[0] < total[1] ? 0 : 1) : teams[0].length <= teams[1].length ? 0 : 1, team = teams[want].length < half ? want : mode === "cvf" ? -1 : 1 - want;
    if (team < 0 || teams[team].length >= half || names.has(pilot.callsign)) return;
    names.add(pilot.callsign); teams[team].push({ ...pilot, ai: false }); total[team] += skillOf(pilot);
  });
  return { teams, names };
}
/**
 * This pilot's place in a shared match with at least one other real pilot: which of the match's two teams they fly for, the same
 * answer on every device. Null when they have no seat or nobody real is with them (that match is flown against computer pilots only).
 */
export function liveTeam(meId: string, call: MatchCall, mode: ModeId): 0 | 1 | null {
  const { teams } = dealReal(call, mode);
  if (teams[0].length + teams[1].length < 2) return null;
  return teams[0].some(pilot => pilot.id === meId) ? 0 : teams[1].some(pilot => pilot.id === meId) ? 1 : null;
}
export function sharedRoster(meId: string, call: MatchCall, mode: ModeId): { all: LobbyPilot[]; alpha: LobbyPilot[]; bravo: LobbyPilot[] } | null {
  const size = seatsFor(mode), half = size / 2, { teams, names } = dealReal(call, mode);
  const mine: number = teams[0].some(pilot => pilot.id === meId) ? 0 : teams[1].some(pilot => pilot.id === meId) ? 1 : -1;
  if (mine < 0) return null;
  for (const pilot of aiPool(seededRandom(call.seed), size, mode, call.home || null)) {
    if (teams[0].length + teams[1].length >= size) break;
    if (names.has(pilot.callsign)) continue;
    names.add(pilot.callsign); teams[teams[1].length < half && teams[1].length <= teams[0].length ? 1 : 0].push(pilot);
  }
  const side = (team: LobbyPilot[], at: 0 | 1) => team.map(pilot => ({ ...pilot, side: at }));
  const own = teams[mine], alpha = side([...own.filter(pilot => pilot.id === meId), ...own.filter(pilot => pilot.id !== meId)], 0), bravo = side(teams[mine === 0 ? 1 : 0], 1);
  const all: LobbyPilot[] = [];
  for (let row = 0; row < half; row++) { if (alpha[row]) all.push(alpha[row]); if (bravo[row]) all.push(bravo[row]); }
  return { all, alpha, bravo };
}
