import { Link } from "react-router-dom";
import PilotSnap from "@/components/dogfight/PilotSnap";
import { buildGlow, readBuild } from "@/lib/shipBuild";
import MyFunFacts from "@/components/dogfight/FunFacts";

/** Section heading shared by the two halves of a member's identity: the teaser feed profile and the game pilot. */
export function IdentityHeading({ step, title, note }: { step: string; title: string; note: string }) {
  return <header className="mb-3 flex items-start gap-3 text-left">
    <span aria-hidden="true" className="notranslate grid h-8 w-8 shrink-0 place-items-center rounded-full border border-primary/60 font-display text-xs font-bold text-primary" translate="no">{step}</span>
    <div className="min-w-0"><h3 className="font-display text-sm font-bold tracking-widest text-foreground">{title}</h3><p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{note}</p></div>
  </header>;
}

/** The game pilot, kept apart from the teaser feed profile: the look stays on this device, the fun facts are saved to the account, and neither changes the public profile. */
export default function GalaxyPilotCard() {
  return <section data-testid="galaxy-pilot-card" className="mt-4 rounded-xl border border-primary/40 bg-card p-4">
    <IdentityHeading step="2" title="DTT SPACE GALAXY PILOT" note="Your look in the game only. Your picture stays on this device and never changes your teaser feed profile. Fans and creators you meet in the game see your fun facts." />
    <PilotSnap glow={buildGlow(readBuild())} />
    <div className="mt-3"><MyFunFacts /></div>
    <Link to="/galaxy" className="mt-3 flex min-h-11 items-center justify-center rounded-lg border border-foreground/30 px-3 text-xs font-bold tracking-widest text-foreground">OPEN SHIP HANGAR</Link>
  </section>;
}
