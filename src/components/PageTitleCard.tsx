import type { ReactNode } from "react";
import GalaxyReel from "@/components/GalaxyReel";
import { ENTRY_GLOBE } from "@/components/EntryPassGlobe";
import { usePersonalGlobe } from "@/lib/userTheme";

/** The colour member pages are drawn in: the member's saved globe colour, else the DTT pink. */
export function usePageTone(): string {
  return usePersonalGlobe().tone ?? "hsl(var(--primary))";
}

/**
 * The title card every member page opens with: the DTT pink galaxy behind a big title whose last word takes the page colour.
 * No globe here; the globe lives in the footer.
 */
export default function PageTitleCard({ title, as: Heading = "h1", top, children, className = "" }: { title: string; as?: "h1" | "h2"; /** Shown above the title, e.g. a country button. */ top?: ReactNode; children?: ReactNode; className?: string }) {
  const tone = usePageTone();
  const words = title.trim().split(/\s+/);
  const last = words.pop();
  return <section data-testid="page-title-card" className={`relative isolate overflow-hidden rounded-3xl border p-4 sm:p-5 ${className}`} style={{ borderColor: `color-mix(in srgb, ${tone} 45%, transparent)`, boxShadow: "0 24px 70px hsl(var(--background) / .7)" }}>
    <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true" data-testid="feed-galaxy">
      <GalaxyReel scope="brb" seconds={240} styleOverride="cluster" toneOverride={ENTRY_GLOBE.tone} />
      <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, hsl(var(--background) / .3), hsl(var(--background) / .72))" }} />
    </div>
    {top}
    <Heading className={`${top ? "mt-6" : "mt-10"} break-words font-display text-4xl font-black leading-none tracking-wider text-foreground sm:text-5xl`} style={{ textShadow: "0 2px 18px hsl(var(--background) / .9)" }}>{words.length > 0 && `${words.join(" ")} `}<span style={{ color: tone }}>{last}</span></Heading>
    {children}
  </section>;
}
