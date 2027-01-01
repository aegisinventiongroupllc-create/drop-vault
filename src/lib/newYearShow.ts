import { LAUNCH_AT } from "./launchCountdown";
import { isBlockedCountry } from "./restrictedCountries";

/** The ball drops over the last ten seconds before midnight in New York. */
export const DROP_SECONDS = 10;
/** The fireworks last a whole minute: the same twenty-second set played three times, each round bigger than the last. */
export const SHOW_SECONDS = 60;
export const CYCLE_SECONDS = 20;
/** Inside one round: opening domes, build-up, grand-finale barrage, then a breath before the next round. */
export const BUILD_AT = 8;
export const FINALE_AT = 14;
export const FINALE_END = 19;
/** Anyone arriving during the first day of the year still gets the fireworks, once per visit. */
export const REPLAY_MS = 24 * 60 * 60 * 1000;
export const SHOW_SEEN_KEY = "dtt_new_year_show";

export type ShowPhase = "idle" | "drop" | "show";
export function showPhase(now: number, launchAt: number = LAUNCH_AT): ShowPhase {
  if (now < launchAt - DROP_SECONDS * 1000) return "idle";
  if (now < launchAt) return "drop";
  return now < launchAt + REPLAY_MS ? "show" : "idle";
}

/** Whole seconds left on the ball drop, 10 down to 1. */
export const dropSecondsLeft = (now: number, launchAt: number = LAUNCH_AT) => Math.min(DROP_SECONDS, Math.max(1, Math.ceil((launchAt - now) / 1000)));

/** Which of the three rounds a second of the show belongs to, and how far into that round it is. */
export const showRound = (second: number) => ({ round: Math.min(2, Math.floor(second / CYCLE_SECONDS)), at: second % CYCLE_SECONDS });

/** How many shells go up each second: steady, faster, the barrage, a breath; then the whole set again, bigger. */
export function shellsPerSecond(second: number): number {
  if (second < 0 || second >= SHOW_SECONDS) return 0;
  const { round, at } = showRound(second), power = 1 + round * 0.25;
  if (at >= FINALE_END) return 0;
  if (at < BUILD_AT) return 1.6 * power;
  if (at < FINALE_AT) return 3.4 * power;
  return 8 * power;
}

/**
 * Every clock in the world on January 1, 2027: minutes ahead of UTC, and the two-letter codes of the countries (or parts of
 * countries) that keep that time. A country with several time zones is listed once for each. Taken from the time-zone database.
 */
const ZONE_TABLE: readonly (readonly [number, string])[] = [[840, "KI"], [825, "NZ"], [780, "AQKINZTKTOWS"], [720, "FJKIMHNFNRRUTVUMWF"], [660, "AUFMNCPGRUSBVU"], [630, "AU"], [600, "AQAUFMGUMPPGRU"], [570, "AU"], [540, "IDJPKPKRPWRUTL"], [525, "AU"], [480, "AQAUBNCNHKIDMNMOMYPHRUSGTW"], [420, "AQCXIDKHLAMNRUTHVN"], [390, "CCMM"], [360, "BDBTCNIOKGRU"], [345, "NP"], [330, "INLK"], [300, "AQKZMVPKRUTFTJTMUZ"], [270, "AF"], [240, "AEAMAZGEMUOMRERUSC"], [210, "IR"], [180, "AQBHBYDJERETIQJOKEKMKWMGQARUSASOSYTRTZUAUGYEYT"], [120, "AXBGBIBWCDCYEEEGFIGRILLBLSLTLVLYMDMWMZNAPSRORURWSDSSSZUAZAZMZW"], [60, "ADALAOATBABEBJCDCFCGCHCMCZDEDKDZESFRGAGIGQHRHUITLILUMCMEMKMTNENGNLNOPLRSSESISJSKSMTDTNVA"], [0, "AQBFCIEHESFOGBGGGHGLGMGNGWIEIMISJELRMAMLMRPTSHSLSNSTTG"], [-60, "CVPT"], [-120, "BRGLGS"], [-180, "AQARBRCLFKGFPMPYSRUY"], [-210, "CA"], [-240, "AGAIAWBBBLBMBOBQBRCACUCWDMDOGDGLGPGYKNLCMFMQMSPRSXTTVCVEVGVI"], [-300, "BRBSCACLCOECHTJMKYMXPAPETCUS"], [-360, "BZCACRECGTHNMXNISVUS"], [-420, "CAMXUS"], [-480, "MXPNUS"], [-540, "PFUS"], [-570, "PF"], [-600, "CKPFUS"], [-660, "ASNUUM"]];
const YEAR_START = Date.UTC(2027, 0, 1);
export type NewYearZone = { /** Minutes ahead of UTC. */ offset: number; /** The moment it turns 2027 there. */ at: number; countries: string[] };
/** Midnight after midnight, east to west. Countries DTT does not serve are left out; an hour left with no country is skipped. */
export const NEW_YEAR_ZONES: readonly NewYearZone[] = ZONE_TABLE
  .map(([offset, codes]) => ({ offset, at: YEAR_START - offset * 60_000, countries: (codes.match(/../g) ?? []).filter(code => !isBlockedCountry(code)) }))
  .filter(zone => zone.countries.length > 0);
/** New York's own midnight, the one the countdown runs to and the ball drops for. */
export const HOME_ZONE = NEW_YEAR_ZONES.find(zone => zone.at === LAUNCH_AT) ?? NEW_YEAR_ZONES[0];

export type LiveShow = { /** When the minute of fireworks began. */ start: number; zone: NewYearZone };
let rehearsal: number | null = null;
/** The owner's private rehearsal: the minute of fireworks starting at `start` on this device only. Null ends it. */
export const setRehearsal = (start: number | null) => { rehearsal = start; };

/** The minute of fireworks that is going off right now, if any: a country's own midnight, or the owner's rehearsal. */
export function liveShow(now: number = Date.now()): LiveShow | null {
  if (rehearsal !== null && now >= rehearsal && now < rehearsal + SHOW_SECONDS * 1000) return { start: rehearsal, zone: HOME_ZONE };
  const zone = NEW_YEAR_ZONES.find(each => now >= each.at && now < each.at + SHOW_SECONDS * 1000);
  return zone ? { start: zone.at, zone } : null;
}

/** Game-only fireworks repeat in one-minute sets throughout January 1 in New York. */
export function gameFireworks(now: number = Date.now()): LiveShow | null {
  if (rehearsal !== null && now >= rehearsal && now < rehearsal + SHOW_SECONDS * 1000) return { start: rehearsal, zone: HOME_ZONE };
  if (now < LAUNCH_AT || now >= LAUNCH_AT + REPLAY_MS) return null;
  return { start: LAUNCH_AT + Math.floor((now - LAUNCH_AT) / (SHOW_SECONDS * 1000)) * SHOW_SECONDS * 1000, zone: HOME_ZONE };
}

/** New Year's night around the world, from an hour before the first midnight to an hour after the last: jets gather at the globe. */
export const partyNight = (now: number = Date.now()): boolean =>
  (rehearsal !== null && now < rehearsal + SHOW_SECONDS * 1000) || (now >= NEW_YEAR_ZONES[0].at - 3_600_000 && now < NEW_YEAR_ZONES[NEW_YEAR_ZONES.length - 1].at + 3_600_000);

/** The greeting changes language every couple of seconds; the visitor's own language always comes first. */
export const GREETING_SECONDS = 2.5;
export function greetingOrder(languages: readonly string[], mine: string): string[] {
  const own = languages.find(code => code === mine) ?? languages.find(code => code.split("-")[0] === mine.split("-")[0]);
  return own ? [own, ...languages.filter(code => code !== own)] : [...languages];
}
/** The few flags shown at once, turning through every country that reaches midnight this hour. */
export function flagsShown(countries: readonly string[], second: number, most = 6): string[] {
  if (countries.length <= most) return [...countries];
  const from = (Math.floor(Math.max(0, second) / GREETING_SECONDS) * most) % countries.length;
  return Array.from({ length: most }, (_, i) => countries[(from + i) % countries.length]);
}

/** Phone vibration for a burst: a thump for a shell, a long rolling rumble for the barrage. */
export const BURST_BUZZ = { shell: 60, big: [120, 40, 200], finale: [200, 40, 260, 40, 340, 40, 520] } as const;
