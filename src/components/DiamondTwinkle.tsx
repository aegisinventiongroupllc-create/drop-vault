import { diamondStar } from "@/lib/skyBackdrops";

/** A sparse sparkle layer, not a pulsing photograph or a full-screen flash. */
export default function DiamondTwinkle() {
  return <div className="diamond-twinkle pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true" data-testid="diamond-twinkle">
    {Array.from({ length: 48 }, (_, i) => {
      const { phase, period } = diamondStar(i);
      return <i key={i} className="diamond-twinkle-point" style={{
        left: `${((i + 1) * 61.803398875) % 100}%`,
        top: `${((i + 1) * 41.421356237) % 100}%`,
        width: i % 7 === 0 ? 2 : 1,
        height: i % 7 === 0 ? 2 : 1,
        animationDuration: `${period}s`,
        animationDelay: `${-phase / (Math.PI * 2) * period}s`,
      }} />;
    })}
  </div>;
}