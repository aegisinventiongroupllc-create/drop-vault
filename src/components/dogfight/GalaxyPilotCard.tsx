import { useState } from "react";
import { Link } from "react-router-dom";
import PilotSnap from "@/components/dogfight/PilotSnap";
import FlagArt from "@/components/dogfight/FlagArt";
import { RankBars } from "@/components/dogfight/CareerPanels";
import MyFunFacts from "@/components/dogfight/FunFacts";
import { buildGlow, craftOf, readBuild } from "@/lib/shipBuild";
import { rankBars, rankName, readCareer, standing } from "@/lib/galaxyCareer";
import { myCallsign } from "@/lib/matchLobby";
import { pilotShareLink } from "@/lib/pilotShare";
import { countryName } from "@/lib/siteTranslate";

/** Section heading for one half of a member's identity: the teaser feed profile or the game pilot. */
export function IdentityHeading({ step, title, note }: { step?: string; title: string; note: string }) {
  return <header className="mb-3 flex items-start gap-3 text-left">
    {step && <span aria-hidden="true" className="notranslate grid h-8 w-8 shrink-0 place-items-center rounded-full border border-primary/60 font-display text-xs font-bold text-primary" translate="no">{step}</span>}
    <div className="min-w-0"><h3 className="font-display text-sm font-bold tracking-widest text-foreground">{title}</h3><p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{note}</p></div>
  </header>;
}

/**
 * The game pilot, kept apart from the teaser feed profile: callsign, rank, flag and craft as the game shows them, the look (stays on this device),
 * the fun facts (saved to the account) and the pilot link. None of it changes the public profile.
 */
export default function GalaxyPilotCard() {
  const [build] = useState(readBuild), [career] = useState(readCareer), [name] = useState(myCallsign);
  const [note, setNote] = useState("");
  const glow = buildGlow(build), craft = craftOf(build.craft), now = standing(career.xp), bars = rankBars(now.level);
  const copy = async () => {
    const url = pilotShareLink({ name, country: build.country ?? "", craft: craft.id, glow, level: now.level, kills: career.kills, deaths: career.deaths, wins: career.wins });
    try { await navigator.clipboard.writeText(url); setNote("Link copied."); } catch { setNote(url); }
  };
  const fact = "rounded-lg border border-foreground/20 px-3 py-2";
  const label = "text-[10px] font-bold tracking-widest text-muted-foreground";
  const value = "notranslate mt-0.5 flex min-w-0 items-center gap-1.5 text-sm font-bold text-foreground";
  return <section data-testid="galaxy-pilot-card" className="rounded-xl border border-primary/40 bg-card p-4">
    <IdentityHeading title="DTT SPACE GALAXY PILOT" note="Your look in the game only. Your picture stays on this device and never changes your teaser feed profile. Fans and creators you meet in the game see your fun facts." />
    <dl data-testid="pilot-summary" className="mb-3 grid grid-cols-2 gap-2 text-left">
      <div className={fact}><dt className={label}>CALLSIGN</dt><dd translate="no" className={value}><span className="truncate">{name}</span></dd></div>
      <div className={fact}><dt className={label}>RANK</dt><dd translate="no" className={value}><RankBars bars={bars} /><span className="truncate">{rankName(bars)}</span></dd></div>
      <div className={fact}><dt className={label}>FLYING FOR</dt><dd translate="no" className={value}>{build.country ? <><FlagArt code={build.country} className="h-3.5 w-5 shrink-0" /><span className="truncate">{countryName(build.country, build.country)}</span></> : <span className="truncate">YOUR COUNTRY</span>}</dd></div>
      <div className={fact}><dt className={label}>SHIP</dt><dd translate="no" className={value}><span className="truncate">{craft.name}</span></dd></div>
    </dl>
    <PilotSnap glow={glow} />
    <div className="mt-3"><MyFunFacts /></div>
    <Link to="/galaxy" className="mt-3 flex min-h-11 items-center justify-center rounded-lg bg-primary px-3 text-xs font-bold tracking-widest text-primary-foreground">OPEN SHIP HANGAR</Link>
    <button type="button" data-testid="copy-pilot-link" onClick={() => void copy()} className="mt-2 flex min-h-11 w-full items-center justify-center rounded-lg border border-foreground/30 px-3 text-xs font-bold tracking-widest text-foreground">COPY PILOT LINK</button>
    {note && <p role="status" translate="no" className="notranslate mt-1 break-all text-center text-[11px] font-semibold text-primary">{note}</p>}
  </section>;
}
