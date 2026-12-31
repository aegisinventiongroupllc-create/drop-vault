import { describe, expect, it } from "vitest";
import { SUPPLY, newDogfight, stepDogfight, shipNear, LANDMARKS, WARP } from "@/lib/dogfight";
import { DOUBLE_TAP, newControls, readInput, tapBoost, tapBrake } from "@/lib/dogfightControls";

describe("boost lock", () => {
  it("one tap holds nothing; a double tap keeps boost on until the next double tap", () => {
    const c = newControls(true);
    expect(tapBoost(c, 1000)).toBe(false);
    expect(readInput(c, { throttle: 0.5 }, 0.016).boost).toBe(false);
    expect(tapBoost(c, 1000 + DOUBLE_TAP - 40)).toBe(true);
    expect(readInput(c, { throttle: 0.5 }, 0.016).boost).toBe(true);
    // Two slow presses are not a double tap: boost stays locked.
    expect(tapBoost(c, 5000)).toBe(true); expect(tapBoost(c, 5000 + DOUBLE_TAP + 200)).toBe(true);
    expect(tapBoost(c, 5000 + DOUBLE_TAP + 300)).toBe(false);
    expect(readInput(c, { throttle: 0.5 }, 0.016).boost).toBe(false);
  });
  it("three quick taps do not lock and unlock in one go", () => {
    const c = newControls(true);
    tapBoost(c, 0); tapBoost(c, 100);
    expect(tapBoost(c, 200)).toBe(true);
  });
});

describe("parts ships", () => {
  it("there are two, clear of the start, the station, the globe and the feed pad", () => {
    expect(SUPPLY.ships).toHaveLength(2);
    const far = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    for (const at of SUPPLY.ships) {
      expect(far(at, { x: 0, y: 0, z: 0 })).toBeGreaterThan(SUPPLY.r * 2);
      expect(far(at, WARP.pad.at)).toBeGreaterThan(SUPPLY.r + WARP.pad.r);
      for (const place of Object.values(LANDMARKS)) expect(far(at, place.at)).toBeGreaterThan(SUPPLY.r + place.r);
    }
  });
  it("a pilot can land only close to a ship, only in explore flight, and not while already landed", () => {
    const s = newDogfight(() => 0.5, undefined, [], "explore");
    expect(shipNear(s)).toBe(-1);
    s.pos = { ...SUPPLY.ships[1], x: SUPPLY.ships[1].x + SUPPLY.r - 20 };
    expect(shipNear(s)).toBe(1);
    s.docked = true; expect(shipNear(s)).toBe(-1); s.docked = false;
    const fight = newDogfight(() => 0.5, undefined, [{ name: "A-01", country: "US" }], "tdm");
    fight.pos = { ...SUPPLY.ships[0] };
    expect(shipNear(fight)).toBe(-1);
  });
});

describe("light-speed rumble", () => {
  it("shakes the phone hard for the whole jump and stops before it ends", async () => {
    const { BUZZ } = await import("@/lib/dogfightHaptics");
    const pattern = BUZZ.warpIn as number[], total = pattern.reduce((sum, part) => sum + part, 0), shaking = pattern.filter((_, i) => i % 2 === 0).reduce((sum, part) => sum + part, 0);
    expect(total).toBeLessThanOrEqual(WARP.time * 1000); expect(total).toBeGreaterThan(WARP.time * 1000 * 0.85);
    expect(shaking / total).toBeGreaterThan(0.9);
    expect(BUZZ.warpOut).toBeDefined();
  });
});

describe("the STOP button", () => {
  it("stops the craft on one press and keeps it stopped until it is pressed again", () => {
    const c = newControls(true), s = newDogfight(() => 0.5);
    expect(readInput(c, s, 1 / 60).brake).toBe(false);
    expect(tapBrake(c)).toBe(true);
    for (let i = 0; i < 300; i++) stepDogfight(s, readInput(c, s, 1 / 60), 1 / 60, () => 0.5);
    expect(s.speed).toBe(0);
    expect(tapBrake(c)).toBe(false);
    for (let i = 0; i < 120; i++) stepDogfight(s, readInput(c, s, 1 / 60), 1 / 60, () => 0.5);
    expect(s.speed).toBeGreaterThan(0);
  });
});
