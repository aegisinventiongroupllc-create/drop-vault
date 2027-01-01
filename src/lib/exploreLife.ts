/**
 * What makes an explore sector feel lived in: shuttles on curved trade lanes, speed gates on the routes, crystals and target drones to
 * shoot, and a ping when the craft comes close to a structure. Pure rules, no drawing and no sound; nothing here is scored, saved or won.
 */
import { EXPLORE_LANDMARKS, SUPPLY, SURGE, WARP, aimQuat, burst, length, toLocal, type Dogfight, type V3 } from "@/lib/dogfight";

export const LIFE = {
  // Traffic: shuttles fly out along a lane and back, at droneSpeed.
  drones: 9, droneSpeed: 240,
  // Speed gates: one on each of the first `rings` routes, about ringFar from the arrival point; flying within ringR of its middle counts.
  rings: 5, ringR: 170, ringFar: 2200,
  // Things to shoot: they come back `respawn` seconds after they burst. Target drones circle `orbit` out from their post.
  crystals: 12, targets: 5, crystalR: 26, targetR: 22, orbit: 90, respawn: 18,
  // The scope pings once when the craft comes within pingAt of a structure, and shows it for pingShow seconds.
  pingAt: 1500, pingShow: 1.4,
} as const;

export type SpotKind = "pad" | "station" | "ship" | "screen" | "gate";
export type Spot = { kind: SpotKind; at: V3 };
/** A curved route from the arrival point `a` to just short of a structure `c`, bent through `b`. */
export type Lane = { a: V3; b: V3; c: V3; long: number };
export type Drone = { lane: number; u: number; dir: 1 | -1; pos: V3; heading: V3 };
export type SpeedGate = { at: V3; axis: V3; /** 1 the moment it is flown through, fading to 0. */ flash: number };
export type Prop = { kind: "crystal" | "target"; home: V3; pos: V3; r: number; phase: number; hp: number; /** Seconds until it comes back; 0 while it is there. */ back: number };
export type ExploreLife = {
  lanes: Lane[]; drones: Drone[]; rings: SpeedGate[]; props: Prop[];
  /** Seconds since the last ping, where it was, and which structure the craft is near now (-1 for none). */
  ping: number; pingAt: V3 | null; near: number;
  /** Where the craft stood last step, how many wormholes the lanes were laid for, and counts for the display. */
  prev: V3; gates: number; broken: number; flown: number;
};

const add = (a: V3, b: V3, k = 1): V3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const unit = (a: V3): V3 => { const l = length(a) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };
const part = (n: number) => n - Math.floor(n);
function pathGap(a: V3, b: V3, c: V3): number {
  const ab = sub(b, a), l2 = ab.x * ab.x + ab.y * ab.y + ab.z * ab.z, ac = sub(c, a);
  const k = l2 ? Math.max(0, Math.min(1, (ac.x * ab.x + ac.y * ab.y + ac.z * ab.z) / l2)) : 0;
  return length(sub(c, add(a, ab, k)));
}

/** Every structure of an explore sector, fixed ones first: the landing pad, the station, the parts ships, the feed screen, then the wormholes. */
export function exploreSpots(s: Pick<Dogfight, "gates">): Spot[] {
  return [
    { kind: "pad", at: WARP.pad.at }, { kind: "station", at: EXPLORE_LANDMARKS.station.at },
    ...SUPPLY.ships.map(at => ({ kind: "ship" as const, at })), { kind: "screen", at: WARP.screen },
    ...s.gates.map(at => ({ kind: "gate" as const, at })),
  ];
}
const FIXED = 3 + SUPPLY.ships.length;

function layLane(to: V3, i: number): Lane {
  const a = { ...WARP.start }, way = sub(to, a), long = length(way), dir = unit(way);
  const side = unit(cross(dir, Math.abs(dir.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 })), lift = cross(dir, side);
  const b = add(add(add(a, way, 0.5), side, long * 0.2 * (i % 2 ? 1 : -1)), lift, long * 0.16 * (part(i * 0.618) - 0.5));
  // The lane stops short of the structure, so a shuttle turns back in front of it instead of flying into it.
  return { a, b, c: add(to, dir, -Math.min(long * 0.2, 420)), long };
}
/** A point on a lane, u from 0 (the arrival point) to 1 (the structure). */
export function lanePoint(lane: Lane, u: number): V3 {
  const v = 1 - u;
  return { x: v * v * lane.a.x + 2 * u * v * lane.b.x + u * u * lane.c.x, y: v * v * lane.a.y + 2 * u * v * lane.b.y + u * u * lane.c.y, z: v * v * lane.a.z + 2 * u * v * lane.b.z + u * u * lane.c.z };
}
/** The way a lane runs at u, toward the structure. */
export function laneWay(lane: Lane, u: number): V3 {
  return unit(add(add({ x: 0, y: 0, z: 0 }, sub(lane.b, lane.a), 1 - u), sub(lane.c, lane.b), u));
}

function layLanes(s: Pick<Dogfight, "gates">): Lane[] { return exploreSpots(s).map((spot, i) => layLane(spot.at, i)); }
/** The lanes shuttles fly: every route except the one into the giant feed screen. */
const droneLane = (i: number, lanes: number) => { const open = lanes - 1, k = i % open; return k >= FIXED - 1 ? k + 1 : k; };

export function newLife(s: Pick<Dogfight, "gates" | "pos">): ExploreLife {
  const lanes = layLanes(s);
  const drones: Drone[] = Array.from({ length: LIFE.drones }, (_, i) => {
    const lane = droneLane(i, lanes.length), u = part(i * 0.37 + 0.12), dir = i % 2 ? -1 : 1;
    const way = laneWay(lanes[lane], u);
    return { lane, u, dir, pos: lanePoint(lanes[lane], u), heading: dir > 0 ? way : { x: -way.x, y: -way.y, z: -way.z } };
  });
  // The pad stands in front of the feed screen, so their routes run together: the screen's own route gets no gate.
  const rings: SpeedGate[] = lanes.filter((_, i) => i !== FIXED - 1).slice(0, LIFE.rings).map(lane => { const u = Math.max(0.12, Math.min(0.5, LIFE.ringFar / lane.long)); return { at: lanePoint(lane, u), axis: laneWay(lane, u), flash: 0 }; });
  const props: Prop[] = Array.from({ length: LIFE.crystals + LIFE.targets }, (_, i) => {
    const lane = lanes[i % FIXED], u = Math.min(0.6, (500 + part(i * 0.41 + 0.2) * 2600) / lane.long);
    const off = unit({ x: Math.cos(i * 2.4), y: Math.sin(i * 1.7) * 0.6, z: Math.sin(i * 2.4) }), home = add(lanePoint(lane, u), off, 140 + part(i * 0.73) * 240);
    const target = i >= LIFE.crystals;
    return { kind: target ? "target" : "crystal", home, pos: { ...home }, r: target ? LIFE.targetR : LIFE.crystalR, phase: part(i * 0.29) * Math.PI * 2, hp: target ? 1 : 2, back: 0 };
  });
  return { lanes, drones, rings, props, ping: 99, pingAt: null, near: -1, prev: { ...s.pos }, gates: s.gates.length, broken: 0, flown: 0 };
}

/**
 * Advance the sector's life by dt seconds, after stepDogfight. Outside explore flight there is none. While the craft is docked, choosing
 * a country or in a jump everything waits, like the rest of the flight.
 */
export function stepLife(s: Dogfight, dt: number, random: () => number = Math.random): void {
  if (s.mode !== "explore") { s.life = null; return; }
  const life = s.life ??= newLife(s);
  // The sector grew or shrank: the routes to its wormholes are laid again; gates, crystals and counts stay.
  if (life.gates !== s.gates.length) { life.lanes = layLanes(s); life.gates = s.gates.length; life.drones.forEach((drone, i) => { drone.lane = droneLane(i, life.lanes.length); }); life.near = -1; }
  if (s.docked || s.choosing || s.warp || s.phase !== "fight") { life.prev = { ...s.pos }; return; }

  for (const drone of life.drones) {
    const lane = life.lanes[drone.lane];
    drone.u += drone.dir * LIFE.droneSpeed * dt / lane.long;
    if (drone.u >= 1) { drone.u = 1; drone.dir = -1; } else if (drone.u <= 0) { drone.u = 0; drone.dir = 1; }
    const way = laneWay(lane, drone.u);
    drone.pos = lanePoint(lane, drone.u); drone.heading = drone.dir > 0 ? way : { x: -way.x, y: -way.y, z: -way.z };
  }

  // --- Speed gates: flying through the ring pushes the craft on for a moment ---
  const moved = length(sub(s.pos, life.prev)) < 400;
  for (const ring of life.rings) {
    ring.flash = Math.max(0, ring.flash - dt);
    if (!moved || ring.flash > 0.4 || pathGap(life.prev, s.pos, ring.at) > LIFE.ringR) continue;
    ring.flash = 1; s.surge = SURGE.time; life.flown += 1; s.events.push("gate");
    burst(s, ring.at, 30, 150, 2, random, { x: ring.axis.x * 60, y: ring.axis.y * 60, z: ring.axis.z * 60 });
  }

  // --- Crystals and target drones: the pilot's own shots break them, and they come back later ---
  for (const prop of life.props) {
    if (prop.kind === "target") { const a = prop.phase + s.t * 0.5; prop.pos = add(prop.home, { x: Math.cos(a), y: Math.sin(a * 2) * 0.35, z: Math.sin(a) }, LIFE.orbit); }
    if (prop.back > 0) { prop.back = Math.max(0, prop.back - dt); if (prop.back === 0) prop.hp = prop.kind === "target" ? 1 : 2; continue; }
    for (const bolt of s.bolts) {
      if (!bolt.mine || bolt.life <= 0 || pathGap(add(bolt.pos, bolt.vel, -dt), bolt.pos, prop.pos) > prop.r + 4) continue;
      bolt.life = 0; prop.hp -= 1;
      if (prop.hp > 0) { burst(s, bolt.pos, 8, 40, 2, random); s.events.push("hit"); break; }
      prop.back = LIFE.respawn; life.broken += 1; s.events.push("shatter");
      burst(s, prop.pos, 34, 95, prop.kind === "target" ? 1 : 0, random);
      break;
    }
  }

  // --- Ping: once each time the craft comes close to a structure ---
  life.ping += dt;
  let near = -1, best: number = LIFE.pingAt;
  exploreSpots(s).forEach((spot, i) => { const gap = length(sub(spot.at, s.pos)); if (gap < best) { best = gap; near = i; } });
  if (near !== life.near) { life.near = near; if (near >= 0) { life.ping = 0; life.pingAt = { ...exploreSpots(s)[near].at }; s.events.push("ping"); } }
  life.prev = { ...s.pos };
}

/** The three places a pilot is always shown the way to: the nearest wormhole (every one picks any country), the landing pad and the station. */
export function exploreGuides(s: Pick<Dogfight, "gates" | "pos">): Spot[] {
  let gate: V3 | null = null, near = Infinity;
  for (const at of s.gates) { const gap = length(sub(at, s.pos)); if (gap < near) { near = gap; gate = at; } }
  return [...(gate ? [{ kind: "gate" as const, at: gate }] : []), { kind: "pad", at: WARP.pad.at }, { kind: "station", at: EXPLORE_LANDMARKS.station.at }];
}

/** How far toward the edge of the view (0 middle, 1 edge) a marker may sit. */
export const GUIDE_EDGE = 0.86;
/**
 * Where a place shows in the pilot's view: x right and y up, each -1..1. In view it sits on the place itself; otherwise it is pinned to the
 * edge (`off`) with `turn` the clock angle of the arrow that points to it (0 up, a quarter turn right). `aspect` is the view's width over
 * its height and `tanHalf` the tangent of half its upright angle.
 */
export function guideMark(s: Pick<Dogfight, "pos" | "quat" | "linked" | "turret">, at: V3, aspect: number, tanHalf: number = Math.tan(Math.PI / 6)): { x: number; y: number; off: boolean; turn: number; dist: number } {
  const to = sub(at, s.pos), dist = length(to), local = toLocal(aimQuat(s), to), depth = -local.z;
  const x = depth > 0 ? local.x / (depth * tanHalf * aspect) : 0, y = depth > 0 ? local.y / (depth * tanHalf) : 0;
  if (depth > 0 && Math.abs(x) < GUIDE_EDGE && Math.abs(y) < GUIDE_EDGE) return { x, y, off: false, turn: 0, dist };
  let dx = depth > 0 ? x : local.x, dy = depth > 0 ? y : local.y;
  const size = Math.hypot(dx, dy);
  // Dead astern has no side: the arrow points down, the quickest way to bring it round.
  if (size < 1e-6) { dx = 0; dy = -1; } else { dx /= size; dy /= size; }
  const k = GUIDE_EDGE / Math.max(Math.abs(dx), Math.abs(dy));
  return { x: dx * k, y: dy * k, off: true, turn: Math.atan2(dx, dy), dist };
}
