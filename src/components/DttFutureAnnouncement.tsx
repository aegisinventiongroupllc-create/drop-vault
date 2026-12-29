import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { GALAXY_COPY } from "@/lib/galaxyFlight";

export default function DttFutureAnnouncement({ expanded = false, showPlay = true }: { expanded?: boolean; showPlay?: boolean }) {
  return <section aria-label="DTT future plans" className="mx-auto w-full max-w-3xl rounded-2xl border border-primary/30 bg-background/45 p-4 text-left sm:p-5">
    <details open={expanded || undefined}>
      <summary className="min-h-11 cursor-pointer content-center rounded-lg font-display text-sm font-semibold leading-relaxed text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">DTT’S NEXT CHAPTER · DTT SPACE GALAXY</summary>
      <div className="mt-4 space-y-4 text-sm leading-relaxed">
        <p className="border-l-2 border-primary pl-4 text-base font-semibold text-foreground">Most shooters sell a match. DTT Space Galaxy builds a destination: free to play in your browser with nothing to download, where you fly for your country, visit country stations, meet creators and fans, and jump straight into fair, skill-based dogfights.</p>
        <p className="rounded-xl border border-primary/30 bg-primary/10 p-4 text-foreground">Fly today. Imagine what comes next. Pick one of four crafts, customize your pilot, battle in space or explore country stations through wormholes in DTT’s free pink-galaxy preview.</p>
        <div className="grid gap-3 sm:grid-cols-2 [&>p]:rounded-xl [&>p]:border [&>p]:border-border [&>p]:bg-card/70 [&>p]:p-4">
        <p className="text-foreground">Future country cities: land, roam with your avatar, meet friends, build community spaces and discover creator and business storefronts. Each country would have its own world and identity.</p>
        <p className="text-foreground">Future movie theaters: take a seat together in country-themed cinemas for licensed films, creator premieres and live shows. Travel between countries while keeping your chosen language.</p>
        <p className="text-foreground">Future shared events: watch live creator feeds on giant space screens and gather for country-by-country celebrations around the DTT globe.</p>
        <p className="text-foreground">Cleaner visuals, step by step: we will keep refining realistic suits, sharper craft detail, cinematic lighting and smoother flight, with clearer screens for phones and desktops.</p>
        </div>
        <p className="rounded-xl border border-border p-4 text-xs leading-relaxed text-muted-foreground">The preview is free, with no prizes or purchases. Cities, theaters, live broadcasts, storefronts, mining and rewards are future concepts without release dates. Film screenings would require permission. Nothing here grants access or Bit-Tokens.</p>
        {showPlay && <Button variant="neon" size="lg" asChild className="h-auto min-h-12 w-full whitespace-normal text-sm font-bold leading-snug"><Link to="/galaxy">{GALAXY_COPY.open}</Link></Button>}
      </div>
    </details>
  </section>;
}