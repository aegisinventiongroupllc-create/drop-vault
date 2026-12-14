import { useEffect, useState } from "react";
import { countryFlag } from "@/lib/countryOptions";
import { loadFlagArt } from "@/lib/flagArt";

/** The visitor's flag, held still with no pole, in front of a pink DTT neon sign; falls back to the emoji flag. */
export default function NeonCountryFlag({ code, label }: { code: string; label: string }) {
  const [art, setArt] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    setArt(null);
    void loadFlagArt(code).then(url => { if (current) setArt(url); });
    return () => { current = false; };
  }, [code]);

  return <div className="dtt-neon-flag notranslate" translate="no" role="img" aria-label={label} data-testid="star-country-flag">
    <span aria-hidden="true" className="dtt-neon-sign font-display">DTT</span>
    {art
      ? <img src={art} alt="" draggable={false} className="dtt-still-flag" data-flag-art={art} aria-hidden="true" />
      : <span aria-hidden="true" className="relative text-6xl leading-none">{countryFlag(code)}</span>}
  </div>;
}
