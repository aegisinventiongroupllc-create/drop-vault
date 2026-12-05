import { isBlockedCountry } from "@/lib/restrictedCountries";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const SKIP = new Set(["EU","EZ","UN","ZZ","XA","XB","QO","AA","QM","XK"]);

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
    const code = a + b; if (SKIP.has(code)) continue;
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
