import { useEffect, useState, type ReactNode } from "react";
import { Globe } from "lucide-react";
import { isBlockedCountry } from "@/lib/restrictedCountries";
import { rememberVisitorCountry } from "@/lib/shootingStars";
import LegalFooter, { SANCTIONS_NOTICE } from "@/components/LegalFooter";

type GeoState =
  | { status: "open" }
  | { status: "blocked"; country: string };

const fetchCountry = async (): Promise<string | null> => {
  const lookup = async (url: string) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try { return await fetch(url, { cache: "no-store", signal: controller.signal }); }
    finally { clearTimeout(timer); }
  };
  // Try ipapi.co first (free, CORS-enabled)
  try {
    const r = await lookup("https://ipapi.co/json/");
    if (r.ok) {
      const j = await r.json();
      if (isCountryCode(j?.country_code)) return j.country_code.toUpperCase();
    }
  } catch { /* fall through */ }
  // Fallback: ipwho.is (free, CORS-enabled)
  try {
    const r = await lookup("https://ipwho.is/");
    if (r.ok) {
      const j = await r.json();
      if (j?.success !== false && isCountryCode(j?.country_code)) return j.country_code.toUpperCase();
    }
  } catch { /* ignore */ }
  return null;
};

const isCountryCode = (code: unknown): code is string =>
  typeof code === "string" && /^[A-Za-z]{2}$/.test(code) && !["XX", "ZZ", "AA", "EU", "AP", "UN"].includes(code.toUpperCase());

/** DTT is open worldwide: entry is never delayed or refused, except for a region under comprehensive U.S. sanctions. */
const GeoGate = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<GeoState>({ status: "open" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const code = await fetchCountry();
      if (!cancelled) rememberVisitorCountry(code);
      if (!cancelled && code && isBlockedCountry(code)) setState({ status: "blocked", country: code });
    })();
    return () => { cancelled = true; };
  }, []);

  if (state.status === "blocked") {
    return (
      <div className="min-h-[100dvh] flex flex-col bg-background">
        <div className="flex items-center justify-center pt-10 pb-4 px-4">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-destructive" />
            <p className="text-[11px] font-bold tracking-widest text-destructive">
              REGION RESTRICTED
            </p>
          </div>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center">
          <h1 className="text-sm font-bold text-foreground px-6 text-center">DTT IS UNAVAILABLE IN THIS REGION</h1>
          <p className="mt-4 px-6 text-center text-xs text-muted-foreground max-w-sm">
            DTT is not available in your detected region ({state.country}).
          </p>
          <p className="mt-2 px-6 text-center text-xs text-muted-foreground max-w-sm">{SANCTIONS_NOTICE}</p>
        </div>
        <LegalFooter />
      </div>
    );
  }

  return <>{children}</>;
};

export default GeoGate;
