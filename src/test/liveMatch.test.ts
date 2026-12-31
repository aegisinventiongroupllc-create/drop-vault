import { describe, expect, it } from "vitest";
import { DF, HALOS, newDogfight, stepDogfight, IDLE_INPUT, type Dogfight } from "@/lib/dogfight";
import { LIVE, encodeClient, encodeServer, joinRoom, leaveRoom, newRoom, parseClient, parseServer, snapshot, spawnFor, stepRoom, takeFire, takePose, takeTorp, welcome, type Hello, type Room, type ServerMsg } from "@/lib/liveMatch";
import { openLive, type LiveLink, type Wire } from "@/lib/liveClient";
import { liveTeam, type LobbyPilot, type MatchCall } from "@/lib/matchLobby";
import { BOLT_SPEED } from "@/lib/shipBuild";

const hello = (id: string, team: 0 | 1, callsign = team ? "NOVA-22" : "VIPER-11"): Hello => ({ version: LIVE.version, match: "match-0001", id: `pilot-${id}-0001`, callsign, country: "US", craft: "aegis", team });
const level = { x: 0, y: 0, z: 0, w: 1 };
const pose = (room: Room, seat: number, pos = room.pilots.get(seat)!.pos, extra: { took?: number; seq?: number; evade?: boolean } = {}) => takePose(room, seat, { k: "p", pos, quat: level, speed: 0, evade: !!extra.evade, took: extra.took ?? 0, seq: extra.seq ?? 0 });
/** Two pilots on opposite teams, facing each other across the middle. */
function duel() { const room = newRoom("match-0001"), a = joinRoom(room, hello("a", 0))!, b = joinRoom(room, hello("b", 1))!; room.out.length = 0; return { room, a, b }; }
/** Steps the match while both pilots keep reporting, as their devices do. */
function run(room: Room, seconds: number) { for (let t = 0; t < seconds; t += LIVE.tick) { for (const pilot of room.pilots.values()) pose(room, pilot.seat); stepRoom(room, LIVE.tick); } }
const aimed = (from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }) => { const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }, l = Math.hypot(d.x, d.y, d.z); return { x: (d.x / l) * BOLT_SPEED, y: (d.y / l) * BOLT_SPEED, z: (d.z / l) * BOLT_SPEED }; };
const of = <K extends ServerMsg["k"]>(room: Room, k: K) => room.out.map(item => item.msg).filter((msg): msg is Extract<ServerMsg, { k: K }> => msg.k === k);

describe("shared match referee", () => {
  it("starts the two teams apart, facing each other", () => {
    const { a, b } = duel();
    expect(a.pos.z - b.pos.z).toBe(LIVE.spawnGap * 2);
    expect(spawnFor(0, 1).pos.x).not.toBe(spawnFor(0, 0).pos.x);
    expect(a.shield + a.hull).toBe(200);
  });

  it("rules a laser hit: shield first, by the gun's own damage, and tells both pilots", () => {
    const { room, a, b } = duel();
    // The device claims its own damage nowhere: only where the shot started and where it is going.
    expect(takeFire(room, a.seat, { k: "f", gun: 0, pos: a.pos, vel: aimed(a.pos, b.pos) })).toBe(true);
    run(room, 1);
    expect(b.shield).toBe(100 - 12); expect(b.hull).toBe(100);
    expect(of(room, "h")).toEqual([expect.objectContaining({ by: a.seat, on: b.seat, shield: 88, hull: 100 })]);
  });

  it("a shot that misses hurts nobody, and teammates cannot hurt each other", () => {
    const { room, a, b } = duel(), mate = joinRoom(room, hello("c", 0, "ECHO-33"))!;
    takeFire(room, a.seat, { k: "f", gun: 0, pos: a.pos, vel: aimed(a.pos, { x: 400, y: 300, z: b.pos.z }) });
    takeFire(room, a.seat, { k: "f", gun: 0, pos: a.pos, vel: aimed(a.pos, mate.pos) });
    run(room, 1);
    expect(b.shield).toBe(100); expect(mate.shield).toBe(100);
  });

  it("never lets a gun fire faster than it really can", () => {
    const { room, a, b } = duel();
    let accepted = 0;
    for (let i = 0; i < 200; i++) if (takeFire(room, a.seat, { k: "f", gun: 0, pos: a.pos, vel: aimed(a.pos, b.pos) })) accepted += 1;
    expect(accepted).toBe(LIVE.burst);
    // Over three seconds the twin cannons really fire about 27 bolts; a flood of 30 a tick gets no more than that plus the slack.
    for (let t = 0; t < 3; t += LIVE.tick) { for (let i = 0; i < 30; i++) if (takeFire(room, a.seat, { k: "f", gun: 0, pos: a.pos, vel: aimed(a.pos, { x: 0, y: 900, z: 0 }) })) accepted += 1; pose(room, a.seat); pose(room, b.seat); stepRoom(room, LIVE.tick); }
    expect(accepted).toBeLessThanOrEqual(LIVE.burst + Math.ceil(3 * (2 / 0.22) * LIVE.rateSlack) + 1);
  });

  it("holds back a jet that reports an impossible jump", () => {
    const { room, a } = duel(), from = { ...a.pos };
    pose(room, a.seat, { x: from.x, y: from.y, z: from.z - 50000 });
    expect(Math.abs(a.pos.z - from.z)).toBeLessThanOrEqual(LIVE.maxSpeed * 1.5 + 5);
    // An honest move at full boost for one report is accepted exactly.
    const { room: fair, a: honest } = duel(), next = { x: honest.pos.x, y: honest.pos.y, z: honest.pos.z - LIVE.maxSpeed * LIVE.poseEvery };
    pose(fair, honest.seat, next);
    expect(honest.pos).toEqual(next);
  });

  it("shoots a pilot down only when shield and hull are gone, and credits who did it", () => {
    const { room, a, b } = duel();
    for (let shot = 0; shot < 17 && b.alive; shot++) { takeFire(room, a.seat, { k: "f", gun: 0, pos: a.pos, vel: aimed(a.pos, b.pos) }); run(room, 0.9); }
    // 200 points of shield and hull at 12 a bolt: sixteen hits leave 8, the seventeenth ends it.
    expect(b.alive).toBe(false);
    expect(of(room, "h")).toHaveLength(17);
    expect(of(room, "d")).toEqual([{ k: "d", on: b.seat, by: a.seat }]);
    expect(snapshot(room, a.seat)).toEqual(expect.objectContaining({ rows: [] }));
  });

  it("a recharge pad shelters a pilot from shots and torpedoes", () => {
    const { room, a, b } = duel();
    b.pos = { ...HALOS[0] }; b.allowance = 0; a.pos = { x: HALOS[0].x, y: HALOS[0].y, z: HALOS[0].z + 300 };
    takeFire(room, a.seat, { k: "f", gun: 0, pos: a.pos, vel: aimed(a.pos, b.pos) });
    expect(takeTorp(room, a.seat, b.seat)).toBe(true);
    run(room, 4);
    expect(b.shield).toBe(100); expect(b.hull).toBe(100);
  });

  it("a torpedo deals 50 shield-first, comes from a rack of four, and a timed spin throws it off", () => {
    const { room, a, b } = duel();
    b.pos = { x: 0, y: 0, z: a.pos.z - 300 };
    expect(takeTorp(room, a.seat, b.seat)).toBe(true);
    expect(takeTorp(room, a.seat, b.seat)).toBe(false); // the rack needs a moment between launches
    run(room, 3);
    expect(b.shield).toBe(50);
    // Spinning as it arrives: it slides past.
    takeTorp(room, a.seat, b.seat);
    const near = () => room.torps.some(torp => Math.hypot(torp.pos.x - b.pos.x, torp.pos.y - b.pos.y, torp.pos.z - b.pos.z) < 60);
    for (let t = 0; t < 3; t += LIVE.tick) { pose(room, a.seat); pose(room, b.seat, b.pos, { evade: near() }); stepRoom(room, LIVE.tick); }
    expect(b.shield).toBeGreaterThanOrEqual(50);
    // Spinning the whole time is no shield: the next spin has to wait, so a third torpedo arriving between spins hits.
    b.shield = 100; b.sinceHit = 0; run(room, 1); takeTorp(room, a.seat, b.seat);
    for (let t = 0; t < 3; t += LIVE.tick) { pose(room, a.seat); pose(room, b.seat, b.pos, { evade: true }); stepRoom(room, LIVE.tick); }
    expect(b.shield).toBe(50);
    expect(a.missiles).toBe(DF.missileRack - 3);
    a.missiles = 0; run(room, 1);
    expect(takeTorp(room, a.seat, b.seat)).toBe(false);
  });

  it("takes a pilot's own report of damage from computer jets once, and never as healing", () => {
    const { room, a } = duel();
    pose(room, a.seat, a.pos, { took: 30, seq: 1 }); pose(room, a.seat, a.pos, { took: 30, seq: 1 });
    expect(a.shield).toBe(70); expect(a.ack).toBe(1);
    expect(parseClient(JSON.stringify(["p", 0, 0, 0, 0, 0, 0, 1, 0, 0, -50, 2]))).toBeNull();
  });

  it("the shield comes back by itself after five quiet seconds, the hull does not", () => {
    const { room, a } = duel();
    pose(room, a.seat, a.pos, { took: 130, seq: 1 });
    expect(a.shield).toBe(0); expect(a.hull).toBe(70);
    run(room, DF.regenDelay - 0.5); expect(a.shield).toBe(0);
    run(room, 3); expect(a.shield).toBeGreaterThan(20); expect(a.hull).toBe(70);
  });

  it("drops a silent pilot and tells the others", () => {
    const { room, a, b } = duel();
    for (let t = 0; t < LIVE.idle + 1; t += LIVE.tick) { pose(room, a.seat); stepRoom(room, LIVE.tick); }
    expect(room.pilots.has(b.seat)).toBe(false);
    expect(of(room, "o")).toEqual([{ k: "o", seat: b.seat }]);
    leaveRoom(room, a.seat); expect(room.pilots.size).toBe(0);
  });

  it("gives a pilot who reconnects their own seat back, and refuses a full match", () => {
    const { room, a } = duel();
    a.shield = 40;
    expect(joinRoom(room, hello("a", 0))).toBe(a);
    for (let i = 0; i < LIVE.seats; i++) joinRoom(room, { ...hello(`x${i}`, (i % 2) as 0 | 1), callsign: `ECHO-${10 + i}` });
    expect(room.pilots.size).toBe(LIVE.seats);
    expect(joinRoom(room, { ...hello("late", 0), callsign: "LYNX-77" })).toBeNull();
  });

  it("drops malformed messages in both directions", () => {
    expect(parseClient("not json")).toBeNull();
    expect(parseClient(JSON.stringify(["j", 1, "m", "p", "x", "US", "aegis", 0]))).toBeNull();
    expect(parseClient(JSON.stringify(["j", 1, "match-0001", "pilot-a-0001", "<b>hi</b>", "US", "aegis", 0]))).toBeNull();
    expect(parseClient(JSON.stringify(["p", 0, 0, 0, 0, 0, 0, 1, 1e9, 0, 0, 0]))).toBeNull();
    expect(parseClient(JSON.stringify(["f", 2, 0, 0, 0, 0, 0, -1100]))).toBeNull();
    expect(parseClient("x".repeat(LIVE.maxChars + 1))).toBeNull();
    expect(parseServer(JSON.stringify(["h", 0, 1, "lots", 0, 0, 0, 0]))).toBeNull();
    const { room, a, b } = duel(), fire = { k: "f" as const, gun: 1 as const, pos: { x: 1, y: 2, z: 3 }, vel: { x: 0, y: 0, z: -1100 } };
    expect(parseClient(encodeClient(fire))).toEqual(fire);
    expect(parseClient(encodeClient({ k: "j", hello: hello("a", 0) }))).toEqual({ k: "j", hello: hello("a", 0) });
    expect(parseServer(encodeServer(welcome(room, a)))).toEqual(expect.objectContaining({ k: "w", seat: a.seat, roster: [expect.objectContaining({ seat: b.seat, callsign: "NOVA-22", team: 1 })] }));
    expect(parseServer(encodeServer(snapshot(room, a.seat)!))).toEqual(expect.objectContaining({ k: "s", shield: 100, hull: 100, rows: [expect.objectContaining({ seat: b.seat })] }));
  });
});

describe("shared match on a device", () => {
  /** One referee and two devices wired straight to it, no network: what each sends reaches the rules, what the rules say reaches both. */
  function table() {
    const room = newRoom("match-0001"), wires: { wire: Wire; seat: number }[] = [];
    const connect = () => {
      const entry = { wire: null as unknown as Wire, seat: -1 };
      entry.wire = { onopen: null, onmessage: null, onclose: null, onerror: null, close: () => { if (entry.seat >= 0) leaveRoom(room, entry.seat); entry.seat = -1; },
        send: data => {
          const msg = parseClient(data); if (!msg) return;
          if (msg.k === "j") { const pilot = joinRoom(room, msg.hello)!; entry.seat = pilot.seat; entry.wire.onmessage?.({ data: encodeServer(welcome(room, pilot)) }); }
          else if (msg.k === "p") takePose(room, entry.seat, msg); else if (msg.k === "f") takeFire(room, entry.seat, msg); else takeTorp(room, entry.seat, msg.target);
        } };
      wires.push(entry); return entry.wire;
    };
    const deliver = () => {
      for (const { msg, skip } of room.out.splice(0)) for (const entry of wires) if (entry.seat >= 0 && entry.seat !== skip) entry.wire.onmessage?.({ data: encodeServer(msg) });
      for (const entry of wires) if (entry.seat >= 0) { const sky = snapshot(room, entry.seat); if (sky) entry.wire.onmessage?.({ data: encodeServer(sky) }); }
    };
    const seat = (id: string, team: 0 | 1, callsign: string) => ({ match: "match-0001", id: `pilot-${id}-0001`, callsign, country: "US", craft: "aegis" as const, team, seed: 7 });
    const sky = () => { const s = newDogfight(() => 0.5, undefined, [], "tdm"); s.rocks = []; s.waveIn = Infinity; s.debrisIn = Infinity; return s; };
    const one = { s: sky(), link: openLive(seat("a", 0, "VIPER-11"), connect) }, two = { s: sky(), link: openLive(seat("b", 1, "NOVA-22"), connect) };
    wires.forEach(entry => entry.wire.onopen?.());
    const frame = (inputs: [Partial<typeof IDLE_INPUT>, Partial<typeof IDLE_INPUT>] = [{}, {}], dt = 1 / 30) => {
      [one, two].forEach((device, at) => { stepDogfight(device.s, { ...IDLE_INPUT, ...inputs[at] }, dt, () => 0.5); device.link.sync(device.s, dt); });
      stepRoom(room, dt); deliver();
    };
    return { room, one, two, frame };
  }
  const rivalOf = (s: Dogfight) => s.enemies.find(enemy => enemy.live !== undefined);

  it("puts each real pilot in the other's sky, where the referee says they are", () => {
    const { one, two, frame } = table();
    for (let i = 0; i < 20; i++) frame();
    expect(one.link.status()).toBe("live"); expect(one.link.rivals()).toBe(1); expect(two.link.rivals()).toBe(1);
    expect(one.s.pos.z).toBeGreaterThan(0); expect(two.s.pos.z).toBeLessThan(0);
    const seen = rivalOf(one.s)!;
    expect(seen.pilot.name).toBe("NOVA-22");
    expect(Math.hypot(seen.pos.x - two.s.pos.x, seen.pos.y - two.s.pos.y, seen.pos.z - two.s.pos.z)).toBeLessThan(40);
  });

  it("one pilot's lasers bring the other down only by the referee's ruling, and both devices agree", () => {
    const { room, one, two, frame } = table();
    for (let i = 0; i < 10; i++) frame();
    // The second pilot holds still; the first flies straight at them, firing.
    let safety = 0;
    while (two.s.phase === "fight" && safety++ < 1500) frame([{ fire: true }, { brake: true }]);
    expect(two.s.phase).toBe("down");
    expect(two.s.downedBy).toEqual({ name: "VIPER-11", country: "US" });
    for (let i = 0; i < 5; i++) frame();
    expect(one.s.kills).toBe(1);
    expect(one.s.lastDown).toEqual({ name: "NOVA-22", country: "US" });
    expect(rivalOf(one.s)).toBeUndefined();
    // The hits were the referee's: shot by shot, never more than a laser bolt's damage at a time.
    expect([...room.pilots.values()].find(pilot => pilot.callsign === "NOVA-22")?.alive ?? false).toBe(false);
  });

  it("a device's own rules never damage a real pilot's jet", () => {
    const { one, frame } = table();
    for (let i = 0; i < 10; i++) frame();
    const seen = rivalOf(one.s)!;
    // With the line cut, the first pilot's shots pass through the rules of their own device only: the jet just leaves the sky.
    one.link.close(); frame([{ fire: true }, {}]); frame([{ fire: true }, {}]);
    expect(seen.hp).toBe(0); expect(one.s.kills).toBe(0);
    expect(rivalOf(one.s)).toBeUndefined();
  });

  it("with no referee in reach the flight carries on by itself", () => {
    const s = newDogfight(() => 0.5), link = openLive({ match: "match-0001", id: "pilot-a-0001", callsign: "VIPER-11", country: "US", craft: "aegis", team: 0, seed: 1 }, () => { throw new Error("offline"); });
    expect(link.status()).toBe("off");
    stepDogfight(s, IDLE_INPUT, 1 / 30, () => 0.5); link.sync(s, 1 / 30);
    expect(s.phase).toBe("fight"); expect(link.rivals()).toBe(0);
  });
});

describe("who shares a match", () => {
  const pilot = (id: string, skill: number): LobbyPilot => ({ id, callsign: `ECHO-${id}`, badge: "fan", craft: "aegis", rank: 1, country: "US", ai: false, skill });
  it("two real pilots always fly on opposite teams, and a pilot alone is not a shared match", () => {
    const call: MatchCall = { id: "match-0001", seed: 1, home: "US", members: [pilot("11", 1200), pilot("22", 1000)] };
    expect([liveTeam("11", call, "tdm"), liveTeam("22", call, "tdm")].sort()).toEqual([0, 1]);
    expect(liveTeam("33", call, "tdm")).toBeNull();
    expect(liveTeam("11", { ...call, members: [pilot("11", 1200)] }, "tdm")).toBeNull();
  });
});
