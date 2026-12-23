import { describe, expect, it, vi } from "vitest";
import { DEFAULT_FACE, FACE_FILL, FACE_OPENING, FULL_SUIT, HEAD_SIZE, boundedFace, drawCyberPilot, drawFullPilot, facePlacement, headTransform, pilotMotion, tintSuitPixels } from "@/lib/cyberPilot";
import { guessFace, maskAlpha, type Cutout } from "@/lib/pilotCutout";
import { CLIP, validClip } from "@/lib/pilotClip";

function fakeCanvas() {
  const draws: any[][] = [], ellipses: any[][] = [], arcs: any[][] = [];
  const gradient = { addColorStop() {} };
  const recorded: Record<string, (...args: any[]) => unknown> = {
    drawImage: (...args) => { draws.push(args); }, ellipse: (...args) => { ellipses.push(args); }, arc: (...args) => { arcs.push(args); },
    createRadialGradient: () => gradient, createLinearGradient: () => gradient,
  };
  const ctx = new Proxy({} as Record<string, unknown>, { get: (target, key: string) => key in target ? target[key] : recorded[key] ?? (() => undefined), set: (target, key: string, value) => { target[key] = value; return true; } });
  const canvas = { getContext: () => ctx, width: 0, height: 0 } as any; ctx.canvas = canvas;
  return { canvas, draws, ellipses, arcs };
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
  it("helmet off: the chin sits a neck above the collar and the face is sized to the body, wherever the face is in the photo", () => {
    const { width: W, height: H, collar } = FULL_SUIT;
    for (const face of [{ x: 185, y: 129, w: 225, h: 225 }, { x: 20, y: 400, w: 90, h: 110 }]) {
      const t = headTransform(face);
      expect(face.w * t.scale).toBeCloseTo(W * FULL_SUIT.faceWidth);
      expect(t.x + (face.x + face.w / 2) * t.scale).toBeCloseTo(W * collar.x);
      // The chin stays a fixed share of the face's height above the ring, leaving a neck between them.
      expect(t.y + (face.y + face.h) * t.scale).toBeCloseTo(H * collar.y - face.h * t.scale * FULL_SUIT.neck);
    }
    // Head size is the only adjustment, and it is bounded.
    expect(headTransform({ x: 0, y: 0, w: 100, h: 100 }, 99).scale).toBeCloseTo(W * FULL_SUIT.faceWidth * HEAD_SIZE.max / 100);
    expect(headTransform({ x: 0, y: 0, w: 100, h: 100 }, NaN).scale).toBeCloseTo(W * FULL_SUIT.faceWidth / 100);
  });
  it("helmet off: armor first, then the head cut to its own outline, then the hair on top so long hair falls over the suit", () => {
    // The head is prepared on its own surface, so its shading never touches the armor.
    const made: ReturnType<typeof fakeCanvas>[] = [], create = vi.spyOn(document, "createElement").mockImplementation(() => { const next = fakeCanvas(); made.push(next); return next.canvas; });
    try {
      const { canvas, draws } = fakeCanvas();
      const suit = {} as HTMLCanvasElement, person = {} as HTMLCanvasElement, hair = {} as HTMLCanvasElement;
      const cutout: Cutout = { width: 576, height: 720, face: { x: 185, y: 129, w: 225, h: 225 }, source: person, person, hair, rough: false };
      drawFullPilot(canvas, suit, cutout, "#ff0080");
      expect(made).toHaveLength(1);
      expect(draws.map(draw => draw[0])).toEqual([suit, made[0].canvas, hair]);
      expect(made[0].draws.map(draw => draw[0])).toEqual([person]);
      // Head and hair share one position, so the hair stays on the head.
      expect(draws[2].slice(1)).toEqual(made[0].draws[0].slice(1));
      const bare = fakeCanvas(); drawFullPilot(bare.canvas, suit, null, "#ff0080");
      expect(bare.draws.map(draw => draw[0])).toEqual([suit]);
      // Alive: sparks rise behind, and the head and hair still come last.
      const alive = fakeCanvas(); drawFullPilot(alive.canvas, suit, cutout, "#ff0080", 1, 3);
      expect(alive.draws.map(draw => draw[0])).toEqual([suit, made[0].canvas, hair]);
      expect(alive.arcs.length).toBeGreaterThan(0);
    } finally { create.mockRestore(); }
  });
  it("helmet off: a neck joins the head to the ring and the head is in proportion to the shoulders", () => {
    const { collar } = FULL_SUIT;
    // Enough neck that the head is never resting on the ring like a ball, never so much that it floats away from it.
    expect(FULL_SUIT.neck).toBeGreaterThanOrEqual(0.12);
    expect(FULL_SUIT.neck).toBeLessThanOrEqual(0.3);
    // The face is at least as wide as the ring's opening and well under half the picture.
    expect(FULL_SUIT.faceWidth).toBeGreaterThan(collar.rx * 2);
    expect(FULL_SUIT.faceWidth).toBeLessThan(0.25);
  });
  it("the veins swell once per loop: dim at its start, brightest half way", () => {
    expect(pilotMotion(0).pulse).toBeCloseTo(0);
    expect(pilotMotion(FULL_SUIT.loop / 2).pulse).toBeCloseTo(1);
    expect(pilotMotion(FULL_SUIT.loop / 4).pulse).toBeCloseTo(0.5);
  });
  it("the idle movement is still without a time, gentle with one, and ends each loop where it began", () => {
    expect(pilotMotion()).toEqual({ moving: false, breath: 0, sway: 0, tilt: 0, pulse: 0, phase: 0 });
    expect(pilotMotion(NaN).moving).toBe(false);
    for (const at of [0, 0.7, 1.9, 3.3]) {
      const now = pilotMotion(at), later = pilotMotion(at + FULL_SUIT.loop);
      for (const key of ["breath", "sway", "tilt", "pulse", "phase"] as const) expect(later[key]).toBeCloseTo(now[key]);
      for (const key of ["breath", "sway", "tilt"] as const) expect(Math.abs(now[key])).toBeLessThanOrEqual(1);
      expect(now.pulse).toBeGreaterThanOrEqual(0); expect(now.pulse).toBeLessThanOrEqual(1);
    }
  });
  it("helmet on: a found face is centred in the opening without any nudging, even when it is off-centre in the photo", () => {
    const side = 512, open = { w: FACE_OPENING.rx * 2 * side, h: FACE_OPENING.ry * 2 * side };
    const face = { x: 300, y: 150, w: 160, h: 180 }, placement = facePlacement(640, 800, face);
    const scale = Math.max(open.w / 640, open.h / 800) * placement.zoom, w = 640 * scale, h = 800 * scale;
    expect(face.w * scale).toBeCloseTo(open.w * FACE_FILL);
    const left = side * FACE_OPENING.x - w / 2 + placement.x * (w - open.w) / 2, top = side * FACE_OPENING.y - h / 2 + placement.y * (h - open.h) / 2;
    expect(left + (face.x + face.w / 2) * scale).toBeCloseTo(side * FACE_OPENING.x);
    expect(top + (face.y + face.h / 2) * scale).toBeCloseTo(side * FACE_OPENING.y);
  });
  it("cut-out edges are fully clear below 30% confidence and fully solid above 70%; a missing face falls back to the middle of the photo", () => {
    expect([maskAlpha(0), maskAlpha(0.3), maskAlpha(0.5), maskAlpha(0.7), maskAlpha(1)]).toEqual([0, 0, 128, 255, 255]);
    const face = guessFace(600, 800);
    expect(face.x + face.w / 2).toBeCloseTo(300);
    expect(face.y).toBeGreaterThan(0); expect(face.y + face.h).toBeLessThan(800);
  });
  it("a live clip is 3 to 5 seconds and only a small video file is accepted", () => {
    expect(CLIP.seconds).toBeGreaterThanOrEqual(3); expect(CLIP.seconds).toBeLessThanOrEqual(5);
    expect(validClip(new Blob(["x"], { type: "video/webm" }))).toBe(true);
    expect(validClip(new Blob(["x"], { type: "video/mp4" }))).toBe(true);
    expect(validClip(new Blob(["x"], { type: "text/html" }))).toBe(false);
    expect(validClip(new Blob([], { type: "video/webm" }))).toBe(false);
    expect(validClip(new Blob([new Uint8Array(CLIP.maxBytes + 1)], { type: "video/webm" }))).toBe(false);
    expect(validClip("data:video/webm;base64,AAAA")).toBe(false);
  });
});
