import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import GlobeOrbitMenu from "@/components/GlobeOrbitMenu";

describe("globe opening hint", () => {
  it("tells a member to double-tap, and leaves once the options are out", () => {
    render(<GlobeOrbitMenu role="customer" tone="#ff2d95" size={220} onPick={() => {}}><span>globe</span></GlobeOrbitMenu>);
    expect(screen.getByTestId("globe-open-hint").textContent).toBe("DOUBLE-TAP THE GLOBE");
    fireEvent.click(screen.getByTestId("globe-orbit-globe"), { detail: 0 });
    expect(screen.queryByTestId("globe-open-hint")).toBeNull();
  });
  it("stays off the legal footer globe, which has its own line", () => {
    render(<GlobeOrbitMenu role={null} tone="#ff2d95" size={128} compact destinations={[{ id: "a", label: "A", icon: "about" }]} onPick={() => {}}><span>globe</span></GlobeOrbitMenu>);
    expect(screen.queryByTestId("globe-open-hint")).toBeNull();
  });
  it("shows every customer destination at once when the menu starts open", () => {
    render(<GlobeOrbitMenu role="customer" tone="#ff2d95" size={220} singleTap startOpen onPick={() => {}}><span>globe</span></GlobeOrbitMenu>);
    expect(screen.getByRole("button", { name: "TEASER FEED" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "EXPLORE COUNTRIES" })).toBeTruthy();
    expect(screen.queryByTestId("globe-open-hint")).toBeNull();
  });
});
