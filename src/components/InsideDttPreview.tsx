import { useState } from "react";
import { Button } from "@/components/ui/button";
import PageTitleCard from "@/components/PageTitleCard";
import reel from "@/assets/dtt-inside-gameplay-music.mp4.asset.json";
import poster from "@/assets/dtt-inside-preview.jpg.asset.json";

/** Public, clothed sample footage only; no account or private-media reads. */
export default function InsideDttPreview() {
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  return <div className="mx-auto mb-10 w-full max-w-3xl px-6" data-testid="inside-dtt-preview">
    <PageTitleCard title="TWERK FEED" as="h2" className="text-center">
      <p className="mb-5 mt-3 text-xs font-bold tracking-widest text-foreground notranslate" translate="no">DTT™ · SPACE GALAXY</p>
      <div className="mx-auto max-w-[300px] overflow-hidden rounded-2xl border border-primary/40 bg-background shadow-[0_0_30px_hsl(var(--primary)/.15)]">
        {playing ? <video aria-label="DTT inside preview" src={reel.url} poster={poster.url} controls autoPlay playsInline preload="none" className="aspect-[9/16] w-full object-contain" onError={() => { setPlaying(false); setFailed(true); }} /> : <button type="button" aria-label="WATCH PREVIEW" onClick={() => { setFailed(false); setPlaying(true); }} className="relative block w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
          <img src={poster.url} alt="" loading="lazy" width={540} height={960} className="aspect-[9/16] w-full object-cover" />
          <span className="absolute inset-x-4 bottom-5 rounded-xl border border-primary/60 bg-background/95 px-4 py-3 text-sm font-bold tracking-wider text-primary">WATCH PREVIEW</span>
        </button>}
      </div>
      {failed && <Button variant="outline" className="mt-3" onClick={() => { setFailed(false); setPlaying(true); }}>TRY AGAIN</Button>}
      <p className="mb-1 mt-4 text-xs text-muted-foreground">Sample preview · 18+</p>
    </PageTitleCard>
  </div>;
}