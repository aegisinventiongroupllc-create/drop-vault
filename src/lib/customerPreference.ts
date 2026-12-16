import { isBrowsingCategory, type BrowsingCategory, type CreatorCategory } from "./creatorCategories";
export type CustomerPreference = BrowsingCategory | "both" | BrowsingCategory[];
export function allowedVaults(preference: CustomerPreference | null | undefined): BrowsingCategory[] {
  if (Array.isArray(preference)) return [...new Set(preference.filter(isBrowsingCategory))];
  return preference === "both" ? ["women", "men"] : isBrowsingCategory(preference) ? [preference] : ["women"];
}
/** A primary vault sets appearance only; it never broadens saved browsing picks. */
export function primaryVault(preference: CustomerPreference | null | undefined): CreatorCategory {
  const first = allowedVaults(preference)[0];
  return first === "men" || first === "gay_men" ? "men" : first === "trans_men" || first === "trans_women" ? first : "women";
}
