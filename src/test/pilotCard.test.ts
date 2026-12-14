import { describe, expect, it } from "vitest";
import { parseMeet, parsePilotCard, pilotBio } from "@/lib/spaceMeet";

describe("a fan's about-me details", () => {
  it("keeps a short bio, the fixed interests and an age range, never anything else", () => {
    expect(parsePilotCard({ bio: " Night owl ", interests: ["music", "hacking", "gaming"], age: "25-34", birthday: "1999-01-01" }))
      .toEqual({ bio: "Night owl", interests: ["gaming", "music"], age: "25-34" });
    expect(parsePilotCard({ bio: "", interests: [], age: "17" })).toBeNull();
  });
  it("refuses web links and anything over 160 characters in the bio", () => {
    expect(pilotBio("see www.example.com")).toBeNull();
    expect(pilotBio("x".repeat(161))).toBeNull();
    expect(pilotBio("x".repeat(160))).toHaveLength(160);
    expect(pilotBio("  ")).toBe("");
  });
  it("is attached to fans only, never to a creator's card", () => {
    const about = { bio: "hi", interests: ["cars"], age: "55+" };
    const { pilots } = parseMeet({ state: "ok", pilots: [{ handle: "FAN-11", craft: "raptor", about }, { handle: "STAR-22", craft: "raptor", creator: true, about }] });
    expect(pilots[0].about).toEqual({ bio: "hi", interests: ["cars"], age: "55+" });
    expect(pilots[1].about).toBeNull();
  });
});
