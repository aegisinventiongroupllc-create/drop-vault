import { useEffect, useRef, useState } from "react";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { BROWSING_CATEGORIES, BROWSING_LABELS, type BrowsingCategory } from "@/lib/creatorCategories";
import { adoptSeek, readSeek, saveMyPicks, saveSeek, toggleBoth } from "@/lib/spaceMeet";

const SEEK_LABEL: Record<BrowsingCategory, string> = { women: GALAXY_COPY.seekWomen, men: GALAXY_COPY.seekMen, trans_women: GALAXY_COPY.seekTransWomen, trans_men: GALAXY_COPY.seekTransMen, gay_men: BROWSING_LABELS.gay_men, lesbian_women: BROWSING_LABELS.lesbian_women, adaptive: BROWSING_LABELS.adaptive };

/**
 * "Who are you looking for?": the member's saved picks, which sort every station feed and the pilots they meet.
 * Signed in, a change is saved to the account; a visitor's choice stays on the device and follows them into their account.
 */
export default function SeekPicker({ onChange, className = "" }: { onChange?: () => void; className?: string }) {
  const [seek, setSeek] = useState<BrowsingCategory[]>(() => readSeek());
  const [busy, setBusy] = useState(false);
  const account = useRef(false);
  useEffect(() => { let open = true; void adoptSeek().then(saved => { if (open && saved) { account.current = true; setSeek(saved); } }); return () => { open = false; }; }, []);
  const toggle = async (category: BrowsingCategory | "both") => {
    if (busy) return;
    const next = category === "both" ? toggleBoth(seek) : BROWSING_CATEGORIES.filter(item => item === category ? !seek.includes(item) : seek.includes(item));
    setSeek(next); saveSeek(next);
    if (!account.current) return;
    setBusy(true); const saved = await saveMyPicks(next); setBusy(false);
    if (!saved) { setSeek(seek); saveSeek(seek); }
    onChange?.();
  };
  return <div data-testid="comms-seek" role="group" aria-label={GALAXY_COPY.seek} className={`shrink-0 ${className}`}>
    <p className="lobby-holo text-[10px] font-bold tracking-widest">{GALAXY_COPY.seek}</p>
    <div className="mt-1 flex flex-wrap gap-1">
      {(["women", "men", "both", "gay_men", "lesbian_women", "trans_women", "trans_men", "adaptive"] as const).map(category => <button key={category} type="button" role="checkbox" data-testid={`seek-${category}`} data-look="girl" disabled={busy} onClick={() => void toggle(category)}
        aria-checked={category === "both" ? seek.includes("women") && seek.includes("men") : seek.includes(category)}
        className="comms-look min-h-9 px-2 text-[9px] font-bold tracking-wider">{category === "both" ? GALAXY_COPY.seekBoth : SEEK_LABEL[category]}</button>)}
    </div>
  </div>;
}
