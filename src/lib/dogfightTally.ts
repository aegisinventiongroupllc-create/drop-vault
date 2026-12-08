/** Kill count kept on this device for the free preview. It is a personal tally only: nothing is won, ranked or sent anywhere. */
export type Tally = { total: number; best: number; flights: number };
const KEY = "dtt-galaxy-tally";
const EMPTY: Tally = { total: 0, best: 0, flights: 0 };
const whole = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.min(9_999_999, Math.floor(value)) : 0);

export function parseTally(raw: string | null): Tally {
  try { const saved = JSON.parse(raw ?? "null") as Partial<Tally> | null; return saved && typeof saved === "object" ? { total: whole(saved.total), best: whole(saved.best), flights: whole(saved.flights) } : { ...EMPTY }; }
  catch { return { ...EMPTY }; }
}
/** Add one finished flight to a tally. */
export function addFlight(tally: Tally, kills: number): Tally {
  const scored = whole(kills);
  return { total: whole(tally.total + scored), best: Math.max(tally.best, scored), flights: whole(tally.flights + 1) };
}
export function readTally(): Tally { try { return parseTally(window.localStorage.getItem(KEY)); } catch { return { ...EMPTY }; } }
/** Save a finished flight and return the new tally; a phone that refuses storage still gets this flight's numbers. */
export function recordFlight(kills: number): Tally {
  const next = addFlight(readTally(), kills);
  try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private browsing: the count lasts for this visit only */ }
  return next;
}
