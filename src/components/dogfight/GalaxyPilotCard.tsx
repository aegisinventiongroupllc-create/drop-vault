import { Link } from "react-router-dom";
import PilotSnap from "@/components/dogfight/PilotSnap";
import { buildGlow, readBuild } from "@/lib/shipBuild";

/** Section heading shared by the two halves of a member's identity: the Twerk Feed profile and the game pilot. */
export function IdentityHeading({ step, title, note }: { step: string; title: string; note: string }) {
  return <header className="mb-3 flex items-start gap-3 text-left">
    <span aria-hidden="true" className="notranslate grid h-8 w-8 shrink-0 place-items-center rounded-full border border-primary/60 font-display text-xs font-bold text-primary" translate="no">{step}</span>
    <div className="min-w-0"><h3 className="font-display text-sm font-bold tracking-widest text-foreground">{title}</h3><p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{note}</p></div>
  </header>;
}

/** The game pilot, kept apart from the Twerk Feed profile: it stays on this device and never changes the public profile. */
export default function GalaxyPilotCard() {
  return <section data-testid="galaxy-pilot-card" className="mt-4 rounded-xl border border-primary/40 bg-card p-4">
    <IdentityHeading step="2" title="DTT SPACE GALAXY PILOT" note="Your look in the game only. It stays on this device and never changes your Twerk Feed profile." />
    <PilotSnap glow={buildGlow(readBuild())} />
    <Link to="/galaxy" className="mt-3 flex min-h-11 items-center justify-center rounded-lg border border-foreground/30 px-3 text-xs font-bold tracking-widest text-foreground">OPEN SHIP HANGAR</Link>
  </section>;
}
