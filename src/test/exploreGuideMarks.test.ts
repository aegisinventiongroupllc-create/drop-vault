import { describe, expect, it } from "vitest";
import { clearOf } from "@/components/dogfight/ExploreGuide";

const covers = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;

describe("explore way markers", () => {
  it("steps markers apart so none covers another's name or range", () => {
    const placed = [{ x: 300, y: 300, w: 100, h: 42 }];
    const second = clearOf(placed, { x: 310, y: 305, w: 96, h: 42 }, 150, 400); placed.push(second);
    const third = clearOf(placed, { x: 305, y: 300, w: 46, h: 42 }, 150, 400); placed.push(third);
    for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) expect(covers(placed[i], placed[j])).toBe(false);
    for (const box of placed) { expect(box.y).toBeGreaterThanOrEqual(150); expect(box.y).toBeLessThanOrEqual(400); }
  });
  it("steps up when there is no room below, and leaves a marker alone when nothing is in its way", () => {
    expect(clearOf([{ x: 300, y: 390, w: 100, h: 42 }], { x: 300, y: 395, w: 100, h: 42 }, 150, 400).y).toBeLessThan(390 - 42);
    expect(clearOf([{ x: 100, y: 200, w: 100, h: 42 }], { x: 300, y: 200, w: 100, h: 42 }, 150, 400)).toEqual({ x: 300, y: 200, w: 100, h: 42 });
  });
});
