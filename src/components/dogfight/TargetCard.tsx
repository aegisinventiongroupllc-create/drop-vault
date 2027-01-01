import { useEffect, useState } from "react";
import { loadFlagArt } from "@/lib/flagArt";
import { countryFlag } from "@/lib/countryOptions";
import { countryName } from "@/lib/siteTranslate";
import type { Pilot } from "@/lib/dogfight";
import GameProfileAvatar from "@/components/dogfight/GameProfileAvatar";
import { neonOf } from "@/lib/shipBuild";

function pilotMark(name: string) { return name.split(/[-_. ]/).filter(Boolean).map(part => part[0]).join("").slice(0, 2).toUpperCase() || "DT"; }

/** A pilot's public name and flag, shared by the target card and the shot-down notice. */
export function PilotTag({ pilot, large }: { pilot: Pilot; large?: boolean }) {
  const [flag, setFlag] = useState<string | null>(null);
  useEffect(() => { let live = true; setFlag(null); void loadFlagArt(pilot.country).then(url => { if (live) setFlag(url); }); return () => { live = false; }; }, [pilot.country]);
  return <span className={`flex min-w-0 items-center gap-2 ${large ? "text-base" : "text-xs"}`}>
    {flag ? <img src={flag} alt="" className={`${large ? "h-5 w-7" : "h-3 w-4"} shrink-0 rounded-[2px] border border-foreground/35 object-cover`} /> : <span aria-hidden="true" className={`${large ? "text-xl" : "text-sm"} shrink-0`}>{countryFlag(pilot.country)}</span>}
    <span translate="no" className="notranslate truncate font-bold text-foreground">{pilot.name}</span>
  </span>;
}

export type TargetRead = {
  pilot: Pilot;
  hull: number;
  range: number;
  speed: number;
  /** True only for a pilot supplied by the shared referee, never a computer opponent. */
  real: boolean;
  /** The target sight is open: the public profile card expands for a real pilot. */
  zoomed: boolean;
  photo?: string;
  color?: string;
};

/** The locked target's public DTT identity. Computer pilots keep their old badge and CPU label. */
export default function TargetCard({ target, color, cpu }: { target: TargetRead; color?: string; cpu: string }) {
  const expanded = target.real && target.zoomed;
  return <div role="status" data-testid="target-card" data-real={target.real} data-zoomed={target.zoomed} className={`hud-panel ${expanded ? "w-56" : "w-40"} p-2 text-left`} style={color ? { borderColor: color, boxShadow: `0 0 14px ${color}99` } : undefined}>
    <div className="flex items-center gap-2">
      {target.real ? <GameProfileAvatar testId="target-profile" photo={target.photo} name={target.pilot.name} glow={target.color ? neonOf(target.color) : "hsl(var(--primary))"} className={expanded ? "h-16 w-16" : "h-9 w-9"} />
        : <span className={`${expanded ? "h-12 w-12 text-base" : "h-9 w-9 text-xs"} grid shrink-0 place-items-center rounded-full border-2 font-black`} style={{ borderColor: color, color }}>{pilotMark(target.pilot.name)}</span>}
      <div className="min-w-0 flex-1"><PilotTag pilot={target.pilot} />
        <p className="mt-0.5 truncate text-[9px] tracking-widest text-foreground/75">{target.real ? "DTT PROFILE" : cpu}</p></div>
    </div>
    {expanded && <p data-testid="target-profile-country" className="mt-2 border-t border-foreground/15 pt-2 text-center text-[11px] font-bold text-foreground">{target.pilot.country ? countryName(target.pilot.country, target.pilot.country) : "NO COUNTRY"}</p>}
    <div className="mt-1.5"><div className="h-1.5 overflow-hidden rounded-full bg-foreground/20"><div className="h-full rounded-full" style={{ width: `${target.hull * 100}%`, background: target.hull > 0.5 ? "#3dff7a" : target.hull > 0.25 ? "#ffb020" : "#ff2a2a" }} /></div>
      <p className="mt-1 flex justify-between text-[10px] text-foreground/90"><span>STRUCTURE {Math.ceil(target.hull * 100)}%</span><span>{Math.round(target.range)} M</span></p>
      <p className="flex justify-between text-[10px] text-foreground/90"><span>SHIELDS + HULL</span><span>{Math.round(target.speed)} M/S</span></p></div>
  </div>;
}
