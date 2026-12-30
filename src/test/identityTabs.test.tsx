import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import IdentityTabs from "@/components/IdentityTabs";
import GalaxyPilotCard from "@/components/dogfight/GalaxyPilotCard";

vi.mock("@/components/dogfight/PilotSnap", () => ({ default: () => <div>pilot look</div> }));
vi.mock("@/components/dogfight/FunFacts", () => ({ default: () => <div>fun facts</div> }));

describe("profile split into feed profile and game pilot", () => {
  beforeEach(() => localStorage.clear());
  afterEach(cleanup);
  it("shows two tabs and reports the one picked", () => {
    const onTab = vi.fn();
    render(<IdentityTabs tab="feed" onTab={onTab} />);
    expect(screen.getByRole("tab", { name: "FEED PROFILE" })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("tab", { name: "SPACE GALAXY PILOT" }));
    expect(onTab).toHaveBeenCalledWith("pilot");
    fireEvent.click(screen.getByRole("tab", { name: "FEED PROFILE" }));
    expect(onTab).toHaveBeenCalledTimes(1);
  });
  it("shows the pilot's callsign, rank, flag and ship with the hangar and link buttons", () => {
    localStorage.setItem("dtt_ship_build", JSON.stringify({ craft: "aegis", plasma: 0, glow: null, country: "CA" }));
    render(<MemoryRouter><GalaxyPilotCard /></MemoryRouter>);
    const summary = screen.getByTestId("pilot-summary");
    for (const label of ["CALLSIGN", "RANK", "FLYING FOR", "SHIP"]) expect(summary).toHaveTextContent(label);
    expect(screen.getByRole("link", { name: "OPEN SHIP HANGAR" })).toHaveAttribute("href", "/galaxy");
    expect(screen.getByRole("button", { name: "COPY PILOT LINK" })).toBeVisible();
  });
});
