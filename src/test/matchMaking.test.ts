import { describe, expect, it } from "vitest";
import { isHost, parseMatchCall, pickMatch, sharedRoster, seatsFor, lobbyRow, type LobbyPilot, type MatchCall, type Waiting } from "@/lib/matchLobby";

const pilot = (n: number, badge: "creator" | "fan" = "fan"): LobbyPilot => ({ id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, callsign: `PILOT-${String(n).padStart(2, "0")}`, badge, craft: "aegis", rank: 1, country: "US", ai: false });
const line = (count: number): Waiting[] => Array.from({ length: count }, (_, n) => ({ pilot: pilot(n), at: 1000 + n }));

describe("live matchmaking", () => {
  it("fifty pilots searching are taken eight at a time, and the rest stay in line", () => {
    const waiting = line(50), first = pickMatch(waiting[0].pilot, waiting.slice(1), "tdm");
    expect(first).toHaveLength(8);
    const left = waiting.filter(item => !first.some(p => p.id === item.pilot.id));
    expect(left).toHaveLength(42);
    expect(isHost(left[0].pilot.id, left)).toBe(true);
    expect(isHost(left[1].pilot.id, left)).toBe(false);
  });

  it("every pilot in a match sees the same teams, and computer pilots fill the empty seats", () => {
    const members = line(3).map(item => item.pilot), call: MatchCall = { id: "match-0001", seed: 42, home: "US", members };
    const views = members.map(member => sharedRoster(member.id, call, "tdm")!);
    for (const view of views) {
      expect(view.all).toHaveLength(8);
      expect(view.all.filter(p => !p.ai)).toHaveLength(3);
      expect(view.all.filter(p => p.ai)).toHaveLength(5);
      expect(new Set(view.all.map(p => p.callsign)).size).toBe(8);
    }
    const names = (list: LobbyPilot[]) => list.map(p => p.callsign).sort();
    // The first and third pilots share a team; the second flies against them.
    expect(names(views[0].alpha)).toEqual(names(views[2].alpha));
    expect(names(views[0].alpha)).toEqual(names(views[1].bravo));
    expect(views[1].alpha[0].id).toBe(members[1].id);
  });

  it("ten against ten with two real pilots is filled to twenty by computer pilots that are never creators", () => {
    const members = [pilot(1, "creator"), pilot(2, "fan")], view = sharedRoster(members[0].id, { id: "match-0002", seed: 7, home: "US", members }, "cvf")!;
    expect(view.all).toHaveLength(seatsFor("cvf"));
    expect(view.alpha).toHaveLength(10); expect(view.bravo).toHaveLength(10);
    expect(view.bravo.some(p => p.id === members[1].id)).toBe(true);
    expect(view.all.filter(p => p.ai).every(p => p.badge === "fan")).toBe(true);
  });

  it("creators against fans never seats more than ten of one kind", () => {
    const waiting: Waiting[] = Array.from({ length: 30 }, (_, n) => ({ pilot: pilot(n + 1, "fan"), at: n }));
    const picked = pickMatch(pilot(0, "creator"), waiting, "cvf");
    expect(picked.filter(p => p.badge === "fan")).toHaveLength(10);
  });

  it("a match call that is malformed, or does not seat this pilot, is refused", () => {
    const good = { id: "match-0003", seed: 5, home: "US", members: line(2).map(item => lobbyRow(item.pilot)) };
    expect(parseMatchCall(good, "tdm")?.members).toHaveLength(2);
    expect(parseMatchCall({ ...good, members: [...good.members, { session_id: "x", callsign: "hello there", craft: "aegis" }] }, "tdm")).toBeNull();
    expect(parseMatchCall({ ...good, members: Array.from({ length: 9 }, (_, n) => lobbyRow(pilot(n))) }, "tdm")).toBeNull();
    expect(parseMatchCall({ ...good, seed: "1" }, "tdm")).toBeNull();
    expect(sharedRoster(pilot(9).id, parseMatchCall(good, "tdm")!, "tdm")).toBeNull();
  });
});
