import { describe, expect, it } from "vitest";
import { LOBBY, aiPool, buildRoster, parseLobbyRow, revealed, stationsFor, type LobbyPilot } from "@/lib/matchLobby";

const seeded = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const pilot = (id: string, callsign: string): LobbyPilot => ({ id, callsign, badge: "fan", craft: "viper", rank: 2, country: "JP", ai: false });
const me = pilot("me", "NOVA-27");

describe("match lobby roster", () => {
  it("a solo tester never waits: computer pilots fill every open seat for a 4v4", () => {
    const roster = buildRoster(me, [], aiPool(seeded()));
    expect(roster.all).toHaveLength(8);
    expect(roster.alpha).toHaveLength(4); expect(roster.bravo).toHaveLength(4);
    expect(roster.alpha[0]).toMatchObject(me);
    expect(roster.all.slice(1).every(seat => seat.ai && seat.badge === "fan")).toBe(true);
    expect(new Set(roster.all.map(seat => seat.callsign)).size).toBe(8);
  });

  it("real pilots are seated before computer pilots, once each, and never past eight", () => {
    const real = [pilot("a", "ECHO-11"), pilot("a", "ECHO-11"), pilot("me", "NOVA-27"), pilot("b", "LYNX-40")];
    const roster = buildRoster(me, real, aiPool(seeded()));
    expect(roster.all.slice(0, 3).map(seat => seat.id)).toEqual(["me", "a", "b"]);
    expect(roster.all.filter(seat => !seat.ai)).toHaveLength(3);
    const crowd = Array.from({ length: 20 }, (_, i) => pilot(`p${i}`, `TITAN-${String(10 + i)}`));
    expect(buildRoster(me, crowd, aiPool(seeded())).all).toHaveLength(LOBBY.size);
  });

  it("the roster fills across the search and is complete when it ends", () => {
    expect(revealed(0)).toBe(1);
    expect(revealed(LOBBY.fillMs / 2)).toBeGreaterThan(2);
    expect(revealed(LOBBY.fillMs)).toBe(8);
    expect(revealed(LOBBY.fillMs * 3)).toBe(8);
  });

  it("drops malformed pilots sent by the game backend", () => {
    expect(parseLobbyRow({ session_id: "x", callsign: "<b>hi</b>", craft: "viper" })).toBeNull();
    expect(parseLobbyRow({ session_id: "x", callsign: "ECHO-11", craft: "tie-fighter" })).toBeNull();
    expect(parseLobbyRow({ session_id: "x", callsign: "ECHO-11", craft: "storm", pilot_rank: 99, badge: "admin", country: "zz" })).toMatchObject({ rank: 1, badge: "fan", country: "", ai: false });
  });

  it("a pilot's own country station is offered first, beside the standing stations and Global Orbit", () => {
    expect(stationsFor("SE")).toEqual(["SE", "US", "JP", "GB", "GLOBAL"]);
    expect(stationsFor("US")).toEqual(["US", "JP", "GB", "GLOBAL"]);
    expect(stationsFor(undefined)).toEqual(["US", "JP", "GB", "GLOBAL"]);
  });
});
