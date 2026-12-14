/**
 * Country space stations grow with the country's active DTT members (creators and fans together).
 * Pure rules: the size a member count earns, and how many more members reach the next size.
 */
export const STATION_SIZES = [
  { min: 0, name: "OUTPOST" },
  { min: 10, name: "PLATFORM" },
  { min: 100, name: "STATION" },
  { min: 1_000, name: "CITADEL" },
  { min: 10_000, name: "MEGASTATION" },
] as const;
export type StationSize = { level: number; name: string; next: number | null; toNext: number; share: number };

export function stationSize(members: number): StationSize {
  const count = Number.isFinite(members) && members > 0 ? Math.floor(members) : 0;
  let index = 0; while (index < STATION_SIZES.length - 1 && count >= STATION_SIZES[index + 1].min) index += 1;
  const here = STATION_SIZES[index], after = STATION_SIZES[index + 1];
  if (!after) return { level: index + 1, name: here.name, next: null, toNext: 0, share: 1 };
  return { level: index + 1, name: here.name, next: after.min, toNext: after.min - count, share: (count - here.min) / (after.min - here.min) };
}
/** How large the station is drawn in the game: the smallest outpost is 0.72 of full size, the largest 1.12. */
export const stationScale = (members: number): number => 0.72 + (stationSize(members).level - 1) * 0.1;

export type StationCount = { country: string; members: number; creators: number; fans: number };
/** The stations to list: the visitor's own country first (even with nobody yet), then the busiest. */
export function stationList(counts: StationCount[], home?: string | null, top = 8): StationCount[] {
  const mine = home && /^[A-Z]{2}$/.test(home) ? home : null;
  const sorted = [...counts].sort((a, b) => b.members - a.members || a.country.localeCompare(b.country));
  const own = mine ? sorted.find(row => row.country === mine) ?? { country: mine, members: 0, creators: 0, fans: 0 } : null;
  return [...(own ? [own] : []), ...sorted.filter(row => row.country !== mine)].slice(0, top);
}
