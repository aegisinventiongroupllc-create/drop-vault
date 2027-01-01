import VaultExplanation from "@/components/VaultExplanation";
import { FOUNDING_OFFER_DETAILS, FOUNDING_OFFER_SUMMARY } from "@/lib/foundingCreators";

export default function CreatorRevenueTerms() {
  return <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
    <VaultExplanation />
    <p><strong className="text-foreground">Standard: $18 per Bit-Token (90% of $20).</strong> One Bit-Token costs $25, including $20 spending value and $5 in included processor and DTT fees. Fees never reduce your creator share.</p>
    <p><strong className="text-foreground">How to read the split:</strong> The first number is your percentage; the second is DTT’s. Each split applies to the $20 token value, not the $25 customer price.</p>
    <p><strong className="text-foreground">100,000 paid followers: 7-day Power Week at 92/8.</strong> Without a VIP pass, each 100,000 unique paid library followers starts a 7-day 92/8 Power Week, then the applicable lifetime baseline resumes. Renewals, likes, hearts, tips and entry passes do not qualify. An annual 95/5 award is never reduced. Another Power Week starts at 200,000, 300,000 and each additional 100,000. A paid follower is a unique customer who paid to unlock your library; renewals, likes, hearts, tips and DTT entry payments alone do not count.</p>
    <p><strong className="text-foreground">PRO PASS ($1,500): 92/8 forever.</strong> $18.40 per token on every unlock, no follower goal needed.</p>
    <p><strong className="text-foreground">ELITE PASS ($3,500): 93/7 for life.</strong> $18.60 per token on every unlock. Power Weeks do not apply to VIP holders. A confirmed annual 95/5 award takes precedence over VIP rates. Activation requires verified payment.</p>
    <p>A new batch of VIP passes launches every year on the founder's birthday, May 1 at midnight (New York time).</p>
    <p><strong className="text-foreground">Founding places.</strong> {FOUNDING_OFFER_DETAILS} {FOUNDING_OFFER_SUMMARY}</p>
    <p>Year-end country award: one creator across all four categories with the most unique paid library followers at year end receives a 95/5 vault split for life after administrator confirmation. This annual award takes precedence over founding, VIP and Power Week splits; custom-request terms remain unchanged.</p>
    <p>Custom requests: 85/15 for standard, founding, Pro and year-end award creators. Only a purchased Elite VIP pass, activated after verified payment, grants 90/10 on the agreed request price. Vault splits and follower awards do not change request splits. Customer-paid fees are separate. Included fees are DTT pricing, not verified provider charges. Any separate wallet or provider charge must be shown before payment without reducing the $20 token allocation.</p>
    <p>Tips: creators keep 100% of the $20-per-token spending value; DTT takes no tipping fee or share. Token purchase fees remain included in the purchase price. We’re preparing tip checkout for launch; it will open after payment approval and final checks.</p>
    <p>We’re getting VIP payments ready for launch with Trybit. Live purchases will open after payment approval and final checks, subject to the shared 1,000-pass first-come limit. A free waiting-list ticket does not activate a pass. Creator payouts are planned through a crypto processor, including Litecoin (LTC), or into the creator's bank account, subject to provider approval and country availability.</p>
  </div>;
}