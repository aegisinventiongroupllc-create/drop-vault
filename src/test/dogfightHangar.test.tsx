import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Rig } from "@/lib/dogfightControls";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { CRAFT, shipStats } from "@/lib/shipBuild";
import CockpitDogfight from "@/components/CockpitDogfight";

const mocks = vi.hoisted(() => ({ rig: null as Rig | null, ready: null as (() => void) | null, save: vi.fn(), tally: vi.fn(), dispose: vi.fn() }));
vi.mock("@/components/dogfight/DogfightScene", () => ({ default: ({ rig, onReady }: { rig: Rig; onReady: () => void }) => { mocks.rig = rig; mocks.ready = onReady; return null; } }));
vi.mock("@/components/dogfight/RadarScope", () => ({ default: () => null }));
vi.mock("@/components/dogfight/ShipHangar", () => ({ default: ({ build, onChange }: any) => <div>{CRAFT.map(craft => <button key={craft.id} onClick={() => onChange({ ...build, craft: craft.id })}>{craft.name}</button>)}</div> }));
vi.mock("@/lib/flagArt", () => ({ loadFlagArt: async () => null }));
vi.mock("@/lib/spaceFeed", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/spaceFeed")>(),
  paintFeedScreen: vi.fn(), paintFeedStrip: vi.fn(),
  loadSpaceFeed: async () => ({ state: "guest", posts: [] }),
}));
vi.mock("@/lib/shootingStars", () => ({ visitorCountry: () => undefined }));
vi.mock("@/lib/galaxyRecords", () => ({ saveFlight: mocks.save, loadStandings: async () => [], standingsFor: () => [], beginFlight: async () => undefined, loadMyRecord: async () => null, loadStations: async () => [] }));
vi.mock("@/lib/dogfightTally", () => ({ readTally: () => ({ total: 0, best: 0 }), recordFlight: mocks.tally }));
vi.mock("@/lib/dogfightAudio", () => ({
  DogfightAudio: class { craft = "stock"; laserStyle = "cannon"; setMuted() {} resume() {} previewLaser() {} dispose() { mocks.dispose(); } },
  LASER_SOUNDS: [{ id: "cannon", name: "Heavy cannon crack" }, { id: "blaster", name: "Classic cinema blaster" }, { id: "plasma", name: "Thunder plasma thump" }, { id: "railgun", name: "High-voltage railgun" }],
  savedLaserSound: () => "cannon",
  saveLaserSound: () => {},
}));

describe("return to ship selection", () => {
  beforeEach(() => {
    vi.clearAllMocks(); localStorage.clear();
    window.history.replaceState({}, "", "/galaxy");
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as any);
  });
  it("keeps a visitor's Explore hangar open after the scene loads and launches only the chosen craft on a press", async () => {
    window.history.replaceState({}, "", "/galaxy?explore");
    render(<MemoryRouter><CockpitDogfight /></MemoryRouter>);
    await screen.findByTestId("hangar-launch");
    act(() => mocks.ready!());
    vi.useFakeTimers();
    try {
      act(() => vi.advanceTimersByTime(30_000));
      expect(screen.getByTestId("cockpit-dogfight")).toHaveAttribute("data-phase", "ready");
      for (const craft of CRAFT) {
        fireEvent.click(screen.getByRole("button", { name: craft.name }));
        expect(screen.getByTestId("cockpit-dogfight")).toHaveAttribute("data-phase", "ready");
      }
      const selected = CRAFT[CRAFT.length - 1];
      expect(screen.getByTestId("hangar-launch")).toHaveTextContent(GALAXY_COPY.explore);
      fireEvent.click(screen.getByTestId("hangar-launch"));
      expect(screen.getByTestId("cockpit-dogfight")).toHaveAttribute("data-phase", "flying");
      expect(mocks.rig!.state.mode).toBe("explore");
      expect(mocks.rig!.state.ship).toEqual(shipStats({ craft: selected.id, plasma: 0, glow: null, country: null }));
      expect(mocks.save).not.toHaveBeenCalled();
      expect(mocks.tally).not.toHaveBeenCalled();
    } finally { vi.useRealTimers(); }
  });
  it("does not auto-launch an arbitrary Explore flag before the visitor chooses a craft", async () => {
    window.history.replaceState({}, "", "/galaxy?explore=1");
    render(<MemoryRouter><CockpitDogfight /></MemoryRouter>);
    await screen.findByTestId("hangar-launch");
    act(() => mocks.ready!());
    expect(screen.getByTestId("cockpit-dogfight")).toHaveAttribute("data-phase", "ready");
    expect(mocks.rig!.state.mode).not.toBe("explore");
  });
  it("still resumes a country-specific return from the feed when the scene is ready", async () => {
    window.history.replaceState({}, "", "/galaxy?explore=JP");
    render(<MemoryRouter><CockpitDogfight /></MemoryRouter>);
    await screen.findByTestId("hangar-launch");
    expect(screen.getByTestId("cockpit-dogfight")).toHaveAttribute("data-phase", "ready");
    act(() => mocks.ready!());
    expect(screen.getByTestId("cockpit-dogfight")).toHaveAttribute("data-phase", "flying");
    expect(screen.getByTestId("cockpit-dogfight")).toHaveAttribute("data-explore-country", "JP");
    expect(mocks.rig!.state.mode).toBe("explore");
  });
  it.each(["cockpit", "aerial"])("allows changing every craft during %s flight without scoring an abandoned round", async view => {
    render(<MemoryRouter><CockpitDogfight /></MemoryRouter>);
    await screen.findByRole("button", { name: GALAXY_COPY.start });
    for (const craft of CRAFT) {
      fireEvent.click(screen.getByRole("button", { name: craft.name }));
      fireEvent.click(screen.getByRole("button", { name: GALAXY_COPY.start }));
      if (mocks.rig!.view !== view) fireEvent.click(screen.getByTestId("view-switch"));
      expect(mocks.rig!.state.ship).toEqual(shipStats({ craft: craft.id, plasma: 0, glow: null, country: null }));
      const controls = mocks.rig!.controls;
      controls.keys.add("Space"); controls.fireBtn = true; controls.missileQ = true; controls.rearBtn = true;
      fireEvent.click(screen.getByTestId("return-to-hangar"));
      expect(screen.getByRole("button", { name: GALAXY_COPY.start })).toBeVisible();
      expect(mocks.rig!.state.phase).not.toBe("fight");
      expect(controls.keys.size).toBe(0);
      expect(controls.fireBtn || controls.missileQ || controls.rearBtn).toBe(false);
      expect(mocks.rig!.audio).toBeNull();
    }
    expect(mocks.save).not.toHaveBeenCalled(); expect(mocks.tally).not.toHaveBeenCalled();
    expect(mocks.dispose).toHaveBeenCalledTimes(4);
  });
  it("also returns from a completed flight; a visitor keeps flying without an account, with no flight limit", async () => {
    localStorage.clear();
    render(<MemoryRouter><CockpitDogfight /></MemoryRouter>);
    mocks.tally.mockReturnValue({ total: 0, best: 0 }); mocks.save.mockResolvedValue("guest");
    for (let flight = 1; flight <= 5; flight++) {
      fireEvent.click(await screen.findByRole("button", { name: GALAXY_COPY.start }));
      await act(async () => { mocks.rig!.onEvent("won", mocks.rig!.state); });
      // Every finished flight shows the round's scoreboard and the pilot's kept flights.
      expect(screen.getByTestId("scoreboard")).toBeVisible();
      expect(screen.getByTestId("flight-log")).toBeVisible();
      // A guest is invited to join, never stopped: FLY AGAIN stays on offer after every flight.
      expect(screen.getByRole("button", { name: GALAXY_COPY.again })).toBeVisible();
      expect(screen.getByTestId("guest-join")).toHaveAttribute("href", "/?nointro=1");
      fireEvent.click(screen.getByRole("button", { name: GALAXY_COPY.hangar }));
      expect(await screen.findByTestId("guest-play")).toBeVisible();
      expect(screen.queryByTestId("demo-gate")).toBeNull();
    }
    expect(screen.getByRole("button", { name: GALAXY_COPY.start })).toBeVisible();
    expect(mocks.save).toHaveBeenCalledTimes(5);
  });
  it("returns with H while keyboard steering is active", async () => {
    render(<MemoryRouter><CockpitDogfight /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: GALAXY_COPY.start }));
    mocks.rig!.controls.locked = true;
    fireEvent.keyDown(window, { code: "KeyH" });
    expect(screen.getByRole("button", { name: GALAXY_COPY.start })).toBeVisible();
    expect(mocks.rig!.controls.locked).toBe(false);
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it("releases mouse steering with Escape so desktop pilots can reach BACK without ending the flight", async () => {
    render(<MemoryRouter><CockpitDogfight /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: GALAXY_COPY.start }));
    const c = mocks.rig!.controls;
    c.locked = true; c.mouseFire = true; c.keys.add("Space");
    fireEvent.keyDown(window, { code: "Escape" });
    expect(c.locked).toBe(false); expect(c.mouseFire).toBe(false); expect(c.keys.size).toBe(0);
    expect(mocks.rig!.state.phase).toBe("fight");
    expect(mocks.save).not.toHaveBeenCalled();
  });
});