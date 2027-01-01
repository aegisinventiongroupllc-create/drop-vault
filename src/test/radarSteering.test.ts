import { describe, expect, it } from "vitest";
import { newControls, radarStick, readInput } from "@/lib/dogfightControls";

describe("dashboard radar steering", () => {
  it("turns and pitches from the radar pad, independently of the thumb stick", () => {
    const c = newControls(true);
    radarStick(c, 0.65, 0.4);
    const input = readInput(c, { throttle: 0.5 }, 1 / 60);
    expect(input.yaw).toBeGreaterThan(0);
    expect(input.pitch).toBeGreaterThan(0);
    expect(input.throttle).not.toBe(0);
    expect(c.pad).toEqual({ x: 0, y: 0 });
  });

  it("clamps a diagonal drag and recenters on release", () => {
    const c = newControls(true);
    radarStick(c, 4, -3);
    expect(Math.hypot(c.radar.x, c.radar.y)).toBeCloseTo(1);
    expect(c.radar.x).toBeGreaterThan(0);
    expect(c.radar.y).toBeLessThan(0);
    radarStick(c, 0, 0);
    expect(c.radar).toEqual({ x: 0, y: 0 });
    expect(readInput(c, { throttle: 0.5 }, 1 / 60).yaw).toBe(0);
  });
});
