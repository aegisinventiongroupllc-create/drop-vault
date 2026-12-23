import { countryFeedTitle } from "@/lib/feed";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { GLOBAL_STATION } from "@/lib/matchLobby";
import { stationSize } from "@/lib/galaxyStations";
import { stationFeedLink } from "@/lib/stationVisit";
import { countryName } from "@/lib/siteTranslate";
import FlagArt from "@/components/dogfight/FlagArt";
import StationSelect from "@/components/dogfight/StationSelect";
import SeekPicker from "@/components/dogfight/SeekPicker";

/**
 * Shown while the pilot is docked at a country station: the fight stands still. From here they open that country's creator feed
 * (the normal sign-in, 18+ and paid-entry checks still apply there) or deploy back to space, at this station or another country's.
 */
export default function StationDock({ code, members, onDeploy }: { code: string; members: number; onDeploy: (code: string) => void }) {
  const [next, setNext] = useState(code);
  const global = code === GLOBAL_STATION, size = stationSize(members);
  return <div data-testid="station-dock" role="dialog" aria-modal="true" aria-label={GALAXY_COPY.docked}
    className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center overflow-y-auto bg-background/75 p-3"
    onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}>
    <section className="lobby-panel max-h-full w-full max-w-sm overflow-y-auto px-4 py-4 text-left [@media(max-height:480px)]:py-2">
      <p className="lobby-holo text-[11px] font-bold tracking-[.22em] [@media(max-height:480px)]:hidden">{GALAXY_COPY.docked}</p>
      <h2 data-testid="dock-station" data-station={code} className="mt-1 flex items-center gap-2 font-display text-base font-bold tracking-wider text-foreground">
        {!global && <FlagArt code={code} className="h-5 w-7" />}
        {global ? <span>{GALAXY_COPY.globalOrbit}</span> : <span className="min-w-0 break-words"><span className="notranslate" translate="no">{countryName(code, code)}</span> {GALAXY_COPY.station}</span>}
      </h2>
      {!global && <p className="mt-1 text-[11px] font-bold tracking-wider text-primary">{GALAXY_COPY.activeMembers}: <span className="notranslate text-foreground" translate="no">{members.toLocaleString()} · {size.name}</span></p>}
      {/* The feed opens sorted by these picks, so nobody lands on a category they did not choose. */}
      <SeekPicker className="mt-3 [@media(max-height:480px)]:mt-1" />
      <Button variant="neon" asChild className="mt-3 h-auto min-h-12 w-full whitespace-normal [@media(max-height:480px)]:mt-1.5 [@media(max-height:480px)]:min-h-11"><Link data-testid="dock-feed" to={stationFeedLink(code)}>{countryFeedTitle(code)}</Link></Button>
      {/* On a phone held sideways the panel must fit without scrolling; the same line is on the hangar screen. */}
      <p className="mt-2 text-[11px] leading-snug text-foreground [@media(max-height:480px)]:hidden">{GALAXY_COPY.dockHelp}</p>
      <StationSelect value={next} onPick={setNext} testId="dock-next" />
      <Button variant="outline" data-testid="dock-deploy" className="mt-3 h-auto min-h-12 w-full whitespace-normal [@media(max-height:480px)]:mt-1.5 [@media(max-height:480px)]:min-h-11" onClick={() => onDeploy(next)}>{GALAXY_COPY.deploy}</Button>
    </section>
  </div>;
}
