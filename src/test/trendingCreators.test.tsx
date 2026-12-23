import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
const rpc = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: (...args: unknown[]) => rpc(...args) } }));
import TrendingCreators from "@/components/TrendingCreators";
const props = { country: "JP", category: "adaptive", place: "Japan", page: "ADAPTIVE CREATORS", tone: "#ff2d95", viewer: "viewer", onOpen: vi.fn(), onTrending: vi.fn() };
const wrap = (element: React.ReactNode) => <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{element}</QueryClientProvider>;
beforeEach(() => { rpc.mockReset(); props.onOpen.mockClear(); props.onTrending.mockClear(); });
it("requests only the current country/category and opens the creator through the existing action", async () => {
  rpc.mockResolvedValue({ data: [{ creator_id: "one", display_name: "Nova", trend_rank: 1 }], error: null });
  render(wrap(<TrendingCreators {...props} />));
  await waitFor(() => expect(rpc).toHaveBeenCalledWith("get_trending_creators", { _country: "JP", _category: "adaptive", _limit: 12 }));
  fireEvent.click(await screen.findByRole("button", { name: "1 Nova" }));
  expect(props.onOpen).toHaveBeenCalledWith("Nova");
  fireEvent.click(screen.getByRole("button", { name: "VIEW POSTS" }));
  expect(props.onTrending).toHaveBeenCalledOnce();
});
it("drops previous country names while the new scope loads", async () => {
  rpc.mockResolvedValueOnce({ data: [{ creator_id: "one", display_name: "Nova", trend_rank: 1 }], error: null }).mockImplementation(() => new Promise(() => {}));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(<QueryClientProvider client={client}><TrendingCreators {...props} /></QueryClientProvider>);
  await screen.findByRole("button", { name: "1 Nova" });
  view.rerender(<QueryClientProvider client={client}><TrendingCreators {...props} country="US" place="United States" /></QueryClientProvider>);
  expect(screen.queryByRole("button", { name: "1 Nova" })).toBeNull();
  expect(screen.getByRole("status")).toHaveTextContent("Loading today's creators");
});
it("shows an honest empty list and reports errors instead of fabricated names", async () => {
  rpc.mockResolvedValue({ data: [], error: null });
  const view = render(wrap(<TrendingCreators {...props} />));
  await screen.findByText(/No trending creators here yet/);
  view.unmount();
  rpc.mockResolvedValue({ data: null, error: Error("denied") });
  render(wrap(<TrendingCreators {...props} />));
  await screen.findByText(/Trending is unavailable right now/);
});