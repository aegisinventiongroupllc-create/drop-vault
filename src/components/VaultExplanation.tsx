export const FAN_VAULT_EXPLANATION = "Fans: watch and heart teaser posts without spending Bit-Tokens. One Bit-Token unlocks the regular vault for 14 days. Annual entry is separate; fifth videos and custom requests cost extra.";
export const CREATOR_VAULT_EXPLANATION = "Creators: use teasers to help fans discover you. Keep 90% of the $20 token value ($18 per standard unlock), and set your own custom request prices.";
export const VAULT_EARNINGS_EXAMPLE = "Example, not a guarantee: one standard unlock earns $18; two earn $36 over 28 days. Eligible founding creators earn $18.20 per unlock. Sales depend on paying fans.";

export default function VaultExplanation() {
  return <div className="my-4 space-y-3 rounded-xl border border-primary/30 bg-card/70 p-4 text-left text-sm leading-relaxed text-muted-foreground">
    <p>{FAN_VAULT_EXPLANATION}</p>
    <p>{CREATOR_VAULT_EXPLANATION}</p>
    <p>{VAULT_EARNINGS_EXAMPLE}</p>
  </div>;
}