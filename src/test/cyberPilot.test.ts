import { describe, expect, it } from "vitest";
import { DEFAULT_FACE, DEFAULT_HEAD, FACE_OPENING, FULL_SUIT, boundedFace, drawCyberPilot, headBox, tintSuitPixels } from "@/lib/cyberPilot";

function fakeCanvas() {
  const draws: any[][] = [], ellipses: any[][] = [], arcs: any[][] = [];
  const gradient = { addColorStop() {} };
  const recorded: Record<string, (...args: any[]) => unknown> = {
    drawImage: (...args) => { draws.push(args); }, ellipse: (...args) => { ellipses.push(args); }, arc: (...args) => { arcs.push(args); },
    createRadialGradient: () => gradient, createLinearGradient: () => gradient,
  };
  const ctx = new Proxy({} as Record<string, unknown>, { get: (target, key: string) => key in target ? target[key] : recorded[key] ?? (() => undefined), set: (target, key: string, value) => { target[key] = value; return true; } });
  return { canvas: { getContext: () => ctx, width: 0, height: 0 } as any, draws, ellipses, arcs };
}

describe("Cyber Pilot Suit", () => {
  it("changes cyan neon while retaining shiny black armor and neutral highlights", () => {
    const pixels = new Uint8ClampedArray([8,8,8,255, 170,170,170,255, 0,255,255,255]);
    tintSuitPixels(pixels, "#ff0080");
    expect([...pixels.slice(0,8)]).toEqual([8,8,8,255,170,170,170,255]);
    expect([...pixels.slice(8)]).toEqual([255,46,151,255]);
  });
  it("bounds face placement and rejects non-finite zoom", () => {
    expect(boundedFace({ zoom: Infinity, x: -5, y: 9 })).toEqual({ zoom: DEFAULT_FACE.zoom, x: -1, y: 1 });
    expect(boundedFace({ zoom: 2, x: 0.5, y: -0.5 })).toEqual({ zoom: 2, x: 0.5, y: -0.5 });
  });
  it("puts the face behind the helmet: face first inside the opening, helmet drawn over it last", () => {
    const { canvas, draws, ellipses, arcs } = fakeCanvas();
    const helmet = {} as HTMLCanvasElement, face = { naturalWidth: 640, naturalHeight: 640 } as HTMLImageElement;
    drawCyberPilot(canvas, helmet, face, "#ff0080", { zoom: 2, x: 0, y: 0 });
    expect([canvas.width, canvas.height]).toEqual([512,512]);
    expect(draws).toHaveLength(2);
    expect(draws[0][0]).toBe(face);
    // The face fills the taller side of the opening, doubled by the zoom, and stays centred in it.
    expect(draws[0][3]).toBeCloseTo(FACE_OPENING.ry * 2 * 512 * 2);
    expect(draws[0][1] + draws[0][3] / 2).toBeCloseTo(256);
    expect(draws[1]).toEqual([helmet,0,0,512,512]);
    expect(ellipses[0].slice(0,4)).toEqual([256, FACE_OPENING.y * 512, FACE_OPENING.rx * 512, FACE_OPENING.ry * 512]);
    expect(arcs).toHaveLength(0);
  });
  it("shows the scan ring only when the visor is closed, and still ends with the helmet on top", () => {
    const { canvas, draws, arcs } = fakeCanvas();
    const helmet = {} as HTMLCanvasElement;
    drawCyberPilot(canvas, helmet, null, "#ff0080", DEFAULT_FACE, 1);
    expect(arcs).toHaveLength(3);
    expect(draws).toEqual([[helmet,0,0,512,512]]);
  });
  it("closes in stages: the plates meet before the scan rings appear, and the circuits surge only mid-close", () => {
    const helmet = {} as HTMLCanvasElement;
    const early = fakeCanvas(); drawCyberPilot(early.canvas, helmet, null, "#ff0080", DEFAULT_FACE, 0.4);
    expect(early.arcs).toHaveLength(0);
    expect(early.draws).toEqual([[helmet,0,0,512,512]]);
    const late = fakeCanvas(); drawCyberPilot(late.canvas, helmet, null, "#ff0080", DEFAULT_FACE, 0.85);
    expect(late.arcs).toHaveLength(3);
    expect(late.draws).toEqual([[helmet,0,0,512,512],[helmet,0,0,512,512]]);
  });
  it("helmet off: the head photo sits centred above the collar, sized to the body, and stays within the picture when moved", () => {
    const box = headBox(1, DEFAULT_HEAD);
    expect(box.x + box.w / 2).toBeCloseTo(FULL_SUIT.width / 2);
    expect(box.y + box.h / 2).toBeCloseTo(FULL_SUIT.height * FULL_SUIT.headY);
    // The photo is wider than a bare face so long hair shows, but never taller than the upper third of the suit picture.
    expect(box.h).toBeLessThan(FULL_SUIT.height / 3);
    const pushed = headBox(1, { zoom: 99, x: 99, y: -99 });
    expect(pushed.h).toBeCloseTo(FULL_SUIT.height * FULL_SUIT.photoHeight * 3);
    expect(pushed.x + pushed.w / 2).toBeCloseTo(FULL_SUIT.width * 0.62);
  });
});
