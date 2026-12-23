import { useSyncExternalStore } from "react";
import { shownPilot, subscribePilot } from "@/lib/pilotPortrait";

/** The pilot's badge: their own portrait once they made one, otherwise DTT lettering in their neon colour. */
export default function PilotFace({ glow, className = "h-10 w-10" }: { glow: string; className?: string }) {
  const portrait = useSyncExternalStore(subscribePilot, shownPilot, () => null);
  return <span data-testid="pilot-face" data-portrait={portrait ? "own" : "default"} className={`pilot-alive inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 bg-background/70 ${className}`} style={{ borderColor: glow, boxShadow: `0 0 12px ${glow}` }}>
    {portrait ? <img src={portrait} alt="" className="h-full w-full object-cover" /> : <span aria-hidden="true" translate="no" className="notranslate font-display text-[10px] font-black tracking-wider" style={{ color: glow }}>DTT</span>}
  </span>;
}
