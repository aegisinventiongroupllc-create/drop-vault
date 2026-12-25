import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { GALAXY_COPY } from "@/lib/galaxyFlight";

export default function DttFutureAnnouncement({ expanded = false }: { expanded?: boolean }) {
  return <section aria-label="DTT future plans" className="mx-auto w-full max-w-xl border-y border-primary/30 px-4 py-4 text-left">
    <details open={expanded || undefined}>
      <summary className="cursor-pointer font-display text-sm font-semibold text-primary">DTT’S NEXT CHAPTER · DTT SPACE GALAXY</summary>
      <div className="mt-3 space-y-4 text-sm">
        <p className="font-semibold text-foreground">Most shooters sell a match. DTT Space Galaxy builds a destination: free to play in your browser with nothing to download, where you fly for your country, visit country stations, meet creators and fans, and jump straight into fair, skill-based dogfights.</p>
        <p className="text-foreground">Fly today. Imagine what comes next. Pick one of four crafts, customize your pilot, battle in space or explore country stations through wormholes in DTT’s free pink-galaxy preview.</p>
        <p className="text-foreground">Future country cities: land, roam with your avatar, meet friends, build community spaces and discover creator and business storefronts. Each country would have its own world and identity.</p>
        <p className="text-foreground">Future movie theaters: take a seat together in country-themed cinemas for licensed films, creator premieres and live shows. Travel between countries while keeping your chosen language.</p>
        <p className="text-foreground">Future shared events: watch live creator feeds on giant space screens and gather for country-by-country celebrations around the DTT globe.</p>
        <p className="text-foreground">Cleaner visuals, step by step: we will keep refining realistic suits, sharper craft detail, cinematic lighting and smoother flight, with clearer screens for phones and desktops.</p>
        <p className="text-muted-foreground">The preview is free, with no prizes or purchases. Cities, theaters, live broadcasts, storefronts, mining and rewards are future concepts without release dates. Film screenings would require permission. Nothing here grants access or Bit-Tokens.</p>
        <Button variant="neon" size="lg" asChild className="h-auto min-h-12 w-full whitespace-normal text-sm font-bold leading-snug"><Link to="/galaxy">{GALAXY_COPY.open}</Link></Button>
      </div>
    </details>
  </section>;
}