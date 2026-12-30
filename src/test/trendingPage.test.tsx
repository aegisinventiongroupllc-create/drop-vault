import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@/components/WalletIndicator", () => ({ default: () => null }));
vi.mock("@/components/LegalFooter", () => ({ default: () => null }));
vi.mock("@/components/GhostCountryMessage", () => ({ default: () => <p>ghost</p> }));
vi.mock("@/components/ProfileAvatar", () => ({ default: () => null }));
import TrendingPage from "@/components/TrendingPage";
import source from "@/components/TrendingPage.tsx?raw";

const show = (country?: string) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
  <TrendingPage onCreatorClick={vi.fn()} vault="women" viewer="viewer" countryFilter={country} /></QueryClientProvider>);
beforeEach(() => rpc.mockReset());

describe("Trending tab uses genuine activity only", () => {
  it("lists only the creators the server ranks", async () => {
    rpc.mockResolvedValue({ data: [{ creator_id: "a", display_name: "Nova", trend_rank: 1 }], error: null });
    show("JP");
    await screen.findByText("@Nova");
    expect(rpc).toHaveBeenCalledWith("get_trending_creators", { _country: "JP", _category: "women", _limit: 12 });
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });
  it("shows an honest empty state and no made-up names when nothing is trending", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    show("GLOBAL");
    await screen.findByText(/No trending creators yet/);
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("get_trending_creators", { _country: "WW", _category: "women", _limit: 12 }));
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    expect(source).not.toMatch(/LunaCosplay|AlphaFlex|views:/);
  });
});
