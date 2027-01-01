import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import CustomerExperience from "@/components/CustomerExperience";
import DashboardColorPicker from "@/components/DashboardColorPicker";
import { GLOBE_NAV_EVENT } from "@/lib/globeMenu";

const seen = vi.hoisted(() => ({ start: undefined as string | null | undefined, discovery: vi.fn(() => null) }));
vi.mock("@/components/CustomerGlobeHub", () => ({ default: ({ renderPage, start }: { renderPage: (id: string) => ReactNode; start?: string | null }) => { seen.start = start; return <>{renderPage("countries")}</>; } }));
vi.mock("@/components/GlobePicker", () => ({ default: ({ onSelect, onClose }: { onSelect: (c: string) => void; onClose: () => void }) => <button onClick={() => { onSelect("BR"); onClose(); }}>pick Brazil</button> }));
vi.mock("@/components/DiscoveryFeed", () => ({ default: seen.discovery }));
vi.mock("@/components/NewsFeed", () => ({ default: () => null }));
vi.mock("@/components/MemberDashboard", () => ({ default: () => null }));
vi.mock("@/components/ProfileIdentityEditor", () => ({ default: () => null }));
vi.mock("@/components/LegalFooter", () => ({ default: () => null }));
vi.mock("@/components/CreatorProfile", () => ({ default: () => null }));
vi.mock("@/components/HexColorWheel", () => ({ default: ({ label }: { label: string }) => <div role="group" aria-label={label} /> }));
vi.mock("@/components/LockScreenWallpaper", () => ({ default: () => null }));
vi.mock("@/components/GalaxyReel", () => ({ default: () => null }));
vi.mock("@/components/MiniGlobe", () => ({ default: () => null }));
vi.mock("@/components/SkyGalleryPicker", () => ({ default: () => null }));
vi.mock("@/components/DashboardStarsPicker", () => ({ default: () => null }));
afterEach(cleanup);

const props = { balance: 0, bitCents: 0, preference: ["women"] as "women"[], vault: "women" as const, adaptiveTags: [], country: "GLOBAL", onCountry: vi.fn(), onBuyTokens: vi.fn(), onPreferences: vi.fn(), onSignOut: vi.fn() };

describe("simple start for a new customer", () => {
  it("lands on the teaser feed", () => {
    render(<CustomerExperience {...props} />);
    expect(seen.start).toBe("feed");
  });
  it("opens the picked country's teaser feed, never the old coin shelves", () => {
    const nav = vi.fn();
    window.addEventListener(GLOBE_NAV_EVENT, e => nav((e as CustomEvent).detail));
    render(<CustomerExperience {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "pick Brazil" }));
    expect(props.onCountry).toHaveBeenCalledWith("BR");
    expect(nav).toHaveBeenCalledWith("feed");
    expect(seen.discovery).not.toHaveBeenCalled();
  });
  it("uses one color wheel for every part", () => {
    render(<DashboardColorPicker />);
    fireEvent.click(screen.getByRole("button", { name: "SHOW COLORS" }));
    expect(screen.getAllByRole("group", { name: /^Color wheel for/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Open color wheel for Text" }));
    expect(screen.getAllByRole("group", { name: /^Color wheel for/ })).toHaveLength(1);
    expect(screen.getByRole("group", { name: "Color wheel for Text" })).toBeTruthy();
  });
});
