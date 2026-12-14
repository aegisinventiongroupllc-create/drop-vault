import { describe, expect, it } from "vitest";
import { EMPTY_CAREER, FLIGHT_FOES, addCareerFlight, flightXp, killRatio, levelFor, mergeAccount, parseCareer, rankBars, rankName, standing, xpForLevel } from "@/lib/galaxyCareer";
import { stationList, stationScale, stationSize } from "@/lib/galaxyStations";
import { newDogfight, scoreboard } from "@/lib/dogfight";
import { rosterByCountry, type LobbyPilot } from "@/lib/matchLobby";

describe("pilot career", () => {
  it("earns experience for flying, for each jet shot down and for winning", () => {
    expect(flightXp(0, false)).toBe(50);
    expect(flightXp(7, false)).toBe(750);
    expect(flightXp(FLIGHT_FOES, true)).toBe(1500);
    expect(flightXp(40, true)).toBe(1500);
  });
  it("levels up on a rising scale and ranks up every ten levels", () => {
    expect(levelFor(0)).toBe(1);
    expect(levelFor(xpForLevel(2) - 1)).toBe(1);
    expect(levelFor(xpForLevel(2))).toBe(2);
    expect(xpForLevel(3) - xpForLevel(2)).toBeGreaterThan(xpForLevel(2) - xpForLevel(1));
    expect(levelFor(10_000_000)).toBe(50);
    expect([1, 10, 11, 25, 50].map(rankBars)).toEqual([1, 1, 2, 3, 5]);
    expect(rankName(1)).toBe("CADET"); expect(rankName(5)).toBe("ADMIRAL");
    expect(standing(xpForLevel(2) + 150)).toMatchObject({ level: 2, into: 150, need: 600, share: 0.25 });
  });
  it("keeps every flight's kills and deaths, newest first, and counts a lost flight as one death", () => {
    let career = addCareerFlight(EMPTY_CAREER, 5, false, 1);
    career = addCareerFlight(career, 12, true, 2);
    career = addCareerFlight(career, 3, false, 3);
    expect(career).toMatchObject({ flights: 3, wins: 1, kills: 20, deaths: 2, best: 12, streak: 0, xp: 550 + 1500 + 350 });
    expect(career.log.map(flight => [flight.kills, flight.deaths, flight.won])).toEqual([[3, 1, false], [12, 0, true], [5, 1, false]]);
    expect(killRatio(career)).toBe(10);
    expect(parseCareer(JSON.stringify(career))).toEqual(career);
    expect(parseCareer("{bad")).toBeNull();
  });
  it("takes the account's totals only when they are ahead", () => {
    const device = addCareerFlight(EMPTY_CAREER, 5, false, 1);
    expect(mergeAccount(device, { xp: 100, flights: 1, wins: 0, kills: 0, deaths: 1, best: 0 })).toBe(device);
    expect(mergeAccount(device, { xp: 9000, flights: 9, wins: 4, kills: 70, deaths: 5, best: 12 })).toMatchObject({ xp: 9000, kills: 70, deaths: 5, best: 12, log: device.log });
  });
});

describe("country stations", () => {
  it("grow with the country's active members", () => {
    expect(stationSize(0)).toMatchObject({ level: 1, name: "OUTPOST", next: 10, toNext: 10 });
    expect(stationSize(10).name).toBe("PLATFORM");
    expect(stationSize(450)).toMatchObject({ level: 3, name: "STATION", next: 1000, toNext: 550, share: 350 / 900 });
    expect(stationSize(25_000)).toMatchObject({ level: 5, name: "MEGASTATION", next: null });
    expect(stationScale(25_000)).toBeGreaterThan(stationScale(450));
    expect(stationScale(450)).toBeGreaterThan(stationScale(0));
  });
  it("lists the visitor's own country first, even with nobody yet, then the busiest", () => {
    const counts = [{ country: "US", members: 9, creators: 3, fans: 6 }, { country: "JP", members: 40, creators: 1, fans: 39 }];
    expect(stationList(counts, "BR").map(row => [row.country, row.members])).toEqual([["BR", 0], ["JP", 40], ["US", 9]]);
    expect(stationList(counts, "US").map(row => row.country)).toEqual(["US", "JP"]);
  });
});

describe("match scoreboard and roster", () => {
  it("ranks everyone in the round by kills, then fewest deaths", () => {
    const foes = [{ name: "NOVA-01", country: "JP" }, { name: "ECHO-02", country: "US" }];
    const s = newDogfight(() => 0.5, undefined, foes);
    s.kills = 3; s.phase = "down";
    s.board = { "NOVA-01": { pilot: foes[0], kills: 1, deaths: 1 }, "ECHO-02": { pilot: foes[1], kills: 0, deaths: 2 } };
    const rows = scoreboard(s, { name: "ME-07", country: "BR" });
    expect(rows.map(row => [row.pilot.name, row.kills, row.deaths, row.you])).toEqual([["ME-07", 3, 1, true], ["NOVA-01", 1, 1, false], ["ECHO-02", 0, 2, false]]);
  });
  it("groups the lobby by country with the highest rank first", () => {
    const seat = (callsign: string, country: string, rank: number): LobbyPilot => ({ id: callsign, callsign, country, rank, badge: "fan", craft: "aegis", ai: true });
    const groups = rosterByCountry([seat("AAA-01", "US", 2), seat("BBB-02", "JP", 5), seat("CCC-03", "US", 4), seat("DDD-04", "", 5), seat("EEE-05", "JP", 1)]);
    expect(groups.map(group => [group.country, group.pilots.map(pilot => pilot.rank)])).toEqual([["JP", [5, 1]], ["US", [4, 2]], ["", [5]]]);
  });
});

import { BOLT_SPEED, CRAFT } from "@/lib/shipBuild";
import { DF as RULES } from "@/lib/dogfight";
describe("bullet speed", () => {
  it("is the same fast speed for every craft's guns and for computer pilots", () => {
    for (const craft of CRAFT) { expect(craft.primary.speed).toBe(BOLT_SPEED); expect(craft.secondary.speed).toBe(BOLT_SPEED); }
    expect(RULES.boltSpeed).toBe(BOLT_SPEED);
    expect(BOLT_SPEED).toBe(1100);
  });
});
