import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) }, rpc: vi.fn() } }));
import { MEET_EMOJIS, meetText, parseMeet, syncMeet } from "@/lib/spaceMeet";

describe("stop-and-talk in space", () => {
  it("offers the five quick emojis: heart, kiss, fire, laughing-crying and the flirty look", () => {
    expect([...MEET_EMOJIS]).toEqual(["❤️", "😘", "🔥", "😂", "😏"]);
  });
  it("only sends short written messages without web links", () => {
    expect(meetText("  hey there  ")).toBe("hey there");
    expect(meetText("")).toBeNull();
    expect(meetText("see http://bad.example")).toBeNull();
    expect(meetText("go to WWW.bad.example")).toBeNull();
    expect(meetText("x".repeat(281))).toBeNull();
    expect(meetText("x".repeat(280))).toHaveLength(280);
  });
  it("shows only game handles, known emojis and valid creator links from the server", () => {
    const reply = parseMeet({ state: "ok", creator: true,
      pilots: [{ handle: "NOVA-07", craft: "viper", look: "girl", creator: true, me: false }, { handle: "<script>", craft: "x" }],
      messages: [
        { id: 1, handle: "NOVA-07", kind: "text", body: "hi", mine: false },
        { id: 2, handle: "NOVA-07", kind: "emoji", body: "💣" },
        { id: 3, handle: "NOVA-07", kind: "emoji", body: "🔥" },
        { id: 4, handle: "NOVA-07", kind: "link", body: "star_girl" },
        { id: 5, handle: "NOVA-07", kind: "link", body: "https://evil.example/x" },
        { id: 6, handle: "NOVA-07", kind: "text", body: "visit https://evil.example" },
      ] });
    expect(reply.pilots.map(pilot => pilot.handle)).toEqual(["NOVA-07"]);
    expect(reply.messages.map(message => message.id)).toEqual([1, 3, 4]);
    expect(parseMeet(null).state).toBe("off");
  });
  it("asks a visitor to sign in without calling the server", async () => {
    expect((await syncMeet("CA", "NOVA-07", "viper", null, 0)).state).toBe("signin");
  });
});
