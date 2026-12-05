import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { countryFlag } from "@/lib/countryOptions";

type Row = { creator_id: string; display_name: string | null; country: string | null; picked: boolean; has_photo: boolean };

/** Owner hand-picks which approved creators fly through the footer as catchable shooting stars. */
export default function AdminShootingStars() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState<string | null>(null);

  const load = async () => {
    setLoading(true); setError("");
    const { data, error: failure } = await supabase.rpc("admin_shooting_stars");
    if (failure) setError("Could not load approved creators. Please retry.");
    else setRows((data ?? []) as Row[]);
    setLoading(false);
  };
  useEffect(() => { void load(); }, []);

  const toggle = async (row: Row) => {
    setSaving(row.creator_id);
    const { error: failure } = await supabase.rpc("admin_set_shooting_star", { _creator: row.creator_id, _on: !row.picked });
    setSaving(null);
    if (failure) { toast({ title: "Not changed", description: failure.message, variant: "destructive" }); return; }
    setRows(list => list.map(item => item.creator_id === row.creator_id ? { ...item, picked: !row.picked } : item));
    toast({ title: row.picked ? "Removed from shooting stars" : "Now a shooting star" });
  };

  const shown = useMemo(() => {
    const words = query.trim().toLowerCase();
    return rows.filter(row => !words || `${row.display_name ?? ""} ${row.country ?? ""}`.toLowerCase().includes(words));
  }, [rows, query]);
  const flying = rows.filter(row => row.picked && row.has_photo).length;

  return <section className="space-y-3 px-4 py-4" aria-label="Shooting stars">
    <div>
      <h2 className="text-sm font-bold text-foreground">Shooting stars</h2>
      <p className="text-xs text-muted-foreground">Pick approved creators to fly through the footer sky. Visitors who catch one see only that creator's profile picture and country, then must sign in and pass the 18+ steps to open the profile.</p>
      <p className="mt-1 text-xs font-bold text-primary">{flying} flying now · {rows.filter(row => row.picked).length} picked · {rows.length} approved</p>
    </div>
    <Input aria-label="Search approved creators" placeholder="Search name or country" value={query} onChange={event => setQuery(event.target.value)} />
    {error && <p role="alert" className="text-sm text-destructive">{error} <Button variant="link" size="sm" onClick={() => void load()}>RETRY</Button></p>}
    {loading && <p className="text-sm text-muted-foreground">Loading…</p>}
    {!loading && !error && !shown.length && <p className="text-sm text-muted-foreground">{rows.length ? "No creator matches." : "No approved creators yet. They appear here as soon as you approve them."}</p>}
    <ul className="space-y-2">
      {shown.map(row => <li key={row.creator_id} className="flex items-center justify-between gap-3 rounded-md border border-border bg-card p-3">
        <div className="min-w-0 text-left">
          <p className="truncate text-sm font-bold text-foreground">{row.country && /^[A-Za-z]{2}$/.test(row.country) ? `${countryFlag(row.country.toUpperCase())} ` : ""}@{row.display_name || "unnamed"}</p>
          <p className="text-[11px] text-muted-foreground">{row.has_photo ? (row.picked ? "Flying in the footer sky" : "Ready to fly") : "Needs an approved profile picture before it can fly"}</p>
        </div>
        <Button size="sm" className="min-h-11 shrink-0" variant={row.picked ? "outline" : "default"} disabled={saving === row.creator_id} onClick={() => void toggle(row)}>{row.picked ? "REMOVE" : "MAKE A STAR"}</Button>
      </li>)}
    </ul>
  </section>;
}
