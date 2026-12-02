import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import CustomerExperience from "@/components/CustomerExperience";

const screens = vi.hoisted(() => ({ feed: vi.fn(), vault: vi.fn(), profile: vi.fn(), settings: vi.fn() }));
vi.mock("@/components/CustomerGlobeHub", () => ({ default: ({ renderPage }: { renderPage: (id: string) => ReactNode }) => {
  const [id, setId] = useState<string | null>(null);
  return <>{["feed", "library", "requests", "profile", "settings"].map(value => <button key={value} onClick={() => setId(value)}>{value}</button>)}{id && renderPage(id)}</>;
} }));
import { useState } from "react";
vi.mock("@/components/NewsFeed", () => ({ default: screens.feed }));
vi.mock("@/components/MemberDashboard", () => ({ default: screens.vault }));
vi.mock("@/components/ProfileIdentityEditor", () => ({ default: screens.profile }));
vi.mock("@/components/DashboardColorPicker", () => ({ default: screens.settings }));
vi.mock("@/components/LegalFooter", () => ({ default: () => null }));
vi.mock("@/components/CreatorProfile", () => ({ default: () => null }));
vi.mock("@/components/GlobePicker", () => ({ default: () => null }));
vi.mock("@/components/DiscoveryFeed", () => ({ default: () => null }));
vi.mock("@/components/GlobalSearch", () => ({ default: () => null }));

const props = { balance: 0, bitCents: 0, preference: ["women"] as "women"[], vault: "women" as const, adaptiveTags: [], country: "GLOBAL", onCountry: vi.fn(), onBuyTokens: vi.fn(), onPreferences: vi.fn(), onSignOut: vi.fn() };
beforeEach(() => { Object.values(screens).forEach(spy => spy.mockReset().mockReturnValue(null)); });
afterEach(cleanup);

describe("customer destination access boundaries", () => {
  it.each(["feed", "library", "requests"])("does not mount %s behind the existing entry or launch gate", id => {
    render(<CustomerExperience {...props} lockedContent={<div />} />);
    fireEvent.click(screen.getByRole("button", { name: id, exact: true }));
    expect(screens.feed).not.toHaveBeenCalled();
    expect(screens.vault).not.toHaveBeenCalled();
  });
  it("keeps private settings reachable without opening paid content", () => {
    render(<CustomerExperience {...props} prelaunch lockedContent={<div />} />);
    fireEvent.click(screen.getByRole("button", { name: "settings", exact: true }));
    expect(screens.settings).toHaveBeenCalled();
    expect(screens.feed).not.toHaveBeenCalled();
    expect(screens.vault).not.toHaveBeenCalled();
  });
  it("routes requests directly into the customer request section", () => {
    render(<CustomerExperience {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "requests", exact: true }));
    expect(screens.vault.mock.calls[0]?.[0].section).toBe("requests");
    expect(screens.feed).not.toHaveBeenCalled();
  });
});