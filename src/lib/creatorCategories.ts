export const CREATOR_CATEGORIES = ["women", "men", "trans_women", "trans_men"] as const;
export type CreatorCategory = typeof CREATOR_CATEGORIES[number];
export const CATEGORY_LABELS: Record<CreatorCategory, string> = {
  women: "Women", men: "Men", trans_women: "Trans Women", trans_men: "Trans Men",
};
export function isCreatorCategory(value: unknown): value is CreatorCategory {
  return CREATOR_CATEGORIES.some(category => category === value);
}
export function matchesCategory(category: unknown, selected: CreatorCategory | "both" | null | undefined): boolean {
  if (!isCreatorCategory(category)) return false;
  return selected == null || selected === "both" ? category === "women" || category === "men" : category === selected;
}
/** Browsing pages are not founding-award categories. Identity labels are creator opt-in. */
export const BROWSING_CATEGORIES = ["men", "women", "gay_men", "lesbian_women", "trans_men", "trans_women", "adaptive"] as const;
export type BrowsingCategory = typeof BROWSING_CATEGORIES[number];
export const BROWSING_LABELS: Record<BrowsingCategory, string> = { men: "Men", women: "Women", gay_men: "Gay men", lesbian_women: "Lesbian women", trans_men: "Trans Men", trans_women: "Trans Women", adaptive: "Adaptive creators" };
export function isBrowsingCategory(value: unknown): value is BrowsingCategory { return BROWSING_CATEGORIES.some(category => category === value); }
export function creatorBrowsingPages(side: unknown, descriptors: unknown): BrowsingCategory[] {
  const tags = Array.isArray(descriptors) ? descriptors : [];
  return BROWSING_CATEGORIES.filter(page => page === side || (page === "gay_men" && tags.includes("gay-men")) || (page === "lesbian_women" && tags.includes("lesbian-women")) || (page === "adaptive" && tags.some(tag => ["adaptive-creator", "mobility-aid-wheelchair-user", "prosthetic-limb-difference", "sensory-inclusive"].includes(tag))));
}
export function matchesBrowsingCategories(side: unknown, descriptors: unknown, picks: readonly string[]): boolean { return creatorBrowsingPages(side, descriptors).some(page => picks.includes(page)); }
