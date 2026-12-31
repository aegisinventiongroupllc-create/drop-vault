import { describe, expect, it } from "vitest";
import { cockpitCover, cockpitLayout, COCKPIT_DISTANCE } from "@/lib/cockpitLayout";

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

  it("keeps the cockpit picture covering the whole screen while it leans, on an upright phone and a wide screen", () => {
    for (const [width, height] of [[384, 698], [1280, 720]]) {
      const layout = cockpitLayout(width, height);
      expect(cockpitCover(layout, 0)).toBeCloseTo(1.07, 6);
      for (const roll of [0.05, 0.11, -0.2]) {
        const cover = cockpitCover(layout, roll, 1.07, 1), c = Math.cos(Math.abs(roll)), s = Math.sin(Math.abs(roll));
        // Every screen corner, turned back into the picture's own frame, lies inside the enlarged picture.
        expect(layout.imageW * cover + 1e-9).toBeGreaterThanOrEqual(layout.viewW * c + layout.viewH * s);
        expect(layout.imageH * cover + 1e-9).toBeGreaterThanOrEqual(layout.viewH * c + layout.viewW * s);
      }
    }
    // An upright phone needs far more than the old fixed 7% once the craft leans.
    expect(cockpitCover(cockpitLayout(384, 698), 0.11)).toBeGreaterThan(1.2);
  });
});
