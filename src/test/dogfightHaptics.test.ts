import { afterEach, describe, expect, it, vi } from "vitest";
import { buzz } from "@/lib/dogfightHaptics";

describe("phone vibration on hits", () => {
  afterEach(() => { delete (navigator as any).vibrate; });
  it("buzzes for bullet hits, missile impacts and losing the craft, harder for the heavier hit", () => {
    const vibrate = vi.fn(() => true); (navigator as any).vibrate = vibrate;
    expect(buzz("shield", false, 1000)).toBe(true);
    expect(buzz("torpHit", false, 2000)).toBe(true);
    expect(buzz("down", false, 3000)).toBe(true);
    expect(vibrate.mock.calls).toEqual([[25], [[80, 40, 80]], [[150, 60, 250]]]);
  });
  it("does not buzz for events that are not hits", () => {
    const vibrate = vi.fn(() => true); (navigator as any).vibrate = vibrate;
    expect(buzz("fire", false, 5000)).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
  });
  it("spaces out rapid bullet hits but never drops a missile impact", () => {
    const vibrate = vi.fn(() => true); (navigator as any).vibrate = vibrate;
    buzz("hull", false, 10000); buzz("hull", false, 10020); buzz("torpHit", false, 10030);
    expect(vibrate.mock.calls).toEqual([[45], [[80, 40, 80]]]);
  });
  it("stays silent with reduced motion and on phones without vibration", () => {
    expect(buzz("hull", false, 20000)).toBe(false);
    const vibrate = vi.fn(() => true); (navigator as any).vibrate = vibrate;
    expect(buzz("hull", true, 21000)).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
  });
});
