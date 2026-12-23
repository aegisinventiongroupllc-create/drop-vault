import { useSyncExternalStore } from "react";
import { shownPilot, subscribePilot } from "@/lib/pilotPortrait";
import { shownHalo, subscribeNeon } from "@/lib/pilotColors";
import { neonOf } from "@/lib/shipBuild";

/** The halo ring round the pilot's picture: its own neon once picked, otherwise the jet's. */
export function useHalo(jet: string): string {
  const halo = useSyncExternalStore(subscribeNeon, shownHalo, () => null);
  return halo ? neonOf(halo) : jet;
}

/** The pilot's badge: their own portrait once they made one, otherwise DTT lettering in their neon colour. */
export default function PilotFace({ glow: jet, className = "h-10 w-10" }: { glow: string; className?: string }) {
  const glow = useHalo(jet);
  const portrait = useSyncExternalStore(subscribePilot, shownPilot, () => null);
  return <span data-testid="pilot-face" data-portrait={portrait ? "own" : "default"} data-halo={glow} className={`pilot-alive inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 bg-background/70 ${className}`} style={{ borderColor: glow, boxShadow: `0 0 12px ${glow}` }}>
    {portrait ? <img src={portrait} alt="" className="h-full w-full object-cover" /> : <span aria-hidden="true" translate="no" className="notranslate font-display text-[10px] font-black tracking-wider" style={{ color: glow }}>DTT</span>}
  </span>;
}
