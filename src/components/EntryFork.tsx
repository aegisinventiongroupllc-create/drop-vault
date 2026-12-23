import { useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import EntryPassGlobe, { ENTRY_GLOBE } from "@/components/EntryPassGlobe";
import GalaxyReel from "@/components/GalaxyReel";
import { GALAXY_COPY } from "@/lib/galaxyFlight";

/** After the 18+ confirmation a new visitor picks the feed or the game. It grants no access by itself. */
const EntryFork = ({ onFeed, onGalaxy }: { onFeed: () => void; onGalaxy: () => void }) => {
  const reducedMotion = useReducedMotion();
  return (
    <div className="dtt-consent-screen fixed inset-0 z-50 overflow-y-auto bg-background">
      <div className="mx-auto flex min-h-full w-full max-w-sm flex-col items-center justify-center gap-6 px-6 py-16 text-center">
        <div className="relative isolate -mx-6 flex h-56 w-[calc(100%+3rem)] items-center justify-center overflow-hidden border-y border-primary/20">
          <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
            <GalaxyReel scope="brb" seconds={240} styleOverride="cluster" toneOverride={ENTRY_GLOBE.tone} />
            <div className="absolute inset-0 bg-background/25" />
          </div>
          <div className="consent-globe relative h-44 w-44" aria-hidden="true">
            <EntryPassGlobe size={176} solid sharp bright motionless={Boolean(reducedMotion)} />
          </div>
        </div>
        <h1 className="font-display text-xl font-bold tracking-wider text-foreground">CHOOSE WHERE TO GO</h1>
        <div className="flex w-full flex-col gap-3">
          <Button variant="neon" size="lg" className="h-auto min-h-16 w-full flex-col gap-1 whitespace-normal py-3" onClick={onFeed}>
            <span translate="no" className="notranslate text-base font-bold tracking-wider">GLOBAL TEASER FEED</span>
            <span translate="no" className="notranslate text-[11px] font-semibold tracking-widest opacity-90">18+</span>
          </Button>
          <Button variant="outline" size="lg" className="h-auto min-h-16 w-full flex-col gap-1 whitespace-normal border-primary/60 py-3" onClick={onGalaxy}>
            <span translate="no" className="notranslate text-base font-bold tracking-wider text-primary">{GALAXY_COPY.title}</span>
            <span className="text-[11px] font-semibold tracking-widest text-muted-foreground">{GALAXY_COPY.heroKicker}</span>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default EntryFork;
