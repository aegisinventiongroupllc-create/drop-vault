/**
 * A pilot's career in DTT Space Galaxy: experience, level, rank, kills and deaths, and the last flights flown.
 * Pure rules plus device storage. Nothing is won or bought with it; signed-in pilots also keep it on their account.
 */
import { readTally } from "@/lib/dogfightTally";

/** Interceptors in one flight: waves of 3, 4 and 5. The server refuses a score above this. */
export const FLIGHT_FOES = 12;
export const MAX_LEVEL = 50;
/** Five ranks of ten levels each. Rank names stay in English in every language, like the craft and weapon names. */
export const RANKS = ["CADET", "LIEUTENANT", "MAJOR", "COLONEL", "ADMIRAL"] as const;
const LOG = 20, KEY = "dtt-galaxy-career";
const whole = (value: unknown, cap = 99_999_999) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.min(cap, Math.floor(value)) : 0);

/** Experience for one finished flight: taking part, each jet shot down, and a bonus for clearing every wave. The server uses the same sum. */
export const flightXp = (kills: number, won: boolean): number => 50 + 100 * Math.min(FLIGHT_FOES, whole(kills)) + (won ? 250 : 0);
/** Total experience needed to reach a level; each level asks for more than the one before. */
export const xpForLevel = (level: number): number => 150 * (level - 1) * level;
export function levelFor(xp: number): number { let level = 1; while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level += 1; return level; }
/** Rank bars, 1 to 5, as shown beside every pilot in the lobby. */
export const rankBars = (level: number): number => 1 + Math.min(RANKS.length - 1, Math.floor((Math.max(1, level) - 1) / 10));
export const rankName = (bars: number): string => RANKS[Math.max(0, Math.min(RANKS.length - 1, Math.round(bars) - 1))];

export type Standing = { level: number; bars: number; rank: string; into: number; need: number; share: number };
/** Where this much experience puts a pilot, and how far along the current level they are. */
export function standing(xp: number): Standing {
  const level = levelFor(xp), bars = rankBars(level), floor = xpForLevel(level);
  if (level >= MAX_LEVEL) return { level, bars, rank: rankName(bars), into: 0, need: 0, share: 1 };
  const need = xpForLevel(level + 1) - floor, into = xp - floor;
  return { level, bars, rank: rankName(bars), into, need, share: Math.max(0, Math.min(1, into / need)) };
}

export type FlightEntry = { at: number; kills: number; deaths: number; won: boolean; xp: number };
export type Career = { xp: number; flights: number; wins: number; kills: number; deaths: number; best: number; streak: number; log: FlightEntry[] };
export const EMPTY_CAREER: Career = { xp: 0, flights: 0, wins: 0, kills: 0, deaths: 0, best: 0, streak: 0, log: [] };

/** Adds one finished flight. A flight that is not won counts one death and ends the winning streak. The newest flight is first in the log. */
export function addCareerFlight(career: Career, kills: number, won: boolean, at: number = Date.now()): Career {
  const scored = Math.min(FLIGHT_FOES, whole(kills)), earned = flightXp(scored, won), deaths = won ? 0 : 1;
  return {
    xp: whole(career.xp + earned), flights: whole(career.flights + 1), wins: whole(career.wins + (won ? 1 : 0)), kills: whole(career.kills + scored),
    deaths: whole(career.deaths + deaths), best: Math.max(career.best, scored), streak: won ? whole(career.streak + 1) : 0,
    log: [{ at, kills: scored, deaths, won, xp: earned }, ...career.log].slice(0, LOG),
  };
}
/** Kills for every death; a pilot never shot down shows their kills. */
export const killRatio = (career: Pick<Career, "kills" | "deaths">): number => Math.round((career.kills / Math.max(1, career.deaths)) * 100) / 100;

export function parseCareer(raw: string | null): Career | null {
  try {
    const saved = JSON.parse(raw ?? "null") as Partial<Career> | null; if (!saved || typeof saved !== "object") return null;
    const log = (Array.isArray(saved.log) ? saved.log : []).slice(0, LOG).map(entry => ({ at: whole(entry?.at, Number.MAX_SAFE_INTEGER), kills: Math.min(FLIGHT_FOES, whole(entry?.kills)), deaths: whole(entry?.deaths, 1), won: entry?.won === true, xp: whole(entry?.xp) }));
    return { xp: whole(saved.xp), flights: whole(saved.flights), wins: whole(saved.wins), kills: whole(saved.kills), deaths: whole(saved.deaths), best: Math.min(FLIGHT_FOES, whole(saved.best)), streak: whole(saved.streak), log };
  } catch { return null; }
}
/** The career kept on this device. A pilot who flew before careers existed starts from their saved kill count. */
export function readCareer(): Career {
  try { const saved = parseCareer(window.localStorage.getItem(KEY)); if (saved) return saved; } catch { /* private browsing */ }
  const old = readTally();
  return { ...EMPTY_CAREER, xp: whole(old.total * 100 + old.flights * 50), flights: old.flights, kills: old.total, best: Math.min(FLIGHT_FOES, old.best) };
}
export function saveCareer(career: Career): void { try { window.localStorage.setItem(KEY, JSON.stringify(career)); } catch { /* lasts for this visit */ } }
export function recordCareerFlight(kills: number, won: boolean): Career { const next = addCareerFlight(readCareer(), kills, won); saveCareer(next); return next; }

/** The account's saved totals win wherever they are ahead, so a pilot keeps their rank on a new device. The flight log stays the device's own. */
export function mergeAccount(career: Career, account: Pick<Career, "xp" | "flights" | "wins" | "kills" | "deaths" | "best"> | null): Career {
  if (!account) return career;
  const ahead = account.xp > career.xp;
  return ahead ? { ...career, xp: whole(account.xp), flights: whole(account.flights), wins: whole(account.wins), kills: whole(account.kills), deaths: whole(account.deaths), best: Math.max(career.best, Math.min(FLIGHT_FOES, whole(account.best))) } : career;
}
