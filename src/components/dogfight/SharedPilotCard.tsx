import { useEffect, useRef } from "react";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { countryName } from "@/lib/siteTranslate";
import { craftOf } from "@/lib/shipBuild";
import { rankBars, rankName } from "@/lib/galaxyCareer";
import type { SharedPilot } from "@/lib/pilotShare";
import { SHIP_LIGHTS, SHIP_SHOWCASE } from "@/lib/shipPictures";
import FlagArt from "@/components/dogfight/FlagArt";
import { RankBars } from "@/components/dogfight/CareerPanels";

/** The card a shared pilot link opens: jet, colour, country and the numbers the pilot sent. No picture is ever in a link, so the badge is DTT's. */
export default function SharedPilotCard({ pilot, onClose }: { pilot: SharedPilot; onClose: () => void }) {
  const go = useRef<HTMLButtonElement>(null), craft = craftOf(pilot.craft), bars = rankBars(pilot.level);
  useEffect(() => { go.current?.focus(); }, []);
  const ratio = (Math.round((pilot.kills / Math.max(1, pilot.deaths)) * 100) / 100).toFixed(2);
  return <div className="pilot-card-veil pilot-profile-veil" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-label={pilot.name} data-testid="shared-pilot-card" data-craft={craft.id} className="pilot-card">
      <div className="relative px-4 pb-4 pt-4 text-center">
        <div className="craft-hover relative mx-auto aspect-video w-full">
          <span aria-hidden="true" className="absolute inset-x-6 inset-y-4 rounded-full blur-2xl" style={{ background: pilot.glow, opacity: 0.2 }} />
          <img src={SHIP_SHOWCASE[craft.id].small} alt={craft.name} decoding="async" className="absolute inset-0 h-full w-full rounded-lg object-contain" />
          <img src={SHIP_LIGHTS[craft.id]} alt="" aria-hidden="true" decoding="async" className="craft-lights absolute inset-0 h-full w-full rounded-lg object-contain" />
        </div>
        <span className="pilot-alive mx-auto -mt-6 grid h-20 w-20 place-items-center rounded-full border-2 bg-background" style={{ borderColor: pilot.glow, boxShadow: `0 0 18px ${pilot.glow}` }}>
          <span aria-hidden="true" translate="no" className="notranslate font-display text-xl font-black tracking-wider" style={{ color: pilot.glow }}>DTT</span>
        </span>
        <h3 translate="no" className="notranslate mt-3 flex items-center justify-center gap-2 font-display text-lg font-bold tracking-wider text-foreground"><RankBars bars={bars} />{pilot.name}</h3>
        <p translate="no" className="notranslate mt-1 text-[10px] font-bold text-gold">{rankName(bars)}</p>
        <dl className="mt-3 grid w-full grid-cols-2 gap-2 text-left">
          <div className="pilot-card-fact"><dt>{GALAXY_COPY.representing}</dt><dd className="flex items-center gap-1.5"><FlagArt code={pilot.country} className="h-3.5 w-5 shrink-0" /><span translate="no" className="notranslate min-w-0 truncate">{pilot.country ? countryName(pilot.country, pilot.country) : "--"}</span></dd></div>
          <div className="pilot-card-fact"><dt translate="no" className="notranslate">{craft.role}</dt><dd translate="no" className="notranslate truncate">{craft.name}</dd></div>
        </dl>
        <dl translate="no" className="notranslate mt-2 grid grid-cols-5 gap-1 text-center">
          {([["LVL", pilot.level], ["K", pilot.kills], ["D", pilot.deaths], ["K/D", ratio], ["W", pilot.wins]] as const).map(([label, value]) => <div key={label} className="rounded-md border border-foreground/25 px-1 py-1">
            <dt className="text-[9px] font-bold tracking-widest text-foreground">{label}</dt><dd className="font-display text-sm font-bold text-primary">{value}</dd>
          </div>)}
        </dl>
        <p className="mt-3 text-[11px] leading-snug text-foreground/70">{GALAXY_COPY.sharedNote}</p>
        <button ref={go} type="button" data-testid="shared-pilot-go" onClick={onClose} className="match-screen-button match-screen-go mt-3 min-h-11 w-full px-2 py-1.5 text-xs font-bold tracking-widest">{GALAXY_COPY.flyNow}</button>
      </div>
    </section>
  </div>;
}
