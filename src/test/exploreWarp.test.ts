import { describe, expect, it } from "vitest";
import { DF, exploreLayout, resizeExplore, IDLE_INPUT, WARP, SUPPLY, LANDMARKS, EXPLORE_LANDMARKS, canDock, canLand, chooseWarp, length, newDogfight, stepDogfight, warpGates } from "@/lib/dogfight";
import { gateCountries } from "@/lib/stationVisit";
import { newestFirst, screenState } from "@/lib/spaceFeed";

const seeded = () => { let a = 7; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; };
const explore = () => { const s = newDogfight(seeded(), undefined, [], "explore"); s.rocks = []; return s; };
const run = (s: ReturnType<typeof explore>, seconds: number, random = seeded()) => { for (let t = 0; t < seconds; t += 1 / 60) stepDogfight(s, IDLE_INPUT, 1 / 60, random); };

describe("explore flight and wormholes", () => {
  it("starts far back from the giant feed screen without moving the combat start", () => {
    const s = explore();
    expect(s.pos).toEqual(WARP.start);
    expect(s.pos.z - WARP.screen.z).toBe(16300);
    expect(newDogfight(seeded()).pos).toEqual({ x: 0, y: 0, z: 0 });
  });
  it("puts the landing pad in front of the giant feed board, so flying to the board reaches the pad", () => {
    expect(WARP.pad.at.x).toBe(WARP.screen.x);
    expect(WARP.pad.at.z).toBeGreaterThan(WARP.screen.z + WARP.wall.gap); expect(WARP.pad.at.z - WARP.screen.z).toBeLessThan(3000);
    expect(Math.abs(WARP.pad.at.y - WARP.screen.y)).toBeLessThan(WARP.wall.high);
  });
  it("holds a craft off the feed board's face instead of letting it fly through, even at boost speed", () => {
    const s = explore(); s.pos = { x: WARP.screen.x + 900, y: WARP.screen.y, z: WARP.screen.z + 700 };
    for (let t = 0; t < 4; t += 1 / 60) stepDogfight(s, { ...IDLE_INPUT, throttle: 1, boost: true }, 1 / 60, seeded());
    expect(s.pos.z).toBeGreaterThanOrEqual(WARP.screen.z + WARP.wall.gap);
    // Beside the board there is nothing in the way.
    const past = explore(); past.pos = { x: WARP.screen.x + WARP.wall.wide + 800, y: WARP.screen.y, z: WARP.screen.z + 700 };
    for (let t = 0; t < 4; t += 1 / 60) stepDogfight(past, { ...IDLE_INPUT, throttle: 1, boost: true }, 1 / 60, seeded());
    expect(past.pos.z).toBeLessThan(WARP.screen.z);
  });
  it("keeps a craft out of a parts ship's hull and above the landing deck, while landing on both stays in reach", () => {
    const s = explore(), ship = SUPPLY.ships[0]; s.pos = { x: ship.x, y: ship.y, z: ship.z + 900 };
    for (let t = 0; t < 6; t += 1 / 60) stepDogfight(s, { ...IDLE_INPUT, throttle: 1 }, 1 / 60, seeded());
    const gap = Math.hypot(s.pos.x - ship.x, s.pos.y - ship.y, s.pos.z - ship.z);
    expect(gap).toBeGreaterThanOrEqual(SUPPLY.hull - 1); expect(gap).toBeLessThan(SUPPLY.r);
    // Diving straight down onto the pad: the craft comes to rest on the deck, inside the landing reach.
    const down = explore(); down.pos = { x: WARP.pad.at.x, y: WARP.pad.at.y + 500, z: WARP.pad.at.z }; down.quat = { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 };
    for (let t = 0; t < 6; t += 1 / 60) stepDogfight(down, { ...IDLE_INPUT, throttle: 1 }, 1 / 60, seeded());
    expect(down.pos.y).toBeGreaterThan(WARP.pad.at.y - 30); expect(canLand(down)).toBe(true);
  });
  it("is peaceful: no opponents ever arrive and it never ends by itself", () => {
    const s = explore(); run(s, 120);
    expect(s.enemies).toHaveLength(0); expect(s.torpedoes).toHaveLength(0); expect(s.debris).toHaveLength(0);
    expect(s.phase).toBe("fight"); expect(s.hull).toBe(s.ship.hull);
  });

  it("spreads destinations across the sector instead of clustering them at arrival", () => {
    const spots = [...warpGates(), ...SUPPLY.ships, WARP.screen, WARP.pad.at, ...Object.values(EXPLORE_LANDMARKS).map(mark => mark.at)];
    for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) {
      expect(Math.hypot(spots[i].x - spots[j].x, spots[i].y - spots[j].y, spots[i].z - spots[j].z)).toBeGreaterThan(3000);
    }
    expect(WARP.ring).toBeGreaterThan(DF.maxSpeed * 15);
  });

  it("docks at the moved Explore station, without moving combat docking", () => {
    const s = explore(); s.pos = { ...EXPLORE_LANDMARKS.station.at };
    expect(canDock(s)).toBe(true);
    s.pos = { ...LANDMARKS.station.at }; expect(canDock(s)).toBe(false);
    const fight = newDogfight(seeded()); fight.pos = { ...LANDMARKS.station.at };
    expect(canDock(fight)).toBe(true);
    fight.pos = { ...EXPLORE_LANDMARKS.station.at }; expect(canDock(fight)).toBe(false);
  });

  it("keeps asteroids drifting and tumbling while STOP holds the craft in place", () => {
    const s = newDogfight(seeded(), undefined, [], "explore");
    s.speed = 0; s.slide = 0;
    s.rocks = [{ id: 1, pos: { ...s.pos, x: s.pos.x + 10 }, r: 14, hp: 3, spin: 0.2, seed: 0.25 }];
    const ship = { ...s.pos }, rock = { ...s.rocks[0].pos }, startTime = s.t;
    for (let i = 0; i < 120; i++) stepDogfight(s, { ...IDLE_INPUT, brake: true }, 1 / 60, seeded());
    expect(s.speed).toBe(0); expect(s.pos).toEqual(ship);
    expect(length({ x: s.rocks[0].pos.x - rock.x, y: s.rocks[0].pos.y - rock.y, z: s.rocks[0].pos.z - rock.z })).toBeGreaterThan(30);
    expect((s.t - startTime) * s.rocks[0].spin).toBeGreaterThan(0.3);
    expect(s.hull).toBe(s.ship.hull);
  });

  it("puts the wormholes on the outer edge, and battles have none", () => {
    const gates = warpGates();
    expect(gates).toHaveLength(WARP.gates + 1);
    for (const gate of gates) expect(Math.hypot(gate.x, gate.z)).toBeCloseTo(WARP.ring);
    expect(explore().gates).toHaveLength(3);
    expect(newDogfight(seeded(), undefined, [], "tdm").gates).toHaveLength(0);
  });

  it("glows brighter as the craft closes in on a wormhole", () => {
    const s = explore(), gate = s.gates[2];
    s.pos = { x: gate.x, y: gate.y, z: gate.z + WARP.glow + 400 }; s.speed = 0; s.throttle = 0; run(s, 0.05);
    expect(s.gateNear).toBe(0);
    s.pos = { x: gate.x, y: gate.y, z: gate.z + WARP.r + 200 }; run(s, 0.02);
    expect(s.gateAt).toBe(2); expect(s.gateNear).toBeGreaterThan(0.8); expect(s.warp).toBeNull();
  });

  it("flying in starts a light-speed jump that pops out facing the feed screen in the next sector", () => {
    const s = explore(), gate = s.gates[1], events: string[] = [];
    s.pos = { x: gate.x, y: gate.y, z: gate.z + 10 };
    stepDogfight(s, IDLE_INPUT, 1 / 60, seeded()); events.push(...s.events); s.events.length = 0;
    expect(events).toContain("warpPick"); expect(s.choosing).toBe(true);
    chooseWarp(s, true); expect(s.warp?.gate).toBe(1);
    // The craft is out of the pilot's hands for the whole jump.
    const held = { ...s.pos }; run(s, WARP.time - 0.5);
    expect(s.warp).not.toBeNull(); expect(s.pos).toEqual(held);
    run(s, 0.6); events.push(...s.events);
    expect(events).toContain("warpOut"); expect(s.warp).toBeNull(); expect(s.arrived).toBe(1);
    expect(length({ x: s.pos.x - WARP.start.x, y: s.pos.y - WARP.start.y, z: s.pos.z - WARP.start.z })).toBeLessThan(DF.maxSpeed);
    expect(s.quat.w).toBeCloseTo(1, 1);
    // The screen is ahead to port (the craft faces -z), with the landing pad nearer on that side.
    expect(WARP.screen.z).toBeLessThan(WARP.pad.at.z); expect(WARP.pad.at.z).toBeLessThan(0);
  });

  it("the pick-any-country wormhole holds the craft until the pilot chooses, and backing out sets it down clear of the mouth", () => {
    const s = explore(), gate = s.gates[2];
    s.pos = { x: gate.x, y: gate.y, z: gate.z + 10 };
    stepDogfight(s, IDLE_INPUT, 1 / 60, seeded());
    expect(s.choosing).toBe(true); expect(s.warp).toBeNull(); expect(s.events).toContain("warpPick");
    const held = { ...s.pos }; run(s, 3); expect(s.pos).toEqual(held);
    chooseWarp(s, false);
    expect(s.choosing).toBe(false); expect(length({ x: s.pos.x - gate.x, y: s.pos.y - gate.y, z: s.pos.z - gate.z })).toBeGreaterThan(WARP.r);
    run(s, 2); expect(s.warp).toBeNull(); expect(s.choosing).toBe(false);
    // Choosing a country starts the same jump as any other wormhole.
    s.pos = { x: gate.x, y: gate.y, z: gate.z + 10 }; stepDogfight(s, IDLE_INPUT, 1 / 60, seeded());
    chooseWarp(s, true); expect(s.warp?.gate).toBe(2);
    run(s, WARP.time + 0.1); expect(s.arrived).toBe(2);
  });

  it("every wormhole opens the same country picker, never jumps to a favoured country", () => {
    for (let i = 0; i < 3; i++) {
      const s = explore(), gate = s.gates[i]; s.pos = { ...gate };
      stepDogfight(s, IDLE_INPUT, 1 / 60, seeded());
      expect(s.choosing).toBe(true); expect(s.selectedGate).toBe(i); expect(s.warp).toBeNull();
      chooseWarp(s, true); expect(s.warp?.gate).toBe(i);
    }
  });

  it("grows with the active audience and stays bounded even for enormous or invalid counts", () => {
    expect(exploreLayout(1)).toEqual({ count: 3, radius: WARP.ring });
    expect(exploreLayout(50).count).toBe(6);
    expect(exploreLayout(50).radius).toBeGreaterThan(exploreLayout(5).radius);
    expect(exploreLayout(1000000)).toEqual({ count: 7, radius: WARP.ring + 3600 });
    expect(exploreLayout(NaN)).toEqual(exploreLayout(1));
    expect(exploreLayout(-3)).toEqual(exploreLayout(1));
  });

  it("expands and contracts gradually without moving the pilot, screen or landing pad", () => {
    const s = explore(); s.pos = { x: 0, y: 0, z: 0 };
    const position = { ...s.pos }; s.explorers = 50;
    resizeExplore(s, 1); expect(s.gates).toHaveLength(6);
    const grown = Math.hypot(s.gates[0].x, s.gates[0].z);
    expect(grown).toBeCloseTo(WARP.ring + 40); expect(s.pos).toEqual(position);
    s.explorers = 1; resizeExplore(s, 0.5);
    expect(s.gates).toHaveLength(3); expect(Math.hypot(s.gates[0].x, s.gates[0].z)).toBeCloseTo(grown - 20);
    s.pos = { ...WARP.pad.at }; expect(canLand(s)).toBe(true);
  });

  it("never moves wormholes near the pilot or during a jump or destination choice", () => {
    const s = explore(); s.explorers = 100;
    s.pos = { ...s.gates[0] }; const gates = s.gates.map(g => ({ ...g }));
    resizeExplore(s, 10); expect(s.gates).toEqual(gates);
    s.pos = { x: 0, y: 0, z: 0 }; s.choosing = true;
    resizeExplore(s, 10); expect(s.gates).toEqual(gates);
    s.choosing = false; s.warp = { gate: 0, t: 1 };
    resizeExplore(s, 10); expect(s.gates).toEqual(gates);
  });

  it("offers landing only over the pad, only in explore flight", () => {
    const s = explore();
    expect(canLand(s)).toBe(false);
    s.pos = { ...WARP.pad.at }; expect(canLand(s)).toBe(true);
    const fight = newDogfight(seeded(), undefined, [], "tdm"); fight.pos = { ...WARP.pad.at };
    expect(canLand(fight)).toBe(false);
  });

  it("names wormhole countries with the pilot's own first, never the sector they are in or a blocked country", () => {
    const gates = gateCountries("CA", "BR", WARP.gates);
    expect(gates[0]).toBe("BR"); expect(gates).not.toContain("CA"); expect(gates).toHaveLength(WARP.gates);
    expect(new Set(gates).size).toBe(gates.length);
    expect(gateCountries("US", "IR", WARP.gates)).not.toContain("IR");
  });

  it("shows the feed on the screen only to a member with picks; a visitor or empty picks never sees posts", () => {
    expect(screenState(null, 6)).toBe("guest");
    expect(screenState([], 6)).toBe("guest");
    expect(screenState(["women"], 0)).toBe("empty");
    expect(screenState(["women"], 3)).toBe("ok");
  });
});

describe("the giant feed screen", () => {
  it("shows the newest posts first and never more than it has room for", () => {
    const rows = [{ id: "old", created_at: "2026-10-01T00:00:00Z" }, { id: "new", created_at: "2026-12-23T19:00:00Z" }, { id: "mid", created_at: "2026-12-01T00:00:00Z" }];
    expect(newestFirst(rows).map(row => row.id)).toEqual(["new", "mid", "old"]);
    expect(newestFirst(rows, 2).map(row => row.id)).toEqual(["new", "mid"]);
    expect(rows[0].id).toBe("old");
  });
});
