import { describe, expect, it } from "vitest";
import { legalOrbitPositions, legalSwipeOffset } from "@/lib/legalOrbit";

describe("front-facing legal orbit", () => {
  it("moves right by 60 pixels on a right swipe, and left by 60 on a left swipe", () => {
    const start = legalOrbitPositions(12, 0, 358)[0];
    const right = legalOrbitPositions(12, legalSwipeOffset(0, 60) * 110, 358)[0];
    const left = legalOrbitPositions(12, legalSwipeOffset(0, -60) * 110, 358)[0];
    expect(right.x - start.x).toBeCloseTo(60);
    expect(left.x - start.x).toBeCloseTo(-60);
  });

  it("keeps every travelling badge in front and brings all twelve through the visible track", () => {
    const seen = new Set<number>();
    for (let offset = 0; offset < 1296; offset += 6) {
      const positions = legalOrbitPositions(12, offset, 358);
      positions.forEach((p, i) => {
        expect(p.y).toBeGreaterThanOrEqual(-16);
        expect(p.y).toBeLessThanOrEqual(8);
        if (p.visible) seen.add(i);
      });
    }
    expect(seen.size).toBe(12);
  });
});