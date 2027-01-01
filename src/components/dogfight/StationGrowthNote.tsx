import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { loadStations } from "@/lib/galaxyRecords";
import { stationList, stationSize, type StationCount } from "@/lib/galaxyStations";
import { countryName } from "@/lib/siteTranslate";
import { visitorCountry } from "@/lib/shootingStars";
import FlagArt from "@/components/dogfight/FlagArt";

/**
 * The note beside the game invitation: a country's station grows with its active DTT members.
 * Above it, the visitor's flag with that country's active member count; pressing it lists every station. Totals only, never who the members are.
 */
export default function StationGrowthNote({ home, className = "" }: { home?: string | null; className?: string }) {
  const [counts, setCounts] = useState<StationCount[] | null>(null);
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<string | undefined>(() => home ?? visitorCountry());
  useEffect(() => { let current = true; void loadStations().then(rows => { if (current) setCounts(rows); }).catch(() => { if (current) setCounts([]); }); return () => { current = false; }; }, []);
  // The region check answers a moment after the page opens.
  useEffect(() => { if (home) { setFound(home); return; } const timer = window.setTimeout(() => setFound(visitorCountry()), 1500); return () => window.clearTimeout(timer); }, [home]);
  const mine = found && /^[A-Z]{2}$/.test(found) ? found : null;
  const rows = stationList(counts ?? [], mine, 12), own = mine ? rows[0] : null;
  return <>
    <button type="button" data-testid="station-note" onClick={() => setOpen(true)}
      className={`flex w-full flex-col items-center gap-1.5 rounded-lg border border-primary/50 bg-background/50 px-3 py-2.5 text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${className}`}>
      {own && (!counts || own.members > 0) && <span data-testid="station-own" className="flex items-center justify-center gap-2 text-[11px] font-bold tracking-widest text-foreground">
        <FlagArt code={own.country} className="h-5 w-7" />
        <span translate="no" className="notranslate font-display text-base text-primary">{counts ? own.members.toLocaleString() : "…"}</span>
        <span>{GALAXY_COPY.activeMembers}</span>
      </span>}
      <span className="text-xs font-semibold leading-snug text-foreground underline decoration-primary/60 underline-offset-2">{GALAXY_COPY.stationNote}</span>
    </button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent data-testid="station-list" className="max-h-[85dvh] max-w-sm overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-base tracking-widest">{GALAXY_COPY.activeMembers}</DialogTitle>
          <DialogDescription className="text-foreground">{GALAXY_COPY.activeNote}</DialogDescription>
        </DialogHeader>
        <ol className="grid gap-2">
          {rows.map(row => { const size = stationSize(row.members); return <li key={row.country} data-testid="station-row" className={`rounded-lg border px-3 py-2 ${row.country === mine ? "border-primary bg-primary/15" : "border-foreground/25"}`}>
            <p className="flex items-center gap-2 text-sm font-bold text-foreground">
              <FlagArt code={row.country} className="h-5 w-7" />
              <span translate="no" className="notranslate min-w-0 flex-1 truncate">{countryName(row.country, row.country)}</span>
              <span translate="no" className="notranslate font-display text-base text-primary">{row.members.toLocaleString()}</span>
            </p>
            <p translate="no" className="notranslate mt-1 flex items-center justify-between gap-2 text-[10px] font-bold tracking-widest text-foreground"><span className="text-gold">{size.name}</span>{size.next !== null && <span>{row.members.toLocaleString()} / {size.next.toLocaleString()}</span>}</p>
            <div aria-hidden="true" className="mt-1 h-1.5 overflow-hidden rounded-full bg-foreground/20"><span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(3, Math.round(size.share * 100))}%` }} /></div>
          </li>; })}
        </ol>
        {counts !== null && rows.length === 0 && <p className="text-center text-sm text-foreground">0 {GALAXY_COPY.activeMembers}</p>}
      </DialogContent>
    </Dialog>
  </>;
}
