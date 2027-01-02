import { isBlockedCountry } from "@/lib/restrictedCountries";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const SKIP = new Set(["EU","EZ","UN","ZZ","XA","XB","QO","AA","QM","XK"]);
/** Retired codes the browser still names (old Burma, Rhodesia, East Germany...): each repeats a current country and has no flag. */
const RETIRED = new Set(["AN","BU","CS","DD","DY","FX","HV","NH","RH","SU","TP","UK","VD","YD","YU","ZR"]);

export interface Country {
  code: string;
  name: string;
  flag: string;
}

/** ISO country list with English names, sorted by name. */
export function countryOptions(): { code: string; name: string }[] {
  const names = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
  const list: { code: string; name: string }[] = [];
  for (const a of LETTERS) for (const b of LETTERS) {
    const code = a + b; if (SKIP.has(code) || RETIRED.has(code)) continue;
    const name = names.of(code); if (name && name !== code) list.push({ code, name });
  }
  return list.sort((x, y) => x.name.localeCompare(y.name));
}

export function countryFlag(code: string): string {
  return code.replace(/[A-Z]/g, (letter) => String.fromCodePoint(127397 + letter.charCodeAt(0)));
}

/** One shared list for ID, profile, discovery, founding places and waiting-list country choices. */
export const COUNTRIES: Country[] = [
  { code: "GLOBAL", name: "Worldwide", flag: "🌍" },
  ...countryOptions().map((country) => ({ ...country, flag: countryFlag(country.code) })),
];

/** Selectable markets stay worldwide except the owner-confirmed U.S.-sanctioned regions. */
export function selectableCountries(includeWorldwide = false): Country[] {
  return COUNTRIES.filter((country) =>
    (includeWorldwide || country.code !== "GLOBAL") && !isBlockedCountry(country.code),
  );
}

/** Picker order: Worldwide, then countries that have creators (most first), then every other country as listed. */
export function creatorsFirst<T extends { code: string }>(list: T[], counts: Record<string, number>): T[] {
  const rank = (item: T) => (item.code === "GLOBAL" ? 0 : (counts[item.code] ?? 0) > 0 ? 1 : 2);
  return list
    .map((item, index) => ({ item, index }))
    .sort((a, b) => rank(a.item) - rank(b.item)
      || (rank(a.item) === 1 ? (counts[b.item.code] ?? 0) - (counts[a.item.code] ?? 0) : 0)
      || a.index - b.index)
    .map(({ item }) => item);
}
