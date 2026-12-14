import { useEffect, useState } from "react";
import { loadFlagArt } from "@/lib/flagArt";

/** A country's flag picture; until it loads, or for a pilot with no country, the two-letter code. */
export default function FlagArt({ code, className = "h-4 w-6" }: { code: string; className?: string }) {
  const [art, setArt] = useState<string | null>(null);
  useEffect(() => { let current = true; setArt(null); if (code) void loadFlagArt(code).then(url => { if (current) setArt(url); }).catch(() => undefined); return () => { current = false; }; }, [code]);
  if (art) return <img src={art} alt={code} className={`${className} shrink-0 rounded-sm border border-foreground/40 object-cover`} />;
  return <span translate="no" className={`${className} notranslate flex shrink-0 items-center justify-center rounded-sm border border-foreground/40 text-[8px] font-bold text-foreground`}>{code || "--"}</span>;
}
