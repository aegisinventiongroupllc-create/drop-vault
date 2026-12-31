import { describe, expect, it } from "vitest";
import { IDLE_INPUT, SURGE, WARP, length, newDogfight, stepDogfight, type Dogfight } from "@/lib/dogfight";
import { GUIDE_EDGE, LIFE, exploreGuides, guideMark, lanePoint, stepLife } from "@/lib/exploreLife";

const seeded = () => { let n = 7; return () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; };
const explore = () => { const s = newDogfight(seeded(), undefined, [], "explore"); s.rocks = []; stepLife(s, 0); return s; };
const fly = (s: Dogfight, seconds: number, input = IDLE_INPUT) => { const random = seeded(); for (let i = 0; i < seconds * 60; i++) { stepDogfight(s, input, 1 / 60, random); stepLife(s, 1 / 60, random); } };
const gap = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => length({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

describe("a living explore sector", () => {
  it("keeps 8 to 10 shuttles moving along their lanes", () => {
    const s = explore(), life = s.life!;
    expect(life.drones.length).toBeGreaterThanOrEqual(8); expect(life.drones.length).toBeLessThanOrEqual(10);
    const before = life.drones.map(drone => ({ ...drone.pos }));
    fly(s, 2);
    life.drones.forEach((drone, i) => {
      expect(gap(drone.pos, before[i])).toBeGreaterThan(100);
      expect(gap(drone.pos, lanePoint(life.lanes[drone.lane], drone.u))).toBeLessThan(1e-6);
    });
  });

  it("has 4 to 6 speed gates, and flying through one pushes the craft on for a moment", () => {
    const s = explore(), ring = s.life!.rings[0];
    expect(s.life!.rings.length).toBeGreaterThanOrEqual(4); expect(s.life!.rings.length).toBeLessThanOrEqual(6);
    const plain = explore(); fly(plain, 3);
    // Set the craft down just short of the ring, flying along its axis.
    s.pos = { x: ring.at.x - ring.axis.x * 60, y: ring.at.y - ring.axis.y * 60, z: ring.at.z - ring.axis.z * 60 }; s.life!.prev = { ...s.pos };
    s.pos = { x: ring.at.x + ring.axis.x * 20, y: ring.at.y + ring.axis.y * 20, z: ring.at.z + ring.axis.z * 20 };
    stepLife(s, 1 / 60, seeded());
    expect(s.events).toContain("gate"); expect(s.surge).toBe(SURGE.time); expect(ring.flash).toBe(1); expect(s.life!.flown).toBe(1);
    s.events.length = 0; fly(s, 2);
    expect(s.speed).toBeGreaterThan(plain.speed * 1.5);
    // The push ends by itself.
    fly(s, SURGE.time + 3); expect(s.surge).toBe(0); expect(s.speed).toBeLessThan(plain.speed * 1.2);
  });

  it("bursts a crystal under the pilot's own shots and brings it back later", () => {
    const s = explore(), crystal = s.life!.props.find(prop => prop.kind === "crystal")!;
    const shoot = () => { s.bolts.push({ pos: { ...crystal.pos }, vel: { x: 0, y: 0, z: -1100 }, life: 0.5, mine: true }); stepLife(s, 1 / 60, seeded()); };
    shoot(); expect(crystal.back).toBe(0); expect(s.events).toContain("hit");
    shoot(); expect(crystal.back).toBe(LIFE.respawn); expect(s.events).toContain("shatter"); expect(s.life!.broken).toBe(1);
    expect(s.sparks.length).toBeGreaterThan(20);
    // A burst crystal is not there to be hit again, and someone else's shot never counts.
    s.events.length = 0; shoot(); expect(s.events).not.toContain("shatter");
    fly(s, LIFE.respawn + 1); expect(crystal.back).toBe(0);
    s.bolts = [{ pos: { ...crystal.pos }, vel: { x: 0, y: 0, z: -300 }, life: 0.5, mine: false }]; s.events.length = 0; stepLife(s, 1 / 60, seeded());
    expect(s.events).toEqual([]);
  });

  it("lets target drones be shot down in one hit", () => {
    const s = explore(), target = s.life!.props.find(prop => prop.kind === "target")!;
    stepLife(s, 1 / 60, seeded());
    s.bolts.push({ pos: { ...target.pos }, vel: { x: 0, y: 0, z: -1100 }, life: 0.5, mine: true }); stepLife(s, 0, seeded());
    expect(s.events).toContain("shatter"); expect(target.back).toBe(LIFE.respawn);
  });

  it("pings once when the craft comes close to a structure", () => {
    const s = explore();
    stepLife(s, 1 / 60); expect(s.events).not.toContain("ping");
    s.pos = { x: WARP.pad.at.x + 600, y: WARP.pad.at.y, z: WARP.pad.at.z }; s.life!.prev = { ...s.pos };
    stepLife(s, 1 / 60); expect(s.events.filter(event => event === "ping")).toHaveLength(1); expect(s.life!.ping).toBe(0); expect(s.life!.pingAt).toEqual(WARP.pad.at);
    s.events.length = 0; stepLife(s, 1 / 60); stepLife(s, 1 / 60);
    expect(s.events).not.toContain("ping"); expect(s.life!.ping).toBeGreaterThan(0);
  });

  it("always points the way to a wormhole, the landing pad and the station", () => {
    const s = explore();
    expect(exploreGuides(s).map(guide => guide.kind)).toEqual(["gate", "pad", "station"]);
    const ahead = guideMark(s, { x: s.pos.x, y: s.pos.y, z: s.pos.z - 500 }, 0.55);
    expect(ahead).toMatchObject({ off: false, dist: 500 }); expect(Math.abs(ahead.x)).toBeLessThan(1e-9); expect(Math.abs(ahead.y)).toBeLessThan(1e-9);
    const right = guideMark(s, { x: s.pos.x + 500, y: s.pos.y, z: s.pos.z }, 0.55);
    expect(right.off).toBe(true); expect(right.x).toBeCloseTo(GUIDE_EDGE); expect(right.turn).toBeCloseTo(Math.PI / 2);
    const behind = guideMark(s, { x: s.pos.x - 10, y: s.pos.y, z: s.pos.z + 500 }, 0.55);
    expect(behind.off).toBe(true); expect(behind.x).toBeCloseTo(-GUIDE_EDGE); expect(behind.turn).toBeCloseTo(-Math.PI / 2);
  });

  it("stands still while docked and leaves combat untouched", () => {
    const s = explore(), drone = { ...s.life!.drones[0].pos };
    s.docked = true; stepLife(s, 1); expect(s.life!.drones[0].pos).toEqual(drone);
    const fight = newDogfight(seeded()); stepDogfight(fight, IDLE_INPUT, 1 / 60, seeded()); stepLife(fight, 1 / 60);
    expect(fight.life).toBeNull(); expect(fight.surge).toBe(0);
  });
});
