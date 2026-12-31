/**
 * Shared matches: the referee's rules and the messages between a pilot's device and the referee server.
 * Pure, so it is tested here and run unchanged by the referee server on the owner's own machine (game-server/).
 *
 * Each device flies its own jet and reports where it is; the referee checks that movement is possible, flies every shot and
 * torpedo itself, decides what hit, keeps every pilot's shield and hull and says who is down. Only seat numbers, generated
 * callsigns, craft, country and team travel: never text, pictures or account data.
 */
import { DF, GUNNER, HALOS, forward, length, type Q, type V3 } from "@/lib/dogfight";
import { BOLT_SPEED, CRAFT, LOADOUT, type CraftId } from "@/lib/shipBuild";

const GUNS = [CRAFT[0].primary, CRAFT[0].secondary] as const;
export const LIVE = {
  /** Raised whenever these rules or messages change: a device and a referee on different versions do not play together. */
  version: 1,
  /** The referee steps `tick` seconds at a time and sends everyone the sky every `snapEvery` steps; a device reports its jet every `poseEvery` seconds. */
  tick: 1 / 30, snapEvery: 2, poseEvery: 0.05,
  seats: 20, rooms: 200,
  /** The two teams start this far either side of the middle, facing each other, `spawnSide` apart within a team. */
  spawnGap: 450, spawnSide: 60,
  /** How close a shot must pass to hit, and how far from the jet the referee still accepts a shot's starting point. */
  hitR: DF.enemyR, muzzleSlack: 400,
  /** The fastest any craft can legally fly (boost, engine power and a linked pair included), with a little room for an uneven connection. */
  maxSpeed: DF.maxSpeed * LOADOUT.speed * DF.engineBoost * DF.boost * GUNNER.speed + DF.strafe,
  /** Shots a gun may have saved up, and how much faster than its real rate the referee still accepts. */
  burst: 4, rateSlack: 1.15,
  /** Seconds without a report before a pilot is taken out of the match, and the longest a match stays open. */
  idle: 12, maxAge: 30 * 60,
  /** The most damage from computer jets and asteroids one report may carry. */
  tookMax: 400,
  /** The longest message accepted from a device, in characters. */
  maxChars: 400,
} as const;

export type LivePilot = {
  seat: number; id: string; callsign: string; country: string; craft: CraftId; team: 0 | 1;
  pos: V3; quat: Q; speed: number; shield: number; hull: number; sinceHit: number; alive: boolean;
  missiles: number; missileIn: number; missileFill: number;
  /** Seconds left of a spin or backflip that throws off a torpedo, and when the next one may start. */
  evading: number; evadeIn: number;
  /** How far the jet may still move before its next report is held back, the match time of its last report, and the last damage report taken in. */
  allowance: number; posed: number; ack: number;
  tokens: [number, number];
};
export type LiveBolt = { by: number; team: 0 | 1; pos: V3; vel: V3; life: number; dmg: number };
export type LiveTorp = { by: number; team: 0 | 1; target: number; pos: V3; dir: V3; life: number };
export type Room = { id: string; t: number; pilots: Map<number, LivePilot>; bolts: LiveBolt[]; torps: LiveTorp[]; nextSeat: number; /** Messages waiting to go out: to everyone, or to everyone but `skip`. */ out: { msg: ServerMsg; skip?: number }[] };

/** What a device sends. */
export type Hello = { version: number; match: string; id: string; callsign: string; country: string; craft: CraftId; team: 0 | 1 };
export type ClientMsg =
  | { k: "j"; hello: Hello }
  | { k: "p"; pos: V3; quat: Q; speed: number; evade: boolean; took: number; seq: number }
  | { k: "f"; gun: 0 | 1; pos: V3; vel: V3 }
  | { k: "m"; target: number };
export type SeatInfo = { seat: number; callsign: string; country: string; craft: CraftId; team: 0 | 1 };
export type SkyRow = { seat: number; pos: V3; quat: Q; speed: number; shield: number; hull: number };
/** What the referee sends. */
export type ServerMsg =
  | { k: "w"; seat: number; pos: V3; facing: 0 | 1; roster: SeatInfo[] }
  | { k: "i"; pilot: SeatInfo }
  | { k: "o"; seat: number }
  | { k: "s"; ack: number; shield: number; hull: number; missiles: number; rows: SkyRow[] }
  | { k: "f"; seat: number; gun: 0 | 1; pos: V3; vel: V3 }
  | { k: "m"; seat: number; target: number; pos: V3; dir: V3 }
  | { k: "h"; by: number; on: number; shield: number; hull: number; from: V3 }
  | { k: "d"; on: number; by: number }
  | { k: "e"; why: "version" | "full" | "busy" | "bad" };

// --- Small maths ---
const add = (a: V3, b: V3, k = 1): V3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
const unit = (a: V3): V3 => { const l = length(a) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };
/** How close the straight path from a to b passes to c. */
export function pathGap(a: V3, b: V3, c: V3): number {
  const ab = sub(b, a), l2 = dot(ab, ab), t = l2 > 1e-9 ? Math.max(0, Math.min(1, dot(sub(c, a), ab) / l2)) : 0;
  return length(sub(c, add(a, ab, t)));
}
/** Turns a heading toward another by at most `step` radians. */
function steer(dir: V3, want: V3, step: number): V3 {
  const angle = Math.acos(Math.max(-1, Math.min(1, dot(dir, want))));
  if (angle <= step || angle < 1e-4) return want;
  const s = Math.sin(angle);
  return unit(add({ x: dir.x * Math.sin(angle - step) / s, y: dir.y * Math.sin(angle - step) / s, z: dir.z * Math.sin(angle - step) / s }, want, Math.sin(step) / s));
}
/** Inside a recharge pad nothing can hurt a craft. */
export const sheltered = (pos: V3) => HALOS.some(at => length(sub(pos, at)) < DF.haloR);
const FACING: readonly Q[] = [{ x: 0, y: 0, z: 0, w: 1 }, { x: 0, y: 1, z: 0, w: 0 }];
export const facingQuat = (facing: 0 | 1): Q => ({ ...FACING[facing] });
/** Where the nth pilot of a team starts: the teams face each other across the middle. */
export function spawnFor(team: 0 | 1, place: number): { pos: V3; facing: 0 | 1 } {
  const side = (place % 2 ? 1 : -1) * Math.ceil(place / 2) * LIVE.spawnSide;
  return { pos: { x: side, y: 0, z: team === 0 ? LIVE.spawnGap : -LIVE.spawnGap }, facing: team };
}

// --- The match ---
export const newRoom = (id: string): Room => ({ id, t: 0, pilots: new Map(), bolts: [], torps: [], nextSeat: 0, out: [] });
export const seatInfo = (pilot: LivePilot): SeatInfo => ({ seat: pilot.seat, callsign: pilot.callsign, country: pilot.country, craft: pilot.craft, team: pilot.team });

/** Seats a pilot. The same pilot joining again (a dropped connection) gets their seat back as it stands; a full match returns null. */
export function joinRoom(room: Room, hello: Hello): LivePilot | null {
  for (const pilot of room.pilots.values()) if (pilot.id === hello.id) { pilot.posed = room.t; return pilot; }
  if (room.pilots.size >= LIVE.seats) return null;
  const place = [...room.pilots.values()].filter(pilot => pilot.team === hello.team).length, spawn = spawnFor(hello.team, place);
  const pilot: LivePilot = {
    seat: room.nextSeat++, id: hello.id, callsign: hello.callsign, country: hello.country, craft: hello.craft, team: hello.team,
    pos: spawn.pos, quat: facingQuat(spawn.facing), speed: 0, shield: LOADOUT.shield, hull: LOADOUT.hull, sinceHit: 99, alive: true,
    missiles: DF.missileRack, missileIn: 0, missileFill: 0, evading: 0, evadeIn: 0, allowance: LIVE.maxSpeed, posed: room.t, ack: 0, tokens: [LIVE.burst, LIVE.burst],
  };
  room.pilots.set(pilot.seat, pilot);
  room.out.push({ msg: { k: "i", pilot: seatInfo(pilot) }, skip: pilot.seat });
  return pilot;
}
export function welcome(room: Room, pilot: LivePilot): ServerMsg {
  return { k: "w", seat: pilot.seat, pos: { ...pilot.pos }, facing: pilot.team, roster: [...room.pilots.values()].filter(other => other.seat !== pilot.seat).map(seatInfo) };
}
export function leaveRoom(room: Room, seat: number): void {
  if (!room.pilots.delete(seat)) return;
  room.bolts = room.bolts.filter(bolt => bolt.by !== seat); room.torps = room.torps.filter(torp => torp.by !== seat && torp.target !== seat);
  room.out.push({ msg: { k: "o", seat } });
}

/** Shield first, then hull: the same rule every hit in the game follows. `by` is the seat that scored it, or -1 for nobody the referee tracks. */
function damage(room: Room, pilot: LivePilot, amount: number, by: number, from: V3 | null): void {
  if (!pilot.alive || !(amount > 0)) return;
  const absorbed = Math.min(pilot.shield, amount);
  pilot.shield -= absorbed; pilot.hull = Math.max(0, pilot.hull - (amount - absorbed)); pilot.sinceHit = 0;
  if (by >= 0) room.out.push({ msg: { k: "h", by, on: pilot.seat, shield: pilot.shield, hull: pilot.hull, from: from ?? pilot.pos } });
  if (pilot.hull <= 0) { pilot.alive = false; room.torps = room.torps.filter(torp => torp.target !== pilot.seat && torp.by !== pilot.seat); room.out.push({ msg: { k: "d", on: pilot.seat, by } }); }
}

/**
 * A device's report of its own jet. A jet cannot have moved farther than the fastest craft flies: a report beyond that is held
 * back to what was possible. Damage from computer jets and asteroids is the pilot's own report: it can only cost them.
 */
export function takePose(room: Room, seat: number, msg: Extract<ClientMsg, { k: "p" }>): void {
  const pilot = room.pilots.get(seat); if (!pilot) return;
  const step = sub(msg.pos, pilot.pos), far = length(step);
  if (far > pilot.allowance + 5) { pilot.pos = add(pilot.pos, unit(step), pilot.allowance); pilot.allowance = 0; }
  else { pilot.pos = { ...msg.pos }; pilot.allowance = Math.max(0, pilot.allowance - far); }
  pilot.quat = { ...msg.quat }; pilot.speed = Math.min(msg.speed, LIVE.maxSpeed); pilot.posed = room.t;
  if (msg.evade && room.t >= pilot.evadeIn) { pilot.evading = DF.flipTime; pilot.evadeIn = room.t + DF.spinGap; }
  if (msg.seq > pilot.ack) { pilot.ack = msg.seq; damage(room, pilot, Math.min(msg.took, LIVE.tookMax), -1, null); }
}

/** A laser shot. The referee flies it with the gun's own speed, reach and damage, never the device's, and no gun fires faster than its real rate. */
export function takeFire(room: Room, seat: number, msg: Extract<ClientMsg, { k: "f" }>): boolean {
  const pilot = room.pilots.get(seat), gun = GUNS[msg.gun];
  if (!pilot || !pilot.alive || pilot.tokens[msg.gun] < 1) return false;
  const speed = length(msg.vel);
  if (speed < BOLT_SPEED * 0.5 || speed > BOLT_SPEED + LIVE.maxSpeed + 50) return false;
  pilot.tokens[msg.gun] -= 1;
  const pos = length(sub(msg.pos, pilot.pos)) <= LIVE.muzzleSlack ? { ...msg.pos } : { ...pilot.pos };
  room.bolts.push({ by: seat, team: pilot.team, pos, vel: { ...msg.vel }, life: gun.life, dmg: gun.damage });
  room.out.push({ msg: { k: "f", seat, gun: msg.gun, pos, vel: { ...msg.vel } }, skip: seat });
  return true;
}

/** A lock-on torpedo at a real pilot on the other team: one from the rack, flown by the referee. */
export function takeTorp(room: Room, seat: number, target: number): boolean {
  const pilot = room.pilots.get(seat), prey = room.pilots.get(target);
  if (!pilot || !prey || !pilot.alive || !prey.alive || prey.team === pilot.team || pilot.missiles < 1 || room.t < pilot.missileIn) return false;
  if (length(sub(prey.pos, pilot.pos)) > DF.lockRange * 1.3) return false;
  pilot.missiles -= 1; pilot.missileIn = room.t + DF.missileGap;
  const dir = unit(sub(prey.pos, pilot.pos)), pos = add(pilot.pos, dir, 10);
  room.torps.push({ by: seat, team: pilot.team, target, pos, dir, life: DF.torpLife });
  room.out.push({ msg: { k: "m", seat, target, pos, dir }, skip: seat });
  return true;
}

/** Where a jet is right now: its last report carried forward along its heading. */
const nowAt = (room: Room, pilot: LivePilot): V3 => add(pilot.pos, forward(pilot.quat), pilot.speed * Math.min(0.15, Math.max(0, room.t - pilot.posed)));

/** One step of the match: shields come back, pads refill, every shot and torpedo flies and the referee rules on what it hit. */
export function stepRoom(room: Room, dt: number): void {
  room.t += dt;
  for (const pilot of [...room.pilots.values()]) {
    if (room.t - pilot.posed > LIVE.idle) { leaveRoom(room, pilot.seat); continue; }
    pilot.allowance = Math.min(LIVE.maxSpeed * 1.5, pilot.allowance + LIVE.maxSpeed * dt * LIVE.rateSlack);
    pilot.evading = Math.max(0, pilot.evading - dt);
    GUNS.forEach((gun, at) => { pilot.tokens[at] = Math.min(LIVE.burst, pilot.tokens[at] + (gun.barrels / gun.fireEvery) * LIVE.rateSlack * dt); });
    if (!pilot.alive) continue;
    pilot.sinceHit += dt;
    if (sheltered(pilot.pos)) {
      pilot.shield = Math.min(LOADOUT.shield, pilot.shield + (LOADOUT.shield / DF.haloCharge) * dt); pilot.hull = Math.min(LOADOUT.hull, pilot.hull + (LOADOUT.hull / DF.haloCharge) * dt);
      if (pilot.missiles < DF.missileRack) { pilot.missileFill += (DF.missileRack / DF.haloCharge) * dt; if (pilot.missileFill >= 1) { pilot.missileFill -= 1; pilot.missiles += 1; } }
    } else if (pilot.sinceHit >= DF.regenDelay) pilot.shield = Math.min(LOADOUT.shield, pilot.shield + DF.regen * dt);
  }
  for (const bolt of room.bolts) {
    const from = bolt.pos; bolt.pos = add(bolt.pos, bolt.vel, dt); bolt.life -= dt;
    for (const pilot of room.pilots.values()) {
      if (!pilot.alive || pilot.team === bolt.team) continue;
      const at = nowAt(room, pilot);
      if (pathGap(from, bolt.pos, at) > LIVE.hitR) continue;
      bolt.life = 0;
      if (!sheltered(at)) damage(room, pilot, bolt.dmg, bolt.by, room.pilots.get(bolt.by)?.pos ?? from);
      break;
    }
  }
  room.bolts = room.bolts.filter(bolt => bolt.life > 0);
  for (const torp of room.torps) {
    const prey = room.pilots.get(torp.target);
    if (!prey || !prey.alive) { torp.life = 0; continue; }
    const at = nowAt(room, prey), from = torp.pos;
    torp.dir = steer(torp.dir, unit(sub(at, torp.pos)), DF.torpTurn * dt); torp.pos = add(torp.pos, torp.dir, DF.torpSpeed * dt); torp.life -= dt;
    if (pathGap(from, torp.pos, at) >= DF.playerR + DF.torpReach) continue;
    torp.life = 0;
    // Arriving during a spin or a backflip it slides past; a pad's shield stops it; at any other moment it hits.
    if (prey.evading <= 0 && !sheltered(at)) damage(room, prey, DF.torpDamage, torp.by, from);
  }
  room.torps = room.torps.filter(torp => torp.life > 0);
}

/** The sky as one pilot needs it: their own shield and hull by the referee's count, and every other jet still flying. */
export function snapshot(room: Room, seat: number): ServerMsg | null {
  const me = room.pilots.get(seat); if (!me) return null;
  const rows: SkyRow[] = [];
  for (const pilot of room.pilots.values()) if (pilot.seat !== seat && pilot.alive) rows.push({ seat: pilot.seat, pos: pilot.pos, quat: pilot.quat, speed: pilot.speed, shield: pilot.shield, hull: pilot.hull });
  return { k: "s", ack: me.ack, shield: me.shield, hull: me.hull, missiles: me.missiles, rows };
}

// --- Messages: short arrays of numbers. Everything arriving is outside data: anything malformed is dropped ---
const r1 = (n: number) => Math.round(n * 10) / 10, r4 = (n: number) => Math.round(n * 1e4) / 1e4;
const v = (a: V3) => [r1(a.x), r1(a.y), r1(a.z)], q = (a: Q) => [r4(a.x), r4(a.y), r4(a.z), r4(a.w)], d = (a: V3) => [r4(a.x), r4(a.y), r4(a.z)];
const num = (value: unknown, limit: number): value is number => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit;
const int = (value: unknown, low: number, high: number): value is number => Number.isInteger(value) && (value as number) >= low && (value as number) <= high;
const FAR = 1e6;
const vec = (a: unknown[], at: number, limit = FAR): V3 | null => (num(a[at], limit) && num(a[at + 1], limit) && num(a[at + 2], limit) ? { x: a[at] as number, y: a[at + 1] as number, z: a[at + 2] as number } : null);
function quat(a: unknown[], at: number): Q | null {
  if (!num(a[at], 1.01) || !num(a[at + 1], 1.01) || !num(a[at + 2], 1.01) || !num(a[at + 3], 1.01)) return null;
  const l = Math.hypot(a[at] as number, a[at + 1] as number, a[at + 2] as number, a[at + 3] as number);
  return l > 0.9 && l < 1.1 ? { x: (a[at] as number) / l, y: (a[at + 1] as number) / l, z: (a[at + 2] as number) / l, w: (a[at + 3] as number) / l } : null;
}
const CALLSIGN = /^[A-Z]{3,8}-\d{2}$/, MATCH_ID = /^[\w-]{8,64}$/;
const craftId = (value: unknown): CraftId | null => CRAFT.find(item => item.id === value)?.id ?? null;
const team = (value: unknown): value is 0 | 1 => value === 0 || value === 1;
function seatRow(a: unknown): SeatInfo | null {
  if (!Array.isArray(a) || !int(a[0], 0, 1e6) || typeof a[1] !== "string" || !CALLSIGN.test(a[1]) || typeof a[2] !== "string" || !/^([A-Z]{2})?$/.test(a[2]) || !team(a[4])) return null;
  const craft = craftId(a[3]); return craft ? { seat: a[0], callsign: a[1], country: a[2], craft, team: a[4] } : null;
}
const seatOut = (p: SeatInfo) => [p.seat, p.callsign, p.country, p.craft, p.team];
function list(raw: string, most: number): unknown[] | null {
  if (typeof raw !== "string" || raw.length > most) return null;
  try { const a: unknown = JSON.parse(raw); return Array.isArray(a) ? a : null; } catch { return null; }
}

export function encodeClient(m: ClientMsg): string {
  switch (m.k) {
    case "j": return JSON.stringify(["j", m.hello.version, m.hello.match, m.hello.id, m.hello.callsign, m.hello.country, m.hello.craft, m.hello.team]);
    case "p": return JSON.stringify(["p", ...v(m.pos), ...q(m.quat), r1(m.speed), m.evade ? 1 : 0, r1(m.took), m.seq]);
    case "f": return JSON.stringify(["f", m.gun, ...v(m.pos), ...v(m.vel)]);
    case "m": return JSON.stringify(["m", m.target]);
  }
}
export function parseClient(raw: string): ClientMsg | null {
  const a = list(raw, LIVE.maxChars); if (!a) return null;
  if (a[0] === "j") {
    const craft = craftId(a[6]);
    if (!int(a[1], 0, 1e6) || typeof a[2] !== "string" || !MATCH_ID.test(a[2]) || typeof a[3] !== "string" || !MATCH_ID.test(a[3]) || typeof a[4] !== "string" || !CALLSIGN.test(a[4]) || typeof a[5] !== "string" || !/^([A-Z]{2})?$/.test(a[5]) || !craft || !team(a[7])) return null;
    return { k: "j", hello: { version: a[1], match: a[2], id: a[3], callsign: a[4], country: a[5], craft, team: a[7] } };
  }
  if (a[0] === "p") {
    const pos = vec(a, 1), rot = quat(a, 4);
    if (!pos || !rot || !num(a[8], 1e5) || (a[8] as number) < 0 || (a[9] !== 0 && a[9] !== 1) || !num(a[10], 1e5) || (a[10] as number) < 0 || !int(a[11], 0, 1e9)) return null;
    return { k: "p", pos, quat: rot, speed: a[8] as number, evade: a[9] === 1, took: a[10] as number, seq: a[11] };
  }
  if (a[0] === "f") { const pos = vec(a, 2), vel = vec(a, 5, 1e5); return (a[1] === 0 || a[1] === 1) && pos && vel ? { k: "f", gun: a[1], pos, vel } : null; }
  if (a[0] === "m") return int(a[1], 0, 1e6) ? { k: "m", target: a[1] } : null;
  return null;
}
export function encodeServer(m: ServerMsg): string {
  switch (m.k) {
    case "w": return JSON.stringify(["w", m.seat, ...v(m.pos), m.facing, m.roster.map(seatOut)]);
    case "i": return JSON.stringify(["i", ...seatOut(m.pilot)]);
    case "o": return JSON.stringify(["o", m.seat]);
    case "s": return JSON.stringify(["s", m.ack, r1(m.shield), r1(m.hull), m.missiles, m.rows.map(row => [row.seat, ...v(row.pos), ...q(row.quat), r1(row.speed), r1(row.shield), r1(row.hull)])]);
    case "f": return JSON.stringify(["f", m.seat, m.gun, ...v(m.pos), ...v(m.vel)]);
    case "m": return JSON.stringify(["m", m.seat, m.target, ...v(m.pos), ...d(m.dir)]);
    case "h": return JSON.stringify(["h", m.by, m.on, r1(m.shield), r1(m.hull), ...v(m.from)]);
    case "d": return JSON.stringify(["d", m.on, m.by]);
    case "e": return JSON.stringify(["e", m.why]);
  }
}
export function parseServer(raw: string): ServerMsg | null {
  const a = list(raw, 20000); if (!a) return null;
  const seat = (value: unknown): value is number => int(value, 0, 1e6), health = (value: unknown): value is number => num(value, 1e4) && (value as number) >= 0;
  switch (a[0]) {
    case "w": {
      const pos = vec(a, 2); if (!seat(a[1]) || !pos || !team(a[5]) || !Array.isArray(a[6]) || a[6].length > LIVE.seats) return null;
      const roster = a[6].map(seatRow); return roster.every(Boolean) ? { k: "w", seat: a[1], pos, facing: a[5], roster: roster as SeatInfo[] } : null;
    }
    case "i": { const pilot = seatRow(a.slice(1)); return pilot ? { k: "i", pilot } : null; }
    case "o": return seat(a[1]) ? { k: "o", seat: a[1] } : null;
    case "s": {
      if (!int(a[1], 0, 1e9) || !health(a[2]) || !health(a[3]) || !int(a[4], 0, 99) || !Array.isArray(a[5]) || a[5].length > LIVE.seats) return null;
      const rows: SkyRow[] = [];
      for (const item of a[5]) {
        if (!Array.isArray(item)) return null;
        const pos = vec(item, 1), rot = quat(item, 4);
        if (!seat(item[0]) || !pos || !rot || !health(item[8]) || !health(item[9]) || !health(item[10])) return null;
        rows.push({ seat: item[0], pos, quat: rot, speed: item[8], shield: item[9], hull: item[10] });
      }
      return { k: "s", ack: a[1], shield: a[2], hull: a[3], missiles: a[4], rows };
    }
    case "f": { const pos = vec(a, 3), vel = vec(a, 6, 1e5); return seat(a[1]) && (a[2] === 0 || a[2] === 1) && pos && vel ? { k: "f", seat: a[1], gun: a[2], pos, vel } : null; }
    case "m": { const pos = vec(a, 3), dir = vec(a, 6, 1.01); return seat(a[1]) && seat(a[2]) && pos && dir ? { k: "m", seat: a[1], target: a[2], pos, dir } : null; }
    case "h": { const from = vec(a, 5); return seat(a[1]) && seat(a[2]) && health(a[3]) && health(a[4]) && from ? { k: "h", by: a[1], on: a[2], shield: a[3], hull: a[4], from } : null; }
    case "d": return seat(a[1]) && int(a[2], -1, 1e6) ? { k: "d", on: a[1], by: a[2] } : null;
    case "e": return a[1] === "version" || a[1] === "full" || a[1] === "busy" || a[1] === "bad" ? { k: "e", why: a[1] } : null;
    default: return null;
  }
}
/** How long a gun's shot lives, for drawing another pilot's shot. */
export const gunLife = (gun: 0 | 1) => GUNS[gun].life;
