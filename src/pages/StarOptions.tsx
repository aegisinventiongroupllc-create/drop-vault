import { Link } from "react-router-dom";
import GalaxyReel from "@/components/GalaxyReel";
import EntryPassGlobe from "@/components/EntryPassGlobe";
import { Button } from "@/components/ui/button";

/** Artwork comparison only: no account writes or changes to the public default. */
export default function StarOptions() {
  return <main className="min-h-screen bg-background px-4 pb-10 pt-20 text-foreground">
    <div className="mx-auto max-w-5xl">
      <Button variant="outline" asChild><Link to="/index?nointro=1">BACK</Link></Button>
      <h1 className="mt-6 text-center font-display text-2xl font-black uppercase tracking-widest">DTT™ · Star options</h1>
      <p className="mt-2 text-center text-sm text-muted-foreground">Same pink globe. Two skies. Your saved look stays unchanged.</p>
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        {([{ id: "cluster", title: "Current sky" }, { id: "diamond", title: "Diamond Dust" }] as const).map(option => <section key={option.id} className="overflow-hidden rounded-2xl border border-primary/40 bg-card">
          <div className="relative isolate flex h-[420px] flex-col items-center justify-center overflow-hidden" data-testid={`star-option-${option.id}`}>
            <GalaxyReel styleOverride={option.id} toneOverride="#ff007f" />
            <div className="pointer-events-none absolute inset-0 bg-background/20" />
            <div className="relative"><EntryPassGlobe size={190} /></div>
            <h2 className="relative mt-5 text-xl font-black uppercase tracking-widest text-foreground">{option.title}</h2>
            <span className="relative mt-2 text-sm font-bold text-primary">DROP THAT THING™</span>
          </div>
          <div className="flex flex-col gap-3 border-t border-primary/20 p-4">
            <Button asChild variant="outline"><Link to={`/galaxy?explore&stars=${option.id}`}>Explore · {option.title}</Link></Button>
            <Button asChild variant="outline"><Link to={`/galaxy?explore=BR&stars=${option.id}`}>Brazil · {option.title}</Link></Button>
          </div>
        </section>)}
      </div>
    </div>
  </main>;
}