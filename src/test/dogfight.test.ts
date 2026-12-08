import { describe, expect, it } from "vitest";
import { DF, IDLE_INPUT, forward, length, newDogfight, stepDogfight, toLocal, v3, waveSize, type Dogfight, type Enemy } from "@/lib/dogfight";

function seeded(seed = 7) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const STEP = 1 / 60;
const run = (s: Dogfight, seconds: number, input = IDLE_INPUT, random = seeded()) => { for (let i = 0; i < seconds * 60; i++) stepDogfight(s, input, STEP, random); };
/** A quiet round: no rocks, no waves on the way. */
function quiet(): Dogfight { const s = newDogfight(seeded()); s.rocks = []; s.waveIn = 9999; return s; }
const dummy = (z: number, extra: Partial<Enemy> = {}): Enemy => ({ pilot: { name: "TEST-01", country: "US" }, id: 900, pos: v3(0, 0, z), dir: v3(0, 0, -1), speed: 0, hp: DF.enemyHp, mode: "break", modeT: 999, breakDir: v3(0, 0, -1), phase: 0, fireIn: 999, bank: 0, ...extra });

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

import { addFlight, parseTally } from "@/lib/dogfightTally";
import { rearOpen } from "@/lib/dogfightControls";

describe("crystal shards, the rear view and who shot whom", () => {
  it("breaking a pink asteroid throws shards at the nearest interceptor and destroys it, opening the rear view when it is behind", () => {
    const s = quiet(); s.speed = 0; s.throttle = 0;
    s.rocks.push({ id: 1, pos: v3(0, 0, -120), r: 6, hp: 1, spin: 0, seed: 0.5 });
    s.enemies.push(dummy(200, { pilot: { name: "NOVA-07", country: "BR" } }));
    let opened = false;
    for (let i = 0; i < 60 * 8 && s.kills === 0; i++) { stepDogfight(s, { ...IDLE_INPUT, fire: s.rocksBroken === 0 }, STEP, seeded(i + 1)); opened ||= s.rearView > 0; }
    expect(s.rocksBroken).toBe(1);
    expect(s.kills).toBe(1); expect(s.shardKills).toBe(1);
    expect(s.lastDown).toEqual({ name: "NOVA-07", country: "BR" });
    expect(opened).toBe(true);
    expect(rearOpen(newControls(), s)).toBe(true);
  });

  it("a broken asteroid does nothing when no interceptor is in reach", () => {
    const s = quiet();
    s.rocks.push({ id: 1, pos: v3(0, 0, -120), r: 6, hp: 1, spin: 0, seed: 0.5 });
    s.enemies.push(dummy(-DF.shardRange - 900, { pilot: { name: "ECHO-01", country: "US" } }));
    for (let i = 0; i < 120 && s.rocksBroken === 0; i++) stepDogfight(s, { ...IDLE_INPUT, fire: true }, STEP, seeded(i + 1));
    expect(s.rocksBroken).toBe(1); expect(s.shards).toHaveLength(0); expect(s.rearView).toBe(0);
  });

  it("opens the rear view only in flight, while its control is held", () => {
    const s = quiet(), c = newControls(true);
    expect(rearOpen(c, s)).toBe(false);
    c.rearBtn = true; expect(rearOpen(c, s)).toBe(true);
    s.phase = "down"; expect(rearOpen(c, s)).toBe(false);
  });

  it("names the pilot whose shot ended the round, or the asteroid", () => {
    const shot = quiet(); shot.shield = 0; shot.hull = 1;
    shot.bolts.push({ pos: v3(0, 0, -10), vel: v3(0, 0, 300), life: 2, mine: false, by: { name: "VIPER-22", country: "JP" } });
    run(shot, 0.3);
    expect(shot.phase).toBe("down"); expect(shot.downedBy).toEqual({ name: "VIPER-22", country: "JP" });
    const crash = quiet(); crash.shield = 0; crash.hull = 1;
    crash.rocks.push({ id: 1, pos: v3(0, 0, -12), r: 8, hp: 3, spin: 0, seed: 0.5 });
    run(crash, 0.3);
    expect(crash.downedBy).toBe("rock");
  });

  it("gives every interceptor a call sign and a home flag", () => {
    const s = newDogfight(seeded()); s.rocks = [];
    for (let i = 0; i < 600 && s.enemies.length === 0; i++) stepDogfight(s, IDLE_INPUT, STEP, seeded(2));
    for (const enemy of s.enemies) { expect(enemy.pilot.name).toMatch(/^[A-Z]+-\d{2}$/); expect(enemy.pilot.country).toMatch(/^[A-Z]{2}$/); expect(["CU", "IR", "KP", "SY"]).not.toContain(enemy.pilot.country); }
  });

  it("keeps a running kill count and best flight, ignoring damaged saves", () => {
    let tally = parseTally(null);
    tally = addFlight(tally, 3); tally = addFlight(tally, 5); tally = addFlight(tally, 1);
    expect(tally).toEqual({ total: 9, best: 5, flights: 3 });
    expect(parseTally("{bad")).toEqual({ total: 0, best: 0, flights: 0 });
    expect(parseTally('{"total":-4,"best":"x"}')).toEqual({ total: 0, best: 0, flights: 0 });
  });
});

import { BODIES, DEFAULT_BUILD, STOCK, WEAPONS, parseBuild, shipStats } from "@/lib/shipBuild";

describe("hangar: the fighter a player builds", () => {
  const fly = (build = DEFAULT_BUILD) => { const s = newDogfight(seeded(), shipStats(build)); s.rocks = []; s.waveIn = 9999; return s; };

  it("the default build is the stock fighter, so an untouched hangar changes nothing", () => {
    expect(shipStats(DEFAULT_BUILD)).toEqual(STOCK);
  });

  it("the scout is faster with less armor, the bulwark slower with more", () => {
    const top = (body: "scout" | "striker" | "bulwark") => { const s = fly({ ...DEFAULT_BUILD, body }); run(s, 6, { ...IDLE_INPUT, throttle: 1 }); return s; };
    const scout = top("scout"), striker = top("striker"), bulwark = top("bulwark");
    expect(scout.speed).toBeGreaterThan(striker.speed); expect(striker.speed).toBeGreaterThan(bulwark.speed);
    expect(scout.hull + scout.shield).toBeLessThan(striker.hull + striker.shield);
    expect(bulwark.hull + bulwark.shield).toBeGreaterThan(striker.hull + striker.shield);
  });

  it("lance cannons fire slower but one hit does more, and carry fewer missiles", () => {
    const shots = (weapon: "pulse" | "lance") => { const s = fly({ ...DEFAULT_BUILD, weapon }); s.power = 1; s.enemies.push(dummy(-150, { hp: 1000 })); run(s, 0.5, { ...IDLE_INPUT, fire: true }); return s; };
    const pulse = shots("pulse"), lance = shots("lance");
    const fires = (state: Dogfight) => state.events.filter(event => event === "fire").length;
    expect(fires(lance)).toBeGreaterThan(0); expect(fires(pulse)).toBeGreaterThan(fires(lance));
    expect(shipStats({ ...DEFAULT_BUILD, weapon: "lance" }).damage).toBeGreaterThan(2);
    expect(fly({ ...DEFAULT_BUILD, weapon: "lance" }).missiles).toBe(2);
    expect(pulse.missiles).toBe(4);
    expect(shipStats({ ...DEFAULT_BUILD, weapon: "lance" }).fireEvery).toBeGreaterThan(1);
  });

  it("no body or weapon is better at everything", () => {
    for (const body of BODIES) if (body.id !== "striker") expect((body.speed - 1) * (body.hull - 100)).toBeLessThan(0);
    for (const weapon of WEAPONS) if (weapon.id !== "pulse") expect(weapon.damage > 1 ? weapon.fireEvery > 1 && weapon.rack < 4 : weapon.damage < 1 && weapon.reload < 7).toBe(true);
  });

  it("a tampered or broken saved build falls back to the stock fighter", () => {
    expect(parseBuild('{"body":"deathstar","weapon":"nuke","plasma":99,"emoji":-3,"country":"<b>"}')).toEqual(DEFAULT_BUILD);
    expect(parseBuild('{"country":"IR"}').country).toBeNull();
    expect(parseBuild("not json")).toEqual(DEFAULT_BUILD);
    expect(parseBuild('{"body":"scout","weapon":"hunter","plasma":11,"emoji":4,"country":"BR"}')).toEqual({ body: "scout", weapon: "hunter", plasma: 11, emoji: 4, country: "BR" });
  });
});
