import HexColorWheel from "@/components/HexColorWheel";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { PLASMA, neonOf } from "@/lib/shipBuild";

/** One tap per colour: a row of ready-made neons, each a full-size touch target. */
export function NeonSwatches({ value, label, onPick }: { value: string; label: string; onPick: (hex: string) => void }) {
  return <div role="group" aria-label={label} data-testid="neon-swatches" className="grid grid-cols-6 justify-items-center gap-1.5">
    {PLASMA.map(hex => <button key={hex} type="button" data-testid="neon-swatch" data-color={hex} aria-label={hex} aria-pressed={neonOf(value) === neonOf(hex)} onClick={() => onPick(hex)}
      className="neon-swatch" style={{ background: hex, boxShadow: `0 0 10px ${hex}` }} />)}
  </div>;
}

/**
 * One jet color only. The member's saved profile color is applied by ShipHangar; guests can use these swatches and wheel.
 */
export default function NeonPicker({ jet, onJet }: { /** The jet's neon as it glows now. */ jet: string; onJet: (hex: string) => void }) {
  return <div data-testid="neon-picker" data-glow={jet} className="mt-2">
    <NeonSwatches value={jet} label={GALAXY_COPY.neonJet} onPick={onJet} />
    <details className="neon-more mt-2" data-testid="neon-wheel" data-glow={jet}>
      <summary className="flex min-h-11 cursor-pointer items-center justify-center text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.neonMore}</summary>
      <div className="flex flex-col items-center gap-2 pb-1">
        <HexColorWheel color={jet} label={GALAXY_COPY.neonJet} onChange={onJet} />
        <p className="text-center text-xs leading-relaxed text-foreground">{GALAXY_COPY.neonWheel}</p>
      </div>
    </details>
  </div>;
}
