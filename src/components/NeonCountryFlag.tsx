import { useEffect, useState, type CSSProperties } from "react";
import { countryFlag } from "@/lib/countryOptions";

/** Real flag artwork, fetched one country at a time so the other flags never load. */
const FLAG_ART = import.meta.glob<string>("/node_modules/flag-icons/flags/4x3/*.svg", { query: "?url", import: "default" });

/** The cloth is cut into thin vertical strips that rise and fall one after another, so a wave travels from the pole outward. */
const STRIP_PX = 2;
const STRIPS = Array.from({ length: 60 }, (_, index) => index);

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
      ? <span className="dtt-cloth-flag" data-flag-art={art} aria-hidden="true">
          {STRIPS.map(index => <i key={index} style={{ backgroundImage: `url("${art}")`, backgroundPosition: `${-index * STRIP_PX}px 0`, "--i": index } as CSSProperties} />)}
        </span>
      : <span aria-hidden="true" className="relative text-6xl leading-none">{countryFlag(code)}</span>}
  </div>;
}
