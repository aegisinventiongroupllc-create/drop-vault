import { describe, expect, it } from "vitest";
import { cockpitLayout, COCKPIT_DISTANCE } from "@/lib/cockpitLayout";

describe("detailed cockpit screen fitting", () => {
  it("uses the upright interior on a 390px phone without stretching it", () => {
    const layout = cockpitLayout(390, 844), aspect = 390 / 844;
    const viewH = 2 * COCKPIT_DISTANCE * Math.tan(layout.fov * Math.PI / 360), viewW = viewH * aspect;
    expect(layout.portrait).toBe(true);
    expect(layout.imageW / layout.imageH).toBeCloseTo(9 / 16, 6);
    expect(layout.imageW).toBeGreaterThanOrEqual(viewW);
    expect(layout.imageH).toBeGreaterThanOrEqual(viewH);
  });

  it("uses the wide interior on desktop and keeps both canopy and dashboard in frame", () => {
    const layout = cockpitLayout(1280, 800), aspect = 1280 / 800;
    const viewH = 2 * COCKPIT_DISTANCE * Math.tan(layout.fov * Math.PI / 360), viewW = viewH * aspect;
    expect(layout.portrait).toBe(false);
    expect(layout.imageW / layout.imageH).toBeCloseTo(16 / 9, 6);
    expect(layout.imageW).toBeGreaterThanOrEqual(viewW);
    expect(layout.imageH).toBeGreaterThanOrEqual(viewH);
    expect(layout.radarY).toBeLessThan(0);
    expect(layout.holoY).toBeGreaterThan(0);
  });
});
