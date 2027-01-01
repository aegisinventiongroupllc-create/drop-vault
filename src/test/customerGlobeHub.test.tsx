import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CustomerGlobeHub from "@/components/CustomerGlobeHub";
import { GLOBE_NAV_EVENT, GLOBE_OPEN_EVENT } from "@/lib/globeMenu";
import { saveTheme, usePersonalGlobe } from "@/lib/userTheme";

vi.mock("@/components/EntryPassGlobe", () => ({ default: () => null, ENTRY_GLOBE: { tone: "pink" } }));
vi.mock("@/components/MiniGlobe", () => ({ default: () => {
  const globe = usePersonalGlobe();
  return <div data-testid="rendered-personal-globe" data-tone={globe.tone} data-border={globe.borderTone} />;
} }));
vi.mock("@/components/GalaxyReel", () => ({ default: ({ styleOverride, toneOverride }: { styleOverride?: string; toneOverride?: string }) => {
  const { brbStyle, brbTone } = usePersonalGlobe();
  return <output data-testid="customer-sky">{styleOverride ?? brbStyle}:{toneOverride ?? brbTone}</output>;
} }));
vi.mock("@/components/LanguageToggle", () => ({ default: () => null }));
vi.mock("@/components/GlobeOrbitMenu", () => ({ default: ({ onPick, children }: { onPick: (id: string) => void; children: React.ReactNode }) => <div>{children}<button onClick={() => onPick("requests")}>Choose requests</button></div> }));
afterEach(cleanup);
beforeEach(() => { saveTheme({}); vi.spyOn(window, "scrollTo").mockImplementation(() => undefined); });

describe("customer globe routing", () => {
  it("matches the saved idle galaxy and updates its color without reopening", () => {
    saveTheme({ starStyle: "diamond", galaxy: "#2255ff" });
    render(<CustomerGlobeHub renderPage={() => null} />);
    expect(screen.getByTestId("customer-sky")).toHaveTextContent("diamond:#2255ff");
    act(() => saveTheme({ brbStyle: "milkyway", brbTone: "#22ffaa" }));
    expect(screen.getByTestId("customer-sky")).toHaveTextContent("milkyway:#22ffaa");
  });
  it("keeps untouched and staff galaxy backgrounds pink", () => {
    const view = render(<CustomerGlobeHub renderPage={() => null} />);
    expect(screen.getByTestId("customer-sky")).toHaveTextContent("cluster:pink");
    act(() => saveTheme({ starStyle: "diamond", galaxy: "#2255ff" }));
    view.rerender(<CustomerGlobeHub preview renderPage={() => null} />);
    expect(screen.getByTestId("customer-sky")).toHaveTextContent("cluster:pink");
  });
  it("renders saved globe and country-outline colors after returning from the feed", () => {
    saveTheme({ globe: "#2255ff", globeBorder: "#22ffaa" });
    render(<CustomerGlobeHub start="feed" renderPage={id => <p>{id} page</p>} />);
    fireEvent.click(screen.getByRole("button", { name: "Back to Globe" }));
    expect(screen.getByTestId("rendered-personal-globe")).toHaveAttribute("data-tone", "#2255ff");
    expect(screen.getByTestId("rendered-personal-globe")).toHaveAttribute("data-border", "#22ffaa");
    expect(screen.getByTestId("customer-personal-globe")).toHaveAttribute("data-globe-tone", "#2255ff");
  });
  it("keeps untouched customer globes pink", () => {
    render(<CustomerGlobeHub renderPage={() => null} />);
    expect(screen.getByTestId("rendered-personal-globe")).toHaveAttribute("data-tone", "#ff4da6");
  });
  it("keeps staff Customer View pink despite saved member colors", () => {
    saveTheme({ globe: "#2255ff" });
    render(<CustomerGlobeHub preview renderPage={() => null} />);
    expect(screen.queryByTestId("rendered-personal-globe")).not.toBeInTheDocument();
  });
  it("returns to the last page from the globe without signing out", () => {
    render(<CustomerGlobeHub renderPage={id => <p>{id} page</p>} />);
    fireEvent.click(screen.getByRole("button", { name: "Choose requests" }));
    fireEvent.click(screen.getByRole("button", { name: "Back to Globe" }));
    fireEvent.click(screen.getByRole("button", { name: /^BACK$/ }));
    expect(screen.getByText("requests page")).toBeInTheDocument();
  });
  it("opens the teaser feed when there is no previous page", () => {
    render(<CustomerGlobeHub renderPage={id => <p>{id} page</p>} />);
    fireEvent.click(screen.getByRole("button", { name: /^BACK$/ }));
    expect(screen.getByText("feed page")).toBeInTheDocument();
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