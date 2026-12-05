import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { countryFlag } from "@/lib/countryOptions";
import { countryName } from "@/lib/siteTranslate";
import { canCatchStars, loadShootingStars, pickStar, STAR_COPY, visitorCountry, type ShootingStar } from "@/lib/shootingStars";

/** Five staggered passes so one is nearly always in reach. */
const STARS = [{ left: "4%", top: "8%", delay: "0s" }, { left: "46%", top: "2%", delay: "-1.5s" }, { left: "22%", top: "38%", delay: "-3s" }, { left: "-8%", top: "24%", delay: "-4.5s" }, { left: "34%", top: "52%", delay: "-6s" }];

/** Footer sky: tap a passing star to meet one hand-picked creator — their profile picture only. */
export default function ShootingStarCatch() {
  const [catchable] = useState(canCatchStars);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [star, setStar] = useState<ShootingStar | null>(null);
  const [home, setHome] = useState<string | undefined>();
  const last = useRef<string | null>(null);
  const request = useRef(0);

  const catchStar = async () => {
    const id = ++request.current;
    setOpen(true); setLoading(true); setStar(null); setHome(visitorCountry());
    try {
      const picked = pickStar(await loadShootingStars(), last.current, visitorCountry());
      if (id !== request.current) return;
      last.current = picked?.handle ?? null;
      setStar(picked);
    } catch { if (id === request.current) setStar(null); }
    finally { if (id === request.current) setLoading(false); }
  };

  return <>
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden" data-testid="footer-star-sky">
      {STARS.map(item => catchable
        ? <button key={item.delay} type="button" aria-label={STAR_COPY.still} className="footer-star-catch pointer-events-auto" style={{ left: item.left, top: item.top, animationDelay: item.delay }}
            onPointerDown={event => { event.preventDefault(); void catchStar(); }} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); void catchStar(); } }}><span aria-hidden="true" /></button>
        : <span key={item.delay} aria-hidden="true" className="footer-shooting-star" style={{ left: item.left, top: item.top, animationDelay: item.delay }} />)}
    </div>
    <p className="relative mx-auto mt-3 max-w-sm px-2 text-xs font-bold leading-relaxed text-primary">{STAR_COPY.hint}</p>
    {catchable && <Button type="button" variant="outline" size="sm" className="footer-star-still relative mt-2 min-h-11" onClick={() => void catchStar()}>{STAR_COPY.still}</Button>}
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent data-idle-interactive className="w-[calc(100%-2rem)] max-w-sm text-center">
        <DialogTitle className="text-center">{STAR_COPY.caught}</DialogTitle>
        {loading && <p role="status" className="py-10 text-2xl text-primary" aria-label="Loading">✦</p>}
        {!loading && !star && <>
          {home && <p className="notranslate pt-4 text-center text-7xl leading-none drop-shadow-[0_0_18px_hsl(var(--primary)/0.6)]" translate="no" data-testid="star-country-flag" role="img" aria-label={countryName(home, home)}>{countryFlag(home)}</p>}
          {home && <p className="text-center text-sm font-bold text-foreground">{countryName(home, home)}</p>}
          <DialogDescription className={home ? "pb-4 text-center" : "py-6 text-center"}>{STAR_COPY.none}</DialogDescription>
        </>}
        {!loading && star && <>
          <img src={star.photo} alt="" draggable={false} referrerPolicy="no-referrer" data-testid="caught-star-photo" className="mx-auto h-44 w-44 rounded-full border-[3px] border-primary object-cover shadow-[0_0_28px_hsl(var(--primary)/0.6)]" />
          <DialogDescription className="text-center">
            {STAR_COPY.first}{star.country && <span className="mt-1 block text-foreground"><span className="notranslate" translate="no">{countryFlag(star.country)} </span>{countryName(star.country, star.country)}</span>}
          </DialogDescription>
          <Button asChild className="min-h-11"><Link to={`/creator/${encodeURIComponent(star.handle)}`} onClick={() => setOpen(false)}>{STAR_COPY.profile}</Link></Button>
          <p className="text-[11px] text-muted-foreground">{STAR_COPY.gate}</p>
        </>}
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>CLOSE</Button>
      </DialogContent>
    </Dialog>
  </>;
}
