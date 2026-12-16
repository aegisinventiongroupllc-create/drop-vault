import { Checkbox } from "@/components/ui/checkbox";
import { BROWSING_LABELS, BROWSING_CATEGORIES, type BrowsingCategory } from "@/lib/creatorCategories";
export default function ContentPreferenceChoices({ value, onChange, disabled = false }: { value: BrowsingCategory[]; onChange: (categories: BrowsingCategory[]) => void; disabled?: boolean }) {
  return <fieldset className="space-y-3"><legend className="mb-3 text-sm font-semibold text-foreground">Content Preferences</legend>
    {BROWSING_CATEGORIES.map(category => <label key={category} className="flex items-center gap-3 text-sm text-foreground"><Checkbox disabled={disabled} checked={value.includes(category)} onCheckedChange={checked => onChange(checked ? [...value, category] : value.filter(item => item !== category))} />{BROWSING_LABELS[category]}</label>)}
  </fieldset>;
}