import { describe, expect, it } from "vitest";
import { boundedFace, drawCyberPilot, tintSuitPixels } from "@/lib/cyberPilot";

describe("Cyber Pilot Suit", () => {
  it("changes cyan neon while retaining shiny black armor and neutral highlights", () => {
    const pixels = new Uint8ClampedArray([8,8,8,255, 170,170,170,255, 0,255,255,255]);
    tintSuitPixels(pixels, "#ff0080");
    expect([...pixels.slice(0,8)]).toEqual([8,8,8,255,170,170,170,255]);
    expect([...pixels.slice(8)]).toEqual([255,46,151,255]);
  });
  it("bounds face placement and rejects non-finite zoom", () => {
    expect(boundedFace({ zoom: Infinity, x: -5, y: 9 })).toEqual({ zoom: 1, x: -1, y: 1 });
    expect(boundedFace({ zoom: 2, x: 0.5, y: -0.5 })).toEqual({ zoom: 2, x: 0.5, y: -0.5 });
  });
  it("uses the same 512-square suit and clips an attached photo inside the helmet", () => {
    const draws: any[] = [], ellipses: any[] = [];
    const ctx = { drawImage: (...args: any[]) => draws.push(args), getImageData: () => ({ data: new Uint8ClampedArray(4) }), putImageData() {}, save() {}, beginPath() {}, ellipse: (...args: any[]) => ellipses.push(args), clip() {}, restore() {} };
    const canvas = { getContext: () => ctx, width: 0, height: 0 } as any;
    const suit = {} as HTMLImageElement, face = { naturalWidth: 640, naturalHeight: 640 } as HTMLImageElement;
    drawCyberPilot(canvas, suit, face, "#ff0080", { zoom: 2, x: 0, y: 0 });
    expect([canvas.width, canvas.height]).toEqual([512,512]);
    expect(draws[0]).toEqual([suit,0,0,512,512]);
    expect(draws[1][0]).toBe(face); expect(draws[1][3]).toBeCloseTo(266.24);
    expect(ellipses[0].slice(0,4)).toEqual([256,81.408,57.856,66.56]);
  });
});