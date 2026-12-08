import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import EntryPassGlobe, { ENTRY_GLOBE } from "@/components/EntryPassGlobe";
import GalaxyReel from "@/components/GalaxyReel";
import GlobeOrbitMenu from "@/components/GlobeOrbitMenu";
import LanguageToggle from "@/components/LanguageToggle";
import { GLOBE_DESTINATIONS, GLOBE_NAV_EVENT, GLOBE_OPEN_EVENT, isGlobeDestination } from "@/lib/globeMenu";

export default function CustomerGlobeHub({ renderPage, preview = false, start = null }: { renderPage: (id: string) => ReactNode; preview?: boolean; start?: string | null }) {
  const [destination, setDestination] = useState<string | null>(start);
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
    <GalaxyReel seconds={240} styleOverride="cluster" toneOverride={ENTRY_GLOBE.tone} />
    <div className="absolute inset-0 bg-background/20" aria-hidden />
    <div className={`absolute right-4 ${preview ? "top-12" : "top-4"}`}><LanguageToggle /></div>
    <GlobeOrbitMenu role="customer" tone={ENTRY_GLOBE.tone} size={220} onPick={setDestination}><EntryPassGlobe size={220} solid /></GlobeOrbitMenu>
  </main>;
  const title = GLOBE_DESTINATIONS.customer.find(item => item.id === destination)?.label;
  return <div className="relative min-h-[100dvh] bg-background text-foreground" data-customer-page={destination}>
    <header className={`sticky ${preview ? "top-9" : "top-0"} z-[100] border-b border-border bg-background/95 backdrop-blur-md`}>
      <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Button variant="ghost" className="h-10 shrink-0 gap-2 px-0 text-sm font-bold" onClick={back}><ArrowLeft className="h-4 w-4" />Back to Globe</Button>
        <LanguageToggle />
        <h1 className="w-full text-sm font-bold leading-snug">{title}</h1>
      </div>
    </header>
    <div className="customer-globe-page mx-auto max-w-2xl pb-8 pt-4">{renderPage(destination)}</div>
  </div>;
}