import { describe, expect, it } from "vitest";
import { armElbow, fingerCurl } from "@/lib/pilotArmRig";

describe("jointed pilot arms", () => {
  it("keeps both arm bones connected and at their original lengths while reaching", () => {
    for (const side of [-1, 1]) for (const [x, y] of [[0.1, 0.3], [0.4, 0.1], [0, 0], [4, 3]]) {
      const p = armElbow(0, 0, x, y, 0.3, 0.35, side);
      expect(Math.hypot(p.x, p.y)).toBeCloseTo(0.3, 6);
      expect(Math.hypot(p.wristX - p.x, p.wristY - p.y)).toBeCloseTo(0.35, 6);
      expect(Number.isFinite(p.x + p.y + p.wristX + p.wristY)).toBe(true);
    }
  });
  it("curls all three joints on every finger for firing", () => {
    for (let f = 0; f < 5; f++) {
      const grip = fingerCurl(1, f), idle = fingerCurl(0, f);
      expect(grip).toHaveLength(3); grip.forEach((angle, j) => expect(angle).toBeGreaterThan(idle[j]));
    }
  });
  it("extends the index finger to press while keeping the others folded", () => {
    expect(Math.max(...fingerCurl(2, 1))).toBeLessThan(0.04);
    for (const f of [0, 2, 3, 4]) expect(Math.min(...fingerCurl(2, f))).toBeGreaterThan(0.6);
  });
});