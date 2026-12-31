import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CustomerGlobeHub from "@/components/CustomerGlobeHub";
import { GLOBE_NAV_EVENT, GLOBE_OPEN_EVENT } from "@/lib/globeMenu";

vi.mock("@/components/EntryPassGlobe", () => ({ default: () => null, ENTRY_GLOBE: { tone: "pink" } }));
vi.mock("@/components/GalaxyReel", () => ({ default: () => null }));
vi.mock("@/components/LanguageToggle", () => ({ default: () => null }));
vi.mock("@/components/GlobeOrbitMenu", () => ({ default: ({ onPick }: { onPick: (id: string) => void }) => <button onClick={() => onPick("requests")}>Choose requests</button> }));
afterEach(cleanup);
beforeEach(() => { vi.spyOn(window, "scrollTo").mockImplementation(() => undefined); });

describe("customer globe routing", () => {
  it("returns to the last page from the globe without signing out", () => {
    render(<CustomerGlobeHub renderPage={id => <p>{id} page</p>} />);
    fireEvent.click(screen.getByRole("button", { name: "Choose requests" }));
    fireEvent.click(screen.getByRole("button", { name: "Back to Globe" }));
    fireEvent.click(screen.getByRole("button", { name: /^BACK$/ }));
    expect(screen.getByText("requests page")).toBeInTheDocument();
  });
  it("opens the member profile when there is no previous page", () => {
    render(<CustomerGlobeHub renderPage={id => <p>{id} page</p>} />);
    fireEvent.click(screen.getByRole("button", { name: /^BACK$/ }));
    expect(screen.getByText("profile page")).toBeInTheDocument();
  });
  it("waits at the globe before mounting any customer destination", () => {
    const page = vi.fn(() => <div />);
    render(<CustomerGlobeHub renderPage={page} />);
    expect(page).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Choose requests" }));
    expect(page).toHaveBeenCalledWith("requests");
    fireEvent.click(screen.getByRole("button", { name: "Back to Globe" }));
    expect(screen.getByRole("button", { name: "Choose requests" })).toBeInTheDocument();
  });
  it("rejects creator-only destinations in Customer View", () => {
    const page = vi.fn(() => <div />);
    render(<CustomerGlobeHub preview renderPage={page} />);
    fireEvent(window, new CustomEvent(GLOBE_NAV_EVENT, { detail: "verification" }));
    expect(page).not.toHaveBeenCalled();
    fireEvent(window, new CustomEvent(GLOBE_NAV_EVENT, { detail: "trending" }));
    expect(page).toHaveBeenCalledWith("trending");
    fireEvent(window, new Event(GLOBE_OPEN_EVENT));
    expect(screen.getByRole("button", { name: "Choose requests" })).toBeInTheDocument();
  });
});