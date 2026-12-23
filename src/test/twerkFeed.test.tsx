import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const rpc = vi.fn();
const getUser = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a), auth: { getUser: () => getUser() }, from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ order: () => ({ limit: () => Promise.resolve({ data: [] }) }) }) }) }) }) } }));
vi.mock("@/lib/userTheme", () => ({ usePersonalGlobe: () => ({ tone: "#ff2d95" }) }));
vi.mock("@/components/GlobePicker", () => ({ default: () => null }));
vi.mock("@/components/ProfileAvatar", () => ({ default: () => null }));
vi.mock("@/components/GalaxyReel", () => ({ default: () => null }));
vi.mock("@/components/EntryPassGlobe", () => ({ ENTRY_GLOBE: { tone: "#ff2d95" } }));
vi.mock("@/components/DttGlobeIcon", () => ({ default: () => null }));
vi.mock("@/lib/teaserUrls", () => ({ signTeaser: vi.fn() }));
import NewsFeed from "@/components/NewsFeed";

const post = (id: string, creator: string, name: string) => ({ id, creator_id: creator, country_code: "JP", creator_category: "women", caption: "hi", media_path: null, media_type: null, vault_preview: false, created_at: new Date().toISOString(), display_name: name, avatar_config: null, profile_photo_path: null, likes: 0, comments: 0, liked: false });

describe("teaser feed", () => {
  beforeEach(() => { rpc.mockReset(); getUser.mockResolvedValue({ data: { user: null } }); localStorage.clear(); });
  it("shares one scoped ranking across the pinned card and six-post reminder, and opens the Trending order", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "viewer" } } });
    rpc.mockImplementation(async (name: string) => ({ data: name === "get_trending_creators" ? [{ creator_id: "a", display_name: "Nova", trend_rank: 1 }] : Array.from({ length: 7 }, (_, i) => post(String(i), "a", "Nova")), error: null }));
    const onOpen = vi.fn();
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><NewsFeed role="customer" countryFilter="JP" categories={["men"]} onOpenCreator={onOpen} /></QueryClientProvider>);
    await waitFor(() => expect(screen.getByTestId("trending-reminder")).toBeTruthy());
    expect(rpc).toHaveBeenCalledWith("get_trending_creators", { _country: "JP", _category: "men", _limit: 12 });
    fireEvent.click(await within(screen.getByTestId("country-trending")).findByRole("button", { name: "1 Nova" }));
    expect(onOpen).toHaveBeenCalledWith("Nova");
    fireEvent.click(within(screen.getByTestId("country-trending")).getByRole("button", { name: "VIEW POSTS" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("get_feed_posts", { _country: "JP", _category: "men", _tab: "trending", _offset: 0 }));
    expect(screen.queryByTestId("trending-reminder")).toBeNull();
  });
  it("offers a customer only the pages they picked and asks the server for that country page", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    render(<NewsFeed role="customer" countryFilter="JP" categories={["men", "trans_men"]} />);
    expect(screen.getByRole("heading", { name: /TEASER FEED/ })).toBeTruthy();
    // The page comes from the saved pick; no category buttons show until the member asks to switch.
    expect(screen.getByTestId("feed-page-title").textContent).toContain("MEN");
    expect(screen.queryByRole("tablist", { name: "Category page" })).toBeNull();
    fireEvent.click(screen.getByTestId("feed-switch"));
    expect(screen.getByRole("tab", { name: "MEN" })).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "WOMEN" })).toBeNull();
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("get_feed_posts", { _country: "JP", _category: "men", _tab: "latest", _offset: 0 }));
  });
  it("quick country switching keeps the saved category scope and excludes blocked markets", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    render(<NewsFeed role="customer" countryFilter="JP" categories={["trans_men"]} />);
    const selector = screen.getByRole("combobox", { name: "Quick country switch" });
    for (const code of ["CU", "IR", "KP", "SY"]) expect(selector.querySelector(`option[value="${code}"]`)).toBeNull();
    fireEvent.change(selector, { target: { value: "CA" } });
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("get_feed_posts", { _country: "CA", _category: "trans_men", _tab: "latest", _offset: 0 }));
    expect(screen.getByTestId("feed-page-title").textContent).toContain("TRANS MEN");
    expect(screen.getByRole("button", { name: "Choose a country on the globe" })).toBeTruthy();
  });
  it("shows a clearly labelled preview with open spots, never made-up creators, while a page is empty", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    render(<NewsFeed role="creator" countryFilter="JP" />);
    await waitFor(() => expect(screen.getByTestId("feed-preview")).toBeTruthy());
    expect(screen.getAllByTestId("feed-preview-post")).toHaveLength(2);
    expect(screen.getAllByTestId("feed-open-spot")).toHaveLength(5);
    expect(screen.queryByLabelText("Verified creator")).toBeNull();
  });
  it("lists each creator once in the star strip and drops the preview once posts exist", async () => {
    rpc.mockResolvedValue({ data: [post("1", "a", "Nova"), post("2", "a", "Nova"), post("3", "b", "Lux")], error: null });
    render(<NewsFeed role="creator" countryFilter="JP" />);
    await waitFor(() => expect(screen.getAllByTestId("feed-post")).toHaveLength(3));
    expect(screen.getAllByTestId("feed-star")).toHaveLength(2);
    expect(screen.queryByTestId("feed-preview")).toBeNull();
  });
  it("switches to another of the four pages", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    render(<NewsFeed role="creator" countryFilter="JP" />);
    fireEvent.click(screen.getByTestId("feed-switch"));
    fireEvent.click(screen.getByRole("tab", { name: "TRANS MEN" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("get_feed_posts", expect.objectContaining({ _country: "JP", _category: "trans_men" })));
  });
  it("keeps a customer on the page they were last on when a shared link names a page they did not pick", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    localStorage.setItem("dtt_feed_category", "trans_men");
    window.history.replaceState(null, "", "/?page=women");
    render(<NewsFeed role="customer" countryFilter="JP" categories={["men", "trans_men"]} />);
    window.history.replaceState(null, "", "/");
    expect(screen.getByTestId("feed-page-title").textContent).toContain("TRANS MEN");
    expect(localStorage.getItem("dtt_feed_category")).toBe("trans_men");
  });
  it("shares a page with the DTT address, whatever address the app is open on", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<NewsFeed role="creator" countryFilter="JP" />);
    fireEvent.click(screen.getByTestId("feed-share-page"));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("https://dropthatthing.com/?nointro=1&station=JP&page=women"));
  });
});
