import { selectableCountries } from "@/lib/countryOptions";
import type { CreatorCategory } from "@/lib/creatorCategories";

/** Public presentation values for the server-enforced founding offer. */
export const FOUNDING_OFFER = {
  placesPerCategory: 10,
  placesPerCountry: 40,
  creatorPercent: 91,
  platformPercent: 9,
  firstPlaceCreatorPercent: 100,
  firstPlacePlatformPercent: 0,
  firstPlaceYears: 1,
  firstPlaceAfterCreatorPercent: 95,
  firstPlaceAfterPlatformPercent: 5,
  tokenValueUsd: 20,
} as const;
export const FOUNDING_OFFER_SUMMARY = "10 founding places per category and country: #1 gets 100/0 ($20 per $20 token) for year one, then 95/5 ($19 per token) for life; #2–#10 get 91/9 ($18.20 per token) for life. Existing awards keep their original split.";
export const FOUNDING_OFFER_DETAILS = "Ahead of the January 1, 2027 public launch, eligible pre-launch creator signups may reserve up to 40 Founding Creator spots per country: 10 qualifying approved creators in each of DTT’s four categories. Signing up alone does not guarantee a spot; identity, age, residence, category and content-clearance requirements apply.";
export const FOUNDING_LEGAL_PARAGRAPH = `${FOUNDING_OFFER_DETAILS} ${FOUNDING_OFFER_SUMMARY} A standard token unlock pays $18: 90% of the $20 token value. One Bit-Token costs $25, including $20 spending value and $5 in included processor and DTT fees. Choose your category when setting up your account. Pro Pass pays 92% ($18.40) and Elite Pass pays 93% ($18.60). Without a pass, each 100,000 paid followers starts a seven-day 92% Power Week, then the normal split resumes. The annual country award also grants 95/5 ($19) for life to one winner per country each year across all four categories, based on the most unique paid library followers at year-end UTC, with administrator confirmation required before the award is applied. Custom requests split 85/15 for standard, founding, Pro and year-end award creators. Only a purchased Elite VIP pass activated after verified payment grants 90/10 on the agreed request price; vault awards do not change request splits. Customer-paid request fees are separate. VIP passes are limited to 1,000 worldwide and require verified payment. Tips transfer 100% of the $20-per-token spending value with no separate tipping fee. Creator payouts are planned through a crypto processor, including Litecoin (LTC), or into the creator’s bank account, subject to provider approval, country availability and final payout checks.`;
export const FOUNDING_SLOTS = FOUNDING_OFFER.placesPerCategory;
export const FOUNDING_SPLIT = { creator: FOUNDING_OFFER.creatorPercent, platform: FOUNDING_OFFER.platformPercent } as const;
export interface FoundingSlotRecord { creator_id: string; country: string; vault_side: CreatorCategory; slot: number }
export const foundingCountries = () => selectableCountries();
export function foundingSlots<T extends FoundingSlotRecord>(rows: T[], country: string, side: CreatorCategory) {
  return Array.from({ length: FOUNDING_SLOTS }, (_, i) => ({ slot: i + 1, creator: rows.find((r) => r.country === country && r.vault_side === side && r.slot === i + 1) ?? null }));
}
