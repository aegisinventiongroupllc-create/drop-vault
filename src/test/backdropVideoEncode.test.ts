import { describe, expect, it, vi } from "vitest";
vi.mock("@ffmpeg/core?url", () => ({ default: "" }));
vi.mock("@ffmpeg/core/wasm?url", () => ({ default: "" }));
vi.mock("@ffmpeg/ffmpeg/worker?worker&url", () => ({ default: "" }));
import { videoEncodeArgs } from "@/lib/mediaWatermark";

describe("backdrop video encoding", () => {
  it("trims a live backdrop to 15 seconds, removes sound and details, and caps its size", () => {
    const args = videoEncodeArgs("input.mp4", { mark: false, backdrop: true });
    expect(args.slice(0, 4)).toEqual(["-t", "15", "-i", "input.mp4"]);
    expect(args).toContain("-an");
    expect(args).toContain("-map_metadata");
    expect(args.join(" ")).toContain("min(iw,1280)");
    expect(args).not.toContain("dtt.png");
  });
  it("always brands a creator's live backdrop", () => {
    const args = videoEncodeArgs("input.mov", { mark: true, backdrop: true });
    expect(args).toContain("dtt.png");
    expect(args.join(" ")).toContain("overlay=0:0");
  });
  it("leaves regular creator videos full length with sound and the mark", () => {
    const args = videoEncodeArgs("input.mp4");
    expect(args).not.toContain("-t");
    expect(args).not.toContain("-an");
    expect(args).toContain("dtt.png");
    expect(args).toContain("aac");
  });
});
