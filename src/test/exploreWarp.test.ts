import { describe, expect, it } from "vitest";
import { DF, exploreLayout, resizeExplore, IDLE_INPUT, WARP, canLand, chooseWarp, length, newDogfight, stepDogfight, warpGates } from "@/lib/dogfight";
import { gateCountries } from "@/lib/stationVisit";
import { newestFirst, screenState } from "@/lib/spaceFeed";

const seeded = () => { let a = 7; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; };
const explore = () => { const s = newDogfight(seeded(), undefined, [], "explore"); s.rocks = []; return s; };
const run = (s: ReturnType<typeof explore>, seconds: number, random = seeded()) => { for (let t = 0; t < seconds; t += 1 / 60) stepDogfight(s, IDLE_INPUT, 1 / 60, random); };

describe("explore flight and wormholes", () => {
  it("starts far back from the giant feed screen without moving the combat start", () => {
    const s = explore();
    expect(s.pos).toEqual(WARP.start);
    expect(s.pos.z - WARP.screen.z).toBe(11700);
    expect(newDogfight(seeded()).pos).toEqual({ x: 0, y: 0, z: 0 });
  });
  it("is peaceful: no opponents ever arrive and it never ends by itself", () => {
    const s = explore(); run(s, 120);
    expect(s.enemies).toHaveLength(0); expect(s.torpedoes).toHaveLength(0); expect(s.debris).toHaveLength(0);
    expect(s.phase).toBe("fight"); expect(s.hull).toBe(s.ship.hull);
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
    // The screen is straight ahead (the craft faces -z) and the landing pad lies between.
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
    expect(exploreLayout(1000000)).toEqual({ count: 7, radius: 7200 });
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
