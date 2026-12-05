import { describe, expect, it } from "vitest";
import { GLOBE_QR_QUIET, globeQrGeometry, globeQrShades } from "@/lib/globeQr";

describe("globe-shaped QR code", () => {
  it("keeps the chosen hue across the globe's light, mid and deep shades", () => {
    const { light, mid, deep } = globeQrShades("#102040");
    for (const shade of [light, mid, deep]) expect(shade).toMatch(/^220 /);
    expect(parseFloat(light.split(" ")[2])).toBeGreaterThan(parseFloat(deep.split(" ")[2]));
  });

  it("keeps the whole code and a four-module white quiet zone inside the globe", () => {
    expect(GLOBE_QR_QUIET).toBeGreaterThanOrEqual(4);
    for (const count of [21, 33, 45]) {
      const { center, tile, radius, total } = globeQrGeometry(count);
      expect(tile).toBe(center + GLOBE_QR_QUIET);
      expect(Math.hypot(tile, tile)).toBeLessThan(radius);
      expect(radius).toBeLessThanOrEqual(total / 2);
    }
  });
});
