import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import NewYearFinale, { previewNewYearShow } from "@/components/NewYearFinale";
import { gameFireworks, setRehearsal, REPLAY_MS, SHOW_SECONDS } from "@/lib/newYearShow";
import { LAUNCH_AT } from "@/lib/launchCountdown";

afterEach(() => { cleanup(); setRehearsal(null); });
describe("game-only New Year fireworks", () => {
  it("repeats the full one-minute set all day in New York", () => {
    expect(SHOW_SECONDS).toBe(60);
    expect(gameFireworks(LAUNCH_AT - 1)).toBeNull();
    expect(gameFireworks(LAUNCH_AT)?.start).toBe(LAUNCH_AT);
    expect(gameFireworks(LAUNCH_AT + 59_999)?.start).toBe(LAUNCH_AT);
    expect(gameFireworks(LAUNCH_AT + 60_000)?.start).toBe(LAUNCH_AT + 60_000);
    expect(gameFireworks(LAUNCH_AT + 12 * 3600_000 + 20_000)?.start).toBe(LAUNCH_AT + 12 * 3600_000);
    expect(gameFireworks(LAUNCH_AT + REPLAY_MS - 1)).not.toBeNull();
    expect(gameFireworks(LAUNCH_AT + REPLAY_MS)).toBeNull();
  });
  it("does not render a page celebration or greeting even in rehearsal", () => {
    const { container } = render(<NewYearFinale />);
    act(() => { previewNewYearShow(); });
    expect(container).toBeEmptyDOMElement();
    expect(document.querySelector('[data-testid="new-year-finale"]')).toBeNull();
    expect(document.querySelector('[data-testid="new-year-greeting"]')).toBeNull();
    expect(gameFireworks()).not.toBeNull();
  });
});
