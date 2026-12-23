import { describe, expect, it, vi } from "vitest";

vi.mock("postprocessing", () => ({}));
import { CINEMA, tooSlow } from "@/components/dogfight/cinema";

describe("film finish keeps the game playable", () => {
  const run = (frame: number, seconds: number) => { const memo = { age: 0, slow: 0 }; let off = false; for (let t = 0; t < seconds && !off; t += frame) off = tooSlow(memo, frame); return off; };
  it("stays on for a device that holds a smooth frame rate", () => { expect(run(1 / 60, 30)).toBe(false); expect(run(1 / 30, 30)).toBe(false); });
  it("turns off after sustained slow frames once the scene has settled", () => { expect(run(1 / 12, CINEMA.settle + CINEMA.patience + 1)).toBe(true); });
  it("does not judge the first seconds while the scene loads", () => { expect(run(1 / 12, CINEMA.settle - 0.5)).toBe(false); });
  it("ignores a stall such as a hidden tab", () => { const memo = { age: 10, slow: 2.9 }; expect(tooSlow(memo, 5)).toBe(false); expect(memo.slow).toBe(2.9); });
  it("forgets a short hitch", () => { const memo = { age: 10, slow: 0 }; tooSlow(memo, 0.1); tooSlow(memo, 0.1); tooSlow(memo, 1 / 60); expect(memo.slow).toBe(0); });
});
