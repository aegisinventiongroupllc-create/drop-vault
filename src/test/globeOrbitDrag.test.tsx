import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GlobeOrbitMenu from "@/components/GlobeOrbitMenu";

afterEach(cleanup);
/** jsdom's pointer events carry no position, so a finger is sent as mouse-shaped events under the pointer names. */
const finger = (target: Element, type: string, clientX: number) => fireEvent(target, new MouseEvent(type, { bubbles: true, clientX }));

describe("swiping the globe's options", () => {
  it("spins the options when the swipe starts on an option, without opening that option", () => {
    const pick = vi.fn();
    render(<GlobeOrbitMenu role="customer" tone="pink" size={220} onPick={pick}><span>globe</span></GlobeOrbitMenu>);
    const globe = screen.getByTestId("globe-orbit-globe");
    fireEvent.pointerDown(globe); fireEvent.pointerUp(globe); fireEvent.pointerDown(globe); fireEvent.pointerUp(globe);
    const option = screen.getByRole("button", { name: "SPACE GALAXY" }), before = option.parentElement!.style.marginLeft;
    finger(option, "pointerdown", 100); finger(option, "pointermove", 190); finger(option, "pointerup", 190);
    fireEvent.click(option);
    expect(option.parentElement!.style.marginLeft).not.toBe(before);
    expect(pick).not.toHaveBeenCalled();
  });
  it("still opens an option on a plain tap", () => {
    const pick = vi.fn();
    render(<GlobeOrbitMenu role="customer" tone="pink" size={220} onPick={pick}><span>globe</span></GlobeOrbitMenu>);
    const globe = screen.getByTestId("globe-orbit-globe");
    fireEvent.pointerDown(globe); fireEvent.pointerUp(globe); fireEvent.pointerDown(globe); fireEvent.pointerUp(globe);
    const option = screen.getByRole("button", { name: "SPACE GALAXY" });
    fireEvent.pointerDown(option, { clientX: 100 }); fireEvent.pointerUp(option, { clientX: 100 }); fireEvent.click(option);
    expect(pick).toHaveBeenCalledWith("galaxy");
  });
});
