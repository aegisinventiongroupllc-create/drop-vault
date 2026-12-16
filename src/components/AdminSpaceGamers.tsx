import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { countryFlag, countryOptions } from "@/lib/countryOptions";

type Row = { country: string; gamers: number; creators: number; fans: number; women: number; men: number; trans_women: number; trans_men: number; gay_men: number; lesbian_women: number; adaptive: number; both_picks: number; unpicked: number };
const PICKS = [["women", "Women"], ["men", "Men"], ["gay_men", "Gay men"], ["lesbian_women", "Lesbian women"], ["trans_women", "Trans Women"], ["trans_men", "Trans Men"], ["adaptive", "Adaptive creators"], ["both_picks", "Both (Women + Men)"], ["unpicked", "Not picked yet"]] as const;
const KEYS = ["gamers", "creators", "fans", ...PICKS.map(([key]) => key)] as const;

/** Server rows arrive as text or numbers; anything else counts as zero. */
export function gamerRows(data: unknown): Row[] {
  const list = Array.isArray((data as any)?.countries) ? (data as any).countries : [];
  return list.filter((row: any) => typeof row?.country === "string").map((row: any) => {
    const clean: any = { country: row.country.toUpperCase() };
    for (const key of KEYS) clean[key] = Math.max(0, Math.floor(Number(row[key]) || 0));
    return clean as Row;
  });
}

type Play = { country: string; gamers: number; flights: number; wins: number; kills: number; last_played: string | null };
/** Countries by how much they play, most flights first; bad numbers count as zero. */
export function playRows(data: unknown): Play[] {
  const list = Array.isArray((data as any)?.play) ? (data as any).play : [];
  const count = (value: unknown) => Math.max(0, Math.floor(Number(value) || 0));
  return list.filter((row: any) => typeof row?.country === "string").map((row: any): Play => ({
    country: row.country.toUpperCase(), gamers: count(row.gamers), flights: count(row.flights), wins: count(row.wins), kills: count(row.kills),
    last_played: typeof row.last_played === "string" && !Number.isNaN(Date.parse(row.last_played)) ? row.last_played : null,
  })).sort((a: Play, b: Play) => b.flights - a.flights || b.gamers - a.gamers || a.country.localeCompare(b.country));
}

/** Owner count of Space Galaxy gamers per country, split by who fans are looking for. Totals only: no account is listed. */
export default function AdminSpaceGamers({ callFinance }: { callFinance: (action: string, extra?: Record<string, unknown>) => Promise<any> }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [play, setPlay] = useState<Play[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const load = useCallback(async () => {
    setState("loading");
    try { const data = await callFinance("space_gamers"); setRows(gamerRows(data)); setPlay(playRows(data)); setState("ready"); } catch { setState("error"); }
  // callFinance is recreated on every render of the portal; the list loads once and on Refresh.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { void load(); }, [load]);
  const names = Object.fromEntries(countryOptions().map(option => [option.code, option.name]));
  const sum = (key: typeof KEYS[number]) => rows.reduce((total, row) => total + row[key], 0);

  return <Card data-testid="space-gamers" className="notranslate space-y-3 p-4" translate="no">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="text-sm font-bold text-foreground">Space Galaxy gamers by country</p>
        <p className="text-xs text-muted-foreground">Signed-in accounts that have flown, biggest country first. Fans are split by who they are looking for; a fan with several picks counts under each one. {sum("gamers")} gamers in {rows.length} countries.</p>
      </div>
      <Button size="sm" variant="outline" className="min-h-11 shrink-0" disabled={state === "loading"} onClick={() => void load()}>{state === "loading" ? "Loading" : "Refresh"}</Button>
    </div>
    {state === "error" && <p role="alert" className="text-xs font-semibold text-destructive">The gamer count could not be loaded. Press Refresh to try again.</p>}
    {state === "ready" && rows.length === 0 && <p className="text-xs text-muted-foreground">No signed-in gamers have flown yet.</p>}
    {play.length > 0 && <div data-testid="space-play-ranking" className="rounded-xl border border-primary/40 bg-card p-3">
      <p className="text-sm font-bold text-foreground">Countries playing the most</p>
      <p className="text-xs text-muted-foreground">Ranked by flights flown by signed-in gamers. Free flights before sign-up are not counted.</p>
      <ol className="mt-2 space-y-1">
        {play.map((row, index) => <li key={row.country} data-testid="space-play-country" className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-border/50 py-1.5 text-xs last:border-0">
          <span className="min-w-0 break-words text-sm font-bold text-foreground"><span className="mr-2 text-primary">#{index + 1}</span>{countryFlag(row.country)} {names[row.country] ?? row.country}</span>
          <span className="shrink-0 font-bold text-primary">{row.flights} flights</span>
          <span className="w-full text-muted-foreground">{row.gamers} gamers · {row.wins} wins · {row.kills} kills{row.last_played ? ` · last played ${new Date(row.last_played).toLocaleDateString()}` : ""}</span>
        </li>)}
      </ol>
    </div>}
    <ul className="grid gap-2 sm:grid-cols-2">
      {rows.map(row => <li key={row.country} data-testid="space-gamer-country" className="space-y-2 rounded-xl border border-border bg-card p-3">
        <div className="flex items-baseline justify-between gap-2">
          <p className="min-w-0 break-words text-sm font-bold text-foreground">{countryFlag(row.country)} {names[row.country] ?? row.country}</p>
          <p className="shrink-0 text-sm font-bold text-primary">{row.gamers} gamers</p>
        </div>
        <p className="text-xs text-muted-foreground">{row.creators} creators · {row.fans} fans</p>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
          {PICKS.map(([key, label]) => <div key={key} className="flex justify-between gap-2 border-b border-border/50 py-0.5">
            <dt className="text-muted-foreground">{label}</dt><dd className="font-bold text-foreground">{row[key]}</dd>
          </div>)}
        </dl>
      </li>)}
    </ul>
  </Card>;
}
