import { describe, expect, it } from "vitest";
import { DF, EXPLORE_LANDMARKS, IDLE_INPUT, WARP, asteroidWarning, newDogfight, stepDogfight, type Dogfight } from "@/lib/dogfight";

const random = () => 0.5;
const step = (s: Dogfight, input = IDLE_INPUT) => stepDogfight(s, input, 1 / 60, random);
const explore = () => { const s = newDogfight(random, undefined, [], "explore"); s.rocks = []; return s; };
const rock = (s: Dogfight) => ({ id: 77, pos: { ...s.pos }, r: 20, hp: 99, spin: 0, seed: 0.8 });

describe("crash, asteroid damage and wormhole respawn", () => {
  it("takes four separate asteroid hits to destroy a fresh ship, then returns it after three seconds", () => {
    const s = explore();
    for (let hit = 1; hit <= 3; hit++) {
      s.rocks = [rock(s)]; s.bumpIn = 0; step(s);
      expect(s.phase).toBe("fight"); expect(s.shield + s.hull).toBeCloseTo(200 - hit * DF.rockDamage);
    }
    s.rocks = [rock(s)]; s.bumpIn = 0; step(s);
    expect(s.phase).toBe("down"); expect(s.downedBy).toBe("rock"); expect(s.deaths).toBe(1);
    expect(s.respawn?.total).toBe(3); expect(s.respawn?.left).toBeCloseTo(3);
    for (let i = 0; i < 181; i++) step(s);
    expect(s.phase).toBe("fight"); expect(s.respawn).toBeNull(); expect(s.downedBy).toBeNull();
    expect(s.shield).toBe(s.ship.shield); expect(s.hull).toBe(s.ship.hull); expect(s.pos).toEqual(WARP.start);
    expect(s.events).toContain("respawn");
  });

  it("explodes on a solid station and starts the same three-second return", () => {
    const s = explore(); s.pos = { ...EXPLORE_LANDMARKS.station.at }; step(s);
    expect(s.phase).toBe("down"); expect(s.downedBy).toBe("solid"); expect(s.respawn?.left).toBe(3);
    expect(s.events).toContain("down"); expect(s.events).toContain("crash");
  });

  it("warns about a close asteroid in the forward lane only during fast flight", () => {
    const s = newDogfight(random); s.rocks = [{ id: 4, pos: { x: 0, y: 0, z: -400 }, r: 20, hp: 2, spin: 0, seed: 0.5 }];
    s.speed = DF.maxSpeed * DF.boost; s.boosting = true;
    const warning = asteroidWarning(s);
    expect(warning?.id).toBe(4); expect(warning?.distance).toBeCloseTo(400); expect(warning!.eta).toBeLessThan(DF.rockWarnTime);
    s.boosting = false; s.speed = DF.maxSpeed; expect(asteroidWarning(s)).toBeNull();
    s.speed = DF.maxSpeed * DF.boost; s.rocks[0].pos.x = 500; expect(asteroidWarning(s)).toBeNull();
  });

  it("emits one new warning event when the ahead rock enters the boost lane", () => {
    const s = newDogfight(random); s.waveIn = 9999; s.rocks = [{ id: 9, pos: { x: 0, y: 0, z: -400 }, r: 20, hp: 2, spin: 0, seed: 0.5 }];
    s.throttle = 1; s.speed = DF.maxSpeed * DF.boost; step(s, { ...IDLE_INPUT, boost: true, throttle: 1 });
    expect(s.hazard?.id).toBe(9); expect(s.events).toContain("hazard");
  });
});
