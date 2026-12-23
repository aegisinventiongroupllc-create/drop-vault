import { describe, expect, it } from "vitest";
import { DF, GAME, HALOS, IDLE_INPUT, length, newDogfight, stepDogfight, teamsLeft, type Dogfight, type GameMode, type Pilot } from "@/lib/dogfight";
import { LOBBY, MODES, aiPool, buildRoster, seatsFor, type LobbyPilot } from "@/lib/matchLobby";
import { GALAXY_COPY } from "@/lib/galaxyFlight";

function seeded(seed = 7) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const STEP = 1 / 60;
const pilots = (count: number, tag: string): Pilot[] => Array.from({ length: count }, (_, i) => ({ name: `${tag}-${String(10 + i)}`, country: "US" }));
/** A round of one game with no asteroids and no jets on the way, so only the game's own goal is exercised. */
function round(mode: GameMode, foes: Pilot[] = [], team: Pilot[] = []): Dogfight { const s = newDogfight(seeded(), undefined, foes, mode, team); s.rocks = []; s.waveIn = 9999; return s; }
const step = (s: Dogfight, random = seeded(3)) => stepDogfight(s, IDLE_INPUT, STEP, random);
const gap = (s: Dogfight) => length({ x: s.goal!.x - s.pos.x, y: s.goal!.y - s.pos.y, z: s.goal!.z - s.pos.z });

describe("the four games", () => {
  it("Team Dogfight is unchanged: no beacon, no zone, three waves to clear", () => {
    const s = newDogfight(seeded()); expect(s.mode).toBe("tdm"); expect(s.goal).toBeNull(); expect(DF.waves).toBe(3);
  });

  it("Capture the Beacon: pick the beacon up, carry it into a hub, and the third delivery wins", () => {
    const s = round("ctf"), random = seeded(3);
    expect(gap(s)).toBeCloseTo(GAME.beaconFar, 0);
    // A hub visit with nothing on board scores nothing.
    s.pos = { ...HALOS[0] }; step(s, random); expect(s.score).toBe(0); expect(s.phase).toBe("fight");
    for (let delivery = 1; delivery <= GAME.beacons; delivery++) {
      s.pos = { ...s.goal! }; step(s, random); expect(s.carrying).toBe(true); expect(s.goal).toBeNull();
      s.pos = { ...HALOS[delivery % HALOS.length] }; step(s, random); step(s, random);
      expect(s.score).toBe(delivery); expect(s.carrying).toBe(false);
    }
    expect(GAME.beacons).toBe(3); expect(s.phase).toBe("won");
  });

  it("Orbital Hardpoint: only time inside the zone counts, the zone moves, and 45 seconds held wins", () => {
    const s = round("hardpoint"), random = seeded(3);
    for (let i = 0; i < 5 * 60; i++) step(s, random);
    expect(s.held).toBe(0);
    const first = { ...s.goal! };
    for (let i = 0; i < 16 * 60; i++) { s.pos = { ...s.goal! }; step(s, random); }
    expect(s.held).toBeGreaterThan(15); expect(s.phase).toBe("fight"); expect(s.goal).not.toEqual(first);
    for (let i = 0; i < 30 * 60 && s.phase === "fight"; i++) { s.pos = { ...s.goal! }; step(s, random); }
    expect(GAME.zoneHold).toBe(45); expect(s.held).toBe(45); expect(s.phase).toBe("won");
  });

  it("Creators vs Fans: ten a side, nobody comes back, and the last opposing pilot out wins it", () => {
    const s = newDogfight(seeded(), undefined, pilots(10, "FOE"), "cvf", pilots(9, "MATE")), random = seeded(3);
    s.rocks = []; s.perk = "armor"; s.perkT = 1e9;
    expect(teamsLeft(s)).toEqual({ mine: 10, theirs: 10 });
    for (let i = 0; i < 3 * 60; i++) step(s, random);
    expect(s.enemies).toHaveLength(GAME.sky); expect(teamsLeft(s).theirs).toBe(10);
    const flown = new Set<string>();
    for (let i = 0; i < 400 * 60 && s.phase === "fight"; i++) {
      for (const enemy of s.enemies) flown.add(enemy.pilot.name);
      if (i % 240 === 0) s.enemies = [];
      step(s, random);
    }
    expect(s.phase).toBe("won"); expect(s.spawned).toBeLessThanOrEqual(10); expect(flown.size).toBe(s.spawned);
    expect(teamsLeft(s).theirs).toBe(0);
    // Every opposing pilot either met the fighter or was knocked out by a wingman, once.
    const out = Object.values(s.board).filter(line => line.pilot.name.startsWith("FOE")).reduce((sum, line) => sum + line.deaths, 0);
    expect(out + s.spawned).toBe(10);
  });

  it("Creators vs Fans: being shot down ends the pilot's round, there is no second life", () => {
    const s = round("cvf", pilots(10, "FOE"), pilots(9, "MATE"));
    s.hull = 0.01; s.shield = 0; s.bumpIn = 0; s.rocks = [{ id: 1, pos: { ...s.pos }, r: 20, hp: 9, spin: 0, seed: 0.9 }];
    step(s); expect(s.phase).toBe("down"); expect(teamsLeft(s).mine).toBe(9);
  });
});

describe("match lobby for the four games", () => {
  const me: LobbyPilot = { id: "me", callsign: "NOVA-27", badge: "fan", craft: "viper", rank: 2, country: "JP", ai: false };
  it("waits one minute after a match is found", () => { expect(LOBBY.countdown).toBe(60); });

  it("every game explains how to win", () => {
    expect(MODES.map(mode => mode.id)).toEqual(["tdm", "ctf", "hardpoint", "cvf"]);
    for (const mode of MODES) expect(GALAXY_COPY[mode.help].length).toBeGreaterThan(20);
  });

  it("Creators vs Fans seats ten a side, real creators opposite a fan, and no computer pilot wears a creator badge", () => {
    expect(seatsFor("cvf")).toBe(20); expect(seatsFor("tdm")).toBe(8);
    const creator: LobbyPilot = { ...me, id: "c", callsign: "ECHO-11", badge: "creator", country: "BR" }, fan: LobbyPilot = { ...me, id: "f", callsign: "LYNX-40", country: "SE" };
    const roster = buildRoster(me, [creator, fan], aiPool(seeded(), 19, "cvf"), "cvf");
    expect(roster.all).toHaveLength(20); expect(roster.alpha).toHaveLength(10); expect(roster.bravo).toHaveLength(10);
    expect(roster.alpha.map(seat => seat.id)).toContain("f"); expect(roster.bravo.map(seat => seat.id)).toContain("c");
    expect(roster.alpha.every(seat => seat.side === 0) && roster.bravo.every(seat => seat.side === 1)).toBe(true);
    expect(roster.all.filter(seat => seat.ai).every(seat => seat.badge === "fan")).toBe(true);
    expect(new Set(roster.all.map(seat => seat.callsign)).size).toBe(20);
  });

  it("Creators vs Fans 10v10 seeds 5 USA and 5 Canada computer pilots so same-country jets can link", () => {
    const pool = aiPool(seeded(), 19, "cvf");
    const firstTen = pool.slice(0, 10);
    expect(firstTen.filter(p => p.country === "US")).toHaveLength(5);
    expect(firstTen.filter(p => p.country === "CA")).toHaveLength(5);
    expect(firstTen.every(p => p.ai && p.badge === "fan")).toBe(true);
  });
});
