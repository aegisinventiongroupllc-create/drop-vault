import { describe, expect, it } from "vitest";
import { DF, IDLE_INPUT, damageEnemy, newDogfight, stepDogfight, v3, type Enemy } from "@/lib/dogfight";
import { CRAFT } from "@/lib/shipBuild";

const target = (): Enemy => ({ id: 901, pilot: { name: "TEST", country: "US" }, pos: v3(0, 0, -30), dir: v3(0, 0, -1), speed: 0, hp: 100, shield: 100, sinceHit: 99, mode: "break", modeT: 999, breakDir: v3(0, 0, -1), phase: 0, fireIn: 999, bank: 0 });
const shot = (x: number) => {
  const s = newDogfight(() => 0.5); s.rocks = []; s.waveIn = 999; s.torpIn = 999; s.enemies = [target()];
  s.bolts.push({ pos: v3(x, 0, -10), vel: v3(0, 0, -1100), life: 1, mine: true, dmg: 12 });
  stepDogfight(s, IDLE_INPUT, 0.05, () => 0.5); return s;
};
describe("measured combat", () => {
  it("spawns opponents with the same 100 hull and 100 shield as the pilot", () => {
    const s = newDogfight(() => 0.5); s.waveIn = 0; stepDogfight(s, IDLE_INPUT, 0.05, () => 0.5);
    expect(s.enemies.length).toBeGreaterThan(0);
    for (const e of s.enemies) { expect(e.hp).toBe(s.hull); expect(e.shield).toBe(s.shield); }
  });
  it("drains shield first and carries excess damage into hull", () => {
    const e = target(); damageEnemy(e, 12); expect(e.shield).toBe(88); expect(e.hp).toBe(100);
    damageEnemy(e, 100); expect(e.shield).toBe(0); expect(e.hp).toBe(88);
  });
  it("does not damage or count a kill for a projectile that misses", () => {
    const s = shot(30); expect(s.enemies[0].shield).toBe(100); expect(s.enemies[0].hp).toBe(100); expect(s.kills).toBe(0);
  });
  it("counts an actual crossing projectile as one shield hit, not a takedown", () => {
    const s = shot(0); expect(s.enemies[0].shield).toBe(88); expect(s.enemies[0].hp).toBe(100); expect(s.kills).toBe(0);
  });
  it("requires four 50-damage torpedoes to exhaust full defenses without recharge", () => {
    const e = target(); for (let i = 0; i < 3; i++) damageEnemy(e, 50);
    expect(e.hp).toBe(50); damageEnemy(e, 50); expect(e.hp).toBe(0);
    for (const craft of CRAFT) expect(craft.heavy.damage).toBe(50);
  });
  it("recharges enemy shields after five seconds but never heals hull in flight", () => {
    const s = newDogfight(() => 0.5); s.rocks = []; s.waveIn = 999; s.torpIn = 999;
    const e = target(); e.hp = 50; e.shield = 20; e.sinceHit = 4.8; s.enemies = [e];
    stepDogfight(s, IDLE_INPUT, 0.05, () => 0.5); expect(e.shield).toBe(20);
    e.sinceHit = 5; stepDogfight(s, IDLE_INPUT, 0.05, () => 0.5);
    expect(e.shield).toBeCloseTo(20 + DF.regen * 0.05); expect(e.hp).toBe(50);
  });
});