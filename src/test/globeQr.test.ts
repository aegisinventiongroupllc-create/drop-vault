import { describe, expect, it } from "vitest";
import { GLOBE_QR_QUIET, globeQrDots, globeQrGeometry, globeQrInk } from "@/lib/globeQr";

describe("globe-shaped QR code", () => {
  it("darkens any chosen color enough to scan and keeps its hue", () => {
    for (const hex of ["#ff4da6", "#ffff66", "#7dd3fc", "#ffffff"]) expect(parseFloat(globeQrInk(hex).split(" ")[2])).toBeLessThanOrEqual(34);
    expect(globeQrInk("#102040")).toMatch(/^220 /);
  });

  it("keeps the whole code and its quiet zone inside the globe", () => {
    for (const count of [21, 33, 45]) {
      const { center, radius, margin, total } = globeQrGeometry(count);
      expect(Math.hypot(center + GLOBE_QR_QUIET, center + GLOBE_QR_QUIET)).toBeLessThan(radius);
      expect(radius).toBeLessThanOrEqual(total / 2);
      expect(margin).toBeGreaterThan(GLOBE_QR_QUIET);
    }
  });

  it("never places decoration inside the code or its quiet zone", () => {
    const count = 33;
    const { center, radius } = globeQrGeometry(count);
    const dots = globeQrDots(count);
    expect(dots.length).toBeGreaterThan(40);
    for (const d of dots) {
      const inside = d.x > -GLOBE_QR_QUIET && d.x < count + GLOBE_QR_QUIET && d.y > -GLOBE_QR_QUIET && d.y < count + GLOBE_QR_QUIET;
      expect(inside).toBe(false);
      expect(Math.hypot(d.x - center, d.y - center)).toBeLessThan(radius);
    }
  });
});
