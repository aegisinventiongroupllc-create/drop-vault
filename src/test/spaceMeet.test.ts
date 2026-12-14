import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) }, rpc: vi.fn() } }));
import { MEET_EMOJIS, loadMyPicks, meetText, parseMeet, readSeek, saveSeek, syncMeet, toggleBoth } from "@/lib/spaceMeet";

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
  it("reads a creator's talk, the waiting line and the library link, and nothing malformed", () => {
    const reply = parseMeet({ state: "ok", creator: false, hidden: false, talk: null, queue: 0, messages: [{ id: 9, handle: "NOVA-07", kind: "text", body: "hi", private: true }],
      pilots: [
        { handle: "NOVA-07", craft: "viper", creator: true, busy: true, waiting: true, place: 2, link: "star_girl" },
        { handle: "RAZOR-22", craft: "storm", creator: false, link: "not_a_creator" },
        { handle: "VEGA-33", craft: "storm", creator: true, link: "https://evil.example" },
      ] });
    expect(reply.pilots[0]).toMatchObject({ busy: true, waiting: true, place: 2, link: "star_girl" });
    expect(reply.pilots[1].link).toBeNull();
    expect(reply.pilots[2].link).toBeNull();
    expect(reply.messages[0].private).toBe(true);
    expect(parseMeet({ state: "ok", talk: "<b>" }).talk).toBeNull();
    expect(parseMeet({ state: "ok", talk: "ECHO-11", hidden: true, queue: 3 })).toMatchObject({ talk: "ECHO-11", hidden: true, queue: 3 });
  });
  it("keeps a visitor's 'who are you looking for' choice to the four known categories, and never assumes everyone", async () => {
    saveSeek(["men", "everyone" as never, "women"]);
    expect(readSeek()).toEqual(["women", "men"]);
    saveSeek([]);
    expect(readSeek()).toEqual([]);
    expect(await loadMyPicks()).toBeNull();
  });
  it("BOTH means Women and Men only, and leaves the trans choices as they were", () => {
    expect(toggleBoth([])).toEqual(["women", "men"]);
    expect(toggleBoth(["women"])).toEqual(["women", "men"]);
    expect(toggleBoth(["women", "men", "trans_women"])).toEqual(["trans_women"]);
    expect(toggleBoth(["trans_men"])).toEqual(["women", "men", "trans_men"]);
  });
  it("tells a signed-in pilot who is not yet 18+ verified to verify, and lists nobody", () => {
    const reply = parseMeet({ state: "verify", pilots: [{ handle: "NOVA-07", craft: "viper", creator: false, me: false }] });
    expect(reply.state).toBe("verify");
    expect(parseMeet({ state: "anything-else" }).state).toBe("off");
  });
});
