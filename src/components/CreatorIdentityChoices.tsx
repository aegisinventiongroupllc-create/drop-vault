import { Checkbox } from "@/components/ui/checkbox";
import { type AdaptiveTag } from "@/lib/adaptiveTags";

/** Public identity labels are optional and independent of primary award categories. */
export default function CreatorIdentityChoices({ value, onChange, disabled }: { value: AdaptiveTag[]; onChange: (tags: AdaptiveTag[]) => void; disabled?: boolean }) {
  return <fieldset className="space-y-3 text-left">
    <legend className="mb-2 text-sm font-semibold text-foreground">Public creator identity (Optional)</legend>
    {([["gay-men", "Gay men"], ["lesbian-women", "Lesbian women"]] as const).map(([tag, label]) => <label key={tag} className="flex min-h-11 items-center gap-3 text-sm text-foreground">
      <Checkbox disabled={disabled} checked={value.includes(tag)} onCheckedChange={checked => onChange(checked === true ? [...new Set([...value, tag])] : value.filter(item => item !== tag))} />{label}
    </label>)}
    <p className="text-xs text-muted-foreground">Choose only labels that describe you. They appear publicly and place your posts on the matching country pages, alongside your primary category. Optional, removable and never inferred from your photos. These labels do not change earnings or founding places.</p>
  </fieldset>;
}