import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

type Props = { country: string; category: string; place: string; page: string; tone: string; viewer: string | null; onOpen: (name: string) => void; onTrending: () => void; compact?: boolean };

/** Only the server's ranked names reach this card; buyer identities and counts never do. */
export default function TrendingCreators({ country, category, place, page, tone, viewer, onOpen, onTrending, compact = false }: Props) {
  const { data = [], isPending, isError } = useQuery({
    queryKey: ["country-trending", viewer, country, category],
    enabled: !!viewer,
    staleTime: 60_000,
    refetchInterval: 300_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_trending_creators", { _country: country, _category: category, _limit: 12 });
      if (error) throw error;
      return data ?? [];
    },
  });
  return <section data-testid={compact ? "trending-reminder" : "country-trending"} aria-label={`Trending in ${place}`} className="rounded-2xl border bg-card/90 p-4 backdrop-blur" style={{ borderColor: `color-mix(in srgb, ${tone} 45%, transparent)` }}>
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <h3 className="text-xs font-bold tracking-widest text-foreground">TRENDING IN {place.toUpperCase()}</h3>
        <p className="mt-1 text-[11px] text-muted-foreground">{page} · Last 24 hours</p>
      </div>
      <button type="button" onClick={onTrending} className="min-h-11 shrink-0 text-[10px] font-bold tracking-widest" style={{ color: tone }}>VIEW POSTS</button>
    </div>
    {!compact && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Vault unlocks lead. Hearts break ties and spotlight rising creators. Buyer details stay private.</p>}
    {isError ? <p role="status" className="mt-3 text-xs text-muted-foreground">Trending is unavailable right now. Try again later.</p>
      : isPending ? <p role="status" className="mt-3 text-xs text-muted-foreground">Loading today's creators…</p>
      : data.length === 0 ? <p className="mt-3 text-xs text-muted-foreground">No trending creators here yet. Real activity will bring this list to life.</p>
      : <ol className="mt-3 grid grid-cols-2 gap-2">
        {data.slice(0, compact ? 2 : 6).map(creator => <li key={creator.creator_id}>
          <button type="button" onClick={() => onOpen(creator.display_name || "Creator")} className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-border bg-background/40 px-3 py-2 text-left hover:bg-background/70">
            <span className="text-lg font-black" style={{ color: tone }}>{creator.trend_rank}</span>
            <span className="truncate text-xs font-bold text-foreground">{creator.display_name || "Creator"}</span>
          </button>
        </li>)}
      </ol>}
  </section>;
}