import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/mediaWatermark", () => ({ prepareBackdropVideo: vi.fn(), watermarkCreatorMedia: vi.fn() }));
import { isBackdropVideoPath, profileBackdropImage, validateBackdropFile, validateBackdropVideo } from "@/lib/profileBackdrops";
describe("profile backdrop rules", () => {
  it("never resolves remote URLs as designs", () => {
    expect(profileBackdropImage("https://example.com/track.jpg")).toBeUndefined();
    expect(profileBackdropImage("javascript:alert(1)")).toBeUndefined();
  });
  it("accepts supported still image formats", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp"]) expect(() => validateBackdropFile({ type, size: 1024 })).not.toThrow();
  });
  it("rejects executable and animated image formats", () => {
    for (const type of ["image/svg+xml", "image/gif", "text/html"]) expect(() => validateBackdropFile({ type, size: 100 })).toThrow();
  });
  it("rejects empty and oversized uploads", () => {
    expect(() => validateBackdropFile({ type: "image/jpeg", size: 0 })).toThrow();
    expect(() => validateBackdropFile({ type: "image/jpeg", size: 5242881 })).toThrow();
    expect(() => validateBackdropFile({ type: "image/jpeg", size: 5242880 })).not.toThrow();
  });
  it("accepts phone videos up to 200 MB for a live backdrop and nothing else", () => {
    for (const type of ["video/mp4", "video/quicktime", "video/webm"]) expect(() => validateBackdropVideo({ type, size: 200 * 1024 * 1024 })).not.toThrow();
    expect(() => validateBackdropVideo({ type: "video/mp4", size: 200 * 1024 * 1024 + 1 })).toThrow();
    expect(() => validateBackdropVideo({ type: "video/x-matroska", size: 10 })).toThrow();
    expect(() => validateBackdropVideo({ type: "video/mp4", size: 0 })).toThrow();
  });
  it("treats only saved MP4 uploads as live backdrops", () => {
    expect(isBackdropVideoPath("a/backdrop-1.mp4")).toBe(true);
    expect(isBackdropVideoPath("a/backdrop-1.jpg")).toBe(false);
    expect(isBackdropVideoPath(null)).toBe(false);
  });
});