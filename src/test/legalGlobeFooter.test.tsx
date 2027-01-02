import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import LegalFooter from "@/components/LegalFooter";
import { GlobeOverrideContext, usePersonalGlobe } from "@/lib/userTheme";

vi.mock("@/components/EntryPassGlobe", () => ({ default: () => <div>Pink DTT globe</div>, ENTRY_GLOBE: { tone: "#ff4da6" } }));
vi.mock("@/components/GalaxyReel", () => ({ default: ({ styleOverride, toneOverride }: { styleOverride?: string; toneOverride?: string }) => {
  const { brbStyle, brbTone } = usePersonalGlobe();
  return <output data-testid="footer-sky-reel">{styleOverride ?? brbStyle}:{toneOverride ?? brbTone}</output>;
} }));
vi.mock("@/components/MiniGlobe", () => ({ default: () => <div>Personal globe</div> }));
vi.mock("@/components/DttShareQr", () => ({ default: () => null }));
vi.mock("@/components/DttFutureAnnouncement", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn() } }));

const openWithDoubleTap = (globe: HTMLElement) => {
  for (let tap = 0; tap < 2; tap += 1) {
    fireEvent.pointerDown(globe, { clientX: 100 });
    fireEvent.pointerUp(globe, { clientX: 100 });
  }
};

describe("legal globe footer", () => {
  beforeEach(() => {
    localStorage.removeItem("dtt_user_theme");
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  });
  afterEach(() => {
    cleanup();
    localStorage.removeItem("dtt_user_theme");
    vi.unstubAllGlobals();
  });

  it("opens twelve legal and gaming shortcuts after a double-tap and closes after another", () => {
    render(<LegalFooter />);
    const globe = screen.getByRole("button", { name: "DTT globe destinations" });
    expect(document.querySelectorAll("[data-orbit-item]")).toHaveLength(0);

    openWithDoubleTap(globe);
    expect(globe).toHaveAttribute("aria-expanded", "true");
    expect(document.querySelectorAll("[data-orbit-item]")).toHaveLength(12);

    openWithDoubleTap(globe);
    expect(globe).toHaveAttribute("aria-expanded", "false");
    expect(document.querySelectorAll("[data-orbit-item]")).toHaveLength(0);
  });

  it("opens the complete game guide from the Gaming shortcut", () => {
    render(<MemoryRouter><LegalFooter /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "DTT globe destinations" }), { detail: 0 });
    fireEvent.click(screen.getByTitle("GAME GUIDE"));
    expect(screen.getByTestId("game-guide")).toBeVisible();
    expect(screen.getByTestId("guide-mode-cvf")).toBeVisible();
    expect(screen.getByRole("link", { name: "DOGFIGHT IN THE CREATOR & FAN GALAXY" })).toHaveAttribute("href", "/galaxy");
  });

  it("opens the same privacy policy from an orbiting shortcut without duplicate footer links", () => {
    render(<LegalFooter />);
    expect(screen.queryByRole("button", { name: "Privacy Policy" })).not.toBeInTheDocument();
    openWithDoubleTap(screen.getByRole("button", { name: "DTT globe destinations" }));
    expect(screen.getAllByRole("button", { name: "Privacy Policy" })).toHaveLength(1);
    fireEvent.click(screen.getByTitle("Privacy Policy"));
    expect(screen.getByRole("heading", { name: "Privacy Policy" })).toBeInTheDocument();
  });

  it("keeps every reduced-motion shortcut visible and supports keyboard opening", () => {
    render(<LegalFooter />);
    const globe = screen.getByRole("button", { name: "DTT globe destinations" });
    fireEvent.click(globe, { detail: 0 });
    const shortcuts = document.querySelectorAll<HTMLElement>("[data-orbit-item]");
    expect(shortcuts).toHaveLength(12);
    shortcuts.forEach(shortcut => {
      const orbitPosition = shortcut.parentElement!;
      expect(orbitPosition.style.opacity).toBe("1");
      expect(orbitPosition.style.pointerEvents).not.toBe("none");
    });
  });

  it("wears the member's saved globe colors, and stays pink for visitors and staff previews", () => {
    localStorage.removeItem("dtt_user_theme");
    const { unmount } = render(<LegalFooter />);
    expect(screen.getByText("Pink DTT globe")).toBeInTheDocument();
    expect(screen.queryByTestId("personal-footer-globe")).not.toBeInTheDocument();
    unmount();

    localStorage.setItem("dtt_user_theme", JSON.stringify({ globe: "#22cc88" }));
    const member = render(<LegalFooter />);
    expect(screen.getByTestId("personal-footer-globe")).toBeInTheDocument();
    expect(screen.queryByText("Pink DTT globe")).not.toBeInTheDocument();
    member.unmount();

    render(<GlobeOverrideContext.Provider value={{ tone: "#ff4da6" }}><LegalFooter /></GlobeOverrideContext.Provider>);
    expect(screen.getByText("Pink DTT globe")).toBeInTheDocument();
    localStorage.removeItem("dtt_user_theme");
  });

  it("automatically uses the member's saved Be Right Back sky and menu tone, with pink staff previews", () => {
    localStorage.setItem("dtt_user_theme", JSON.stringify({ brbStyle: "milkyway", brbTone: "#2266ff" }));
    const member = render(<LegalFooter />);
    expect(screen.getByTestId("footer-galaxy")).toHaveAttribute("data-sky", "personal");
    expect(screen.getByTestId("footer-sky-reel")).toHaveTextContent("milkyway:#2266ff");
    expect(screen.getByTestId("footer-orbit-menu")).toHaveAttribute("data-tone", "#2266ff");
    member.unmount();

    render(<GlobeOverrideContext.Provider value={{ tone: "#ff4da6" }}><LegalFooter /></GlobeOverrideContext.Provider>);
    expect(screen.getByTestId("footer-galaxy")).toHaveAttribute("data-sky", "pink");
    expect(screen.getByTestId("footer-sky-reel")).toHaveTextContent("cluster:#ff4da6");
    expect(screen.getByTestId("footer-orbit-menu")).toHaveAttribute("data-tone", "#ff4da6");
  });

  it("puts the worldwide notice inside Terms instead of a Countries badge", () => {
    render(<LegalFooter />);
    fireEvent.click(screen.getByRole("button", { name: "DTT globe destinations" }), { detail: 0 });
    expect(screen.queryByTitle("Restricted Countries")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTitle("Terms of Service"));
    expect(screen.getByText(/Drop That Thing is built for creators and fans worldwide\. By using DTT, you confirm that you are at least 18 years old and that accessing or uploading content on DTT complies with the laws of your local jurisdiction\./)).toBeInTheDocument();
  });

  it("makes each legal option one control holding both its icon and its words", () => {
    render(<LegalFooter />);
    fireEvent.click(screen.getByRole("button", { name: "DTT globe destinations" }), { detail: 0 });
    const refund = screen.getByTitle("Refund Policy");
    expect(refund).toHaveTextContent("Refund");
    expect(refund.querySelector("svg")).not.toBeNull();
  });

  it("shows the legal heading and stays closed after only one tap", () => {
    render(<LegalFooter />);
    expect(screen.getByText("LEGAL & POLICIES • DOUBLE-TAP GLOBE")).toBeInTheDocument();
    const globe = screen.getByRole("button", { name: "DTT globe destinations" });
    fireEvent.pointerDown(globe, { clientX: 100 });
    fireEvent.pointerUp(globe, { clientX: 100 });
    expect(globe).toHaveAttribute("aria-expanded", "false");
    expect(document.querySelectorAll("[data-orbit-item]")).toHaveLength(0);
  });

  it("links to the DTT Media LLC company site from the footer", () => {
    render(<LegalFooter />);
    const companyLink = screen.getByRole("link", { name: "DTT Media LLC" });
    expect(companyLink).toHaveAttribute("href", "https://dttmediallc.com");
    expect(companyLink).toHaveAttribute("target", "_blank");
    expect(companyLink).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("keeps the pink galaxy in the footer without shooting stars or catch-a-star wording", () => {
    render(<LegalFooter />);
    expect(screen.getByTestId("footer-galaxy")).toBeInTheDocument();
    expect(screen.queryByTestId("footer-star-sky")).not.toBeInTheDocument();
    expect(screen.queryByText(/Catch a shooting star/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /CATCH A STAR/i })).not.toBeInTheDocument();
  });
});
