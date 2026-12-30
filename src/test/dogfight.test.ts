import { describe, expect, it } from "vitest";
import { BAR_STEPS, barStep } from "@/components/dogfight/FlagPins";
import { DF, GUNNER, HALOS, IDLE_INPUT, LANDMARKS, aimQuat, forward, gunSight, length, newDogfight, rotate, stepDogfight, toLocal, v3, waveSize, type Dogfight, type DogfightInput, type Enemy, type PerkKind } from "@/lib/dogfight";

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
    expect(top({ ...IDLE_INPUT, boost: true })).toBeGreaterThan(plain * 4);
    expect(top({ ...IDLE_INPUT, power: 2 })).toBeGreaterThan(plain * 1.2);
  });

  it("the double-tap boost throws the craft near light speed", () => {
    const s = quiet(); run(s, 6, { ...IDLE_INPUT, throttle: 1, boost: true });
    expect(s.speed).toBeGreaterThan(DF.maxSpeed * 4);
    expect(s.speed).toBeLessThan(DF.maxSpeed * DF.boost * 2);
  });

  it("a craft crossing an asteroid in one step still crashes into it", () => {
    const s = quiet();
    s.rocks = [{ id: 1, pos: v3(0, 0, -40), r: 6, hp: 2, spin: 0, seed: 0.9 }];
    s.speed = 1400; s.throttle = 1;
    const armor = s.shield + s.hull;
    stepDogfight(s, { ...IDLE_INPUT, throttle: 1, boost: true }, 0.05, seeded());
    expect(s.shield + s.hull).toBeLessThan(armor);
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

  it("the third weapon: one press switches the target box on, 3 seconds on the target locks it, the next press fires", () => {
    const tap = (state: Dogfight) => { run(state, 0.3); stepDogfight(state, { ...IDLE_INPUT, missile: true }, STEP, seeded()); };
    expect(DF.lockTime).toBe(3);
    const s = quiet(); s.enemies.push(dummy(-600));
    run(s, 1.5);
    expect(s.lock).toBe(0); // nothing locks until the weapon is switched on
    tap(s);
    expect(s.armed).toBe(true); expect(s.missilesOut).toHaveLength(0); expect(s.missiles).toBe(4);
    run(s, 2.4); tap(s);
    expect(s.lock).toBeLessThan(1); expect(s.missilesOut).toHaveLength(0); // still green: no launch
    s.events.length = 0; run(s, 0.4);
    expect(s.lock).toBe(1); expect(s.events).toContain("lock");
    tap(s);
    expect(s.missilesOut).toHaveLength(1); expect(s.missiles).toBe(3); expect(s.lock).toBe(0);
    run(s, 4);
    expect(s.kills).toBe(1);
    // With no jet in the box, a press switches the weapon back off and nothing launches.
    const empty = quiet(); tap(empty); expect(empty.armed).toBe(true); tap(empty);
    expect(empty.armed).toBe(false); expect(empty.missilesOut).toHaveLength(0); expect(empty.missiles).toBe(4);
  });

  it("the lock starts over when the target leaves the box", () => {
    const s = quiet(); s.enemies.push(dummy(-300));
    stepDogfight(s, { ...IDLE_INPUT, missile: true }, STEP, seeded()); run(s, 2);
    expect(s.lock).toBeGreaterThan(0.5);
    s.enemies[0].pos = v3(400, 0, 100); run(s, 0.1);
    expect(s.lock).toBe(0);
  });

  it("a jet that breaks away sometimes turns and runs, slower than a boosting fighter, then comes back", () => {
    const s = quiet(); s.enemies.push(dummy(-200, { mode: "break", modeT: 0.1, passes: 0, phase: 0, speed: DF.enemySpeed, breakDir: v3(0, 0, -1) }));
    run(s, 0.3);
    expect(s.enemies[0].mode).toBe("run");
    const before = length(v3(s.enemies[0].pos.x - s.pos.x, s.enemies[0].pos.y - s.pos.y, s.enemies[0].pos.z - s.pos.z));
    // A near-light-speed boost closes the gap in a fraction of a second, so the chase is measured over that short burst.
    run(s, 0.4, { ...IDLE_INPUT, throttle: 1, boost: true });
    const after = length(v3(s.enemies[0].pos.x - s.pos.x, s.enemies[0].pos.y - s.pos.y, s.enemies[0].pos.z - s.pos.z));
    expect(after).toBeLessThan(before); // the chase closes
    expect(s.bolts.filter(bolt => !bolt.mine)).toHaveLength(0); // a running jet does not shoot
    run(s, DF.runTime + 4);
    expect(s.enemies[0].mode).not.toBe("run");
    // The next break-away comes straight back instead.
    const back = quiet(); back.enemies.push(dummy(-200, { mode: "break", modeT: 0.1, passes: 1, phase: 0, speed: DF.enemySpeed }));
    run(back, 0.3); expect(back.enemies[0].mode).toBe("attack");
  });

  it("fast debris hits a fighter that holds its course and misses one that slides aside", () => {
    const volley = (input = IDLE_INPUT) => {
      const s = quiet(); s.wave = 1; s.enemies.push(dummy(-5000, { hp: 999 })); s.debrisIn = 0.01;
      const events: string[] = [];
      for (let i = 0; i < 60 * 5; i++) { stepDogfight(s, input, STEP, seeded(i + 3)); events.push(...s.events); s.events.length = 0; s.debrisIn = 99; }
      return { s, events };
    };
    const straight = volley();
    expect(straight.events).toContain("incoming");
    expect(straight.s.shield).toBeLessThan(DF.shield);
    const slid = volley({ ...IDLE_INPUT, strafe: 1 });
    expect(slid.s.shield).toBe(DF.shield); expect(slid.s.hull).toBe(DF.hull);
    expect(slid.events).toContain("evade"); expect(slid.s.evaded).toBe(1);
  });

  it("debris never arrives in a quiet sky before the first wave, and guns can break it", () => {
    const calm = quiet(); run(calm, 30); expect(calm.debris).toHaveLength(0);
    const s = quiet(); s.debris.push({ id: 5, pos: v3(0, 0, -120), vel: v3(0, 0, 0), r: 6, life: 6, seed: 0 });
    run(s, 1, { ...IDLE_INPUT, fire: true });
    expect(s.debris).toHaveLength(0); expect(s.shield).toBe(DF.shield);
  });

  it("scraping along one asteroid hurts once, not on every bounce", () => {
    const s = quiet(); s.rocks = [{ id: 1, pos: v3(0, 0, -40), r: 20, hp: 9, spin: 0, seed: 0.5 }];
    run(s, 0.9);
    expect(s.shield).toBeCloseTo(s.ship.shield - DF.rockDamage, 5);
    run(s, 4);
    expect(s.phase).toBe("fight"); expect(s.hull).toBe(s.ship.hull);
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
    for (let i = 0; i < 60 * 240 && s.phase === "fight"; i++) stepDogfight(s, { pitch: Math.sin(i / 50), yaw: Math.cos(i / 80), roll: 0.2, throttle: 0, strafe: 0, boost: false, fire: i % 3 === 0, alt: i % 5 === 0, missile: i % 90 === 0, power: null }, STEP, random);
    expect(Number.isFinite(length(s.pos))).toBe(true);
    expect(s.hull).toBeGreaterThanOrEqual(0);
    const down = quiet(); down.shield = 0; down.hull = 1;
    down.bolts.push({ pos: v3(0, 0, -10), vel: v3(0, 0, 300), life: 2, mine: false });
    run(down, 0.3);
    expect(down.phase).toBe("down");
  });
});

import { rearHeld, gravityLean, mouseStick, newControls, readInput, screenLean, thumbStick, tiltThrottle, TILT } from "@/lib/dogfightControls";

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

  it("a small tilt covers the whole speed scale, from the speed set on the speed bar", () => {
    expect(tiltThrottle(40 - TILT.range, 40)).toBe(1); expect(tiltThrottle(40 + TILT.range, 40)).toBe(0);
    expect(tiltThrottle(40, 40, 0.3)).toBeCloseTo(0.3); expect(tiltThrottle(33, 40, 0.3)).toBeCloseTo(0.65);
    expect(TILT.range).toBeLessThanOrEqual(15);
    // Gravity through the screen reads the same lean as orientation: flat is 90, upright is 0, and iPhones report it the other way round.
    expect(gravityLean(0, 0, 9.81)).toBeCloseTo(90); expect(gravityLean(0, 9.81, 0)).toBeCloseTo(0); expect(gravityLean(0, 0, -9.81, true)).toBeCloseTo(90);
    expect(gravityLean(0, 0, 0)).toBeNull();
    // Without tilt the speed bar alone sets the speed.
    const c = newControls(true); c.cruise = 1;
    expect(readInput(c, { throttle: 0.5 }, 1 / 60).throttle).toBeGreaterThan(0);
    c.cruise = 0; expect(readInput(c, { throttle: 0.5 }, 1 / 60).throttle).toBeLessThan(0);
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
  /** The fighter breaks an asteroid ahead while a pursuer on an attack run closes from behind; returns how the round went. */
  const volley = (seed: number) => {
    const s = quiet(); s.speed = 0; s.throttle = 0;
    s.rocks.push({ id: 1, pos: v3(0, 0, -120), r: 6, hp: 1, spin: 0, seed: 0.5 });
    const random = seeded(seed);
    s.enemies.push(dummy(260 + random() * 120, { pilot: { name: "NOVA-07", country: "BR" }, speed: DF.enemySpeed, mode: "attack", phase: random() * 6.28, pos: v3((random() - 0.5) * 80, (random() - 0.5) * 80, 260 + random() * 120) }));
    let opened = false, straight = true; const headings = new Map<object, string>();
    for (let i = 0; i < 60 * 6 && s.kills === 0 && (s.rocksBroken === 0 || s.shards.length > 0); i++) {
      stepDogfight(s, { ...IDLE_INPUT, fire: s.rocksBroken === 0 }, STEP, random); opened ||= s.rearView > 0;
      for (const shard of s.shards) { const now = JSON.stringify(shard.dir); straight &&= (headings.get(shard) ?? now) === now; headings.set(shard, now); }
    }
    return { s, opened, straight };
  };

  it("debris from a broken asteroid flies straight at the pursuer, who sometimes dodges it and sometimes is destroyed", () => {
    let hit = 0, dodged = 0, watched = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const { s, opened, straight } = volley(seed * 7919);
      expect(s.rocksBroken).toBe(1); expect(straight).toBe(true);
      if (s.kills) { hit++; expect(s.shardKills).toBe(1); expect(s.lastDown).toEqual({ name: "NOVA-07", country: "BR" }); } else { dodged++; expect(s.dodges).toBe(1); }
      if (opened) watched++;
    }
    // Not every asteroid lands, and dodging is never guaranteed.
    expect(hit).toBeGreaterThan(24); expect(dodged).toBeGreaterThan(24);
    expect(watched).toBeGreaterThan(100);
  });

  it("a broken asteroid only scatters harmless debris when no interceptor is in reach", () => {
    const s = quiet();
    s.rocks.push({ id: 1, pos: v3(0, 0, -120), r: 6, hp: 1, spin: 0, seed: 0.5 });
    s.enemies.push(dummy(-DF.shardRange - 900, { pilot: { name: "ECHO-01", country: "US" } }));
    for (let i = 0; i < 120 && s.rocksBroken === 0; i++) stepDogfight(s, { ...IDLE_INPUT, fire: true }, STEP, seeded(i + 1));
    expect(s.rocksBroken).toBe(1); expect(s.shards.every(shard => shard.target === 0)).toBe(true); expect(s.rearView).toBe(0);
    run(s, 3); expect(s.kills).toBe(0); expect(s.shards).toHaveLength(0);
  });

  const torpedoBehind = (s: Dogfight) => { s.torpedoes.push({ id: 77, pos: v3(0, 0, 320), dir: v3(0, 0, -1), life: DF.torpLife, by: { name: "RAZOR-09", country: "BR" } }); };
  const untilEta = (s: Dogfight, seconds: number) => { for (let i = 0; i < 600 && !(s.eta !== null && s.eta <= seconds); i++) stepDogfight(s, IDLE_INPUT, STEP, seeded()); };

  it("an attacking interceptor on the tail launches a torpedo, the look-back opens, and it hits a fighter that does nothing", () => {
    const s = quiet(); s.wave = 1; s.torpIn = 0; s.debrisIn = 9999;
    s.enemies.push(dummy(300, { mode: "attack", pilot: { name: "RAZOR-09", country: "BR" } }));
    stepDogfight(s, IDLE_INPUT, STEP, seeded());
    // First the three-second lock, with its warning; only then the launch and the alarm.
    expect(s.torpedoes).toHaveLength(0); expect(s.threat?.by.name).toBe("RAZOR-09"); expect(s.events).toContain("locking"); expect(s.alert).toBe(1);
    run(s, DF.torpLock - 0.2); expect(s.torpedoes).toHaveLength(0); expect(rearOpen(newControls(true), s)).toBe(true);
    s.events.length = 0; run(s, 0.3);
    expect(s.torpedoes).toHaveLength(1); expect(s.torpedoes[0].by.name).toBe("RAZOR-09"); expect(s.events).toContain("torpedo"); expect(s.events).toContain("alarm"); expect(s.alert).toBe(2);
    s.enemies = [];
    run(s, 0.2); expect(rearOpen(newControls(true), s)).toBe(true); expect(s.eta).toBeGreaterThan(0);
    run(s, 6);
    expect(s.shield).toBeLessThan(s.ship.shield); expect(s.evaded).toBe(0); expect(s.torpedoes).toHaveLength(0);
  });

  it("shooting the locking jet down before three seconds breaks the lock", () => {
    const s = quiet(); s.wave = 1; s.torpIn = 0;
    s.enemies.push(dummy(300, { mode: "attack" }));
    run(s, 1); expect(s.alert).toBe(1);
    s.enemies = []; run(s, 3);
    expect(s.threat).toBeNull(); expect(s.torpedoes).toHaveLength(0); expect(s.alert).toBe(0);
  });

  it("a second missile hit destroys the fighter whatever shield is left, and the winner flies by", () => {
    const s = quiet(); s.enemies.push(dummy(900, { pilot: { name: "RAZOR-09", country: "BR" } }));
    torpedoBehind(s); run(s, 3);
    expect(s.torpHits).toBe(1); expect(s.phase).toBe("fight");
    torpedoBehind(s); for (let i = 0; i < 600 && s.phase === "fight"; i++) stepDogfight(s, IDLE_INPUT, STEP, seeded());
    expect(s.torpHits).toBe(2); expect(s.phase).toBe("down"); expect(s.downedBy).toEqual({ name: "RAZOR-09", country: "BR" });
    expect(s.flyby).toBe(900);
    const winner = s.enemies[0], before = length({ x: winner.pos.x - s.pos.x, y: winner.pos.y - s.pos.y, z: winner.pos.z - s.pos.z });
    expect(before).toBeLessThan(DF.flybyFrom + 60);
    run(s, 1); expect(length({ x: winner.pos.x - s.pos.x, y: winner.pos.y - s.pos.y, z: winner.pos.z - s.pos.z })).toBeLessThan(before);
  });

  it("an enemy craft explodes on its second missile hit", () => {
    const s = quiet(); s.enemies.push(dummy(-200, { hp: 1000 }));
    const fire = () => { s.missilesOut.push({ pos: v3(0, 0, -150), dir: v3(0, 0, -1), target: 900, life: 3, dmg: 1, blast: 0, speed: 200, turn: 2 }); run(s, 1); };
    fire(); expect(s.enemies).toHaveLength(1); expect(s.enemies[0].hits).toBe(1);
    fire(); expect(s.kills).toBe(1);
  });

  it("a spin right before impact throws the torpedo off; the display says to spin only inside that window", () => {
    const s = quiet(); torpedoBehind(s);
    untilEta(s, DF.spinCue);
    expect(s.eta).toBeGreaterThan(0); expect(DF.spinCue).toBeLessThan(DF.spinTime);
    stepDogfight(s, { ...IDLE_INPUT, spin: true }, STEP, seeded());
    expect(s.spin).toBeGreaterThan(0);
    run(s, 2);
    expect(s.evaded).toBe(1); expect(s.shield).toBe(s.ship.shield); expect(s.hull).toBe(s.ship.hull);
  });

  it("any craft can brake to a quick stop, stand still while the brake is held, and fly on when it is let go", () => {
    for (const craft of CRAFT) {
      const s = newDogfight(seeded(), shipStats({ ...DEFAULT_BUILD, craft: craft.id })); s.rocks = []; s.waveIn = 9999;
      // Straight up: at boost speed the craft would cross the whole battlefield and land on a recharge pad before the brake is ever tried.
      s.quat = { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 };
      expect(forward(s.quat).y).toBeGreaterThan(0.9);
      run(s, 2, { ...IDLE_INPUT, throttle: 1, boost: true });
      expect(s.speed, craft.id).toBeGreaterThan(60);
      run(s, 1, { ...IDLE_INPUT, throttle: 1, boost: true, strafe: 1, brake: true });
      expect(s.speed, craft.id).toBe(0);
      const at = { ...s.pos };
      run(s, 2, { ...IDLE_INPUT, throttle: 1, boost: true, strafe: 1, brake: true });
      expect(length(v3(s.pos.x - at.x, s.pos.y - at.y, s.pos.z - at.z)), craft.id).toBeLessThan(0.5);
      run(s, 2);
      expect(s.speed, craft.id).toBeGreaterThan(DF.minSpeed);
    }
  });

  it("a backflip ends level and facing back the way the craft came, and cannot be chained", () => {
    const s = quiet(), before = forward(s.quat);
    stepDogfight(s, { ...IDLE_INPUT, flip: true }, STEP, seeded());
    expect(s.flip).toBeGreaterThan(0);
    run(s, DF.flipTime + 0.1);
    const after = forward(s.quat);
    expect(after.x * before.x + after.y * before.y + after.z * before.z).toBeLessThan(-0.98);
    expect(Math.abs(toLocal(s.quat, v3(0, 1, 0)).y)).toBeGreaterThan(0.98);
    expect(toLocal(s.quat, v3(0, 1, 0)).y).toBeGreaterThan(0);
    s.events.length = 0; stepDogfight(s, { ...IDLE_INPUT, flip: true }, STEP, seeded());
    expect(s.flip).toBe(0); expect(s.events).toContain("deny");
    run(s, DF.flipGap); stepDogfight(s, { ...IDLE_INPUT, flip: true }, STEP, seeded());
    expect(s.flip).toBeGreaterThan(0);
  });

  it("a backflip right before impact throws the torpedo off", () => {
    const s = quiet(); torpedoBehind(s);
    untilEta(s, DF.spinCue);
    stepDogfight(s, { ...IDLE_INPUT, flip: true }, STEP, seeded());
    run(s, 2);
    expect(s.evaded).toBe(1); expect(s.shield).toBe(s.ship.shield); expect(s.hull).toBe(s.ship.hull);
  });

  it("the look-back that opens by itself is the small mirror; only the pilot holding it makes it large", () => {
    const c = newControls(true);
    expect(rearHeld(c)).toBe(false);
    c.rearBtn = true; expect(rearHeld(c)).toBe(true);
    c.rearBtn = false; c.keys.add("KeyC"); expect(rearHeld(c)).toBe(true);
  });

  it("a spin made too early is over before the torpedo arrives and cannot be repeated in time", () => {
    const s = quiet(); torpedoBehind(s);
    untilEta(s, 1.3);
    stepDogfight(s, { ...IDLE_INPUT, spin: true }, STEP, seeded());
    untilEta(s, DF.spinCue);
    stepDogfight(s, { ...IDLE_INPUT, spin: true }, STEP, seeded()); // still waiting out the first spin
    expect(s.events).toContain("deny");
    run(s, 2);
    expect(s.evaded).toBe(0); expect(s.shield).toBeLessThan(s.ship.shield);
  });

  it("guns can shoot a torpedo down, and each of the four craft can spin clear of one", () => {
    const s = quiet(); s.torpedoes.push({ id: 78, pos: v3(0, 0, -400), dir: v3(0, 0, 1), life: DF.torpLife, by: { name: "NOVA-02", country: "JP" } });
    run(s, 3, { ...IDLE_INPUT, fire: true });
    expect(s.torpedoes).toHaveLength(0); expect(s.shield).toBe(s.ship.shield);
    for (const craft of CRAFT) {
      const round = newDogfight(seeded(), shipStats({ ...DEFAULT_BUILD, craft: craft.id })); round.rocks = []; round.waveIn = 9999; torpedoBehind(round);
      untilEta(round, DF.spinCue); stepDogfight(round, { ...IDLE_INPUT, spin: true }, STEP, seeded()); run(round, 2);
      expect(round.evaded, craft.id).toBe(1); expect(round.shield, craft.id).toBe(round.ship.shield);
    }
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

import { CRAFT, DEFAULT_BUILD, PLASMA, buildGlow, neonOf, parseBuild, shipGauges, shipStats, type CraftId } from "@/lib/shipBuild";
import { COCKPIT_CRAFT, cockpitLayout } from "@/lib/cockpitLayout";
import { GUN_LOOKS } from "@/lib/gunLooks";

describe("hangar: four DTT craft, each with three working weapons", () => {
  const fly = (craft: CraftId) => { const s = newDogfight(seeded(), shipStats({ ...DEFAULT_BUILD, craft })); s.rocks = []; s.waveIn = 9999; return s; };
  /** Hold one control on a parked target dead ahead until it is destroyed; returns the seconds it took. */
  const kill = (craft: CraftId, input: Partial<typeof IDLE_INPUT>, z = -150) => {
    const s = fly(craft); s.enemies.push(dummy(z));
    for (let i = 0; i < 60 * 30 && s.kills === 0; i++) { stepDogfight(s, { ...IDLE_INPUT, ...input }, STEP, seeded()); s.enemies.forEach(e => { e.pos = { x: s.pos.x, y: s.pos.y, z: s.pos.z + z }; }); }
    return s.kills ? s.t : Infinity;
  };

  it("offers exactly the four craft from the owner's sheet, each with its three named weapons", () => {
    expect(CRAFT.map(craft => [craft.name, craft.primary.name, craft.secondary.name, craft.heavy.name])).toEqual([
      ["DTT-04 AEGIS STRIKER", "TWIN LASER CANNONS", "ROTARY PLASMA TURRET", "LASER TORPEDOES"],
      ["DTT-07 VIPER-WRAITH", "ION BEAM REPEATERS", "PULSE LASER AUTOCANNONS", "QUANTUM TORPEDOES"],
      ["DTT-11 STORM-BRINGER", "CHARGED PARTICLE LANCE", "EMP PULSE CANNONS", "GUIDED PLASMA TORPEDOES"],
      ["DTT-09 SOL-NOVA", "PLASMA SIPHON BLASTERS", "FUSION LASER CANNONS", "PHOTON LANCE TORPEDOES"],
    ]);
  });

  it("every craft's first gun, second gun and third weapon each destroy an interceptor", () => {
    for (const craft of CRAFT) {
      expect(kill(craft.id, { fire: true }), `${craft.name} ${craft.primary.name}`).toBeLessThan(30);
      expect(kill(craft.id, { alt: true }), `${craft.name} ${craft.secondary.name}`).toBeLessThan(30);
      expect(kill(craft.id, { missile: true }, -300), `${craft.name} ${craft.heavy.name}`).toBeLessThan(30);
    }
  });

  it("a rocket whose target is gone finds the interceptor ahead of it", () => {
    const s = quiet(); s.enemies.push(dummy(-200));
    s.missilesOut.push({ pos: v3(0, 0, -5), dir: v3(0, 0, -1), target: 0, life: DF.missileLife, dmg: 99, blast: 0, speed: 240, turn: 3.2 });
    run(s, 4);
    expect(s.kills).toBe(1);
  });

  it("all four craft share one loadout: same speed, turning, armor, guns and missiles", () => {
    const numbers = (craft: (typeof CRAFT)[number]) => {
      const { name: _a, code: _b, ...primary } = craft.primary, { name: _c, code: _d, ...secondary } = craft.secondary, { name: _e, code: _f, ...heavy } = craft.heavy;
      return JSON.stringify({ speed: craft.speed, turn: craft.turn, shield: craft.shield, hull: craft.hull, primary, secondary, heavy });
    };
    expect(new Set(CRAFT.map(numbers)).size).toBe(1);
    expect(CRAFT[0].speed).toBeGreaterThanOrEqual(1.2);
    for (const craft of CRAFT) { expect(craft.heavy.kind).toBe("missile"); expect(craft.heavy.rack).toBe(4); }
  });

  it("each craft's gunfire looks different while what a shot does stays the same", () => {
    const shapes = CRAFT.flatMap(craft => [GUN_LOOKS[craft.id].main, GUN_LOOKS[craft.id].side].map(look => `${look.wide}/${look.long}/${look.tint}`));
    expect(new Set(shapes).size).toBe(8);
    const shot = (craft: CraftId, input: Partial<typeof IDLE_INPUT>) => { const s = fly(craft); stepDogfight(s, { ...IDLE_INPUT, ...input }, STEP, seeded()); return s.bolts.filter(bolt => bolt.mine).map(({ dmg, life, alt }) => ({ dmg, life, alt })); };
    for (const craft of CRAFT) { expect(shot(craft.id, { fire: true })).toEqual(shot("aegis", { fire: true })); expect(shot(craft.id, { alt: true })).toEqual(shot("aegis", { alt: true })); }
    expect(shot("viper", { alt: true }).every(bolt => bolt.alt)).toBe(true); expect(shot("viper", { fire: true }).some(bolt => bolt.alt)).toBe(false);
  });

  it("every hangar gauge sits past half with room to advance, the same for each craft, and bullets are endless", () => {
    for (const craft of CRAFT) {
      const { bullets, ...bars } = shipGauges(shipStats({ ...DEFAULT_BUILD, craft: craft.id }));
      expect(bullets, craft.id).toBe(1);
      for (const [name, value] of Object.entries(bars)) { expect(value, `${craft.id} ${name}`).toBeGreaterThan(0.5); expect(value, `${craft.id} ${name}`).toBeLessThan(0.8); expect(value).toBe(bars.speed); }
    }
  });

  it("two missile hits destroy an interceptor for every craft", () => {
    for (const craft of CRAFT) {
      const s = fly(craft.id); s.enemies.push(dummy(-200));
      for (let i = 0; i < 2; i++) s.missilesOut.push({ pos: v3(0, 0, -5 - i * 20), dir: v3(0, 0, -1), target: s.enemies[0].id, life: DF.missileLife, dmg: craft.heavy.damage, blast: 0, speed: craft.heavy.speed, turn: craft.heavy.turn });
      const hp = s.enemies[0].hp; expect(craft.heavy.damage, craft.id).toBeLessThan(hp);
      run(s, 4);
      expect(s.kills, craft.id).toBe(1);
    }
  });

  it("any colour picked on the wheel lights the craft as a bright neon", () => {
    const channels = (hex: string) => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
    for (const dull of ["#12ab34", "#200000", "#3a3a80", "#806040", "#0000ff", "#ff0000"]) {
      const neon = channels(buildGlow({ ...DEFAULT_BUILD, plasma: -1, glow: dull }));
      expect(Math.max(...neon), dull).toBe(255);
      expect(Math.min(...neon), dull).toBeGreaterThanOrEqual(45);
      expect(Math.max(...neon) - Math.min(...neon), dull).toBeGreaterThanOrEqual(140);
    }
    expect(channels(neonOf("#12ab34"))[1]).toBe(255);
    expect(neonOf("#808080")).toBe("#ffffff");
    expect(neonOf("red")).toBe(PLASMA[0]);
  });

  it("only the neon glow is the pilot's: the wheel colour or their saved profile colour", () => {
    expect(shipStats(DEFAULT_BUILD).plasma).toBe(PLASMA[0]);
    expect(buildGlow({ ...DEFAULT_BUILD, plasma: -1, glow: "#12ab34" })).toBe(neonOf("#12ab34"));
    const pink = shipStats({ ...DEFAULT_BUILD, craft: "viper" }), blue = shipStats({ ...DEFAULT_BUILD, craft: "viper", plasma: 9 });
    expect({ ...blue, plasma: pink.plasma }).toEqual(pink);
  });

  it("every craft has its own cockpit fitted in both directions", () => {
    expect([...COCKPIT_CRAFT].sort()).toEqual(CRAFT.map(craft => craft.id).sort());
    for (const craft of CRAFT) for (const [w, h] of [[390, 844], [844, 390]]) {
      const layout = cockpitLayout(w, h, craft.id);
      expect(layout.craft).toBe(craft.id);
      expect(layout.radarY).toBeLessThan(0);
      expect(Math.abs(layout.powerY)).toBeLessThan(layout.imageH / 2);
    }
  });

  it("a tampered or broken saved pick falls back to the first craft in pink", () => {
    expect(parseBuild('{"craft":"deathstar","plasma":99,"glow":"red","emoji":-3,"country":"<b>"}')).toEqual(DEFAULT_BUILD);
    expect(parseBuild('{"plasma":-1,"glow":"javascript:1"}').plasma).toBe(0);
    expect(parseBuild('{"country":"IR"}').country).toBeNull();
    expect(parseBuild("not json")).toEqual(DEFAULT_BUILD);
    expect(parseBuild('{"craft":"solnova","plasma":-1,"glow":"#12AB34","emoji":4,"country":"BR"}')).toEqual({ craft: "solnova", plasma: -1, glow: "#12ab34", country: "BR" });
  });
});

describe("radar scope", () => {
  const level = { x: 0, y: 0, z: 0, w: 1 }, here = { x: 0, y: 0, z: 0 };
  it("puts what is ahead at the top, what is behind at the bottom and what is to the right on the right", async () => {
    const { radarContact } = await import("@/lib/dogfightRadar");
    const ahead = radarContact(here, level, { x: 0, y: 0, z: -400 }, 800);
    expect(ahead.x).toBeCloseTo(0); expect(ahead.y).toBeCloseTo(0.5);
    expect(radarContact(here, level, { x: 0, y: 0, z: 400 }, 800).y).toBeCloseTo(-0.5);
    expect(radarContact(here, level, { x: 400, y: 0, z: 0 }, 800).x).toBeCloseTo(0.5);
  });
  it("follows the fighter as it turns: after a quarter turn to the right, something that was ahead shows on the left", async () => {
    const { radarContact } = await import("@/lib/dogfightRadar");
    const turnedRight = { x: 0, y: -Math.SQRT1_2, z: 0, w: Math.SQRT1_2 };
    const c = radarContact(here, turnedRight, { x: 0, y: 0, z: -400 }, 800);
    expect(c.x).toBeCloseTo(-0.5); expect(c.y).toBeCloseTo(0);
  });
  it("pins a contact past its range to the rim and marks one that is higher or lower", async () => {
    const { radarContact } = await import("@/lib/dogfightRadar");
    const far = radarContact(here, level, { x: 0, y: 0, z: -5000 }, 800);
    expect(far.far).toBe(true); expect(Math.hypot(far.x, far.y)).toBeCloseTo(1);
    expect(radarContact(here, level, { x: 0, y: 300, z: -300 }, 800).level).toBe(1);
    expect(radarContact(here, level, { x: 0, y: -300, z: -300 }, 800).level).toBe(-1);
    expect(radarContact(here, level, { x: 0, y: 10, z: -300 }, 800).level).toBe(0);
  });
  it("shows every interceptor of a wave for each of the four craft", async () => {
    const { radarContact } = await import("@/lib/dogfightRadar");
    const { newDogfight, stepDogfight } = await import("@/lib/dogfight");
    const { CRAFT, shipStats, DEFAULT_BUILD } = await import("@/lib/shipBuild");
    for (const craft of CRAFT) {
      const s = newDogfight(() => 0.5, shipStats({ ...DEFAULT_BUILD, craft: craft.id }));
      for (let i = 0; i < 240 && !s.enemies.length; i++) stepDogfight(s, { pitch: 0, yaw: 0, roll: 0, throttle: 0, strafe: 0, boost: false, fire: false, alt: false, missile: false, power: null }, 1 / 60, () => 0.5);
      expect(s.enemies.length, craft.id).toBeGreaterThan(0);
      for (const enemy of s.enemies) { const c = radarContact(s.pos, s.quat, enemy.pos); expect(Math.hypot(c.x, c.y), craft.id).toBeLessThanOrEqual(1.0001); expect(Number.isFinite(c.x + c.y)).toBe(true); }
    }
  });
});

describe("places the pilot can fly to", () => {
  it("lets the fighter reach the globe and the station and slide around them, never through", () => {
    for (const mark of Object.values(LANDMARKS)) {
      const s = quiet();
      // Start just outside, nose pointing a little off the centre, and fly at it for a while.
      s.pos = v3(mark.at.x + 40, mark.at.y, mark.at.z + mark.r + 200);
      let closest = Infinity; const start = { ...s.pos };
      for (let i = 0; i < 20 * 60; i++) {
        stepDogfight(s, { ...IDLE_INPUT, throttle: 1 }, STEP, seeded());
        closest = Math.min(closest, length(v3(s.pos.x - mark.at.x, s.pos.y - mark.at.y, s.pos.z - mark.at.z)));
      }
      expect(closest).toBeGreaterThanOrEqual(mark.r - 0.001);
      expect(closest).toBeLessThan(mark.r + 1);
      // It kept moving round the outside instead of stopping dead.
      expect(s.pos.z).toBeLessThan(start.z - mark.r);
    }
  });
});

describe("health bars and asteroid perks", () => {
  const step = (s: Dogfight, seconds: number, input = IDLE_INPUT) => { for (let i = 0; i < seconds * 60; i++) stepDogfight(s, input, STEP, seeded()); };
  const rock = (perk?: PerkKind) => ({ id: 800, pos: v3(0, 0, -120), r: 8, hp: 1, spin: 0, seed: 0.5, perk });
  /** Shoot the asteroid ahead apart, then stop firing. Returns what happened on the way. */
  const open = (s: Dogfight, perk?: PerkKind) => {
    s.rocks = [rock(perk)]; const events: string[] = [];
    for (let i = 0; i < 300 && s.rocksBroken === 0; i++) { stepDogfight(s, { ...IDLE_INPUT, fire: true }, STEP, seeded()); events.push(...s.events); s.events.length = 0; }
    s.bolts = []; s.rocks = []; return events;
  };

  it("guns alone shoot a jet down, and its health bar empties a little with every hit until it explodes", () => {
    const s = quiet(); s.power = 1; s.enemies.push(dummy(-150));
    const seen: number[] = [];
    for (let i = 0; i < 900 && s.kills === 0; i++) {
      stepDogfight(s, { ...IDLE_INPUT, fire: true }, STEP, seeded());
      const now = barStep(s.enemies[0]?.hp ?? 0); if (seen[seen.length - 1] !== now) seen.push(now);
    }
    expect(s.kills).toBe(1); expect(s.missilesOut.length).toBe(0);
    expect(seen.length).toBeGreaterThan(2); expect(seen[seen.length - 1]).toBe(0);
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeLessThan(seen[i - 1]);
    expect(barStep(DF.enemyHp)).toBe(BAR_STEPS); expect(barStep(0.01)).toBe(1);
  });

  it("enemy guns alone wear the fighter's shield and hull down until it explodes", () => {
    const s = quiet(); let lowest = s.shield + s.hull;
    for (let i = 0; i < 400 && s.phase === "fight"; i++) {
      s.bolts.push({ pos: v3(0, 0, -30), vel: v3(0, 0, 300), life: 1, mine: false, by: { name: "NOVA-07", country: "JP" } });
      stepDogfight(s, IDLE_INPUT, STEP, seeded()); s.sinceHit = 0;
      expect(s.shield + s.hull).toBeLessThanOrEqual(lowest); lowest = s.shield + s.hull;
    }
    expect(s.phase).toBe("down"); expect(s.torpHits).toBe(0); expect(s.downedBy).toEqual({ name: "NOVA-07", country: "JP" });
  });

  it("only a few asteroids hide a perk, one each, and every kind is out there", () => {
    const s = newDogfight(seeded(3)), hidden = s.rocks.filter(item => item.perk);
    expect(hidden.length).toBeGreaterThan(0); expect(hidden.length).toBeLessThan(s.rocks.length / 4);
    const kinds = new Set<string>(); for (let seed = 1; seed < 12; seed++) newDogfight(seeded(seed)).rocks.forEach(item => { if (item.perk) kinds.add(item.perk); });
    expect([...kinds].sort()).toEqual(["armor", "ghost", "salvo"]);
  });

  it("the pilot who shoots a perk asteroid apart gets its one perk for a minute, while its debris flies at the jet on their tail", () => {
    const s = quiet(); s.enemies.push(dummy(120, { mode: "attack", dir: v3(0, 0, -1), speed: 10 }));
    const events = open(s, "salvo");
    expect(s.perk).toBe("salvo"); expect(events.filter(event => event === "perk").length).toBe(1);
    expect(s.shards.length).toBe(DF.shardCount); expect(s.shards.every(shard => shard.target === 900)).toBe(true);
    // The chunks fly back past the fighter toward the jet behind it, which gains nothing from them.
    expect(s.shards[0].dir.z).toBeGreaterThan(0.9);
    expect(DF.perkTime).toBe(60); step(s, 58.5); expect(s.perk).toBe("salvo"); step(s, 1.6); expect(s.perk).toBeNull();
  });

  it("an ordinary asteroid gives no perk, and an enemy's shot never wins one", () => {
    const plain = quiet(); open(plain); expect(plain.rocksBroken).toBe(1); expect(plain.perk).toBeNull();
    const s = quiet(); s.rocks = [rock("armor")];
    for (let i = 0; i < 20; i++) { s.bolts.push({ pos: v3(0, 30, -120), vel: v3(0, -300, 0), life: 1, mine: false, by: { name: "NOVA-07", country: "JP" } }); stepDogfight(s, IDLE_INPUT, STEP, seeded()); }
    expect(s.perk).toBeNull(); expect(s.rocksBroken).toBe(0); expect(s.rocks.length).toBe(1);
  });

  it("invincible: guns, debris, asteroids and missiles do no damage for the minute, then they do again", () => {
    const s = quiet(); open(s, "armor");
    const full = s.shield + s.hull, foe = { name: "RAZOR-09", country: "BR" };
    for (let i = 0; i < 3; i++) {
      s.bolts.push({ pos: v3(0, 0, s.pos.z - 30), vel: v3(0, 0, 300), life: 1, mine: false, by: foe });
      s.debris.push({ id: 700 + i, pos: v3(0, 0, s.pos.z - 60), vel: v3(0, 0, 200), r: 5, life: 2, seed: 0 });
      s.torpedoes.push({ id: 750 + i, pos: v3(0, 0, s.pos.z + 80), dir: v3(0, 0, -1), life: 5, by: foe });
      step(s, 1.5);
    }
    expect(s.shield + s.hull).toBe(full); expect(s.torpHits).toBe(0); expect(s.phase).toBe("fight"); expect(s.torpedoes.length).toBe(0);
    step(s, 60); expect(s.perk).toBeNull();
    // Back in open space, clear of the hub that lies dead ahead of the start.
    s.pos = v3(0, 0, 0); step(s, 0.05);
    s.bolts.push({ pos: v3(0, 0, s.pos.z - 30), vel: v3(0, 0, 300), life: 1, mine: false, by: foe }); step(s, 0.5);
    expect(s.shield + s.hull).toBeLessThan(full);
  });

  it("double missiles: every launch sends twice as many, and either gun button fires both guns", () => {
    const launch = (perk: boolean) => {
      const s = quiet(); if (perk) open(s, "salvo");
      s.enemies.push(dummy(-300, { hp: 999 }));
      stepDogfight(s, { ...IDLE_INPUT, missile: true }, STEP, seeded()); step(s, DF.lockTime + 0.3);
      stepDogfight(s, { ...IDLE_INPUT, missile: true }, STEP, seeded());
      return s.missilesOut.length;
    };
    const plain = launch(false); expect(plain).toBeGreaterThan(0); expect(launch(true)).toBe(plain * 2);

    const guns = (perk: boolean) => {
      const s = quiet(); if (perk) { open(s, "salvo"); s.fireIn = s.altIn = 0; s.heat = 0; s.overheated = false; }
      const events: string[] = []; for (let i = 0; i < 30; i++) { stepDogfight(s, { ...IDLE_INPUT, fire: true }, STEP, seeded()); events.push(...s.events); s.events.length = 0; }
      return events;
    };
    expect(guns(false)).not.toContain("alt");
    expect(guns(true)).toContain("alt"); expect(guns(true)).toContain("fire");
  });

  it("invisible: other pilots only learn where the fighter is on a faint pulse every three seconds, and cannot lock a missile on it", () => {
    const s = quiet(); s.wave = 1; s.torpIn = 0; open(s, "ghost");
    s.enemies.push(dummy(300, { mode: "attack", dir: v3(0, 0, -1), speed: 40, hp: 999 }));
    expect(DF.ghostPulse).toBe(3);
    const pulses: number[] = []; let glimpse = { ...s.ghostSeen };
    for (let i = 0; i < 60 * 10; i++) {
      stepDogfight(s, { ...IDLE_INPUT, throttle: 1 }, STEP, seeded());
      if (s.events.includes("pulse")) { pulses.push(s.t); expect(length(v3(s.ghostSeen.x - s.pos.x, s.ghostSeen.y - s.pos.y, s.ghostSeen.z - s.pos.z))).toBeLessThan(3); glimpse = { ...s.ghostSeen }; }
      else expect(s.ghostSeen).toEqual(glimpse);
      expect(s.threat).toBeNull(); expect(s.alert).toBe(0); s.events.length = 0;
    }
    // One glimpse as the perk starts, then one every three seconds.
    expect(pulses.length).toBe(4);
    expect(pulses[2] - pulses[1]).toBeCloseTo(3, 1); expect(pulses[3] - pulses[2]).toBeCloseTo(3, 1);
    // Between pulses the fighter has flown on from where it was last seen.
    expect(length(v3(s.ghostSeen.x - s.pos.x, s.ghostSeen.y - s.pos.y, s.ghostSeen.z - s.pos.z))).toBeGreaterThan(5);
    // Seen normally, the same jet does start locking on.
    const plain = quiet(); plain.wave = 1; plain.torpIn = 0; plain.enemies.push(dummy(300, { mode: "attack", dir: v3(0, 0, -1), speed: 40, hp: 999 }));
    step(plain, 1); expect(plain.threat).not.toBeNull();
  });

  it("invisible: computer pilots never open fire on the fighter, and a missile already in the air loses it", () => {
    const hunter = () => dummy(-200, { mode: "attack", dir: v3(0, 0, 1), speed: 0, hp: 999, fireIn: 0 });
    const fired = (s: Dogfight) => { let shots = 0; for (let i = 0; i < 60 * 8; i++) { stepDogfight(s, brake, STEP, seeded()); shots += s.events.filter(event => event === "enemyFire").length; s.events.length = 0; } return shots; };
    const brake = { ...IDLE_INPUT, brake: true };
    // Seen normally, a jet with the fighter in its sights shoots and does damage.
    const plain = quiet(); plain.speed = 0; plain.throttle = 0; const full = plain.shield + plain.hull; plain.enemies.push(hunter());
    expect(fired(plain)).toBeGreaterThan(2); expect(plain.shield + plain.hull).toBeLessThan(full);
    // Invisible, the same jet holds its fire for the whole time, even right after each pulse.
    const s = quiet(); open(s, "ghost"); s.speed = 0; s.throttle = 0; s.enemies.push({ ...hunter(), pos: v3(s.pos.x, s.pos.y, s.pos.z - 200) });
    const before = s.shield + s.hull;
    expect(fired(s)).toBe(0); expect(s.shield + s.hull).toBe(before); expect(s.perk).toBe("ghost");
    // A shot fired just before the fighter vanished passes without doing damage.
    s.bolts.push({ pos: v3(s.pos.x, s.pos.y, s.pos.z - 30), vel: v3(0, 0, 300), life: 1, mine: false, by: { name: "RAZOR-09", country: "BR" } }); step(s, 0.5, brake);
    expect(s.shield + s.hull).toBe(before);
    // A missile launched before the fighter vanished flies on blind and never hits.
    s.torpedoes.push({ id: 760, pos: v3(s.pos.x, s.pos.y, s.pos.z + 60), dir: v3(0, 0, -1), life: 5, by: { name: "RAZOR-09", country: "BR" } });
    step(s, 2, brake);
    expect(s.torpHits).toBe(0); expect(s.shield + s.hull).toBe(before); expect(s.torpedoes.length).toBe(0); expect(s.alert).toBe(0);
  });
});

describe("four missiles and halo hubs", () => {
  const step = (s: Dogfight, seconds: number, input = IDLE_INPUT) => { for (let i = 0; i < seconds * 60; i++) stepDogfight(s, input, STEP, seeded()); };
  const still = () => { const s = newDogfight(seeded()); s.rocks = []; s.waveIn = Infinity; s.debrisIn = Infinity; s.torpIn = Infinity; s.speed = 0; s.throttle = 0; return s; };
  const brake = { ...IDLE_INPUT, brake: true };

  it("every craft starts with four missiles and they do not reload in flight", () => {
    expect(DF.missileRack).toBe(4);
    for (const craft of CRAFT) expect(newDogfight(seeded(), shipStats({ ...DEFAULT_BUILD, craft: craft.id })).missiles).toBe(4);
    const s = still(); s.missiles = 1; step(s, 40, brake);
    expect(s.missiles).toBe(1);
  });

  it("the double-missile perk adds four more on top of what is left", () => {
    const s = still(); s.missiles = 3;
    s.rocks = [{ id: 7000, pos: v3(0, 0, -120), r: 9, hp: 1, spin: 0, seed: 0.5, perk: "salvo" }];
    for (let i = 0; i < 120 && !s.perk; i++) stepDogfight(s, { ...IDLE_INPUT, fire: true, brake: true }, STEP, seeded());
    expect(s.perk).toBe("salvo"); expect(DF.perkMissiles).toBe(4); expect(s.missiles).toBe(7);
  });

  it("guns never run out: a pilot who rests the guns can keep shooting for the whole flight", () => {
    const s = still(); let shots = 0;
    for (let i = 0; i < 60 * 120; i++) { stepDogfight(s, { ...IDLE_INPUT, fire: !s.overheated, brake: true }, STEP, seeded()); shots += s.events.filter(event => event === "fire").length; s.events.length = 0; }
    expect(shots).toBeGreaterThan(300);
  });

  it("has a few halo hubs on the outer edge, well away from the start", () => {
    expect(HALOS.length).toBe(3);
    for (const hub of HALOS) expect(length(hub)).toBeGreaterThan(900);
  });

  it("a craft stopped in a halo hub cannot be hurt and is fully recharged in ten seconds", () => {
    const s = still(); s.pos = { ...HALOS[0] }; s.wave = 1; s.torpIn = 0; s.shield = 0; s.hull = 1; s.missiles = 0; s.torpHits = 1;
    s.enemies.push(dummy(HALOS[0].z + 200, { pos: v3(HALOS[0].x, HALOS[0].y, HALOS[0].z + 200), mode: "attack", fireIn: 0, hp: 999 }));
    expect(DF.haloCharge).toBe(10);
    step(s, 5, brake);
    expect(s.inHalo).toBe(true); expect(s.phase).toBe("fight"); expect(s.threat).toBeNull();
    expect(s.hull).toBeGreaterThan(s.ship.hull * 0.45); expect(s.hull).toBeLessThan(s.ship.hull); expect(s.missiles).toBe(2);
    step(s, 5.1, brake);
    expect(s.hull).toBe(s.ship.hull); expect(s.shield).toBe(s.ship.shield); expect(s.missiles).toBe(4); expect(s.torpHits).toBe(0);
  });

  it("outside the hub the same enemy does hurt the craft, and nothing recharges the hull", () => {
    const s = still(); s.pos = v3(HALOS[0].x, HALOS[0].y, HALOS[0].z + 150); s.wave = 1; s.shield = 0; s.hull = 60; s.missiles = 0;
    s.enemies.push(dummy(0, { pos: v3(s.pos.x, s.pos.y, s.pos.z + 200), mode: "attack", fireIn: 0, hp: 999 }));
    step(s, 8, brake);
    expect(s.inHalo).toBe(false); expect(s.hull).toBeLessThan(60); expect(s.missiles).toBe(0);
  });
});

describe("health and ammo hubs catch a craft", () => {
  const entering = () => { const s = newDogfight(() => 0.5); s.phase = "fight"; s.waveIn = 9999; s.enemies = []; s.rocks = []; return s; };
  it("stops a craft that flies in at full speed and draws it to the middle", () => {
    const s = entering(), hub = HALOS[0];
    s.pos = { x: hub.x, y: hub.y, z: hub.z + DF.haloR + 40 }; s.speed = 400;
    for (let i = 0; i < 60 && !s.inHalo; i++) stepDogfight(s, { ...IDLE_INPUT, throttle: 1, boost: true }, 1 / 60, () => 0.5);
    expect(s.inHalo).toBe(true);
    for (let i = 0; i < 90; i++) stepDogfight(s, { ...IDLE_INPUT, throttle: 1, boost: true }, 1 / 60, () => 0.5);
    expect(s.inHalo).toBe(true);
    expect(s.speed).toBe(0);
    expect(Math.hypot(s.pos.x - hub.x, s.pos.y - hub.y, s.pos.z - hub.z)).toBeLessThan(6);
  });
  it("makes a chasing missile explode on the hub, shaking it without hurting the craft", () => {
    const s = entering(), hub = HALOS[0];
    s.pos = { ...hub }; s.speed = 0;
    stepDogfight(s, { ...IDLE_INPUT, brake: true }, 1 / 60, () => 0.5);
    const hull = s.hull, shield = s.shield;
    s.torpedoes.push({ id: 900, pos: { x: hub.x, y: hub.y, z: hub.z + DF.haloR + 60 }, dir: { x: 0, y: 0, z: -1 }, life: 5, by: { name: "RAZOR-09", country: "BR" } });
    let shook = 0;
    for (let i = 0; i < 120; i++) { stepDogfight(s, { ...IDLE_INPUT, brake: true }, 1 / 60, () => 0.5); shook = Math.max(shook, s.haloHit); }
    expect(shook).toBeGreaterThan(1);
    expect(s.torpedoes.some(torp => torp.id === 900 && torp.life > 0)).toBe(false);
    expect(s.hull).toBeGreaterThanOrEqual(hull); expect(s.shield).toBeGreaterThanOrEqual(shield); expect(s.torpHits).toBe(0);
    for (let i = 0; i < 120; i++) stepDogfight(s, { ...IDLE_INPUT, brake: true }, 1 / 60, () => 0.5);
    expect(s.haloHit).toBe(0);
  });
  it("the aiming circle sits on the jet in the target box, and the guns shoot where it points", () => {
    const s = quiet(); expect(gunSight(s)).toBeNull();
    // A jet off to one side, still inside the target box: the circle leaves the middle of the screen and goes to it.
    s.enemies.push(dummy(-300, { pos: v3(40, 18, -300) })); run(s, 0.1);
    const sight = gunSight(s)!; expect(sight).not.toBeNull();
    expect(Math.hypot(sight.x - s.enemies[0].pos.x, sight.y - s.enemies[0].pos.y)).toBeLessThan(6);
    for (let i = 0; i < 600 && s.kills === 0; i++) stepDogfight(s, { ...IDLE_INPUT, fire: true }, STEP, seeded());
    expect(s.kills).toBe(1);
    // A jet far outside the box gets no circle: it rests straight ahead.
    const wide = quiet(); wide.enemies.push(dummy(-300, { pos: v3(260, 0, -300) })); run(wide, 0.1); expect(gunSight(wide)).toBeNull();
  });

  it("debris from an asteroid broken far ahead still reaches a jet behind the fighter", () => {
    expect(DF.shardSpeed * DF.shardLife).toBeGreaterThan(DF.boltSpeed * DF.boltLife);
    expect(DF.breakAt).toBeGreaterThanOrEqual(120);
  });
});

describe("linked jets: the gunner seat", () => {
  const press = (s: Dogfight, input: Partial<DogfightInput>, frames = 1) => { for (let i = 0; i < frames; i++) stepDogfight(s, { ...IDLE_INPUT, ...input }, STEP, seeded()); };
  it("one press links and faces the seat backward in an empty sky, the next lets go, and a held press does not flicker", () => {
    const s = newDogfight(seeded());
    press(s, { link: true });
    expect(s.linked).toBe(true); expect(Math.abs(s.turret.yaw)).toBeCloseTo(Math.PI); expect(s.events).toContain("link");
    press(s, { link: true }, 3);
    expect(s.linked).toBe(true);
    press(s, {}, 60); press(s, { link: true });
    expect(s.linked).toBe(false); expect(s.events).toContain("unlink");
  });
  it("the seat turns all the way round and its lasers go where it looks", () => {
    const s = newDogfight(seeded()); press(s, { link: true });
    let most = 0, least = 0;
    for (let i = 0; i < 60 * 4; i++) { press(s, { yaw: 1 }); most = Math.max(most, s.turret.yaw); least = Math.min(least, s.turret.yaw); }
    // Four seconds of full turn passes every direction: the angle wraps instead of stopping.
    expect(most).toBeGreaterThan(3); expect(least).toBeLessThan(-3);
    s.turret = { yaw: Math.PI, pitch: 0 }; s.bolts.length = 0; s.fireIn = 0;
    press(s, { fire: true });
    const mine = s.bolts.filter(bolt => bolt.mine), back = rotate(s.quat, v3(0, 0, 1));
    expect(mine.length).toBeGreaterThan(0);
    for (const bolt of mine) { const speed = Math.hypot(bolt.vel.x, bolt.vel.y, bolt.vel.z); expect((bolt.vel.x * back.x + bolt.vel.y * back.y + bolt.vel.z * back.z) / speed).toBeGreaterThan(0.9); }
  });
  it("lasers from the seat are endless: holding fire never overheats", () => {
    const s = newDogfight(seeded()); press(s, { link: true });
    press(s, { fire: true, alt: true }, 60 * 20);
    expect(s.heat).toBe(0); expect(s.overheated).toBe(false);
    const solo = newDogfight(seeded()); press(solo, { fire: true, alt: true }, 60 * 20);
    expect(solo.heat).toBeGreaterThan(0);
  });
  it("the gunner seat stabilizes against wingman turns and hits targets in its wider aim cone", () => {
    const s = quiet(); press(s, { link: true });
    const before = forward(aimQuat(s));
    press(s, {}, 60 * 2);
    const after = forward(aimQuat(s));
    // Wingman turns the craft underneath, yet the stabilized gunner sight stays nearly steady.
    expect(before.x * after.x + before.y * after.y + before.z * after.z).toBeGreaterThan(0.95);
    // A target outside the solo cone (0.2 rad) but inside GUNNER.assistCone (0.34 rad) gets a sight and takes hits.
    const shot = quiet(); press(shot, { link: true });
    shot.speed = 0; shot.throttle = 0;
    const aimDir = forward(aimQuat(shot));
    const off = rotate(aimQuat(shot), v3(Math.sin(0.27), 0, -Math.cos(0.27)));
    shot.enemies.push(dummy(0, { pos: v3(shot.pos.x + off.x * 260, shot.pos.y + off.y * 260, shot.pos.z + off.z * 260), speed: 0 }));
    press(shot, {}, 2);
    expect(gunSight(shot)).not.toBeNull();
    expect(aimDir.z).toBeGreaterThan(0.9);
    for (let i = 0; i < 60 * 5 && shot.kills === 0; i++) press(shot, { fire: true });
    expect(shot.kills).toBe(1);
  });
  it("the wingman flies the pair at a steady twin-engine pace and the shared bubble halves each hit", () => {
    const pair = newDogfight(seeded()), solo = newDogfight(seeded());
    press(pair, { link: true }); press(pair, {}, 60 * 6); press(solo, { throttle: 1 }, 60 * 6);
    expect(pair.phase).toBe("fight");
    // The pair keeps to the other jets' pace so they stay in reach of the seat's guns.
    expect(pair.speed).toBeGreaterThan(DF.enemySpeed * 0.7);
    expect(pair.speed).toBeLessThan(DF.enemySpeed * 1.2);
    expect(pair.speed).toBeLessThan(solo.speed);
    const boosted = newDogfight(seeded());
    press(boosted, { link: true }); press(boosted, { boost: true }, 60 * 6);
    expect(boosted.speed).toBeGreaterThan(pair.speed * 1.3);
    expect(GUNNER.shield).toBe(0.5);
  });
});

describe("linked jets stay in the fight", () => {
  const press = (s: Dogfight, input: Partial<DogfightInput>, frames = 1) => { for (let i = 0; i < frames; i++) stepDogfight(s, { ...IDLE_INPUT, ...input }, STEP, seeded()); };
  it("the seat opens facing the nearest jet and the wingman turns back to a jet left behind", () => {
    const s = quiet();
    s.enemies.push(dummy(0, { pos: v3(s.pos.x + 500, s.pos.y, s.pos.z + 700), speed: 0 }));
    press(s, { link: true });
    const to = v3(500, 0, 700), far = Math.hypot(to.x, to.z), look = forward(aimQuat(s));
    expect((look.x * to.x + look.z * to.z) / far).toBeGreaterThan(0.95);
    let closest = far;
    for (let i = 0; i < 60 * 25; i++) { press(s, {}); closest = Math.min(closest, Math.hypot(s.enemies[0].pos.x - s.pos.x, s.enemies[0].pos.y - s.pos.y, s.enemies[0].pos.z - s.pos.z)); }
    expect(closest).toBeLessThan(GUNNER.orbit + 60);
  });
  it("the wingman carries the pair to the zone to hold, and jets cannot link in explore flight", () => {
    const s = quiet(); s.mode = "hardpoint"; s.goal = v3(s.pos.x + 400, s.pos.y, s.pos.z + 500);
    press(s, { link: true });
    let closest = Infinity;
    for (let i = 0; i < 60 * 25; i++) { press(s, {}); closest = Math.min(closest, Math.hypot(s.goal!.x - s.pos.x, s.goal!.y - s.pos.y, s.goal!.z - s.pos.z)); }
    expect(closest).toBeLessThan(130);
    const calm = newDogfight(seeded(), undefined, [], "explore"); press(calm, { link: true });
    expect(calm.linked).toBe(false);
  });
  it("no debris is thrown at a linked pair", () => {
    const s = quiet(); s.wave = 1; s.debrisIn = 0.01;
    press(s, { link: true }); press(s, {}, 120);
    expect(s.debris).toHaveLength(0);
  });
});

describe("computer fighter flight spread and passes", () => {
  it("breaks off earlier for longer wide passes and does not rubber-band at 900 units", () => {
    const s = quiet(); s.speed = 0; s.throttle = 0;
    s.enemies.push(dummy(-175, { mode: "attack", speed: DF.enemySpeed, dir: v3(0, 0, 1), phase: 0.4 }));
    run(s, 0.2);
    expect(s.enemies[0].mode).toBe("break");
    expect(s.enemies[0].modeT).toBeGreaterThanOrEqual(DF.breakTime - 0.3);
    // At 1000 units out, a computer pilot flies at normal speed instead of 2.5x catch-up.
    const far = quiet(); far.speed = 0; far.throttle = 0;
    far.enemies.push(dummy(-1000, { mode: "attack", speed: DF.enemySpeed, dir: v3(0, 0, 1), phase: 0 }));
    const startZ = far.enemies[0].pos.z;
    run(far, 1);
    expect(Math.abs(far.enemies[0].pos.z - startZ)).toBeLessThan(DF.enemySpeed * 1.2);
  });
  it("multiple attacking fighters flank from different angles instead of stacking on one line", () => {
    const s = quiet(); s.speed = 0; s.throttle = 0;
    s.enemies.push(
      dummy(-550, { id: 901, mode: "attack", speed: DF.enemySpeed, dir: v3(0, 0, 1), phase: 0 }),
      dummy(-550, { id: 902, mode: "attack", speed: DF.enemySpeed, dir: v3(0, 0, 1), phase: Math.PI }),
    );
    run(s, 2.5);
    const sep = length(v3(s.enemies[0].pos.x - s.enemies[1].pos.x, s.enemies[0].pos.y - s.enemies[1].pos.y, s.enemies[0].pos.z - s.enemies[1].pos.z));
    expect(sep).toBeGreaterThan(40);
  });
});

import { LOW, hitBearing, lowSupplies, padGuide } from "@/lib/dogfight";

describe("recharge pads, low supplies, target sight and hit direction", () => {
  const still = () => { const s = quiet(); s.debrisIn = Infinity; s.torpIn = Infinity; s.speed = 0; s.throttle = 0; return s; };
  const brake = { ...IDLE_INPUT, brake: true };

  it("a recharge pad refills everything: shield, hull, torpedoes and gun heat", () => {
    const s = still(); s.pos = { ...HALOS[0] }; s.shield = 0; s.hull = 1; s.missiles = 0; s.heat = 1; s.overheated = true;
    run(s, DF.haloCharge + 0.2, brake);
    expect(s.shield).toBe(s.ship.shield); expect(s.hull).toBe(s.ship.hull); expect(s.missiles).toBe(DF.missileRack); expect(s.heat).toBe(0); expect(s.overheated).toBe(false);
  });

  it("sets a craft down level on the pad however it flew in", () => {
    const s = still(); s.pos = { ...HALOS[0] }; run(s, 0.4, { ...IDLE_INPUT, roll: 1, pitch: 1 });
    s.pos = { ...HALOS[0] }; run(s, DF.haloCatch, brake);
    expect(Math.abs(toLocal(s.quat, v3(0, 1, 0)).x)).toBeLessThan(0.05); expect(Math.abs(forward(s.quat).y)).toBeLessThan(0.05);
  });

  it("warns once when the hull or the torpedoes run low, and not while on a pad or exploring", () => {
    const s = still(); expect(lowSupplies(s)).toEqual([]);
    s.hull = s.ship.hull * LOW.hull; s.missiles = LOW.torpedoes;
    expect(lowSupplies(s)).toEqual(["hull", "torpedoes"]);
    stepDogfight(s, brake, STEP, seeded()); expect(s.events.filter(event => event === "low").length).toBe(1);
    s.events.length = 0; run(s, 1, brake); expect(s.events).not.toContain("low"); expect(s.low).toBe(true);
    expect(lowSupplies({ ...s, inHalo: true })).toEqual([]); expect(lowSupplies({ ...s, mode: "explore" })).toEqual([]);
    s.hull = s.ship.hull; s.missiles = DF.missileRack; expect(lowSupplies(s)).toEqual([]);
  });

  it("points at the nearest pad: dead ahead on the way out to it, behind once the craft has turned round", () => {
    const s = still(); s.pos = v3(0, 0, -500); const guide = padGuide(s);
    expect(guide.pad).toBe(0); expect(guide.dist).toBeCloseTo(Math.hypot(HALOS[0].y, HALOS[0].z + 500), 3); expect(Math.abs(guide.bearing)).toBeLessThan(0.1);
    s.quat = { x: 0, y: 1, z: 0, w: 0 };
    expect(Math.abs(padGuide(s).bearing)).toBeGreaterThan(Math.PI - 0.1);
  });

  it("the target sight slows the turn for fine aim and builds a torpedo lock faster", () => {
    const turned = (zoom: boolean) => { const s = still(); run(s, 0.5, { ...IDLE_INPUT, yaw: 1, zoom }); return forward(s.quat).x; };
    expect(turned(true)).toBeGreaterThan(0); expect(turned(true)).toBeLessThan(turned(false) * 0.6);
    const lock = (zoom: boolean) => { const s = still(); s.enemies.push(dummy(-300)); s.armed = true; run(s, 1, { ...IDLE_INPUT, brake: true, zoom }); return s.lock; };
    expect(lock(true)).toBeCloseTo(lock(false) * DF.zoomLock, 2);
    const s = still(); stepDogfight(s, { ...IDLE_INPUT, zoom: true }, STEP, seeded()); expect(s.zoomed).toBe(true); expect(s.events).toContain("zoomIn");
    stepDogfight(s, IDLE_INPUT, STEP, seeded()); expect(s.zoomed).toBe(false); expect(s.events).toContain("zoomOut");
  });

  it("marks which side a hit came from, and the mark fades", () => {
    const from = (pos: { x: number; y: number; z: number }) => {
      const s = still(); s.bolts.push({ pos, vel: { x: -pos.x * 4, y: -pos.y * 4, z: -pos.z * 4 }, life: 2, mine: false, by: { name: "RAZOR-09", country: "BR" } });
      run(s, 0.5, brake); return s;
    };
    expect(hitBearing(still())).toBeNull();
    expect(hitBearing(from(v3(60, 0, 0)))!).toBeCloseTo(Math.PI / 2, 1);
    expect(hitBearing(from(v3(-60, 0, 0)))!).toBeCloseTo(-Math.PI / 2, 1);
    expect(Math.abs(hitBearing(from(v3(0, 0, 60)))!)).toBeCloseTo(Math.PI, 1);
    const s = from(v3(60, 0, 0)); run(s, DF.hitShow + 0.1, brake); expect(hitBearing(s)).toBeNull();
  });

  it("the shield comes back fast once the craft has gone three seconds without a hit", () => {
    const s = still(); s.shield = 0; s.sinceHit = 0;
    expect(DF.regenDelay).toBe(3);
    run(s, 2.9, brake); expect(s.shield).toBe(0); expect(s.recharging).toBe(false);
    run(s, 0.3, brake); expect(s.recharging).toBe(true); expect(s.events).toContain("regen");
    run(s, s.ship.shield / DF.regen + 0.2, brake);
    expect(s.shield).toBe(s.ship.shield); expect(s.recharging).toBe(false); expect(s.events.filter(event => event === "shieldFull").length).toBe(1);
    expect(s.ship.shield / DF.regen).toBeLessThan(8);
  });
});
