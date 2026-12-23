import { useState, useSyncExternalStore } from "react";
import HexColorWheel from "@/components/HexColorWheel";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { PLASMA, neonOf } from "@/lib/shipBuild";
import { setNeonPart, shownHalo, shownSuit, subscribeNeon } from "@/lib/pilotColors";

/** One tap per colour: a row of ready-made neons, each a full-size touch target. */
export function NeonSwatches({ value, label, onPick }: { value: string; label: string; onPick: (hex: string) => void }) {
  return <div role="group" aria-label={label} data-testid="neon-swatches" className="grid grid-cols-6 justify-items-center gap-1.5">
    {PLASMA.map(hex => <button key={hex} type="button" data-testid="neon-swatch" data-color={hex} aria-label={hex} aria-pressed={neonOf(value) === neonOf(hex)} onClick={() => onPick(hex)}
      className="neon-swatch" style={{ background: hex, boxShadow: `0 0 10px ${hex}` }} />)}
  </div>;
}

const PARTS = ["jet", "suit", "halo"] as const;
type Part = (typeof PARTS)[number];
const LABEL: Record<Part, string> = { jet: GALAXY_COPY.neonJet, suit: GALAXY_COPY.neonSuit, halo: GALAXY_COPY.neonHalo };

/**
 * One place for all three neon colours: the jet, the Cyber Pilot Suit and the halo ring round the pilot's picture.
 * Pick which one, tap a colour. The suit and ring follow the jet until they get a colour of their own; the wheel stays for any other shade.
 */
export default function NeonPicker({ jet, onJet }: { /** The jet's neon as it glows now. */ jet: string; onJet: (hex: string) => void }) {
  const [part, setPart] = useState<Part>("jet");
  const suit = useSyncExternalStore(subscribeNeon, shownSuit, () => null), halo = useSyncExternalStore(subscribeNeon, shownHalo, () => null);
  const shown: Record<Part, string> = { jet, suit: suit ? neonOf(suit) : jet, halo: halo ? neonOf(halo) : jet };
  const pick = (hex: string) => { if (part === "jet") onJet(hex); else setNeonPart(part, hex); };
  const matched = !suit && !halo;
  return <div data-testid="neon-picker" data-glow={jet} data-suit={shown.suit} data-halo={shown.halo} className="mt-2">
    <div role="group" aria-label={GALAXY_COPY.plasma} className="grid grid-cols-3 gap-1.5">
      {PARTS.map(item => <button key={item} type="button" data-testid={`neon-part-${item}`} aria-pressed={part === item} onClick={() => setPart(item)}
        className={`tap-target relative flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-1.5 py-2 text-[11px] font-bold leading-tight tracking-wider transition-colors ${part === item ? "border-primary bg-primary/25 text-foreground shadow-[0_0_12px_hsl(var(--primary)/.6)]" : "border-foreground/30 text-foreground"}`}>
        <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full border border-foreground/60" style={{ background: shown[item], boxShadow: `0 0 10px ${shown[item]}` }} />{LABEL[item]}
      </button>)}
    </div>
    <div className="mt-3"><NeonSwatches value={shown[part]} label={LABEL[part]} onPick={pick} /></div>
    <button type="button" data-testid="neon-match" aria-pressed={matched} onClick={() => { setNeonPart("suit", null); setNeonPart("halo", null); }}
      className={`tap-target relative mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border px-2 py-2 text-xs font-bold tracking-wider ${matched ? "border-primary bg-primary/25 text-foreground" : "border-foreground/30 text-foreground"}`}>
      <span aria-hidden="true" data-testid="neon-glow" className="h-5 w-5 shrink-0 rounded-full border border-foreground/60" style={{ background: jet, boxShadow: `0 0 14px ${jet}, 0 0 28px ${jet}` }} />{GALAXY_COPY.neonMatch}
    </button>
    {part === "suit" && <p className="mt-2 text-center text-xs leading-relaxed text-foreground/75">{GALAXY_COPY.neonSuitNote}</p>}
    <details className="neon-more mt-2" data-testid="neon-wheel" data-glow={jet}>
      <summary className="flex min-h-11 cursor-pointer items-center justify-center text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.neonMore}</summary>
      <div className="flex flex-col items-center gap-2 pb-1">
        {/* Remounted per part so the wheel's marker starts on that part's colour. */}
        <HexColorWheel key={part} slider={false} color={shown[part]} label={LABEL[part]} onChange={pick} />
        <p className="text-center text-xs leading-relaxed text-foreground">{GALAXY_COPY.neonWheel}</p>
      </div>
    </details>
  </div>;
}
