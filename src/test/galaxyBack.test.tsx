import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GalaxyPreview from "@/pages/GalaxyPreview";

const game = vi.hoisted(() => ({ phase: "ready", unmounted: vi.fn() }));
vi.mock("@/components/CockpitDogfight", async () => {
  const { useEffect } = await import("react");
  return { default: () => {
    useEffect(() => () => game.unmounted(), []);
    return <div>{game.phase}</div>;
  } };
});

function openGame() {
  render(<HelmetProvider><MemoryRouter initialEntries={["/galaxy"]}><Routes>
    <Route path="/galaxy" element={<GalaxyPreview />} />
    <Route path="/" element={<p>DTT home</p>} />
  </Routes></MemoryRouter></HelmetProvider>);
}

describe("game back navigation", () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); });
  afterEach(cleanup);
  it.each(["ready", "flying", "won", "down", "simple-flight"])("leaves %s even when the game is opened directly", phase => {
    game.phase = phase; openGame();
    const back = screen.getByRole("link", { name: /^BACK$/ });
    expect(back).toHaveAttribute("href", "/?nointro=1");
    fireEvent.click(back);
    expect(screen.getByText("DTT home")).toBeVisible();
    expect(game.unmounted).toHaveBeenCalledTimes(1);
  });
  it("uses the pilot's selected language", () => {
    localStorage.setItem("dtt_auto_lang", "es"); openGame();
    expect(screen.getByRole("link", { name: /^ATRÁS$/ })).toBeVisible();
  });
});