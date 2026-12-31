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

import { MATCH, SKILL, cleanSkill, foeSkill, nextSkill, parseLobbyRow as parseRow, skillGap, skillOf } from "@/lib/matchLobby";

describe("fair match finding", () => {
  const flyer = (n: number, skill: number): LobbyPilot => ({ id: `s-${n}`, callsign: `ECHO-${10 + n}`, badge: "fan", craft: "viper", rank: 1, country: "US", ai: false, skill });

  it("the allowed skill gap starts narrow, widens every 5-second pulse and opens to anyone after 15 seconds", () => {
    expect(MATCH.pulse).toBe(5000);
    expect(skillGap(0)).toBe(150); expect(skillGap(5000)).toBe(300); expect(skillGap(10000)).toBe(450);
    expect(skillGap(15000)).toBe(Infinity);
  });

  it("a far stronger pilot is left in line at first and taken once the wait has widened the range", () => {
    const host = flyer(0, 1000), near: Waiting = { pilot: flyer(1, 1100), at: 0 }, far: Waiting = { pilot: flyer(2, 1900), at: 0 };
    expect(pickMatch(host, [near, far], "tdm", { now: 5000, since: 0 }).map(p => p.id)).toEqual(["s-0", "s-1"]);
    expect(pickMatch(host, [near, far], "tdm", { now: 15000, since: 0 }).map(p => p.id)).toEqual(["s-0", "s-1", "s-2"]);
    // The pilot who has waited longest sets the range, so a long-waiting pilot is not stranded by a fresh host.
    expect(pickMatch(host, [{ pilot: far.pilot, at: -15000 }], "tdm", { now: 0, since: 0 })).toHaveLength(2);
  });

  it("teams are split so both carry close to the same total skill, the same on every device", () => {
    const members = [flyer(0, 2000), flyer(1, 1900), flyer(2, 1000), flyer(3, 900)], call: MatchCall = { id: "match-0009", seed: 3, home: "US", members };
    const view = sharedRoster("s-0", call, "tdm")!, real = (team: LobbyPilot[]) => team.filter(p => !p.ai);
    const sum = (team: LobbyPilot[]) => real(team).reduce((n, p) => n + skillOf(p), 0);
    expect(real(view.alpha).map(p => p.id).sort()).toEqual(["s-0", "s-3"]);
    expect(Math.abs(sum(view.alpha) - sum(view.bravo))).toBeLessThanOrEqual(100);
    const other = sharedRoster("s-1", call, "tdm")!;
    expect(real(other.alpha).map(p => p.id).sort()).toEqual(["s-1", "s-2"]);
  });

  it("skill rises on a win, falls on a loss, moves more against the odds and stays in range", () => {
    expect(nextSkill(1000, true, 0, 1000)).toBe(1016);
    expect(nextSkill(1000, false, 0, 1000)).toBe(984);
    expect(nextSkill(1000, true, 0, 1400) - 1000).toBeGreaterThan(nextSkill(1000, true, 0, 600) - 1000);
    expect(nextSkill(1000, false, 99, 1000)).toBe(984 + SKILL.killBonus);
    expect(nextSkill(SKILL.max, true, 8, 100)).toBe(SKILL.max);
    expect(nextSkill(SKILL.min, false, 0, 3000)).toBe(SKILL.min);
  });

  it("a skill number from another device is bounded, and computer pilots follow their rank", () => {
    expect(cleanSkill(999999)).toBe(SKILL.start); expect(cleanSkill("1500")).toBe(SKILL.start); expect(cleanSkill(1500.4)).toBe(1500);
    expect(parseRow({ session_id: "x", callsign: "ECHO-11", craft: "storm", skill: -5 })?.skill).toBe(SKILL.start);
    expect(skillOf({ ai: true, rank: 3, skill: 2900 })).toBe(1000);
    expect(foeSkill([{ ...flyer(1, 1200), side: 1 }, { ...flyer(2, 1400), side: 1 }, { ...flyer(3, 3000), side: 0 }])).toBe(1300);
    expect(foeSkill(undefined)).toBe(SKILL.start);
  });
});
