import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LegalFooter from "@/components/LegalFooter";

vi.mock("@/components/EntryPassGlobe", () => ({ default: () => <div>Pink DTT globe</div>, ENTRY_GLOBE: { tone: "#ff4da6" } }));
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
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("opens twelve legal shortcuts after a double-tap and closes after another", () => {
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
});
