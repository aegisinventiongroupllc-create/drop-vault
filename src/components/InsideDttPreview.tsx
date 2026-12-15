import { useState } from "react";
import { Button } from "@/components/ui/button";
import PageTitleCard from "@/components/PageTitleCard";
import reel from "@/assets/dtt-inside-gameplay-music.mp4.asset.json";
import poster from "@/assets/dtt-inside-preview.jpg.asset.json";

/** Public, clothed sample footage only; no account or private-media reads. */
export default function InsideDttPreview() {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!open) {
    return <div className="mx-auto mb-8 w-full max-w-3xl px-6 text-center" data-testid="inside-dtt-preview">
      <button type="button" onClick={() => { setFailed(false); setOpen(true); }} aria-expanded={false} className="mx-auto flex w-full max-w-[340px] flex-col items-center gap-1 rounded-2xl border border-primary/50 bg-background/70 px-5 py-3 shadow-[0_0_24px_hsl(var(--primary)/.2)] transition-colors hover:border-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        <span className="text-sm font-black tracking-widest text-foreground notranslate" translate="no">GLOBAL <span className="text-primary">TWERK FEED</span></span>
        <span className="text-[11px] font-bold tracking-widest text-primary">WATCH PREVIEW</span>
      </button>
      {failed && <p className="mt-2 text-xs text-muted-foreground">TRY AGAIN</p>}
    </div>;
  }

  return <div className="mx-auto mb-10 w-full max-w-3xl px-6" data-testid="inside-dtt-preview">
    <PageTitleCard title="GLOBAL TWERK FEED" as="h2" className="text-center">
      <p className="mb-5 mt-3 text-xs font-bold tracking-widest text-foreground notranslate" translate="no">DTT™ · SPACE GALAXY</p>
      <div className="mx-auto max-w-[300px] overflow-hidden rounded-2xl border border-primary/40 bg-background shadow-[0_0_30px_hsl(var(--primary)/.15)]">
        <video aria-label="DTT inside preview" src={reel.url} poster={poster.url} controls autoPlay playsInline preload="none" className="aspect-[9/16] w-full object-contain" onError={() => { setOpen(false); setFailed(true); }} />
      </div>
      <Button type="button" variant="outline" onClick={() => setOpen(false)} className="mt-4 h-10 w-full max-w-[300px] rounded-xl text-xs font-bold tracking-wider">CLOSE</Button>
      <p className="mb-1 mt-4 text-xs text-muted-foreground">Sample preview · 18+</p>
    </PageTitleCard>
  </div>;
}
