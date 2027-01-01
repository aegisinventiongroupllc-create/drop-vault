import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import GameProfileAvatar from "@/components/dogfight/GameProfileAvatar";
import useGameIdentity from "@/hooks/useGameIdentity";
import { applyIdentityToBuild } from "@/lib/gameIdentity";
import FlagArt from "@/components/dogfight/FlagArt";
import { RankBars } from "@/components/dogfight/CareerPanels";
import MyFunFacts from "@/components/dogfight/FunFacts";
import { buildGlow, craftOf, neonOf, readBuild, saveBuild } from "@/lib/shipBuild";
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

/** The game pilot summary: the same DTT identity, plus rank, craft, fun facts and a share link. */
export default function GalaxyPilotCard() {
  const identity = useGameIdentity();
  const [generated] = useState(myCallsign);
  const [build, setBuild] = useState(readBuild), [career] = useState(readCareer);
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!identity) return;
    setBuild(current => { const next = applyIdentityToBuild(current, identity); if (JSON.stringify(next) !== JSON.stringify(current)) saveBuild(next); return next; });
  }, [identity]);
  const name = identity?.name ?? generated;
  const glow = identity ? neonOf(identity.color) : buildGlow(build), craft = craftOf(build.craft), now = standing(career.xp), bars = rankBars(now.level);
  const copy = async () => {
    const url = pilotShareLink({ name, country: build.country ?? "", craft: craft.id, glow, level: now.level, kills: career.kills, deaths: career.deaths, wins: career.wins });
    try { await navigator.clipboard.writeText(url); setNote("Link copied."); } catch { setNote(url); }
  };
  const fact = "rounded-lg border border-foreground/20 px-3 py-2";
  const label = "text-[10px] font-bold tracking-widest text-muted-foreground";
  const value = "notranslate mt-0.5 flex min-w-0 items-center gap-1.5 text-sm font-bold text-foreground";
  return <section data-testid="galaxy-pilot-card" className="rounded-xl border border-primary/40 bg-card p-4">
    <IdentityHeading title="DTT SPACE GALAXY PILOT" note="Your DTT profile name, picture, country and color are also your Space Galaxy pilot identity. Fans and creators you meet in the game see your fun facts." />
    <dl data-testid="pilot-summary" className="mb-3 grid grid-cols-2 gap-2 text-left">
      <div className={fact}><dt className={label}>CALLSIGN</dt><dd translate="no" className={value}><span className="truncate">{name}</span></dd></div>
      <div className={fact}><dt className={label}>RANK</dt><dd translate="no" className={value}><RankBars bars={bars} /><span className="truncate">{rankName(bars)}</span></dd></div>
      <div className={fact}><dt className={label}>FLYING FOR</dt><dd translate="no" className={value}>{build.country ? <><FlagArt code={build.country} className="h-3.5 w-5 shrink-0" /><span className="truncate">{countryName(build.country, build.country)}</span></> : <span className="truncate">YOUR COUNTRY</span>}</dd></div>
      <div className={fact}><dt className={label}>SHIP</dt><dd translate="no" className={value}><span className="truncate">{craft.name}</span></dd></div>
    </dl>
    <div className="flex justify-center"><GameProfileAvatar identity={identity} name={name} glow={glow} className="h-28 w-28" /></div>
    <div className="mt-3"><MyFunFacts /></div>
    <Link to="/galaxy" className="mt-3 flex min-h-11 items-center justify-center rounded-lg bg-primary px-3 text-xs font-bold tracking-widest text-primary-foreground">OPEN SHIP HANGAR</Link>
    <button type="button" data-testid="copy-pilot-link" onClick={() => void copy()} className="mt-2 flex min-h-11 w-full items-center justify-center rounded-lg border border-foreground/30 px-3 text-xs font-bold tracking-widest text-foreground">COPY PILOT LINK</button>
    {note && <p role="status" translate="no" className="notranslate mt-1 break-all text-center text-[11px] font-semibold text-primary">{note}</p>}
  </section>;
}
