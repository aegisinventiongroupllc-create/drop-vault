import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import EntryPassGlobe, { ENTRY_GLOBE } from "@/components/EntryPassGlobe";
import MiniGlobe from "@/components/MiniGlobe";
import PinkUntilPersonal from "@/components/PinkUntilPersonal";
import { activeTheme, hasPersonalLook, usePersonalGlobe } from "@/lib/userTheme";
import GalaxyReel from "@/components/GalaxyReel";
import GlobeOrbitMenu from "@/components/GlobeOrbitMenu";
import LanguageToggle from "@/components/LanguageToggle";
import PageTitleCard, { usePageTone } from "@/components/PageTitleCard";
import { GLOBE_DESTINATIONS, GLOBE_NAV_EVENT, GLOBE_OPEN_EVENT, isGlobeDestination } from "@/lib/globeMenu";

export default function CustomerGlobeHub({ renderPage, preview = false, start = null }: { renderPage: (id: string) => ReactNode; preview?: boolean; start?: string | null }) {
  const [destination, setDestination] = useState<string | null>(start);
  const previous = useRef<string>(start ?? "feed");
  if (destination) previous.current = destination;
  const tone = usePageTone();
  const personalGlobe = usePersonalGlobe();
  const [saved, setSaved] = useState(activeTheme);
  useEffect(() => {
    const update = () => setSaved(activeTheme());
    window.addEventListener("dtt-theme", update);
    return () => window.removeEventListener("dtt-theme", update);
  }, []);
  const ownSky = !preview && (hasPersonalLook(saved) || !!saved.brbStyle || !!saved.brbTone);
  const globeTone = preview ? ENTRY_GLOBE.tone : personalGlobe.tone ?? ENTRY_GLOBE.tone;
  const back = () => { setDestination(null); window.scrollTo({ top: 0 }); };
  useEffect(() => {
    const go = (event: Event) => {
      const id: unknown = (event as CustomEvent).detail;
      if (isGlobeDestination("customer", id)) { setDestination(id); window.scrollTo({ top: 0 }); }
    };
    window.addEventListener(GLOBE_NAV_EVENT, go);
    window.addEventListener(GLOBE_OPEN_EVENT, back);
    return () => { window.removeEventListener(GLOBE_NAV_EVENT, go); window.removeEventListener(GLOBE_OPEN_EVENT, back); };
  }, []);
  if (!destination) return <main className="fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden bg-background" aria-label="Customer globe entry" data-globe-hub="customer">
    {ownSky ? <GalaxyReel scope="brb" seconds={240} /> : <GalaxyReel scope="brb" seconds={240} styleOverride="cluster" toneOverride={ENTRY_GLOBE.tone} />}
    <div className="absolute inset-0 bg-background/20" aria-hidden />
    <Button variant="outline" className={`absolute left-4 ${preview ? "top-12" : "top-4"} z-10 min-h-11 font-bold`} onClick={() => setDestination(previous.current)}>BACK</Button>
    <div className={`absolute right-4 ${preview ? "top-12" : "top-4"}`}><LanguageToggle /></div>
    {/* A new customer sees every destination at once: no hidden double-tap. */}
    <GlobeOrbitMenu role="customer" tone={globeTone} size={220} singleTap startOpen onPick={setDestination}>
      {preview ? <EntryPassGlobe size={220} solid /> : <div className="relative inline-flex shrink-0 select-none globe-breathe" data-testid="customer-personal-globe" data-globe-tone={globeTone}>
        <PinkUntilPersonal><MiniGlobe size={220} speed={0.15} lights backdrop={false} cameraDistance={3.8} /></PinkUntilPersonal>
        <p translate="no" className="notranslate absolute inset-0 flex items-center justify-center font-display text-3xl font-bold tracking-[0.35em] text-primary">DTT<sup className="self-center text-[10px] tracking-normal -translate-y-2">™</sup></p>
      </div>}
    </GlobeOrbitMenu>
  </main>;
  const title = GLOBE_DESTINATIONS.customer.find(item => item.id === destination)?.label;
  // The feed carries its own title card; every other page opens with the same one.
  const ownTitle = destination === "feed" || destination === "trending";
  return <div className="dtt-page relative min-h-[100dvh] bg-background text-foreground" data-customer-page={destination} style={{ "--page-tone": tone } as CSSProperties}>
    <header data-page-bar className={`sticky ${preview ? "top-9" : "top-0"} z-[100] border-b border-border bg-background/95 backdrop-blur-md`}>
      <div className="mx-auto flex max-w-xl items-center justify-between gap-2 px-4 py-2">
        <Button variant="ghost" className="h-10 shrink-0 gap-2 px-0 text-sm font-bold" onClick={back}><ArrowLeft className="h-4 w-4" />Back to Globe</Button>
        <LanguageToggle />
      </div>
    </header>
    <div className="customer-globe-page mx-auto max-w-xl pb-8 pt-4">
      {!ownTitle && title && <div className="mb-4 px-3 sm:px-4"><PageTitleCard title={title} /></div>}
      {renderPage(destination)}
    </div>
  </div>;
}
