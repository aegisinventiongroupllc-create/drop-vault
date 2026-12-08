import { describe, expect, it } from "vitest";
import { DF, IDLE_INPUT, forward, length, newDogfight, stepDogfight, toLocal, v3, waveSize, type Dogfight, type Enemy } from "@/lib/dogfight";

function seeded(seed = 7) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const STEP = 1 / 60;
const run = (s: Dogfight, seconds: number, input = IDLE_INPUT, random = seeded()) => { for (let i = 0; i < seconds * 60; i++) stepDogfight(s, input, STEP, random); };
/** A quiet round: no rocks, no waves on the way. */
function quiet(): Dogfight { const s = newDogfight(seeded()); s.rocks = []; s.waveIn = 9999; return s; }
const dummy = (z: number, extra: Partial<Enemy> = {}): Enemy => ({ id: 900, pos: v3(0, 0, z), dir: v3(0, 0, -1), speed: 0, hp: DF.enemyHp, mode: "break", modeT: 999, breakDir: v3(0, 0, -1), phase: 0, fireIn: 999, bank: 0, ...extra });

describe("cockpit dogfight rules", () => {
  it("steers the way the stick says: up lifts the nose, right turns right, E rolls right", () => {
    let s = quiet(); run(s, 0.5, { ...IDLE_INPUT, pitch: 1 }); expect(forward(s.quat).y).toBeGreaterThan(0.2);
    s = quiet(); run(s, 0.5, { ...IDLE_INPUT, yaw: 1 }); expect(forward(s.quat).x).toBeGreaterThan(0.2);
    s = quiet(); run(s, 0.3, { ...IDLE_INPUT, roll: 1 }); expect(toLocal(s.quat, v3(0, 1, 0)).x).toBeLessThan(-0.2);
  });

  it("throttle, boost and engine power each make the fighter faster", () => {
    const top = (input = IDLE_INPUT) => { const s = quiet(); run(s, 6, { ...input, throttle: 1 }); return s.speed; };
    const plain = top();
    expect(plain).toBeCloseTo(DF.maxSpeed, 0);
    expect(top({ ...IDLE_INPUT, boost: true })).toBeGreaterThan(plain * 1.5);
    expect(top({ ...IDLE_INPUT, power: 2 })).toBeGreaterThan(plain * 1.2);
  });

  it("cannons overheat when held and recover after a rest", () => {
    const s = quiet(); s.power = 1;
    for (let i = 0; i < 60 * 8 && !s.overheated; i++) stepDogfight(s, { ...IDLE_INPUT, fire: true }, STEP, seeded());
    expect(s.overheated).toBe(true);
    const shots = s.bolts.length; stepDogfight(s, { ...IDLE_INPUT, fire: true }, STEP, seeded());
    expect(s.bolts.length).toBeLessThanOrEqual(shots);
    run(s, 3);
    expect(s.overheated).toBe(false);
  });

  it("weapon power destroys an interceptor in fewer hits", () => {
    const hits = (power: 0 | 1) => { const s = quiet(); s.power = power; s.enemies.push(dummy(-150)); let n = 0; for (let i = 0; i < 600 && s.kills === 0; i++) { stepDogfight(s, { ...IDLE_INPUT, fire: true }, STEP, seeded()); n += s.events.filter(e => e === "hit").length; s.events.length = 0; s.enemies.forEach(e => { e.pos = { x: s.pos.x, y: s.pos.y, z: s.pos.z - 150 }; }); } return n; };
    expect(hits(0)).toBeLessThan(hits(1));
  });

  it("a missile needs a full lock, then destroys its target", () => {
    const s = quiet(); s.enemies.push(dummy(-300));
    stepDogfight(s, { ...IDLE_INPUT, missile: true }, STEP, seeded());
    expect(s.missilesOut).toHaveLength(0);
    run(s, DF.lockTime + 0.2);
    expect(s.lock).toBe(1);
    stepDogfight(s, { ...IDLE_INPUT, missile: true }, STEP, seeded());
    expect(s.missiles).toBe(DF.rack - 1);
    run(s, 4);
    expect(s.kills).toBe(1);
  });

  it("shields take damage before the hull, then grow back", () => {
    const s = quiet(); s.power = 0;
    s.bolts.push({ pos: v3(0, 0, -20), vel: v3(0, 0, 300), life: 2, mine: false });
    run(s, 0.5);
    expect(s.shield).toBeLessThan(DF.shield); expect(s.hull).toBe(DF.hull);
    run(s, DF.regenDelay + 3);
    expect(s.shield).toBeGreaterThan(DF.shield - 10);
  });

  it("brings three growing waves, then the round is won", () => {
    const s = newDogfight(seeded()); s.rocks = [];
    for (let wave = 1; wave <= DF.waves; wave++) {
      for (let i = 0; i < 600 && s.enemies.length === 0; i++) stepDogfight(s, IDLE_INPUT, STEP, seeded(wave));
      expect(s.wave).toBe(wave); expect(s.enemies).toHaveLength(waveSize(wave));
      s.enemies = [];
      stepDogfight(s, IDLE_INPUT, STEP, seeded());
    }
    expect(s.phase).toBe("won");
  });

  it("ends the round when the hull is gone, and stays finite through a long messy fight", () => {
    const s = newDogfight(seeded(11)), random = seeded(5);
    for (let i = 0; i < 60 * 240 && s.phase === "fight"; i++) stepDogfight(s, { pitch: Math.sin(i / 50), yaw: Math.cos(i / 80), roll: 0.2, throttle: 0, strafe: 0, boost: false, fire: i % 3 === 0, missile: i % 90 === 0, power: null }, STEP, random);
    expect(Number.isFinite(length(s.pos))).toBe(true);
    expect(s.hull).toBeGreaterThanOrEqual(0);
    const down = quiet(); down.shield = 0; down.hull = 1;
    down.bolts.push({ pos: v3(0, 0, -10), vel: v3(0, 0, 300), life: 2, mine: false });
    run(down, 0.3);
    expect(down.phase).toBe("down");
  });
});

import { mouseStick, newControls, readInput, screenLean, thumbStick, tiltThrottle, TILT } from "@/lib/dogfightControls";

describe("cockpit dogfight controls", () => {
  const at = { throttle: 0.5 };
  it("maps every stick the same way: up lifts the nose, right turns right", () => {
    const mouse = newControls(); mouseStick(mouse, { movementX: 0, movementY: 0, clientX: 900, clientY: 200 }, 1000, 800);
    const locked = newControls(); locked.locked = true; mouseStick(locked, { movementX: 120, movementY: -120, clientX: 0, clientY: 0 }, 1000, 800);
    const thumb = newControls(true); thumbStick(thumb, 40, -40);
    const arrows = newControls(); arrows.keys.add("ArrowUp"); arrows.keys.add("ArrowRight");
    for (const controls of [mouse, locked, thumb, arrows]) { const input = readInput(controls, at, 1 / 60); expect(input.pitch).toBeGreaterThan(0); expect(input.yaw).toBeGreaterThan(0); }
  });

  it("maps the keyboard as written on the start card", () => {
    const c = newControls();
    for (const key of ["KeyW", "KeyD", "KeyE", "ShiftLeft", "Space"]) c.keys.add(key);
    c.missileQ = true; c.powerQ = 2;
    expect(readInput(c, at, 1 / 60)).toMatchObject({ throttle: 1, strafe: 1, roll: 1, boost: true, fire: true, missile: true, power: 2 });
    const next = readInput(c, at, 1 / 60);
    expect(next.missile).toBe(false); expect(next.power).toBeNull();
    c.keys.clear(); for (const key of ["KeyS", "KeyA", "KeyQ"]) c.keys.add(key);
    expect(readInput(c, at, 1 / 60)).toMatchObject({ throttle: -1, strafe: -1, roll: -1, boost: false, fire: false });
  });

  it("tilting the phone toward the body speeds up and away slows down, sideways or upright", () => {
    expect(screenLean(0, 0)).toBeCloseTo(90); expect(screenLean(90, 0)).toBeCloseTo(0); expect(screenLean(0, 60)).toBeCloseTo(30);
    const start = screenLean(0, 45);
    expect(tiltThrottle(start, start)).toBeCloseTo(TILT.rest);
    expect(tiltThrottle(screenLean(0, 65), start)).toBeGreaterThan(TILT.rest);   // more upright: toward the body
    expect(tiltThrottle(screenLean(0, 25), start)).toBeLessThan(TILT.rest);      // flatter: away from the body
    expect(tiltThrottle(screenLean(0, 89), start)).toBe(1); expect(tiltThrottle(screenLean(0, 0), start)).toBe(0);
    const c = newControls(true); c.tilt = 1;
    expect(readInput(c, { throttle: 0.5 }, 1 / 60).throttle).toBeGreaterThan(0);
    c.tilt = 0; expect(readInput(c, { throttle: 0.5 }, 1 / 60).throttle).toBeLessThan(0);
  });
});
