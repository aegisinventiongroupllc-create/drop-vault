import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";

const rpc = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a), auth: { getUser: async () => ({ data: { user: null } }) }, from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ order: () => ({ limit: () => Promise.resolve({ data: [] }) }) }) }) }) }) } }));
vi.mock("@/lib/userTheme", () => ({ usePersonalGlobe: () => ({ tone: "#ff2d95" }) }));
vi.mock("@/components/GlobePicker", () => ({ default: () => null }));
vi.mock("@/components/ProfileAvatar", () => ({ default: () => null }));
vi.mock("@/lib/teaserUrls", () => ({ signTeaser: vi.fn() }));
import NewsFeed from "@/components/NewsFeed";

const post = (id: string, creator: string, name: string) => ({ id, creator_id: creator, country_code: "JP", creator_category: "women", caption: "hi", media_path: null, media_type: null, vault_preview: false, created_at: new Date().toISOString(), display_name: name, avatar_config: null, profile_photo_path: null, likes: 0, comments: 0, liked: false });

describe("Twerk Feed", () => {
  beforeEach(() => { rpc.mockReset(); localStorage.clear(); });
  it("offers a customer only the pages they picked and asks the server for that country page", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    render(<NewsFeed role="customer" countryFilter="JP" categories={["men"]} />);
    expect(screen.getByRole("heading", { name: /TWERK FEED/ })).toBeTruthy();
    expect(screen.getAllByRole("tab").map(t => t.textContent)).toEqual(expect.arrayContaining(["MEN"]));
    expect(screen.queryByRole("tab", { name: "WOMEN" })).toBeNull();
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("get_feed_posts", { _country: "JP", _category: "men", _tab: "latest", _offset: 0 }));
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
    fireEvent.click(screen.getByRole("tab", { name: "TRANS MEN" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("get_feed_posts", expect.objectContaining({ _country: "JP", _category: "trans_men" })));
  });
});
