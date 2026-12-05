import { LAUNCH_AT } from "./launchCountdown";

/** The ball drops over the last ten seconds before midnight in New York. */
export const DROP_SECONDS = 10;
/** Fireworks: opening, build-up, grand finale, fade. */
export const SHOW_SECONDS = 42;
export const BUILD_AT = 12;
export const FINALE_AT = 26;
export const FINALE_END = 37;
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

/** How many shells go up each second: steady, then faster, then the grand-finale barrage, then none. */
export function shellsPerSecond(second: number): number {
  if (second < 0 || second >= FINALE_END) return 0;
  if (second < BUILD_AT) return 1.5;
  if (second < FINALE_AT) return 3.2;
  return 9;
}
