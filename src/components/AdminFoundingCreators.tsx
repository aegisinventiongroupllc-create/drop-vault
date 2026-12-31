import { useEffect, useMemo, useState } from "react";
import { getAdminPasscode } from "@/lib/adminSession";
import { countryName as translatedCountryName } from "@/lib/siteTranslate";
import { COUNTRIES } from "@/components/GlobalPassport";
const countryName = (code: string, fallback: string) => translatedCountryName(code, COUNTRIES.find((c) => c.code === code)?.name ?? (code === "GLOBAL" ? "Country not recorded" : fallback));
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FOUNDING_OFFER, FOUNDING_SLOTS, foundingCountries, foundingSlots } from "@/lib/foundingCreators";
import { CATEGORY_LABELS, CREATOR_CATEGORIES, isCreatorCategory, type CreatorCategory } from "@/lib/creatorCategories";

interface FoundingRow {
  creator_id: string; country: string; vault_side: CreatorCategory; slot: number;
  locked_at: string; ends_at: string; split_creator: number; split_platform: number;
  display_name: string | null; email: string | null;
}

const flag = (code: string) =>
  /^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0))) : "🌐";
const day = (s: string) => new Date(s).toLocaleDateString(undefined, { dateStyle: "medium" });

/** Owner record of ten founders in each of four categories per country. */
const AdminFoundingCreators = () => {
  const [rows, setRows] = useState<FoundingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const load = async () => {
    setLoading(true); setError("");
    try {
      const { data, error: requestError } = await supabase.functions.invoke("admin-finance", {
        headers: { "x-admin-passcode": getAdminPasscode() }, body: { action: "founding_creators" },
      });
      if (requestError || data?.error || !Array.isArray(data?.rows)) throw new Error("Could not load founding creators. Please retry.");
      setRows(data.rows);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load founding creators."); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const countries = useMemo(() => {
    const empty = (): Record<CreatorCategory, FoundingRow[]> => ({ women: [], men: [], trans_women: [], trans_men: [] });
    const m = new Map<string, Record<CreatorCategory, FoundingRow[]>>();
    for (const c of foundingCountries()) m.set(c.code, empty());
    for (const r of rows) {
      if (!isCreatorCategory(r.vault_side)) continue;
      const e = m.get(r.country) ?? empty();
      e[r.vault_side].push(r);
      m.set(r.country, e);
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [rows]);

  const payoutStatus = (r: FoundingRow) => {
    const active = new Date(r.ends_at).getTime() > Date.now();
    const firstPlaceYearOne = r.slot === 1 && r.split_creator === FOUNDING_OFFER.firstPlaceCreatorPercent;
    if (firstPlaceYearOne) {
      return active
        ? `100/0 for year one · until ${day(r.ends_at)} · then 95/5 for life`
        : `95/5 for life · year one ended ${day(r.ends_at)}`;
    }
    if (active) return `${r.split_creator}/${r.split_platform} for life`;
    return `Ended ${day(r.ends_at)}`;
  };

  const List = ({ side, list, country }: { side: CreatorCategory; list: FoundingRow[]; country: string }) => (
    <div className="space-y-1.5">
      <p className="text-[11px] font-bold tracking-wider text-primary">{CATEGORY_LABELS[side].toUpperCase()} · {list.length}/{FOUNDING_SLOTS}</p>
      {foundingSlots(list, country, side).map(({ slot, creator: r }) => (
        <div key={slot} className="flex flex-wrap items-start gap-2 rounded-lg bg-secondary/50 px-3 py-2 text-xs">
          <span className="text-muted-foreground w-6 shrink-0">#{slot}</span>
          {r ? (
            <>
              <span className="flex-1 min-w-0 break-words text-foreground">{r.display_name ? `@${r.display_name.replace(/^@/, "")}` : "Username not set"}</span>
              <span className="w-full pl-8 text-primary font-bold">{payoutStatus(r)}</span>
            </>
          ) : (
            <div className="flex-1">
              <p className="text-gold font-semibold">{slot === 1 ? "Open #1 · 100/0 for year one" : `Open #${slot} · 91/9 for life`}</p>
              <p className="text-muted-foreground mt-1">{slot === 1 ? "Then 95/5 for life · on approval" : "On creator approval · for life"}</p>
            </div>
          )}
        </div>
      ))}
    </div>
  );

  return (
    <div className="px-4 space-y-3">
      <div className="flex flex-wrap justify-between items-center gap-2"><h2 className="font-bold">FOUNDING 10 BY COUNTRY</h2><Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>REFRESH</Button></div>
      <Input aria-label="Search founding countries" placeholder="Search country…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <p data-testid="founding-admin-rules" className="text-xs text-muted-foreground">
        10 founding places per category and country (40 per country): #1 receives 100/0 for year one, then 95/5 for life; #2–#10 receive 91/9 for life. Verified identity, reviewed residence and category setup are required. Slots are permanent and never reshuffle; existing awards keep their original split.
      </p>
      {loading && <p className="text-xs text-muted-foreground">Loading...</p>}
      {error && <p className="text-xs text-destructive">{error}</p>}
      {!loading && !error && countries.length === 0 && <p className="text-xs text-muted-foreground">No founding creators yet.</p>}
      {!loading && !error && countries.filter(([code]) => countryName(code, code).toLowerCase().includes(query.toLowerCase()) || code.toLowerCase().includes(query.toLowerCase())).map(([code, g]) => (
        <div key={code} className="rounded-lg border border-border bg-card">
          <Button variant="ghost" aria-expanded={open === code} onClick={() => setOpen(open === code ? null : code)} className="w-full h-auto flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm font-bold text-foreground whitespace-normal text-left">
            <span>{flag(code)} {countryName(code, code).toUpperCase()}</span>
            <span className="text-xs text-muted-foreground">{CREATOR_CATEGORIES.reduce((n, category) => n + g[category].length, 0)}/{FOUNDING_OFFER.placesPerCountry} claimed</span>
          </Button>
          {open === code && (
            <div className="grid gap-4 px-4 pb-4 sm:grid-cols-2">
              {CREATOR_CATEGORIES.map(category => <List key={category} side={category} list={g[category]} country={code} />)}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default AdminFoundingCreators;
