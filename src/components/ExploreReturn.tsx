import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { stationVisit } from "@/lib/stationVisit";

const KEY = "dtt-explore-return";
/** The sector a pilot landed from (`?from=explore&station=CA`), remembered for this visit so sign-in and page changes on the feed do not lose it. */
function landedFrom(search: string): string | null {
  const params = new URLSearchParams(search);
  if (params.get("from") === "explore") { const code = stationVisit(search) ?? "GLOBAL"; try { window.sessionStorage.setItem(KEY, code); } catch { /* lasts for this page */ } return code; }
  try { const saved = window.sessionStorage.getItem(KEY); return saved && (saved === "GLOBAL" || stationVisit(`?station=${saved}`)) ? saved : null; } catch { return null; }
}

/**
 * The way back into space for a pilot who landed on a sector's pad to open its feed: one button on the feed pages that deploys
 * them into explore flight in that same sector. It only links to the game; it grants nothing on the feed.
 */
export default function ExploreReturn() {
  const { pathname, search } = useLocation();
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    if (pathname.startsWith("/galaxy")) { try { window.sessionStorage.removeItem(KEY); } catch { /* nothing saved */ } setCode(null); return; }
    setCode(pathname === "/" || pathname === "/index" ? landedFrom(search) : null);
  }, [pathname, search]);
  if (!code) return null;
  return <Link to={code === "GLOBAL" ? "/galaxy?explore" : `/galaxy?explore=${code}`} data-testid="explore-return"
    className="fixed bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+5.5rem))] left-1/2 z-[70] flex min-h-12 -translate-x-1/2 items-center rounded-full border border-primary bg-background/95 px-5 text-center font-display text-xs font-bold tracking-widest text-primary shadow-[0_0_18px_hsl(var(--primary)/0.6)]">
    {GALAXY_COPY.backToExplore}
  </Link>;
}
