import { countryName, getAutoLang } from "@/lib/siteTranslate";
import { uiTranslation } from "@/lib/uiTranslation";
import { BROWSING_CATEGORIES, BROWSING_LABELS } from "./creatorCategories";
export const FEED_CATEGORIES = BROWSING_CATEGORIES.map(id => ({ id, label: BROWSING_LABELS[id].toUpperCase() }));
export type FeedCategory = typeof FEED_CATEGORIES[number]["id"];
/** The category pages a member is offered: only the creator categories they picked. Creators pass nothing and get every page. */
export function feedTabs(categories?: readonly string[]) {
  return categories ? FEED_CATEGORIES.filter(c => categories.includes(c.id)) : [...FEED_CATEGORIES];
}
/** The page to show: the saved one when it is among the member's picks, otherwise their first pick. */
export function feedActive(saved: string, categories?: readonly string[]): FeedCategory {
  const tabs = feedTabs(categories);
  return tabs.find(c => c.id === saved)?.id ?? tabs[0]?.id ?? "women";
}
export type FeedTab = "trending" | "following" | "latest";
/** Country passed to the feed: "WW" means Worldwide within the active category only. */
export function feedCountry(filter: string | null | undefined): string {
  const v = (filter ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(v) ? v : "WW";
}
/** Captions render as plain text: hashtags are never linked or collected. */
export function plainCaption(text: string): string {
  return text.replace(/[\u0000-\u001f]/g, " ").trim();
}
export function postLink(origin: string, postId: string): string {
  return `${origin}/?post=${encodeURIComponent(postId)}`;
}
export function flagOf(code: string): string {
  return /^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map(c => 0x1f1e6 + c.charCodeAt(0) - 65)) : "🌐";
}
/** The seven browsing pages every country's teaser feed is organized into. */
export const FEED_PAGES = BROWSING_CATEGORIES;
/** The category page named in a shared address (`?page=men`), or null. A member's picks still decide whether it opens. */
export function feedPage(search: string): FeedCategory | null {
  const v = (new URLSearchParams(search).get("page") ?? "").trim().toLowerCase();
  return FEED_CATEGORIES.find(c => c.id === v)?.id ?? null;
}
/** The address of one country's category page. It only chooses the page: sign-in, 18+ and paid entry still apply. */
export function feedPageLink(origin: string, country: string, category: FeedCategory): string {
  const code = feedCountry(country);
  return `${origin}/?nointro=1${code === "WW" ? "" : `&station=${code}`}&page=${category}`;
}
/** Short age of a post, as feeds show it: now, 5m, 3h, 2d, 6w. */
export function postAge(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  if (!Number.isFinite(s) || s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 604800) return `${Math.floor(s / 86400)}d`;
  return `${Math.floor(s / 604800)}w`;
}

/** Country-specific invitation; this changes wording only, never feed eligibility. */
export function countryFeedTitle(country: string): string {
  const place = country === "GLOBAL" || country === "WW" ? "Worldwide" : countryName(country, country);
  return `${place.toUpperCase()} ${uiTranslation("TEASER FEEDS. ENJOY!", getAutoLang() || "en")}`;
}
