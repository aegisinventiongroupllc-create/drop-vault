import { describe, expect, it } from "vitest";
import { avatarPose } from "@/lib/vtuberPilot";
describe("local VTuber head movement", () => {
  it("mirrors head motion and limits how far the avatar can move", () => {
    expect(avatarPose({ x: 200, y: 150, w: 80, h: 60 }, 320, 240)).toEqual({ x: -24, y: 18 });
    expect(avatarPose({ x: 40, y: 30, w: 80, h: 60 }, 320, 240)).toEqual({ x: 24, y: -18 });
  });
  it("returns to centre when no face is detected", () => {
    expect(avatarPose(null, 320, 240)).toEqual({ x: 0, y: 0 });
    expect(avatarPose({ x: NaN, y: 0, w: 80, h: 60 }, 320, 240)).toEqual({ x: 0, y: 0 });
  });
});