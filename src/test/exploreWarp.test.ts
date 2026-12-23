import { describe, expect, it } from "vitest";
import { ANY_GATE, DF, IDLE_INPUT, WARP, canLand, chooseWarp, length, newDogfight, stepDogfight, warpGates } from "@/lib/dogfight";
import { gateCountries } from "@/lib/stationVisit";
import { screenState } from "@/lib/spaceFeed";

const seeded = () => { let a = 7; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; };
const explore = () => { const s = newDogfight(seeded(), undefined, [], "explore"); s.rocks = []; return s; };
const run = (s: ReturnType<typeof explore>, seconds: number, random = seeded()) => { for (let t = 0; t < seconds; t += 1 / 60) stepDogfight(s, IDLE_INPUT, 1 / 60, random); };

describe("explore flight and wormholes", () => {
  it("is peaceful: no opponents ever arrive and it never ends by itself", () => {
    const s = explore(); run(s, 120);
    expect(s.enemies).toHaveLength(0); expect(s.torpedoes).toHaveLength(0); expect(s.debris).toHaveLength(0);
    expect(s.phase).toBe("fight"); expect(s.hull).toBe(s.ship.hull);
  });

  it("puts the wormholes on the outer edge, and battles have none", () => {
    const gates = warpGates();
    expect(gates).toHaveLength(WARP.gates + 1);
    for (const gate of gates) expect(Math.hypot(gate.x, gate.z)).toBeCloseTo(WARP.ring);
    expect(explore().gates).toHaveLength(WARP.gates + 1);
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
    const s = explore(), gate = s.gates[4], events: string[] = [];
    s.pos = { x: gate.x, y: gate.y, z: gate.z + 10 };
    stepDogfight(s, IDLE_INPUT, 1 / 60, seeded()); events.push(...s.events); s.events.length = 0;
    expect(events).toContain("warpIn"); expect(s.warp?.gate).toBe(4);
    // The craft is out of the pilot's hands for the whole jump.
    const held = { ...s.pos }; run(s, WARP.time - 0.5);
    expect(s.warp).not.toBeNull(); expect(s.pos).toEqual(held);
    run(s, 0.6); events.push(...s.events);
    expect(events).toContain("warpOut"); expect(s.warp).toBeNull(); expect(s.arrived).toBe(4);
    expect(length(s.pos)).toBeLessThan(DF.maxSpeed);
    expect(s.quat.w).toBeCloseTo(1, 1);
    // The screen is straight ahead (the craft faces -z) and the landing pad lies between.
    expect(WARP.screen.z).toBeLessThan(WARP.pad.at.z); expect(WARP.pad.at.z).toBeLessThan(0);
  });

  it("the pick-any-country wormhole holds the craft until the pilot chooses, and backing out sets it down clear of the mouth", () => {
    const s = explore(), gate = s.gates[ANY_GATE];
    s.pos = { x: gate.x, y: gate.y, z: gate.z + 10 };
    stepDogfight(s, IDLE_INPUT, 1 / 60, seeded());
    expect(s.choosing).toBe(true); expect(s.warp).toBeNull(); expect(s.events).toContain("warpPick");
    const held = { ...s.pos }; run(s, 3); expect(s.pos).toEqual(held);
    chooseWarp(s, false);
    expect(s.choosing).toBe(false); expect(length({ x: s.pos.x - gate.x, y: s.pos.y - gate.y, z: s.pos.z - gate.z })).toBeGreaterThan(WARP.r);
    run(s, 2); expect(s.warp).toBeNull(); expect(s.choosing).toBe(false);
    // Choosing a country starts the same jump as any other wormhole.
    s.pos = { x: gate.x, y: gate.y, z: gate.z + 10 }; stepDogfight(s, IDLE_INPUT, 1 / 60, seeded());
    chooseWarp(s, true); expect(s.warp?.gate).toBe(ANY_GATE);
    run(s, WARP.time + 0.1); expect(s.arrived).toBe(ANY_GATE);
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
