import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import WalletIndicator from "@/components/WalletIndicator";
import GhostCountryMessage from "@/components/GhostCountryMessage";
import LegalFooter from "@/components/LegalFooter";
import type { VaultType } from "@/lib/tokenEconomy";
import ProfileAvatar from "@/components/ProfileAvatar";
import { feedCountry } from "@/lib/feed";

type Props = { onCreatorClick: (name: string) => void; vault: VaultType; viewer: string | null; hasVaultToggle?: boolean; countryFilter?: string };

/** Only the server's ranking of real activity is listed; names are never made up here and no counts are shown. */
const TrendingPage = ({ onCreatorClick, vault, viewer, hasVaultToggle, countryFilter }: Props) => {
  const country = feedCountry(countryFilter);
  const { data = [], isPending, isError } = useQuery({
    queryKey: ["country-trending", viewer, country, vault],
    enabled: !!viewer,
    staleTime: 60_000,
    refetchInterval: 300_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_trending_creators", { _country: country, _category: vault, _limit: 12 });
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <div className={`mobile-scroll-shell ${hasVaultToggle ? "pt-10" : ""}`}>
      <div className="px-4 pt-4 pb-3 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground tracking-wider font-display">TRENDING</h1>
          <p className="mt-1 text-[11px] text-muted-foreground">Real activity · Last 24 hours</p>
        </div>
        <WalletIndicator />
      </div>

      {isError ? (
        <p role="status" className="text-center text-muted-foreground text-sm py-16 px-6">Trending is unavailable right now. Try again later.</p>
      ) : viewer && isPending ? (
        <p role="status" className="text-center text-muted-foreground text-sm py-16 px-6">Loading today's creators…</p>
      ) : data.length > 0 ? (
        <ol className="px-4 space-y-3">
          {data.map((item, idx) => {
            const name = item.display_name || "Creator";
            return (
              <li key={item.creator_id}>
                <button
                  type="button"
                  onClick={() => onCreatorClick(name)}
                  className="w-full flex items-center gap-4 bg-card border border-border rounded-xl p-4 hover:border-primary/50 transition-all"
                >
                  <span className={`text-2xl font-bold font-display w-8 text-right ${idx < 3 ? "text-primary neon-text" : "text-muted-foreground"}`}>
                    {item.trend_rank}
                  </span>
                  <ProfileAvatar label={name} className="h-12 w-12" />
                  <p className="flex-1 truncate text-left font-semibold text-foreground">@{name}</p>
                </button>
              </li>
            );
          })}
        </ol>
      ) : country !== "WW" ? (
        <GhostCountryMessage countryCode={country} />
      ) : (
        <p className="text-center text-muted-foreground text-sm py-16 px-6">No trending creators yet. Real activity will bring this list to life.</p>
      )}
      <LegalFooter />
    </div>
  );
};

export default TrendingPage;
