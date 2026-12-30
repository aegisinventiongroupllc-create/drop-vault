export type IdentityTab = "feed" | "pilot";
const TABS: Array<{ id: IdentityTab; label: string }> = [{ id: "feed", label: "FEED PROFILE" }, { id: "pilot", label: "SPACE GALAXY PILOT" }];

/** The two halves of a member's identity, one at a time: the teaser feed profile and the game pilot. Creators and customers share it. */
export default function IdentityTabs({ tab, onTab }: { tab: IdentityTab; onTab: (tab: IdentityTab) => void }) {
  return <div role="tablist" aria-label="Profile" data-testid="identity-tabs" className="grid grid-cols-2 gap-1 rounded-full border border-primary/40 bg-background/80 p-1 backdrop-blur-sm">
    {TABS.map(item => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => { if (tab !== item.id) onTab(item.id); }}
      className={`tap-target min-h-11 rounded-full px-2 text-[11px] font-bold leading-tight tracking-widest transition-colors ${tab === item.id ? "bg-primary text-primary-foreground shadow-[0_0_14px_hsl(var(--primary)/.6)]" : "text-foreground"}`}>{item.label}</button>)}
  </div>;
}
