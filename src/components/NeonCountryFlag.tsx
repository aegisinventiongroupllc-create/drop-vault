import { useEffect, useState } from "react";
import { countryFlag } from "@/lib/countryOptions";

/** Real flag artwork, fetched one country at a time so the other flags never load. */
const FLAG_ART = import.meta.glob<string>("/node_modules/flag-icons/flags/4x3/*.svg", { query: "?url", import: "default" });

/** The visitor's flag as waving cloth in front of a pink DTT neon sign; falls back to the emoji flag. */
export default function NeonCountryFlag({ code, label }: { code: string; label: string }) {
  const [art, setArt] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    setArt(null);
    const load = FLAG_ART[`/node_modules/flag-icons/flags/4x3/${code.toLowerCase()}.svg`];
    if (load) void load().then(url => { if (current) setArt(url); }).catch(() => undefined);
    return () => { current = false; };
  }, [code]);

  return <div className="dtt-neon-flag notranslate" translate="no" role="img" aria-label={label} data-testid="star-country-flag">
    <span aria-hidden="true" className="dtt-neon-sign font-display">DTT</span>
    {art
      ? <span className="dtt-cloth-flag"><img src={art} alt="" draggable={false} /></span>
      : <span aria-hidden="true" className="relative text-7xl leading-none">{countryFlag(code)}</span>}
  </div>;
}
