/**
 * Cockpit dogfight preview: pure rules, no drawing and no sound, so a round can be tested.
 * Space uses the usual 3D convention: the fighter looks down -Z, +Y is up, +X is right.
 * It is a free look at a future game: nothing is saved, bought or won.
 */
import { STOCK, type Gun, type ShipStats } from "@/lib/shipBuild";
import type { ExploreLife } from "@/lib/exploreLife";

export type V3 = { x: number; y: number; z: number };
export type Q = { x: number; y: number; z: number; w: number };
/** 0 weapons, 1 shields, 2 engines. */
export type Power = 0 | 1 | 2;

export const DF = {
  // Flight feel
  pitch: 1.35, yaw: 1.15, roll: 2.1, stickSnap: 6,
  // boost is the double-tap surge: it multiplies the craft's top speed, so a locked-on boost flies near light speed without reaching it.
  minSpeed: 18, maxSpeed: 85, boost: 6.5, engineBoost: 1.3, strafe: 32, throttleRate: 0.7,
  // Cannons
  fireEvery: 0.22, boltSpeed: 1100, boltLife: 0.845, heatPerShot: 0.085, cool: 0.34, coolFast: 0.5, heatResume: 0.35,
  boltDamage: 12, weaponBoost: 1.2, converge: 320, assistCone: 0.2,
  // assistCone matches lockCone: while a jet is in the target box the guns aim at the point the aiming circle marks (gunSight).
  muzzle: { x: 1.1, y: -0.26, z: -3.7 },
  // Missiles
  missileGap: 0.6, missileLife: 6, missileReach: 13, seekRange: 320,
  lockRange: 850, lockCone: 0.2, lockHold: 1.6, lockTime: 3,
  // Defences
  shield: 100, hull: 100, regenDelay: 5, regen: 16, shieldBoost: 2.6, shieldArmor: 0.6, playerR: 4.5,
  // A fresh ship has 100 shield and 100 hull: four separate asteroid impacts take it down.
  rockDamage: 50, rockGrace: 1, solidDamage: 10000, respawn: 3,
  // Fast-flight warning: enough time to shoot or steer, without marking every rock in the normal view.
  rockWarnTime: 2.4, rockWarnRange: 1800, rockWarnLane: 42,
  // Interceptors
  waves: 3, waveGap: 2.8, enemyHp: 100, enemyShield: 100, enemyR: 8.5, enemySpeed: 62, enemyTurn: 1.05, enemyBolt: 300, enemyDamage: 12,
  enemyAim: 0.09, enemyRange: 460, breakAt: 185, breakTime: 4.5, breakFar: 820, rejoinAt: 1400, rejoinSpeed: 1.45, radar: 800,
  // Asteroids
  rocks: 46, field: 520, maxSparks: 520,
  // Asteroid debris: a broken asteroid throws unguided crystal chunks at the interceptor on the fighter's tail, who tries to dodge them
  shardRange: 440, shardSpeed: 290, shardLife: 3.4, shardReach: 12, shardCount: 5, shardSpread: 0.06, rearHold: 1.8,
  // How far ahead (seconds of debris flight) the sharpest pilot reacts, how close a chunk must pass to matter, and how hard they turn away
  dodgeSee: 0.7, dodgeGap: 26, dodgeTurn: 2,
  // Jets that turn and run so the pilot can chase them: how long they run, how far they get, and how much slower they fly
  runTime: 7, runFar: 820, runSpeed: 0.88,
  // Fast debris thrown at the fighter: unguided, aimed where the fighter is heading, so any change of course clears it
  debrisEvery: 12, debrisFrom: 540, debrisSpeed: 215, debrisLife: 6, debrisDamage: 12, debrisCount: 3, debrisSpread: 0.045, debrisNear: 70,
  // Enemy torpedoes: launched by an attacking interceptor (one on the tail first), they steer after the fighter until they arrive or burn out
  torpEvery: 10, torpNear: 160, torpRange: 520, torpSpeed: 185, torpTurn: 1.5, torpLife: 8, torpDamage: 50, torpReach: 4, torpMax: 2,
  // Before launching, the interceptor needs torpLock seconds locking on; losing it breaks the lock.
  // Damage drains shields before hull; missile counts never override remaining defenses.
  torpLock: 3, flybyFrom: 210, flybySpeed: 150,
  // The spin: a roll lasting spinTime that throws off a torpedo only if it arrives during the roll; spinGap is the wait from one spin to the next,
  // so a spin made too early cannot be repeated in time. spinCue is the seconds-to-impact at which the display says to spin.
  spinTime: 0.5, spinGap: 1.6, spinCue: 0.42,
  // The brake: held, any craft stops quickly and stays still. The backflip: a half loop then a half roll, ending level and facing back the way
  // it came; like the spin it throws off a torpedo that arrives while it is under way. flipGap is the wait from one flip to the next.
  brakeRate: 7, flipTime: 0.7, flipLoop: 0.7, flipGap: 2.5,
  // A few asteroids (perkShare of them) each hide one perk. It goes to the pilot whose guns break that asteroid, never to the jet behind them.
  // A perk lasts perkTime seconds. While invisible the fighter shows as a faint pulse every ghostPulse seconds, for ghostShow seconds:
  // that is the only moment other pilots learn where it is.
  perkShare: 0.14, perkTime: 60, ghostPulse: 3, ghostShow: 0.6,
  // Every craft carries missileRack missiles and they do not reload in flight; guns never run out. The double-missile perk adds perkMissiles
  // on top of what is left. Halo hubs float haloRing out from the start: inside one (within haloR) nothing can hurt the craft, and shield,
  // hull and missiles refill from empty to full in haloCharge seconds.
  missileRack: 4, perkMissiles: 4, haloR: 70, haloRing: 950, haloCharge: 10,
  // A hub catches a craft arriving at any speed and holds it for haloCatch seconds; a missile exploding on the hub shakes it for haloShake seconds.
  haloCatch: 2.5, haloShake: 1.2,
  // How close to the station's hull a craft must be to dock.
  dockReach: 260,
  // The target sight: while it is held the craft turns at zoomTurn of its usual rate for fine aim, and a torpedo lock builds zoomLock times faster.
  zoomTurn: 0.45, zoomLock: 1.6,
  // How long the mark showing where a hit came from stays up.
  hitShow: 1.4,
} as const;

/** tdm: clear every wave. ctf: carry beacons to a hub. hardpoint: hold the marked zone. cvf: creators against fans, one life each. */
export type GameMode = "tdm" | "ctf" | "hardpoint" | "cvf" | "explore";
/**
 * Explore flight: no fighting. Country wormholes stand on a ring at the outer edge (`ring` out, `r` wide); they start to glow white from
 * `glow` away. Flying into one is a `time`-second light-speed jump that pops the craft out at the middle of the next sector, facing the
 * big feed screen, with the landing pad under it.
 */
export const WARP = { gates: 6, ring: 16000, r: 320, glow: 2000, time: 4.2, start: { x: 0, y: 0, z: 1800 }, screen: { x: -6500, y: 2600, z: -14500 }, pad: { at: { x: -6500, y: 600, z: -11800 }, r: 280 },
  /** The feed board is solid: how far it reaches each side of WARP.screen, below and above it, and how close a craft may come to its face. */
  wall: { wide: 5700, low: 7500, high: 6300, gap: 160 } } as const;
/** A speed gate in explore flight: flying through one multiplies the craft's speed by `boost` for `time` seconds. */
export const SURGE = { time: 2.4, boost: 2.2 } as const;
/** Peaceful asteroid drift is independent of the fighter's throttle and STOP switch. */
export const EXPLORE_DRIFT = 18;
/** Where the wormholes stand: evenly round the outer edge, beyond the station and the globe and clear of both, alternately above and below the flight level. */
/** The last wormhole leads anywhere: flying in stops the craft at its mouth until the pilot picks a country or backs out. */
export const ANY_GATE = WARP.gates;
export function warpGates(count: number = WARP.gates + 1): V3[] {
  return Array.from({ length: count }, (_, i) => { const a = Math.PI / 3 + (i / count) * Math.PI * 2; return { x: Math.sin(a) * WARP.ring, y: i % 2 ? -220 : 260, z: -Math.cos(a) * WARP.ring }; });
}
/** Active explorers in this sector, not accounts or bots. Bounded space, never an MMO capacity claim. */
export function exploreLayout(pilots: number): { count: number; radius: number } {
  const n = Number.isFinite(pilots) ? Math.max(1, Math.floor(pilots)) : 1;
  return { count: n < 8 ? 3 : n < 20 ? 4 : n < 40 ? 5 : n < 80 ? 6 : 7,
    radius: WARP.ring + Math.min(3600, Math.max(0, Math.log2(n / 4)) * 600) };
}
/** Layout eases between sizes; never move a gate under a nearby pilot or during a destination choice/jump. */
export function resizeExplore(s: Dogfight, dt: number): void {
  if (s.mode !== "explore" || s.warp || s.choosing || s.docked || s.gates.some(g => length(sub(s.pos, g)) < WARP.glow + 400)) return;
  const target = exploreLayout(s.explorers), radius = Math.hypot(s.gates[0]?.x ?? WARP.ring, s.gates[0]?.z ?? 0);
  const next = radius + clamp(target.radius - radius, -40 * dt, 40 * dt);
  // Rebalance entrances only while the pilot is clear of them; the ring's radius eases at 40 units a second.
  const wanted = warpGates(target.count).map(g => ({ x: g.x * next / WARP.ring, y: g.y, z: g.z * next / WARP.ring }));
  if (s.gates.length !== target.count) s.gates = warpGates(target.count).map(g => ({ x: g.x * radius / WARP.ring, y: g.y, z: g.z * radius / WARP.ring }));
  s.gates.forEach((g, i) => { g.x = wanted[i].x; g.y = wanted[i].y; g.z = wanted[i].z; });
}
/**
 * What each game asks for. Capture the Beacon: fly within beaconGrab of the beacon (placed beaconFar away) and carry it into any halo hub,
 * `beacons` times. Orbital Hardpoint: stay inside the zone (zoneR wide, placed zoneFar away) for zoneHold seconds in all; it moves after
 * every zoneMove seconds held. Creators vs Fans: teamSize a side and nobody comes back; `sky` opposing jets fight the pilot at a time while
 * the rest of the two teams trade one pilot every duelEvery seconds out of sight.
 */
/**
 * Linked jets: a wingman's craft locks on underneath and flies the pair while the player takes the glass gunner seat.
 * `turn` is how fast the seat swings (radians a second, all the way round), `pitch` how far it looks up or down, `speed` the pair's extra pace on two engines,
 * `wingTurn` the heavier turn rate of the joined pair, `assistCone` the gunner's wider sight/lock cone,
 * `shield` the share of each hit that gets through the pair's bubble, `gap` the seconds between link and unlink presses,
 * `cruise` the throttle the wingman holds so the pair flies at the other jets' pace, `orbit` how far from the nearest jet the wingman turns back to it.
 */
export const GUNNER = { turn: 2.4, pitch: 1.35, speed: 1.25, wingTurn: 0.55, assistCone: 0.34, shield: 0.5, gap: 0.6, cruise: 0.3, orbit: 300 } as const;
export const GAME = { beacons: 3, beaconFar: 620, beaconGrab: 45, zoneR: 130, zoneFar: 420, zoneHold: 45, zoneMove: 15, teamSize: 10, sky: 3, duelEvery: 9 } as const;

/**
 * Supplies only a recharge pad gives back: the hull at or under `hull` of full, or `torpedoes` or fewer left in the rack, is running low.
 * The shield is not one of them: it comes back by itself once the craft stops taking hits.
 */
export const LOW = { hull: 0.4, torpedoes: 1 } as const;
export type Supply = "hull" | "torpedoes";

/** The pink halo hubs on the outer edge of the battle: one dead ahead of the start, the others spread evenly round the ring. */
export const HALOS: readonly V3[] = [0, 1, 2].map(i => { const a = -Math.PI / 2 + (i * Math.PI * 2) / 3; return { x: Math.cos(a) * DF.haloRing, y: [60, -50, 20][i], z: Math.sin(a) * DF.haloRing }; });

/**
 * The two places a pilot can fly to and circle: the home station and the pink DTT globe. Each is solid out to `r`,
 * so a fighter that reaches one crashes instead of passing through. They never shoot or score.
 */
export const LANDMARKS = {
  station: { at: { x: 1400, y: 220, z: -2600 }, r: 330 },
  globe: { at: { x: -420, y: 330, z: -2100 }, r: 330 },
} as const;
/** Explore destinations occupy separate bearings; combat keeps its original landmarks. */
export const EXPLORE_LANDMARKS = {
  station: { at: { x: 4500, y: 700, z: -5000 }, r: 330 },
  globe: { at: { x: WARP.start.x, y: 1200, z: WARP.start.z + 18000 }, r: 1650 },
} as const;
export const landmarksFor = (s: Pick<Dogfight, "mode">) => s.mode === "explore" ? EXPLORE_LANDMARKS : LANDMARKS;

/** armor: nothing damages the craft. salvo: twice the missiles and both guns together. ghost: unseen except for a faint pulse. */
export type PerkKind = "armor" | "salvo" | "ghost";
export const PERKS: readonly PerkKind[] = ["armor", "salvo", "ghost"];
/** Who flies an interceptor. These are computer pilots: a call sign and a home flag. */
export type Pilot = { name: string; country: string };
export type Enemy = { pilot: Pilot; id: number; pos: V3; dir: V3; speed: number; hp: number; shield?: number; sinceHit?: number; mode: "attack" | "break" | "run"; modeT: number; breakDir: V3; phase: number; fireIn: number; bank: number; /** Missiles that have hit this craft (statistics only). */ hits?: number; /** Break-aways so far; every second one becomes a run the pilot can chase. */ passes?: number; /** A real pilot in a shared match (their seat number): the referee server moves this jet and decides its damage, never this device. */ live?: number };
/** A player's bolt carries its gun's damage and effects; `struck` lists the interceptors a piercing bolt already went through. */
export type Bolt = { pos: V3; vel: V3; life: number; mine: boolean; /** Drawn as the second gun; looks only. */ alt?: boolean; by?: Pilot; dmg?: number; size?: number; pierce?: boolean; blast?: number; stun?: number; siphon?: number; struck?: number[]; /** A real pilot's shot shown on this device: looks only, the referee server decides whether it hit. */ ghost?: boolean; /** Already reported to the referee server. */ sent?: boolean };
/** A chunk of asteroid debris. It flies straight; `target` only records who it was thrown toward (0 for nobody), `passed` that it has gone by them. */
export type Shard = { pos: V3; dir: V3; target: number; life: number; passed?: boolean };
/** A fast chunk of debris on a straight path toward where the fighter was heading. It never steers. */
export type Debris = { id: number; pos: V3; vel: V3; r: number; life: number; seed: number; passed?: boolean };
/** An enemy torpedo chasing the fighter. `spent` means a well-timed spin threw it off: it flies on straight and burns out. */
export type Torpedo = { id: number; pos: V3; dir: V3; life: number; by: Pilot; spent?: boolean; /** A real pilot's torpedo shown on this device: it warns and can be thrown off, but only the referee server decides its damage. */ ghost?: boolean };
export type Missile = { pos: V3; dir: V3; target: number; life: number; dmg: number; blast: number; speed: number; turn: number; /** Already reported to the referee server. */ sent?: boolean };
export type Rock = { id: number; pos: V3; r: number; hp: number; spin: number; seed: number; /** The one perk hidden in this asteroid, if any. */ perk?: PerkKind };
export type RockWarning = { id: number; pos: V3; distance: number; eta: number };
export type Respawn = { left: number; total: number };
export type Spark = { pos: V3; vel: V3; life: number; max: number; hue: 0 | 1 | 2 };
export type DogfightEvent = "grab" | "capture" | "zone" | "mateDown" | "foeDown" | "link" | "unlink" | "warpIn" | "warpOut" | "warpPick" | "haloIn" | "haloOut" | "low" | "regen" | "shieldFull" | "zoomIn" | "zoomOut" | "fire" | "alt" | "flak" | "enemyFire" | "hit" | "boom" | "rock" | "shard" | "shardHit" | "dodge" | "missile" | "deny" | "arm" | "lock" | "incoming" | "evade" | "torpedo" | "spin" | "spun" | "torpHit" | "locking" | "lockTick" | "alarm" | "shield" | "hull" | "crash" | "overheat" | "power" | "wave" | "cleared" | "won" | "down" | "perk" | "perkEnd" | "pulse" | "gate" | "shatter" | "ping" | "hazard" | "respawn";
export type DogfightInput = { pitch: number; yaw: number; roll: number; throttle: number; strafe: number; boost: boolean; fire: boolean; alt: boolean; missile: boolean; /** One press starts a spin. */ spin?: boolean; /** Held: stop and stand still. */ brake?: boolean; /** One press starts a backflip. */ flip?: boolean; power: Power | null; /** One press links with the wingman or lets go. */ link?: boolean; /** Held: the target sight. */ zoom?: boolean };
export const IDLE_INPUT: DogfightInput = { pitch: 0, yaw: 0, roll: 0, throttle: 0, strafe: 0, boost: false, fire: false, alt: false, missile: false, spin: false, brake: false, flip: false, power: null };

export type Dogfight = {
  t: number; phase: "fight" | "won" | "down";
  /** The fighter the player built in the hangar. */
  ship: ShipStats;
  pos: V3; quat: Q; rates: { p: number; y: number; r: number }; speed: number; throttle: number; slide: number; boosting: boolean;
  shield: number; hull: number; sinceHit: number; jolt: number; joltKind: 0 | 1;
  heat: number; overheated: boolean; power: Power; fireIn: number; fired: number; altIn: number; altFired: number;
  missiles: number; missileIn: number; reloadIn: number; lockId: number; lock: number;
  /** Guided third weapons: one press switches the target box on (green), holding the target fills `lock` to 1 (red), the next press launches. */
  armed: boolean;
  /** Fast debris flying at the fighter, seconds until the next volley, and volleys flown clear of. */
  debris: Debris[]; debrisIn: number; evaded: number;
  /** Enemy torpedoes in flight and seconds until the next launch. */
  torpedoes: Torpedo[]; torpIn: number;
  /** The interceptor locking on before it launches, and how long it has held the lock. */
  threat: { id: number; by: Pilot; t: number } | null;
  /** Missiles that have hit the fighter, seconds to the next alarm sound, and the warning level: 0 clear, 1 being locked, 2 missile in flight. */
  torpHits: number; alarmIn: number; alert: 0 | 1 | 2;
  /** The interceptor flying past after shooting the fighter down, for the pilot to watch. */
  flyby: number | null;
  /** Seconds left of the spin in progress, seconds until the next spin is allowed, and which way it rolls. */
  spin: number; spinIn: number; spinDir: 1 | -1;
  /** Seconds left of the backflip in progress and seconds until the next one is allowed. */
  flip: number; flipIn: number;
  /** The perk in use and its seconds left; where other pilots last saw an invisible fighter, and seconds since that glimpse. */
  perk: PerkKind | null; perkT: number; ghostSeen: V3; pulse: number;
  /** Seconds before another asteroid crash can hurt, so scraping along one rock counts once. */
  bumpIn: number;
  /** Seconds until the nearest torpedo arrives if nothing changes, or null when none is closing. For the display only. */
  eta: number | null;
  wave: number; waveIn: number; kills: number; deaths: number; rocksBroken: number;
  /** Debris in flight, kills it scored, volleys the pursuer dodged, and seconds the rear view stays open to watch. */
  shards: Shard[]; shardKills: number; dodges: number; rearView: number;
  /** The last interceptor shot down, and what ended the round: a pilot, an asteroid, a solid structure, or nothing yet. */
  lastDown: Pilot | null; downedBy: Pilot | "rock" | "solid" | null;
  /** An environment crash holds the craft for three seconds, then returns it through a wormhole. */
  respawn: Respawn | null;
  /** The nearest asteroid on a collision course during fast flight; the HUD and scene only display it. */
  hazard: RockWarning | null;
  /** A referee-owned shared match keeps its own down rules until referee respawns are implemented. */
  shared: boolean;
  enemies: Enemy[]; bolts: Bolt[]; missilesOut: Missile[]; rocks: Rock[]; sparks: Spark[]; events: DogfightEvent[]; nextId: number;
  /** The pilots flying the interceptors this round (taken in turn when given), how many have launched, and each one's kills and deaths. */
  foes: Pilot[]; spawned: number; board: Record<string, ScoreLine>;
  /** Inside a halo hub right now, and the part of the next missile already refilled there. */
  inHalo: boolean; haloFill: number;
  /** Which hub the craft is in (-1 for none), the seconds left of the hub's catch, and the seconds left of its shake after a missile exploded on it. */
  haloAt: number; haloHold: number; haloHit: number;
  /** The target sight is up; the shield is refilling by itself; supplies only a pad gives back (hull, torpedoes) are running low. */
  zoomed: boolean; recharging: boolean; low: boolean;
  /** Which way the last hit came from (a direction in space, from the craft toward its source) and the seconds since it landed. */
  hitFrom: V3 | null; hitAge: number;
  /** Docked at the station: the whole fight stands still until the pilot deploys again. */
  docked?: boolean;
  /** The game being played. `goal` is the beacon or the zone to reach (null while a beacon is carried), `score` the beacons delivered, `held` the seconds spent in the zone. */
  mode: GameMode; goal: V3 | null; carrying: boolean; score: number; held: number;
  /** Creators vs Fans: teammates still flying, opposing pilots not yet met, and seconds to the next trade between them. */
  team: Pilot[]; reserve: Pilot[]; duelIn: number;
  /** Linked jets: the wingman flies and the player is in the gunner seat, looking `turret.yaw` round from the nose (any angle) and `turret.pitch` up. */
  linked: boolean; turret: { yaw: number; pitch: number }; linkIn: number;
  /** Explore flight: the wormholes of this sector, the jump in progress (which wormhole, seconds flown), how close the nearest wormhole is (0 far, 1 at its mouth) and which one, and the wormhole last flown through. */
  gates: V3[]; warp: { gate: number; t: number } | null; gateNear: number; gateAt: number; arrived: number;
  /** Held at the mouth of the pick-any-country wormhole while the pilot chooses where to go. */
  choosing: boolean;
  /** Live, ephemeral presence count for this sector. No connection means one local explorer. */
  explorers: number; selectedGate: number;
  /** Seconds left of a speed gate's push, and everything that makes an explore sector feel lived in (lib/exploreLife); null outside explore flight. */
  surge: number; life: ExploreLife | null;
};
/** One pilot's line on the round's scoreboard. */
export type ScoreLine = { pilot: Pilot; kills: number; deaths: number };
export type ScoreRow = ScoreLine & { you: boolean };

export const v3 = (x = 0, y = 0, z = 0): V3 => ({ x, y, z });
const add = (a: V3, b: V3, k = 1): V3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
export const length = (a: V3) => Math.hypot(a.x, a.y, a.z);
const unit = (a: V3): V3 => { const l = length(a) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export function rotate(q: Q, a: V3): V3 {
  const u = { x: q.x, y: q.y, z: q.z }, t = cross(u, a), tt = cross(u, t);
  return { x: a.x + 2 * (q.w * t.x + tt.x), y: a.y + 2 * (q.w * t.y + tt.y), z: a.z + 2 * (q.w * t.z + tt.z) };
}
function qmul(a: Q, b: Q): Q {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}
const turn = (axis: "x" | "y" | "z", angle: number): Q => ({ x: 0, y: 0, z: 0, w: Math.cos(angle / 2), [axis]: Math.sin(angle / 2) } as Q);
export const forward = (q: Q) => rotate(q, v3(0, 0, -1));
/** A point in the pilot's own frame: +x right, +y up, -z ahead. */
export function toLocal(q: Q, a: V3): V3 { return rotate({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, a); }

const CALL_SIGNS = ["VIPER", "NOVA", "GHOST", "RAZOR", "COMET", "FURY", "ORBIT", "BLAZE", "ECHO", "TITAN", "ONYX", "PULSE", "HAVOC", "LYNX", "DRIFT", "SABLE"] as const;
/** Home flags for computer pilots; none is a blocked region. */
export const PILOT_COUNTRIES = ["US", "BR", "MX", "GB", "FR", "DE", "ES", "IT", "JP", "KR", "IN", "NG", "ZA", "AU", "CA", "AR", "CO", "PH", "TR", "SE", "PL", "UA", "EG", "TH"] as const;
export function newPilot(random: () => number): Pilot {
  const pick = <T,>(list: readonly T[]) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  return { name: `${pick(CALL_SIGNS)}-${String(1 + Math.floor(random() * 98)).padStart(2, "0")}`, country: pick(PILOT_COUNTRIES) };
}

function randomDir(random: () => number): V3 {
  const z = random() * 2 - 1, a = random() * Math.PI * 2, r = Math.sqrt(1 - z * z);
  return { x: Math.cos(a) * r, y: Math.sin(a) * r, z };
}
/** Swing a heading toward a wanted one by at most `step` radians. */
function steerDir(dir: V3, want: V3, step: number): V3 {
  const c = clamp(dot(dir, want), -1, 1), angle = Math.acos(c);
  if (angle <= step || angle < 1e-4) return want;
  let side = sub(want, { x: dir.x * c, y: dir.y * c, z: dir.z * c });
  if (length(side) < 1e-4) side = cross(dir, Math.abs(dir.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0));
  side = unit(side);
  return unit(add({ x: dir.x * Math.cos(step), y: dir.y * Math.cos(step), z: dir.z * Math.cos(step) }, side, Math.sin(step)));
}
/** Shortest distance from point c to the path a→b, so fast shots cannot skip through a target. */
function pathGap(a: V3, b: V3, c: V3): number {
  const ab = sub(b, a), l2 = dot(ab, ab), k = l2 ? clamp(dot(sub(c, a), ab) / l2, 0, 1) : 0;
  return length(sub(c, add(a, ab, k)));
}

export function burst(s: Dogfight, at: V3, count: number, power: number, hue: 0 | 1 | 2, random: () => number, drift: V3 = v3()) {
  for (let i = 0; i < count; i++) {
    const max = 0.3 + random() * 0.7;
    s.sparks.push({ pos: { ...at }, vel: add(drift, randomDir(random), power * (0.25 + random())), life: max, max, hue: i % 5 === 0 ? 2 : hue });
  }
  if (s.sparks.length > DF.maxSparks) s.sparks.splice(0, s.sparks.length - DF.maxSparks);
}

function placeRock(s: Dogfight, rock: Rock, random: () => number, far: boolean) {
  const reach = far ? DF.field * (0.75 + random() * 0.25) : 150 + random() * (DF.field - 150);
  rock.pos = add(s.pos, randomDir(random), reach);
  rock.r = 6 + random() * random() * 24; rock.hp = Math.ceil(rock.r / 6); rock.spin = (random() - 0.5) * 0.8; rock.seed = random();
  // Taken from the asteroid's own seed, so no extra random draw: a few hide a perk, an even share of each kind.
  rock.perk = rock.seed < DF.perkShare ? PERKS[Math.min(PERKS.length - 1, Math.floor(rock.seed / DF.perkShare * PERKS.length))] : undefined;
}

/** Put the beacon or the zone `far` from the fighter, roughly level with it and clear of the station and the globe. */
function placeGoal(s: Dogfight, random: () => number, far: number) {
  for (let tries = 0; tries < 6; tries++) {
    const way = randomDir(random), at = add(s.pos, unit({ x: way.x, y: way.y * 0.25, z: way.z }), far);
    s.goal = at;
    if (Object.values(LANDMARKS).every(mark => length(sub(at, mark.at)) > mark.r + GAME.zoneR + 40) && HALOS.every(hub => length(sub(at, hub)) > DF.haloR + GAME.zoneR)) return;
  }
}

/** What is left of each team in Creators vs Fans, the pilot included. */
export const teamsLeft = (s: Dogfight) => ({ mine: (s.phase === "down" ? 0 : 1) + s.team.length, theirs: s.enemies.length + s.reserve.length });

export function newDogfight(random: () => number = Math.random, ship: ShipStats = STOCK, foes: Pilot[] = [], mode: GameMode = "tdm", team: Pilot[] = []): Dogfight {
  const s: Dogfight = {
    t: 0, phase: "fight", ship, pos: mode === "explore" ? { ...WARP.start } : v3(), quat: { x: 0, y: 0, z: 0, w: 1 }, rates: { p: 0, y: 0, r: 0 }, speed: 45, throttle: 0.55, slide: 0, boosting: false,
    shield: ship.shield, hull: ship.hull, sinceHit: 99, jolt: 0, joltKind: 0,
    heat: 0, overheated: false, power: 0, fireIn: 0, fired: 0, altIn: 0, altFired: 0,
    missiles: DF.missileRack, missileIn: 0, reloadIn: ship.heavy.reload, lockId: 0, lock: 0, armed: false,
    debris: [], debrisIn: DF.debrisEvery, evaded: 0,
    torpedoes: [], torpIn: 8, threat: null, torpHits: 0, alarmIn: 0, alert: 0, flyby: null, spin: 0, spinIn: 0, spinDir: 1, flip: 0, flipIn: 0, eta: null, bumpIn: 0,
    perk: null, perkT: 0, ghostSeen: v3(), pulse: 99,
    wave: 0, waveIn: 1.5, kills: 0, deaths: 0, rocksBroken: 0,
    shards: [], shardKills: 0, dodges: 0, rearView: 0, lastDown: null, downedBy: null,
    respawn: null, hazard: null, shared: false,
    enemies: [], bolts: [], missilesOut: [], rocks: [], sparks: [], events: [], nextId: 1,
    foes, spawned: 0, board: {}, inHalo: false, haloFill: 0, haloAt: -1, haloHold: 0, haloHit: 0,
    zoomed: false, recharging: false, low: false, hitFrom: null, hitAge: 99,
    mode, goal: null, carrying: false, score: 0, held: 0,
    team: mode === "cvf" ? team.slice(0, GAME.teamSize - 1) : [], reserve: mode === "cvf" ? foes.slice(0, GAME.teamSize) : [], duelIn: GAME.duelEvery,
    linked: false, turret: { yaw: 0, pitch: 0 }, linkIn: 0,
    gates: mode === "explore" ? warpGates(exploreLayout(1).count) : [], warp: null, gateNear: 0, gateAt: -1, arrived: -1, choosing: false, explorers: 1, selectedGate: -1, surge: 0, life: null,
  };
  for (let i = 0; i < DF.rocks; i++) { const rock: Rock = { id: s.nextId++, pos: v3(), r: 8, hp: 1, spin: 0, seed: 0 }; placeRock(s, rock, random, false); s.rocks.push(rock); }
  if (mode === "ctf") placeGoal(s, random, GAME.beaconFar); else if (mode === "hardpoint") placeGoal(s, random, GAME.zoneFar);
  for (const mate of s.team) lineOf(s, mate);
  for (const foe of s.reserve) lineOf(s, foe);
  return s;
}

/** How many interceptors a wave brings. */
export const waveSize = (wave: number) => 2 + wave;

function spawnWave(s: Dogfight, random: () => number, only?: Pilot) {
  // Games without a last wave keep sending the third wave's strength.
  const ahead = forward(s.quat), wave = Math.min(s.wave, DF.waves);
  for (let i = 0; i < (only ? 1 : waveSize(wave)); i++) {
    const out = unit(add(ahead, randomDir(random), 0.75)), pos = add(s.pos, out, 430 + random() * 170);
    // The round's own pilots fly in turn, so one who is shot down can come back in a later wave; without a roster each jet gets a new pilot.
    const pilot = only ? { ...only } : s.foes.length ? { ...s.foes[s.spawned % s.foes.length] } : newPilot(random);
    s.spawned += 1; lineOf(s, pilot);
    s.enemies.push({
      pilot, id: s.nextId++, pos, dir: unit(sub(s.pos, pos)), speed: DF.enemySpeed + wave * 5 + random() * 8, hp: DF.enemyHp, shield: DF.enemyShield, sinceHit: 99,
      mode: "attack", modeT: 0, breakDir: v3(1, 0, 0), phase: random() * 6.28, fireIn: 1.5 + random() * 2, bank: 0,
    });
  }
}

/** A pilot's scoreboard line, started the first time they are seen. */
function lineOf(s: Dogfight, pilot: Pilot): ScoreLine { return s.board[pilot.name] ??= { pilot: { ...pilot }, kills: 0, deaths: 0 }; }

/**
 * Everyone in the round in order: most kills first, then fewest deaths, then call sign. The player's own line carries `you`.
 * A pilot shot down by an asteroid still counts one death.
 */
export function scoreboard(s: Dogfight, me: Pilot): ScoreRow[] {
  const rows: ScoreRow[] = [{ pilot: me, kills: s.kills, deaths: s.deaths || (s.phase === "down" ? 1 : 0), you: true }, ...Object.values(s.board).map(line => ({ ...line, you: false }))];
  return rows.sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || Number(b.you) - Number(a.you) || a.pilot.name.localeCompare(b.pilot.name));
}

function hurt(s: Dogfight, damage: number, random: () => number, by: Pilot | "rock" | "solid", from?: V3) {
  if (s.phase !== "fight" || s.perk === "armor" || s.inHalo) return;
  // Where the hit came from is kept for the display, so the pilot knows which way to break.
  if (from) { const way = sub(from, s.pos); if (length(way) > 1e-6) { s.hitFrom = unit(way); s.hitAge = 0; } }
  const taken = (s.power === 1 ? damage * DF.shieldArmor : damage) * (s.linked ? GUNNER.shield : 1);
  s.sinceHit = 0; s.jolt = 1;
  if (s.shield > 0) {
    s.shield -= taken; s.joltKind = 0; s.events.push("shield");
    if (s.shield < 0) { s.hull += s.shield; s.shield = 0; }
  } else { s.hull -= taken; s.joltKind = 1; s.events.push("hull"); }
  if (s.hull <= 0) {
    s.hull = 0; s.phase = "down"; s.downedBy = by === "rock" || by === "solid" ? by : { ...by }; s.deaths += 1; s.hazard = null;
    const environment = by === "rock" || by === "solid";
    const pilot = environment ? null : by;
    if (environment && s.mode !== "cvf" && !s.shared) s.respawn = { left: DF.respawn, total: DF.respawn };
    if (pilot) lineOf(s, pilot).kills += 1;
    s.events.push("down"); burst(s, add(s.pos, forward(s.quat), 6), 60, 60, 1, random);
    if (pilot) startFlyby(s, pilot);
  }
}

/** A solid structure is not a bumper: the craft explodes instead of being pushed away. Armor still protects the pilot. */
function solidCrash(s: Dogfight, at: V3, random: () => number) {
  if (s.phase !== "fight") return;
  if (s.perk === "armor") { s.speed = 0; s.slide = 0; return; }
  s.events.push("crash"); hurt(s, DF.solidDamage, random, "solid", at); s.speed = 0; s.slide = 0;
}

/** Return from an environment crash with a fresh ship, keeping the sector and the round's objectives. */
function respawnPlayer(s: Dogfight, random: () => number) {
  s.pos = s.mode === "explore" ? { ...WARP.start } : v3(); s.quat = { x: 0, y: 0, z: 0, w: 1 };
  // Do not drop the new ship back inside the rock that just destroyed it.
  for (const rock of s.rocks) placeRock(s, rock, random, true);
  s.rates = { p: 0, y: 0, r: 0 }; s.speed = DF.minSpeed; s.throttle = 0.2; s.slide = 0; s.boosting = false;
  s.shield = s.ship.shield; s.hull = s.ship.hull; s.sinceHit = 99; s.jolt = 0; s.hitFrom = null; s.hitAge = 99;
  s.heat = 0; s.overheated = false; s.fireIn = 0; s.altIn = 0; s.missiles = DF.missileRack; s.missileIn = 0; s.reloadIn = s.ship.heavy.reload;
  s.lockId = 0; s.lock = 0; s.armed = false; s.threat = null; s.torpIn = 8; s.torpHits = 0; s.alarmIn = 0; s.alert = 0;
  s.spin = 0; s.spinIn = 0; s.flip = 0; s.flipIn = 0; s.bumpIn = DF.rockGrace; s.perk = null; s.perkT = 0; s.surge = 0;
  s.linked = false; s.turret = { yaw: 0, pitch: 0 }; s.linkIn = 0; s.inHalo = false; s.haloAt = -1; s.haloHold = 0; s.haloFill = 0;
  s.bolts = []; s.missilesOut = []; s.torpedoes = []; s.debris = []; s.shards = []; s.sparks = []; s.hazard = null;
  s.warp = null; s.choosing = false; s.docked = false; s.flyby = null; s.downedBy = null; s.respawn = null; s.phase = "fight";
  s.events.push("respawn");
}
/** The pilot who won is brought round behind the wreck and sent straight past it, close enough to watch. */
function startFlyby(s: Dogfight, by: Pilot) {
  const winner = s.enemies.find(enemy => enemy.hp > 0 && enemy.live === undefined && enemy.pilot.name === by.name);
  if (!winner) return;
  const ahead = forward(s.quat);
  winner.pos = add(add(add(s.pos, ahead, -DF.flybyFrom), rotate(s.quat, v3(1, 0, 0)), 34), rotate(s.quat, v3(0, 1, 0)), 13); winner.dir = ahead; winner.bank = 0;
  s.flyby = winner.id;
}

/** The perk hidden in an asteroid goes to the pilot who broke it. It starts at once, replaces any perk in use and lasts perkTime. */
function grantPerk(s: Dogfight, kind: PerkKind) {
  s.perk = kind; s.perkT = DF.perkTime; s.ghostSeen = { ...s.pos }; s.pulse = 0; s.events.push("perk");
  // Double missiles: more are loaded on top of whatever is left, and each launch still sends twice as many.
  if (kind === "salvo") s.missiles += DF.perkMissiles;
}

/** All enemy damage paths share the same shield-first rule; absent shield means an unshielded fixture. */
export function damageEnemy(enemy: Enemy, damage: number) {
  // A real pilot's shield and hull belong to the referee server: this device only shows the hit.
  if (enemy.live !== undefined) return;
  const shield = Math.max(0, enemy.shield ?? 0), absorbed = Math.min(shield, damage);
  enemy.shield = shield - absorbed; enemy.hp = Math.max(0, enemy.hp - (damage - absorbed)); enemy.sinceHit = 0;
}
/** Computer jets still flying: waves and wins count these, never a real pilot flown from another device. */
const botsUp = (s: Dogfight) => s.enemies.reduce((count, enemy) => count + (enemy.live === undefined ? 1 : 0), 0);

// --- Shared matches: a real pilot's jet on this device. The referee server (lib/liveMatch) decides where it is, what hit and who is down; these only show it ---
/** Puts a real opposing pilot's jet in the sky. It never steers, fires or takes damage by this device's rules. */
export function liveEnemy(s: Dogfight, pilot: Pilot, seat: number, pos: V3, dir: V3): Enemy {
  const enemy: Enemy = { pilot: { ...pilot }, id: s.nextId++, pos: { ...pos }, dir: { ...dir }, speed: 0, hp: DF.hull, shield: DF.shield, sinceHit: 99, mode: "break", modeT: 0, breakDir: v3(1, 0, 0), phase: 0, fireIn: Infinity, bank: 0, live: seat };
  lineOf(s, pilot); s.enemies.push(enemy);
  return enemy;
}
/** The referee ruled a hit on this craft: the same feedback a local hit gives, with the referee's own shield and hull numbers. */
export function liveHit(s: Dogfight, shield: number, hull: number, from: V3 | null) {
  if (s.phase !== "fight") return;
  if (from) { const way = sub(from, s.pos); if (length(way) > 1e-6) { s.hitFrom = unit(way); s.hitAge = 0; } }
  const onShield = s.shield > 0;
  s.shield = clamp(shield, 0, s.ship.shield); s.hull = clamp(hull, 0, s.ship.hull); s.sinceHit = 0; s.jolt = 1; s.joltKind = onShield ? 0 : 1; s.events.push(onShield ? "shield" : "hull");
}
/** The referee ruled this craft shot down, by a real pilot or by nobody it tracks. */
export function liveDown(s: Dogfight, by: Pilot | null, random: () => number = Math.random) {
  if (s.phase !== "fight") return;
  s.hull = 0; s.shield = 0; s.phase = "down"; s.downedBy = by ? { ...by } : "rock"; s.deaths += 1; s.respawn = null; s.hazard = null; if (by) lineOf(s, by).kills += 1; s.events.push("down"); burst(s, add(s.pos, forward(s.quat), 6), 60, 60, 1, random);
}
/** The referee ruled a real pilot shot down: by this pilot (a kill on the board) or by someone else (the jet just blows up). */
export function liveKill(s: Dogfight, enemy: Enemy, mine: boolean, random: () => number = Math.random) {
  if (enemy.hp <= 0) return;
  if (mine) destroy(s, enemy, random);
  else { enemy.hp = 0; lineOf(s, enemy.pilot).deaths += 1; s.events.push("boom"); burst(s, enemy.pos, 46, 85, 1, random); }
}

export function enemyDefense(enemy: Enemy) { return enemy.hp + (enemy.shield ?? 0); }

function destroy(s: Dogfight, enemy: Enemy, random: () => number) {
  enemy.hp = 0; s.kills += 1; lineOf(s, enemy.pilot).deaths += 1; s.lastDown = { ...enemy.pilot }; s.events.push("boom");
  burst(s, enemy.pos, 46, 85, 1, random, { x: enemy.dir.x * enemy.speed, y: enemy.dir.y * enemy.speed, z: enemy.dir.z * enemy.speed });
}

/** A burst: everything inside the radius takes the damage, and jammed guns stay quiet for `stun` seconds. */
function explode(s: Dogfight, at: V3, radius: number, damage: number, stun: number, random: () => number) {
  burst(s, at, 22, radius * 1.6, 2, random); s.events.push("flak");
  for (const enemy of s.enemies) {
    if (enemy.hp <= 0 || length(sub(enemy.pos, at)) > radius + DF.enemyR) continue;
    damageEnemy(enemy, damage); enemy.fireIn = Math.max(enemy.fireIn, stun);
    if (enemy.hp <= 0) destroy(s, enemy, random);
  }
}

/**
 * A broken asteroid bursts into debris. If an interceptor is hunting the fighter, the chunks are flung where that pilot is heading,
 * loosely and without steering; otherwise they just scatter. Nothing here decides a hit: the pilot may still fly clear.
 */
function throwShards(s: Dogfight, from: V3, random: () => number) {
  let prey: Enemy | undefined, best: number = DF.shardRange;
  for (const enemy of s.enemies) {
    if (enemy.hp <= 0) continue;
    // A pilot on an attack run is the pursuer; one breaking away only counts when nobody is attacking.
    const gap = length(sub(enemy.pos, s.pos)), score = gap + (enemy.mode === "attack" ? 0 : DF.shardRange);
    if (gap < DF.shardRange && score < best + (prey ? 0 : DF.shardRange)) { best = score; prey = enemy; }
  }
  if (!prey) {
    for (let i = 0; i < 3; i++) s.shards.push({ pos: { ...from }, dir: randomDir(random), target: 0, life: 1.2 });
    return;
  }
  const lead = add(prey.pos, prey.dir, prey.speed * length(sub(prey.pos, from)) / DF.shardSpeed), aim = unit(sub(lead, from));
  for (let i = 0; i < DF.shardCount; i++) s.shards.push({ pos: { ...from }, dir: unit(add(aim, randomDir(random), DF.shardSpread * (i ? 1 : 0.3))), target: prey.id, life: DF.shardLife });
  s.events.push("shard");
}

/** Where a shot must be sent to meet a jet: ahead of it by its own flight, less the shooter's own drift. */
function leadPoint(from: V3, vel: V3, enemy: Enemy, speed: number): V3 { const time = length(sub(enemy.pos, from)) / speed; return add(add(enemy.pos, enemy.dir, enemy.speed * time), vel, -time); }
const inAssist = (from: V3, ahead: V3, lead: V3, cone: number = DF.assistCone) => Math.acos(clamp(dot(unit(sub(lead, from)), ahead), -1, 1)) < cone;
/**
 * Where the aiming circle belongs: on the point the main guns will shoot at for the jet in the target box, or null when no jet is
 * in reach of the guns' aim (the circle then rests straight ahead). The guns use the same point, so the circle never lies.
 */
export function gunSight(s: Dogfight): V3 | null {
  if (s.phase !== "fight") return null;
  const target = s.enemies.find(enemy => enemy.id === s.lockId && enemy.hp > 0);
  if (!target) return null;
  const ahead = forward(s.quat), right = rotate(s.quat, v3(1, 0, 0));
  const vel = add({ x: ahead.x * s.speed, y: ahead.y * s.speed, z: ahead.z * s.speed }, right, s.slide);
  const lead = leadPoint(s.pos, vel, target, s.ship.primary.speed);
  return inAssist(s.pos, forward(aimQuat(s)), lead, s.linked ? GUNNER.assistCone : DF.assistCone) ? lead : null;
}
/** Where the guns point: the craft's nose, or wherever the gunner seat is turned while the jets are linked. */
export function aimQuat(s: Pick<Dogfight, "quat" | "linked" | "turret">): Q {
  return s.linked ? qmul(s.quat, qmul(turn("y", -s.turret.yaw), turn("x", s.turret.pitch))) : s.quat;
}
/** Where the gunner seat looks as the jets join: at the nearest jet, or behind the pair when the sky is empty. */
function seatStart(s: Dogfight): { yaw: number; pitch: number } {
  let prey: Enemy | undefined, near = Infinity;
  for (const enemy of s.enemies) { const gap = length(sub(enemy.pos, s.pos)); if (enemy.hp > 0 && gap < near) { near = gap; prey = enemy; } }
  if (!prey) return { yaw: Math.PI, pitch: 0 };
  const to = toLocal(s.quat, sub(prey.pos, s.pos));
  return { yaw: Math.atan2(to.x, -to.z), pitch: clamp(Math.atan2(to.y, Math.hypot(to.x, to.z)), -GUNNER.pitch, GUNNER.pitch) };
}
/** The wingman's flying while the jets are linked: a steady path at the other jets' pace toward the game's goal (the beacon, the pad for a carried beacon, the zone) or, with none, back to the nearest jet once it is past GUNNER.orbit, and away from anything solid ahead. It never fires; the guns are the gunner's. */
function wingman(s: Dogfight): DogfightInput {
  let pitch = Math.sin(s.t * 0.14) * 0.08, yaw = Math.sin(s.t * 0.19) * 0.18;
  let prey: Enemy | undefined, near = Infinity;
  for (const enemy of s.enemies) { const gap = length(sub(enemy.pos, s.pos)); if (enemy.hp > 0 && gap < near) { near = gap; prey = enemy; } }
  // Where the pair is needed: the beacon, the pad a carried beacon goes to, the zone to hold, or else the nearest jet.
  let dest: V3 | null = prey ? prey.pos : null, keep: number = GUNNER.orbit;
  if (s.mode === "ctf") { dest = s.carrying ? HALOS[padGuide(s).pad] : s.goal ?? dest; keep = 0; }
  else if (s.mode === "hardpoint" && s.goal) { dest = s.goal; keep = GAME.zoneR * 0.3; }
  const far = dest ? length(sub(dest, s.pos)) : 0;
  if (dest && far > keep) {
    const to = toLocal(s.quat, sub(dest, s.pos)), flat = Math.hypot(to.x, to.z) || 1;
    yaw = to.z > 0 ? (to.x >= 0 ? 1 : -1) : clamp(to.x / flat * 2.5, -1, 1);
    pitch = clamp(to.y / far * 2.5, -0.6, 0.6);
  }
  const solid = [...Object.values(LANDMARKS).map(mark => ({ at: mark.at, r: mark.r })), ...s.rocks.map(rock => ({ at: rock.pos, r: rock.r }))];
  for (const thing of solid) {
    const to = toLocal(s.quat, sub(thing.at, s.pos)), side = Math.hypot(to.x, to.y);
    if (to.z < 0 && -to.z < thing.r + 280 && side < thing.r + 55) { yaw = to.x > 0 ? -0.85 : 0.85; pitch = to.y > 0 ? -0.6 : 0.6; break; }
  }
  return { ...IDLE_INPUT, pitch, yaw, throttle: clamp((GUNNER.cruise - s.throttle) * 4, -1, 1) };
}

/** What the craft is running low on, for the display: empty while all is well, on a pad, in explore flight or once the round is over. */
export function lowSupplies(s: Pick<Dogfight, "mode" | "phase" | "inHalo" | "hull" | "missiles" | "ship">): Supply[] {
  if (s.mode === "explore" || s.phase !== "fight" || s.inHalo) return [];
  const short: Supply[] = [];
  if (s.hull <= s.ship.hull * LOW.hull) short.push("hull");
  if (s.missiles <= LOW.torpedoes) short.push("torpedoes");
  return short;
}
/**
 * Where a direction in space sits round the pilot, as a clock angle in radians: 0 dead ahead (or straight above), a quarter turn to the
 * right, half a turn behind (or straight below). The display turns its marks by it.
 */
export function bearing(s: Pick<Dogfight, "quat" | "linked" | "turret">, way: V3): number {
  const local = toLocal(aimQuat(s), way);
  if (Math.abs(local.y) > Math.hypot(local.x, local.z)) return local.y > 0 ? 0 : Math.PI;
  return Math.atan2(local.x, -local.z);
}
/** Where the last hit came from, while its mark is still up; null otherwise. */
export function hitBearing(s: Dogfight): number | null {
  return s.phase === "fight" && s.hitFrom && s.hitAge < DF.hitShow ? bearing(s, s.hitFrom) : null;
}
/** The nearest recharge pad: which one, how far, and which way to turn for it. */
export function padGuide(s: Pick<Dogfight, "pos" | "quat" | "linked" | "turret">): { pad: number; dist: number; bearing: number } {
  let pad = 0, dist = Infinity;
  HALOS.forEach((at, i) => { const gap = length(sub(at, s.pos)); if (gap < dist) { dist = gap; pad = i; } });
  return { pad, dist, bearing: bearing(s, sub(HALOS[pad], s.pos)) };
}

/** Advance the fight by dt seconds. */
/** A pilot can dock once their craft is close to the station's hull. */
export const canDock = (s: Dogfight): boolean => s.phase === "fight" && !s.docked && length(sub(s.pos, landmarksFor(s).station.at)) < landmarksFor(s).station.r + DF.dockReach;

/**
 * Explore flight: the big DTT parts ships. Each stands still in the sector; a pilot within `r` of one can land on its deck,
 * where the latest parts will be shown once the shelves are stocked.
 */
/** `hull` is the solid middle of a ship: a craft is held outside it, still well inside the landing reach `r`. */
export const SUPPLY = { ships: [{ x: -9500, y: 600, z: 1000 }, { x: 8000, y: -400, z: 6500 }], r: 460, hull: 240 } as const;
/** The parts ship the pilot is close enough to land on, or -1. */
export function shipNear(s: Pick<Dogfight, "mode" | "phase" | "docked" | "warp" | "choosing" | "pos">): number {
  if (s.mode !== "explore" || s.phase !== "fight" || s.docked || s.warp || s.choosing) return -1;
  return SUPPLY.ships.findIndex(at => length(sub(s.pos, at)) < SUPPLY.r);
}

/** Over the landing pad in explore flight, close enough to land and open the sector's feed. */
export const canLand = (s: Dogfight): boolean => s.mode === "explore" && s.phase === "fight" && !s.docked && !s.warp && length(sub(s.pos, WARP.pad.at)) < WARP.pad.r;

/**
 * The pilot's answer at the pick-any-country wormhole: go starts the jump; otherwise the craft is turned round and set down clear of
 * the mouth, so it does not drift straight back in.
 */
export function chooseWarp(s: Dogfight, go: boolean): void {
  if (!s.choosing) return;
  s.choosing = false;
  if (go) { s.warp = { gate: s.selectedGate, t: 0 }; s.events.push("warpIn"); return; }
  s.quat = qmul(s.quat, turn("y", Math.PI)); s.rates = { p: 0, y: 0, r: 0 }; s.speed = 0; s.throttle = 0; s.slide = 0;
  s.pos = add(s.gates[s.selectedGate], forward(s.quat), WARP.r + 160);
}

/** The closest asteroid in the craft's forward collision lane during boost or another very fast surge. */
export function asteroidWarning(s: Dogfight): RockWarning | null {
  if (s.phase !== "fight" || s.docked || s.choosing || s.warp) return null;
  if (!(s.boosting || s.surge > 0 || s.speed > DF.maxSpeed * 1.5)) return null;
  const ahead = forward(s.quat), speed = Math.max(1, s.speed);
  const reach = Math.min(DF.rockWarnRange, Math.max(500, speed * DF.rockWarnTime));
  let best: RockWarning | null = null;
  for (const rock of s.rocks) {
    const off = sub(rock.pos, s.pos), along = dot(off, ahead);
    if (along <= 0 || along > reach) continue;
    const side = length(sub(off, { x: ahead.x * along, y: ahead.y * along, z: ahead.z * along }));
    if (side > rock.r + DF.playerR + DF.rockWarnLane) continue;
    const eta = Math.max(0, (along - rock.r - DF.playerR) / speed);
    if (eta > DF.rockWarnTime || (best && eta >= best.eta)) continue;
    best = { id: rock.id, pos: { ...rock.pos }, distance: along, eta };
  }
  return best;
}

export function stepDogfight(s: Dogfight, input: DogfightInput, dt: number, random: () => number = Math.random): void {
  if (s.docked || s.choosing) { s.hazard = null; return; }
  if (s.phase === "down" && s.respawn) {
    s.t += dt; s.respawn.left = Math.max(0, s.respawn.left - dt);
    if (s.respawn.left <= 0) respawnPlayer(s, random);
    return;
  }
  s.t += dt;
  resizeExplore(s, dt);
  // --- Light-speed jump: the craft is out of the pilot's hands until it pops out at the middle of the next sector, facing the feed screen ---
  if (s.warp) {
    s.warp.t += dt;
    if (s.warp.t >= WARP.time) {
      s.arrived = s.warp.gate; s.warp = null; s.gateNear = 0; s.gateAt = -1;
      s.pos = { ...WARP.start }; s.quat = { x: 0, y: 0, z: 0, w: 1 }; s.rates = { p: 0, y: 0, r: 0 }; s.speed = DF.minSpeed; s.throttle = 0.2; s.slide = 0; s.boosting = false;
      s.bolts = []; s.missilesOut = []; s.spin = 0; s.flip = 0; s.linked = false;
      s.events.push("warpOut");
    }
    return;
  }
  const live = s.phase === "fight";
  const stick = live ? input : IDLE_INPUT;
  // --- Linked jets: one press joins the wingman's craft, the next lets go. While joined the wingman flies and the stick turns the gunner seat ---
  s.linkIn = Math.max(0, s.linkIn - dt);
  if (!live) s.linked = false;
  else if (input.link && s.linkIn <= 0 && s.mode !== "explore") { s.linked = !s.linked; s.linkIn = GUNNER.gap; s.turret = s.linked ? seatStart(s) : { yaw: 0, pitch: 0 }; s.events.push(s.linked ? "link" : "unlink"); }
  const gunner = s.linked, fly = gunner ? wingman(s) : stick;

  // --- Fighter ---
  if (live && input.power !== null && input.power !== s.power) { s.power = input.power; s.events.push("power"); }
  // --- The perk in use runs out after perkTime ---
  if (s.perk) {
    const before = s.perkT; s.perkT -= dt; s.pulse += dt;
    if (s.perkT <= 0 || !live) { s.perk = null; s.perkT = 0; if (live) s.events.push("perkEnd"); }
    else if (s.perk === "ghost" && Math.floor(before / DF.ghostPulse) !== Math.floor(s.perkT / DF.ghostPulse)) { s.ghostSeen = { ...s.pos }; s.pulse = 0; s.events.push("pulse"); }
  }
  const ghost = s.perk === "ghost", salvo = s.perk === "salvo";
  /** Where the other pilots believe the fighter is: its true place, or the last glimpse of an invisible one. */
  const seenAt = ghost ? s.ghostSeen : s.pos;
  s.throttle = clamp(s.throttle + fly.throttle * DF.throttleRate * dt, 0, 1);
  // --- Target sight: held, the view pulls in on the target (the scene's job) and the craft turns slowly for fine aim ---
  const sighted = live && !!input.zoom;
  if (sighted !== s.zoomed) { s.zoomed = sighted; if (live) s.events.push(sighted ? "zoomIn" : "zoomOut"); }
  const fine = s.zoomed ? DF.zoomTurn : 1;
  const snap = ease(DF.stickSnap, dt);
  const turnScale = gunner ? GUNNER.wingTurn : fine;
  s.rates.p += (clamp(fly.pitch, -1, 1) * DF.pitch * s.ship.turn * turnScale - s.rates.p) * snap;
  s.rates.y += (clamp(fly.yaw, -1, 1) * DF.yaw * s.ship.turn * turnScale - s.rates.y) * snap;
  s.rates.r += (clamp(fly.roll, -1, 1) * DF.roll * s.ship.turn * turnScale - s.rates.r) * snap;
  // Stabilize the gunner seat against the wingman's turn so banking does not jerk the crosshair off target.
  if (gunner) {
    const slow = input.zoom ? DF.zoomTurn : 1;
    const round = s.turret.yaw + (clamp(stick.yaw, -1, 1) * GUNNER.turn * slow - s.rates.y) * dt;
    s.turret.yaw = round - Math.PI * 2 * Math.floor((round + Math.PI) / (Math.PI * 2));
    const pitchStep = (clamp(stick.pitch, -1, 1) * GUNNER.turn * slow - s.rates.p * Math.cos(s.turret.yaw)) * dt;
    s.turret.pitch = clamp(s.turret.pitch + pitchStep, -GUNNER.pitch, GUNNER.pitch);
  }
  // --- Backflip: the nose comes up and over, then the craft rolls level, facing the way it came ---
  s.flipIn = Math.max(0, s.flipIn - dt);
  if (live && input.flip && !gunner) {
    if (s.flipIn > 0 || s.flip > 0) s.events.push("deny");
    else { s.flip = DF.flipTime; s.flipIn = DF.flipGap; s.events.push("spin"); }
  }
  let loop = 0, level = 0;
  if (s.flip > 0) {
    const from = DF.flipTime - s.flip, to = Math.min(DF.flipTime, from + dt), over = DF.flipTime * DF.flipLoop;
    loop = Math.PI * (clamp(to, 0, over) - clamp(from, 0, over)) / over;
    level = Math.PI * (clamp(to, over, DF.flipTime) - clamp(from, over, DF.flipTime)) / (DF.flipTime - over);
    s.flip = Math.max(0, s.flip - dt);
  }
  let q = qmul(s.quat, qmul(qmul(turn("x", s.rates.p * dt + loop), turn("y", -s.rates.y * dt)), turn("z", -s.rates.r * dt + level)));
  const ql = Math.hypot(q.x, q.y, q.z, q.w) || 1; q = { x: q.x / ql, y: q.y / ql, z: q.z / ql, w: q.w / ql };
  s.quat = q;
  const ahead = forward(q), right = rotate(q, v3(1, 0, 0)), up = rotate(q, v3(0, 1, 0));
  s.boosting = live && (gunner ? stick.boost : fly.boost);
  const cruise = live ? (DF.minSpeed + (DF.maxSpeed - DF.minSpeed) * s.throttle) * s.ship.speed * (s.power === 2 ? DF.engineBoost : 1) * (s.boosting ? DF.boost : 1) * (gunner ? GUNNER.speed : 1) * (s.surge > 0 ? SURGE.boost : 1) : 14;
  s.surge = Math.max(0, s.surge - dt);
  // The brake overrides throttle and boost: the craft stops quickly, stays still while it is held and flies on when it is let go.
  // A recharge pad that is still holding the craft does the same: its engines must not creep the craft off the middle before it is handed back.
  const braking = live && !!fly.brake;
  const held = live && s.inHalo && s.haloHold > 0;
  s.speed += ((braking || held ? 0 : cruise) - s.speed) * ease(braking ? DF.brakeRate : 2.4, dt);
  // Below a twentieth of the slowest flying speed the craft is stopped: the brake's own decay leaves a tail that long at any cruise.
  if ((braking || held) && s.speed < DF.minSpeed * 0.05) s.speed = 0;
  s.slide += ((braking ? 0 : clamp(fly.strafe, -1, 1) * DF.strafe) - s.slide) * ease(braking ? DF.brakeRate : 5, dt);
  const vel = add({ x: ahead.x * s.speed, y: ahead.y * s.speed, z: ahead.z * s.speed }, right, s.slide);
  // Where the craft stood before this step: a boosting craft covers more than an asteroid is wide in one frame, so the whole
  // path is checked against the rocks below, not just the point it lands on.
  const movedFrom = { ...s.pos };
  s.pos = add(s.pos, vel, dt);
  for (const mark of Object.values(landmarksFor(s))) {
    const off = sub(s.pos, mark.at), gap = length(off);
    if (live && (gap < mark.r || pathGap(movedFrom, s.pos, mark.at) < mark.r)) { solidCrash(s, mark.at, random); if (s.phase !== "fight") return; }
  }
  if (s.mode === "explore") {
    // Parts ships, the landing deck and the feed board are solid: a collision destroys the craft.
    for (const at of SUPPLY.ships) {
      const gap = length(sub(s.pos, at));
      if (live && (gap < SUPPLY.hull || pathGap(movedFrom, s.pos, at) < SUPPLY.hull)) { solidCrash(s, at, random); return; }
    }
    const deck = WARP.pad.at.y - 30, was = movedFrom.y - deck, now = s.pos.y - deck;
    if (live && Math.hypot(s.pos.x - WARP.pad.at.x, s.pos.z - WARP.pad.at.z) < WARP.pad.r && (was * now <= 0 || Math.abs(now) < 12)) { solidCrash(s, { x: s.pos.x, y: deck, z: s.pos.z }, random); return; }
  }
  // The giant feed board is a wall, not a doorway. Its front and back are both lethal to a craft that reaches it.
  if (live && s.mode === "explore" && Math.abs(s.pos.x - WARP.screen.x) < WARP.wall.wide && s.pos.y > WARP.screen.y - WARP.wall.low && s.pos.y < WARP.screen.y + WARP.wall.high) {
    const was = movedFrom.z - WARP.screen.z, now = s.pos.z - WARP.screen.z;
    if (was * now <= 0 || Math.abs(now) < WARP.wall.gap) { solidCrash(s, WARP.screen, random); return; }
  }
  // --- Wormholes: the nearest one glows as the craft closes in, and flying into its mouth starts the jump ---
  if (live && s.gates.length) {
    let near = Infinity, at = -1;
    s.gates.forEach((gate, i) => { const gap = length(sub(s.pos, gate)); if (gap < near) { near = gap; at = i; } });
    s.gateAt = at; s.gateNear = clamp(1 - (near - WARP.r) / (WARP.glow - WARP.r), 0, 1);
    if (near < WARP.r) {
      s.linked = false;
      s.selectedGate = at; s.choosing = true; s.speed = 0; s.events.push("warpPick");
      return;
    }
  }
  // --- Recharge pads: a shield and a full recharge. Nothing hurts the craft on one, and everything refills from empty to full in haloCharge seconds ---
  const hub = live ? HALOS.findIndex(at => length(sub(s.pos, at)) < DF.haloR) : -1, sheltered = hub >= 0;
  if (sheltered !== s.inHalo) { s.inHalo = sheltered; s.haloFill = 0; s.haloHold = sheltered ? DF.haloCatch : 0; if (live) s.events.push(sheltered ? "haloIn" : "haloOut"); }
  s.haloAt = hub; s.haloHit = Math.max(0, s.haloHit - dt);
  if (sheltered) {
    // The hub catches a craft at any speed: it is stopped and drawn to the middle, then handed back to the pilot.
    // It is also set down level on the deck, keeping the way it was heading.
    if (s.haloHold > 0) {
      s.haloHold = Math.max(0, s.haloHold - dt); s.speed = 0; s.slide = 0; s.pos = add(s.pos, sub(HALOS[hub], s.pos), ease(3, dt));
      const nose = forward(s.quat), flat = turn("y", Math.atan2(-nose.x, -nose.z)), side = s.quat.x * flat.x + s.quat.y * flat.y + s.quat.z * flat.z + s.quat.w * flat.w < 0 ? -1 : 1, k = ease(4, dt);
      const set = { x: s.quat.x + (flat.x * side - s.quat.x) * k, y: s.quat.y + (flat.y * side - s.quat.y) * k, z: s.quat.z + (flat.z * side - s.quat.z) * k, w: s.quat.w + (flat.w * side - s.quat.w) * k }, size = Math.hypot(set.x, set.y, set.z, set.w) || 1;
      s.quat = { x: set.x / size, y: set.y / size, z: set.z / size, w: set.w / size }; s.rates = { p: 0, y: 0, r: 0 };
    }
    const share = dt / DF.haloCharge;
    s.shield = Math.min(s.ship.shield, s.shield + s.ship.shield * share); s.hull = Math.min(s.ship.hull, s.hull + s.ship.hull * share);
    if (s.missiles < DF.missileRack) { s.haloFill += share * DF.missileRack; while (s.haloFill >= 1 && s.missiles < DF.missileRack) { s.missiles += 1; s.haloFill -= 1; } }
    // The guns cool down too, so a craft leaves the pad with everything full.
    s.heat = Math.max(0, s.heat - share);
    // A fully repaired craft has shaken off its earlier missile hits.
    if (s.hull >= s.ship.hull && s.shield >= s.ship.shield) s.torpHits = 0;
  }
  // --- Spin: a quick roll. It only saves the fighter from a torpedo that arrives while the roll is under way ---
  s.spin = Math.max(0, s.spin - dt); s.spinIn = Math.max(0, s.spinIn - dt); s.bumpIn = Math.max(0, s.bumpIn - dt);
  if (live && input.spin) {
    if (s.spinIn > 0) s.events.push("deny");
    else { s.spin = DF.spinTime; s.spinIn = DF.spinGap; s.spinDir = stick.yaw + stick.roll < 0 ? -1 : 1; s.events.push("spin"); }
  }
  s.jolt = Math.max(0, s.jolt - dt * 2.4);
  s.sinceHit += dt;
  s.hitAge += dt;
  // The shield comes back by itself once the craft has gone regenDelay without a hit: the pilot hears it start and hears it finish.
  const refill = live && s.sinceHit > DF.regenDelay && s.shield < s.ship.shield;
  if (refill && !s.recharging && !sheltered) s.events.push("regen");
  if (refill) { s.shield = Math.min(s.ship.shield, s.shield + DF.regen * (s.power === 1 ? DF.shieldBoost : 1) * dt); if (s.shield >= s.ship.shield && !sheltered) s.events.push("shieldFull"); }
  s.recharging = refill && s.shield < s.ship.shield;
  // Running low is called out once, when it starts.
  const short = lowSupplies(s).length > 0;
  if (short && !s.low) s.events.push("low");
  s.low = short;

  // --- Target lock: the interceptor nearest the crosshair ---
  // The guns follow the gunner seat while the jets are linked, and the craft's nose otherwise.
  const eye = aimQuat(s), sight = gunner ? forward(eye) : ahead, sightRight = gunner ? rotate(eye, v3(1, 0, 0)) : right, sightUp = gunner ? rotate(eye, v3(0, 1, 0)) : up;
  const aimCone = gunner ? GUNNER.assistCone : DF.lockCone;
  const aimAt = (enemy: Enemy) => { const to = sub(enemy.pos, s.pos), gap = length(to); return { gap, angle: Math.acos(clamp(dot(to, sight) / (gap || 1), -1, 1)) }; };
  let target = s.enemies.find(enemy => enemy.id === s.lockId);
  if (target) { const held = aimAt(target); if (held.gap > DF.lockRange || held.angle > aimCone * DF.lockHold) target = undefined; }
  if (!target && live) {
    let best: number = aimCone;
    for (const enemy of s.enemies) { const seen = aimAt(enemy); if (seen.gap <= DF.lockRange && seen.angle < best) { best = seen.angle; target = enemy; } }
    s.lock = 0;
  }
  s.lockId = target ? target.id : 0;
  // The lock only builds once the third weapon is switched on, and starts over when the target leaves the box.
  if (target && s.armed && live) { const before = s.lock; s.lock = Math.min(1, s.lock + dt / DF.lockTime * (s.zoomed ? DF.zoomLock : 1)); if (before < 1 && s.lock >= 1) s.events.push("lock"); } else s.lock = 0;

  // --- Two guns on one heat gauge ---
  s.heat = Math.max(0, s.heat - (s.power === 0 ? DF.coolFast : DF.cool) * dt);
  if (s.overheated && s.heat < DF.heatResume) s.overheated = false;
  s.fireIn -= dt; s.fired = Math.max(0, s.fired - dt); s.altIn -= dt; s.altFired = Math.max(0, s.altFired - dt);
  const boost = () => (s.power === 0 ? DF.weaponBoost : 1);
  // Bolts carry the craft's own speed, so the aim point allows for it as well as for the target's flight.
  const leadOn = (enemy: Enemy, speed: number) => leadPoint(s.pos, vel, enemy, speed);
  const shoot = (gun: Gun) => {
    // The gunner seat's lasers draw on both craft's power and never overheat.
    if (!gunner) s.heat += gun.heat * (salvo ? 0.5 : 1);
    if (s.heat >= 1) { s.heat = 1; s.overheated = true; s.events.push("overheat"); }
    let aim = add(s.pos, sight, DF.converge);
    if (gun.turret) {
      // The turret swings onto the nearest interceptor in the front half of the sky.
      let prey: Enemy | undefined, near = gun.speed * gun.life;
      for (const enemy of s.enemies) { const seen = aimAt(enemy); if (enemy.hp > 0 && seen.angle < 1.1 && seen.gap < near) { near = seen.gap; prey = enemy; } }
      if (prey) aim = leadOn(prey, gun.speed);
    } else if (target) {
      const lead = leadOn(target, gun.speed);
      if (inAssist(s.pos, sight, lead, aimCone)) aim = lead;
    }
    for (let i = 0; i < gun.barrels; i++) {
      const side = gun.barrels === 1 ? 0 : (i / (gun.barrels - 1)) * 2 - 1;
      const muzzle = add(add(add(s.pos, sightRight, side * gun.offset), sightUp, gunner ? -1.1 : gun.turret ? 0.9 : DF.muzzle.y), sight, -DF.muzzle.z), dir = unit(sub(aim, muzzle));
      s.bolts.push({ pos: muzzle, vel: add(vel, dir, gun.speed), life: gun.life, mine: true, alt: gun === s.ship.secondary, dmg: gun.damage * boost(), size: gun.size, pierce: gun.pierce, blast: gun.blast, stun: gun.stun, siphon: gun.siphon });
    }
  };
  // With the double perk either gun button fires both guns.
  const twin = salvo && (input.fire || input.alt);
  if (live && (input.fire || twin) && !s.overheated && s.fireIn <= 0) { s.fireIn = s.ship.primary.fireEvery; s.fired = 0.06; shoot(s.ship.primary); s.events.push("fire"); }
  if (live && (input.alt || twin) && !s.overheated && s.altIn <= 0) { s.altIn = s.ship.secondary.fireEvery; s.altFired = 0.06; shoot(s.ship.secondary); s.events.push("alt"); }

  // --- Third weapon: missiles, torpedoes, cluster rockets or flechettes. The rack does not reload in flight; a halo hub refills it ---
  const heavy = s.ship.heavy, volley = heavy.salvo * (salvo ? 2 : 1);
  s.missileIn -= dt;
  const guided = heavy.kind !== "flechette";
  if (live && input.missile && s.missileIn <= 0) {
    if (guided && !s.armed) { s.armed = true; s.missileIn = 0.25; s.events.push("arm"); }
    else if (guided && !target) { s.armed = false; s.missileIn = 0.25; s.events.push("arm"); }
    else if ((guided && s.lock < 1) || s.missiles <= 0) s.events.push("deny");
    else {
      // Cluster rockets split between the locked jet and the others ahead, nearest the crosshair first; everything else chases the locked jet.
      const prey = !guided ? [] : heavy.kind === "cluster"
        ? [target!, ...s.enemies.filter(enemy => enemy.hp > 0 && enemy !== target).map(enemy => ({ enemy, seen: aimAt(enemy) })).filter(item => item.seen.angle < 0.9 && item.seen.gap <= DF.lockRange).sort((one, two) => one.seen.angle - two.seen.angle).map(item => item.enemy)].slice(0, volley)
        : [target!];
      s.missiles -= 1; s.missileIn = DF.missileGap; s.lock = 0; s.events.push("missile");
      for (let i = 0; i < volley; i++) {
        const fan = volley === 1 ? 0 : (i / (volley - 1)) * 2 - 1;
        if (heavy.kind === "flechette") {
          // An unguided cone of darts from under the wings.
          const dir = unit(add(add(ahead, right, fan * 0.07), up, (random() - 0.5) * 0.05));
          s.bolts.push({ pos: add(add(add(s.pos, right, fan * 2.2), up, -0.7), ahead, 3), vel: add(vel, dir, heavy.speed), life: 0.9, mine: true, dmg: heavy.damage * boost(), size: 0.5 });
        } else {
          s.missilesOut.push({ pos: add(add(add(s.pos, sightUp, -1.2), sightRight, fan * 1.6), sight, 3), dir: unit(add(sight, sightRight, fan * 0.25)), target: prey[i % prey.length].id, life: DF.missileLife, dmg: heavy.damage, blast: heavy.blast, speed: heavy.speed, turn: heavy.turn });
        }
      }
    }
  }
  for (const missile of s.missilesOut) {
    let prey = s.enemies.find(enemy => enemy.id === missile.target && enemy.hp > 0);
    if (!prey) {
      // Seeker: a rocket whose target is gone takes the nearest interceptor in front of it.
      let near: number = DF.seekRange;
      for (const enemy of s.enemies) { if (enemy.hp <= 0) continue; const to = sub(enemy.pos, missile.pos), gap = length(to); if (gap < near && dot(to, missile.dir) > gap * 0.5) { near = gap; prey = enemy; } }
      if (prey) missile.target = prey.id;
    }
    if (prey) missile.dir = steerDir(missile.dir, unit(sub(prey.pos, missile.pos)), missile.turn * dt);
    const from = missile.pos; missile.pos = add(missile.pos, missile.dir, missile.speed * dt); missile.life -= dt;
    if (random() < 0.7) s.sparks.push({ pos: { ...from }, vel: randomDir(random), life: 0.35, max: 0.35, hue: 2 });
    if (prey && pathGap(from, missile.pos, prey.pos) < DF.missileReach) {
      missile.life = 0; damageEnemy(prey, missile.dmg); prey.hits = (prey.hits ?? 0) + 1;
      if (prey.hp <= 0) destroy(s, prey, random); else { burst(s, prey.pos, 10, 40, 2, random); s.events.push("hit"); }
      if (missile.blast) explode(s, prey.pos, missile.blast, missile.dmg, 0, random);
    }
  }
  s.missilesOut = s.missilesOut.filter(missile => missile.life > 0);

  // --- Asteroid debris flies straight; anyone in its way is hit. The rear view opens while it closes on a pursuer behind the fighter ---
  s.rearView = Math.max(0, s.rearView - dt);
  for (const shard of s.shards) {
    const from = shard.pos; shard.pos = add(shard.pos, shard.dir, DF.shardSpeed * dt); shard.life -= dt;
    if (random() < 0.8) s.sparks.push({ pos: { ...from }, vel: randomDir(random), life: 0.45, max: 0.45, hue: 0 });
    const struck = s.enemies.find(enemy => enemy.hp > 0 && pathGap(from, shard.pos, enemy.pos) < DF.shardReach);
    if (struck) {
      const behind = dot(sub(struck.pos, s.pos), ahead) < 0;
      shard.life = 0; s.events.push("shardHit"); damageEnemy(struck, 25); if (struck.hp <= 0) { s.shardKills += 1; destroy(s, struck, random); }
      if (behind) s.rearView = DF.rearHold;
      continue;
    }
    const prey = shard.target ? s.enemies.find(enemy => enemy.id === shard.target && enemy.hp > 0) : undefined;
    if (!prey || shard.passed) continue;
    const behind = dot(sub(prey.pos, s.pos), ahead) < 0;
    if (dot(sub(prey.pos, shard.pos), shard.dir) > 0) { if (behind) s.rearView = Math.max(s.rearView, 0.3); continue; }
    shard.passed = true;
    // The last chunk of a volley going by means that pilot flew clear of all of it.
    if (!s.shards.some(other => other !== shard && other.target === shard.target && !other.passed && other.life > 0)) { s.dodges += 1; s.events.push("dodge"); if (behind) s.rearView = Math.max(s.rearView, 0.9); }
  }
  s.shards = s.shards.filter(shard => shard.life > 0);

  // --- Interceptors: attack runs, weaving, then breaking away ---
  for (const enemy of s.enemies) {
    if (enemy.hp <= 0) continue;
    // A real pilot flies their own jet: no computer steering, firing or shield refill on this device.
    if (enemy.live !== undefined) continue;
    enemy.sinceHit = (enemy.sinceHit ?? 99) + dt;
    if (enemy.sinceHit >= DF.regenDelay && enemy.shield !== undefined) enemy.shield = Math.min(DF.enemyShield, enemy.shield + DF.regen * dt);
    // The winner's pass: straight by the wreck with a slow victory roll.
    if (s.flyby === enemy.id) { enemy.pos = add(enemy.pos, enemy.dir, DF.flybySpeed * dt); enemy.bank += dt * 2.4; continue; }
    const to = sub(seenAt, enemy.pos), gap = length(to), line = unit(to);
    const hunted = enemy.id === s.lockId && s.lock > 0.4;
    const weave = (hunted ? 0.75 : 0.32) * Math.sin(s.t * (hunted ? 2.6 : 1.6) + enemy.phase);
    const sideways = unit(cross(line, Math.abs(line.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0)));
    // Debris coming this pilot's way: each pilot notices it at their own distance and turns away from its path.
    const reflex = DF.dodgeSee * (0.3 + 0.7 * ((enemy.phase * 0.618) % 1));
    let clear: V3 | null = null;
    for (const shard of s.shards) {
      const rel = sub(enemy.pos, shard.pos), along = dot(rel, shard.dir);
      if (along <= 0 || along > DF.shardSpeed * reflex) continue;
      const off = add(rel, shard.dir, -along);
      if (length(off) < DF.dodgeGap) { clear = length(off) > 1 ? unit(off) : sideways; break; }
    }
    let want: V3;
    const upSide = cross(line, sideways);
    if (clear) want = unit(add(clear, enemy.dir, 0.35));
    else if (enemy.mode === "attack") {
      // Spread out and flank from each pilot's own angle when far, curving into a firing run as they close.
      const flank = clamp((gap - 240) / 360, 0, 1) * 0.55;
      want = unit(add(add(line, sideways, weave + flank * Math.cos(enemy.phase)), upSide, 0.5 * weave * Math.cos(s.t + enemy.phase) + flank * 0.65 * Math.sin(enemy.phase)));
      if (gap < DF.breakAt) {
        enemy.mode = "break"; enemy.modeT = DF.breakTime + random() * 3; enemy.passes = (enemy.passes ?? 0) + 1;
        enemy.breakDir = unit(add(add(sideways, upSide, (random() * 2 - 1) * 0.9), line, -0.55));
        if (random() < 0.5) enemy.breakDir = { x: -enemy.breakDir.x, y: -enemy.breakDir.y, z: -enemy.breakDir.z };
      }
    } else if (enemy.mode === "run") {
      // Running: straight away from the fighter with a weave, a little slower so a boosting pilot closes in.
      want = unit(add(add({ x: -line.x, y: -line.y, z: -line.z }, sideways, weave * 0.8), upSide, 0.4 * weave * Math.cos(s.t + enemy.phase)));
      enemy.modeT -= dt;
      if (enemy.modeT <= 0 || gap > DF.runFar) enemy.mode = "attack";
    } else {
      want = unit(add(enemy.breakDir, sideways, weave));
      enemy.modeT -= dt;
      if (enemy.modeT <= 0 || gap > DF.breakFar) {
        // Every second pass the pilot turns tail instead of coming straight back, so the fighter gets a jet to chase.
        if (enemy.mode === "break" && (enemy.passes ?? 0) % 2 === Math.floor(enemy.phase) % 2 && gap < DF.runFar) { enemy.mode = "run"; enemy.modeT = DF.runTime + (enemy.phase % 1) * 3; }
        else enemy.mode = "attack";
      }
    }
    const before = enemy.dir;
    enemy.dir = steerDir(enemy.dir, want, DF.enemyTurn * (clear ? DF.dodgeTurn : hunted ? 1.3 : 1) * dt);
    enemy.bank += (clamp(dot(cross(before, enemy.dir), v3(0, 1, 0)) / (dt || 1), -1, 1) * 0.9 - enemy.bank) * ease(4, dt);
    enemy.pos = add(enemy.pos, enemy.dir, enemy.speed * (gap > DF.rejoinAt ? DF.rejoinSpeed : enemy.mode === "run" ? DF.runSpeed : 1) * dt);
    enemy.fireIn -= dt;
    // Nobody opens fire on a craft they cannot see: an invisible fighter is searched for at its last glimpse, never shot at.
    if (live && !ghost && enemy.mode === "attack" && enemy.fireIn <= 0 && gap < DF.enemyRange && gap > 40 && dot(enemy.dir, line) > Math.cos(DF.enemyAim)) {
      enemy.fireIn = 0.55 + random() * 1.1;
      const shot = unit(add(line, randomDir(random), 0.012));
      s.bolts.push({ pos: add(enemy.pos, enemy.dir, 6), vel: { x: shot.x * DF.enemyBolt, y: shot.y * DF.enemyBolt, z: shot.z * DF.enemyBolt }, life: 2.2, mine: false, by: enemy.pilot });
      s.events.push("enemyFire");
    }
  }

  // --- Fast debris: thrown from ahead at where the fighter is heading; it flies straight, so turning or sliding clears it ---
  // None is thrown at a linked pair: the gunner is not flying and could not steer clear.
  if (live && s.wave >= 1 && !gunner) {
    s.debrisIn -= dt;
    if (s.debrisIn <= 0) {
      s.debrisIn = DF.debrisEvery + random() * 5;
      const from = add(s.pos, unit(add(ahead, randomDir(random), 0.5)), DF.debrisFrom), meet = add(s.pos, vel, DF.debrisFrom / (DF.debrisSpeed + s.speed)), aim = unit(sub(meet, from));
      for (let i = 0; i < DF.debrisCount; i++) {
        const dir = i ? unit(add(aim, randomDir(random), DF.debrisSpread)) : aim;
        s.debris.push({ id: s.nextId++, pos: add(from, randomDir(random), i * 14), vel: { x: dir.x * DF.debrisSpeed, y: dir.y * DF.debrisSpeed, z: dir.z * DF.debrisSpeed }, r: 4 + random() * 4, life: DF.debrisLife, seed: random() });
      }
      s.events.push("incoming");
    }
  }
  for (const chunk of s.debris) {
    const from = chunk.pos; chunk.pos = add(chunk.pos, chunk.vel, dt); chunk.life -= dt;
    if (random() < 0.6) s.sparks.push({ pos: { ...from }, vel: randomDir(random), life: 0.5, max: 0.5, hue: 1 });
    if (!live) continue;
    if (pathGap(from, chunk.pos, s.pos) < chunk.r + DF.playerR) {
      chunk.life = 0; s.events.push("crash"); burst(s, chunk.pos, 16, 40, 1, random); hurt(s, DF.debrisDamage, random, "rock", sub(s.pos, chunk.vel));
    } else if (!chunk.passed && dot(sub(s.pos, chunk.pos), chunk.vel) < 0) {
      chunk.passed = true;
      // The last chunk of a volley going by close means the pilot flew clear of it.
      if (length(sub(s.pos, chunk.pos)) < DF.debrisNear && !s.debris.some(other => other !== chunk && !other.passed && other.life > 0)) { s.evaded += 1; s.events.push("evade"); }
    }
  }
  s.debris = s.debris.filter(chunk => chunk.life > 0);

  // --- Enemy torpedoes: an attacking interceptor launches one, the pilot on the tail first. No random draw, so seeded rounds hold ---
  if (live && s.wave >= 1 && !ghost && !s.inHalo) {
    if (s.threat) {
      const launcher = s.enemies.find(enemy => enemy.id === s.threat!.id && enemy.hp > 0);
      if (!launcher || length(sub(launcher.pos, s.pos)) > DF.torpRange * 1.6) { s.threat = null; s.torpIn = 4; }
      else {
        const before = s.threat.t; s.threat.t += dt;
        if (Math.floor(s.threat.t * 2) !== Math.floor(before * 2)) s.events.push("lockTick");
        if (s.threat.t >= DF.torpLock) {
          const aim = unit(sub(s.pos, launcher.pos));
          s.torpedoes.push({ id: s.nextId++, pos: add(launcher.pos, aim, 10), dir: aim, life: DF.torpLife, by: { ...launcher.pilot } });
          s.torpIn = DF.torpEvery + (launcher.phase % 1) * 4; s.threat = null; s.alarmIn = 0; s.events.push("torpedo");
        }
      }
    } else {
      s.torpIn -= dt;
      if (s.torpIn <= 0 && s.torpedoes.length < DF.torpMax) {
        let launcher: Enemy | undefined, best = Infinity;
        for (const enemy of s.enemies) {
          if (enemy.hp <= 0 || enemy.mode !== "attack") continue;
          const off = sub(enemy.pos, s.pos), gap = length(off);
          if (gap < DF.torpNear || gap > DF.torpRange) continue;
          const score = gap + (dot(off, ahead) < 0 ? 0 : DF.torpRange);
          if (score < best) { best = score; launcher = enemy; }
        }
        if (launcher) { s.threat = { id: launcher.id, by: { ...launcher.pilot }, t: 0 }; s.events.push("locking"); }
      }
    }
  } else s.threat = null;
  s.eta = null;
  for (const torp of s.torpedoes) {
    if (torp.life <= 0) continue;
    // A missile already in the air loses an invisible fighter: it flies on blind and burns out.
    if (ghost && !torp.spent) { torp.spent = true; torp.life = Math.min(torp.life, 0.7); }
    if (!torp.spent) torp.dir = steerDir(torp.dir, unit(sub(seenAt, torp.pos)), DF.torpTurn * dt);
    const from = torp.pos; torp.pos = add(torp.pos, torp.dir, DF.torpSpeed * dt); torp.life -= dt;
    if (torp.spent) { if (torp.life <= 0) burst(s, torp.pos, 16, 40, 1, random); continue; }
    if (!live) continue;
    // A missile chasing a craft into a hub explodes on the hub's shield, and the hub shakes.
    if (s.inHalo && s.haloAt >= 0 && length(sub(torp.pos, HALOS[s.haloAt])) < DF.haloR + 4) { torp.life = 0; s.haloHit = DF.haloShake; s.events.push("flak"); burst(s, torp.pos, 44, 70, 2, random); continue; }
    const off = sub(s.pos, torp.pos), gap = length(off), reach = DF.playerR + DF.torpReach;
    if (pathGap(from, torp.pos, s.pos) < reach) {
      // Arriving during a spin or a backflip it slides past and loses the fighter; at any other moment it hits.
      if (s.spin > 0 || s.flip > 0) { torp.spent = true; torp.life = Math.min(torp.life, 0.7); s.evaded += 1; s.events.push("spun"); }
      else if (torp.ghost || s.perk === "armor" || s.inHalo) { torp.life = 0; s.events.push("flak"); burst(s, torp.pos, 18, 46, 2, random); }
      else { torp.life = 0; s.torpHits += 1; s.events.push("torpHit"); burst(s, torp.pos, 18, 46, 1, random); hurt(s, DF.torpDamage, random, torp.by, sub(s.pos, torp.dir)); }
      continue;
    }
    const closing = (dot(torp.dir, off) * DF.torpSpeed - dot(vel, off)) / (gap || 1);
    if (closing > 1) { const eta = Math.max(0, gap - reach) / closing; if (s.eta === null || eta < s.eta) s.eta = eta; }
  }
  s.torpedoes = s.torpedoes.filter(torp => torp.life > 0);
  // The warning: being locked, then a missile in flight with its alarm. Either one opens the mirror, which follows the danger.
  s.alert = !live ? 0 : s.torpedoes.some(torp => !torp.spent) ? 2 : s.threat ? 1 : 0;
  if (s.alert === 2) { s.alarmIn -= dt; if (s.alarmIn <= 0) { s.alarmIn = 0.5; s.events.push("alarm"); } }
  if (s.alert) s.rearView = Math.max(s.rearView, 0.3);

  // --- Shots ---
  for (const bolt of s.bolts) {
    const from = bolt.pos; bolt.pos = add(bolt.pos, bolt.vel, dt); bolt.life -= dt;
    if (bolt.mine) {
      for (const enemy of s.enemies) {
        if (enemy.hp <= 0 || bolt.struck?.includes(enemy.id) || pathGap(from, bolt.pos, enemy.pos) > DF.enemyR) continue;
        damageEnemy(enemy, bolt.dmg ?? DF.boltDamage * (s.power === 0 ? DF.weaponBoost : 1));
        burst(s, enemy.pos, 6, 30, 0, random); s.events.push("hit");
        if (bolt.siphon) s.shield = Math.min(s.ship.shield, s.shield + bolt.siphon);
        if (enemy.hp <= 0) destroy(s, enemy, random);
        if (bolt.blast) explode(s, enemy.pos, bolt.blast, bolt.dmg ?? 1, bolt.stun ?? 0, random);
        if (bolt.pierce) { (bolt.struck ??= []).push(enemy.id); continue; }
        bolt.life = bolt.blast ? -2 : 0; break;
      }
      // A flak shell that reaches the end of its range bursts there.
      if (bolt.blast && bolt.life <= 0 && bolt.life > -1) { explode(s, bolt.pos, bolt.blast, bolt.dmg ?? 1, bolt.stun ?? 0, random); bolt.life = -2; }
    } else if (!bolt.ghost && live && !ghost && pathGap(from, bolt.pos, s.pos) < DF.playerR) { bolt.life = 0; hurt(s, DF.enemyDamage, random, bolt.by ?? { name: "INTERCEPTOR", country: "" }, sub(s.pos, bolt.vel)); }
    if (bolt.life <= 0) continue;
    // The pilot's guns can break incoming debris apart.
    const chunk = bolt.mine ? s.debris.find(item => item.life > 0 && pathGap(from, bolt.pos, item.pos) < item.r + 2) : undefined;
    if (chunk) { chunk.life = 0; bolt.life = 0; s.events.push("rock"); burst(s, chunk.pos, 14, 34, 1, random); continue; }
    // ...and can shoot a torpedo down before it arrives.
    const torp = bolt.mine ? s.torpedoes.find(item => item.life > 0 && !item.spent && pathGap(from, bolt.pos, item.pos) < 5) : undefined;
    if (torp) { torp.life = 0; bolt.life = 0; s.events.push("flak"); burst(s, torp.pos, 16, 40, 1, random); continue; }
    for (const rock of s.rocks) {
      if (pathGap(from, bolt.pos, rock.pos) > rock.r) continue;
      bolt.life = 0; burst(s, bolt.pos, 4, 22, 0, random);
      if (bolt.mine) { rock.hp -= 1; if (rock.hp <= 0) { s.rocksBroken += 1; s.events.push("rock"); burst(s, rock.pos, 14 + Math.round(rock.r), 18 + rock.r * 2, 0, random); if (live) { throwShards(s, rock.pos, random); if (rock.perk) grantPerk(s, rock.perk); } placeRock(s, rock, random, true); } }
      break;
    }
  }
  s.bolts = s.bolts.filter(bolt => bolt.life > 0);
  s.enemies = s.enemies.filter(enemy => enemy.hp > 0);

  // --- Asteroids drift through Explore even when STOP holds the fighter; the field stays bounded ---
  for (const rock of s.rocks) {
    if (s.mode === "explore") {
      const angle = rock.seed * Math.PI * 2;
      rock.pos = add(rock.pos, { x: Math.cos(angle), y: Math.sin(angle * 2) * 0.3, z: Math.sin(angle) }, EXPLORE_DRIFT * dt);
    }
    const away = sub(rock.pos, s.pos), gap = length(away);
    if (gap > DF.field * 1.15) placeRock(s, rock, random, true);
    else if (live && (gap < rock.r + DF.playerR || pathGap(movedFrom, s.pos, rock.pos) < rock.r + DF.playerR)) {
      const out = unit(away);
      // One crash, one hit: while the fighter is still scraping along the same rock it is pushed off without being hurt again.
      if (s.bumpIn <= 0) { s.events.push("crash"); hurt(s, DF.rockDamage, random, "rock", rock.pos); burst(s, add(s.pos, out, DF.playerR), 14, 30, 0, random); }
      if (s.phase !== "fight") return;
      s.pos = add(rock.pos, out, -(rock.r + DF.playerR + 0.5)); s.speed *= 0.35; s.bumpIn = DF.rockGrace;
    }
  }

  for (const spark of s.sparks) { spark.pos = add(spark.pos, spark.vel, dt); spark.life -= dt; }
  s.sparks = s.sparks.filter(spark => spark.life > 0);

  // Only fast flight needs a warning. The scene and HUD read this; neither decides a collision.
  const warning = asteroidWarning(s);
  if (warning && warning.id !== s.hazard?.id) s.events.push("hazard");
  s.hazard = warning;

  // --- The game's own goal ---
  if (live && s.mode === "ctf") {
    if (!s.carrying && s.goal && length(sub(s.pos, s.goal)) < GAME.beaconGrab) { s.carrying = true; s.goal = null; s.events.push("grab"); }
    else if (s.carrying && s.inHalo) {
      s.carrying = false; s.score += 1; s.events.push("capture");
      if (s.score >= GAME.beacons) { s.phase = "won"; s.events.push("won"); return; }
      placeGoal(s, random, GAME.beaconFar);
    }
  } else if (live && s.mode === "hardpoint" && s.goal && length(sub(s.pos, s.goal)) < GAME.zoneR) {
    const before = Math.floor(s.held / GAME.zoneMove); s.held += dt;
    if (s.held >= GAME.zoneHold) { s.held = GAME.zoneHold; s.phase = "won"; s.events.push("won"); return; }
    if (Math.floor(s.held / GAME.zoneMove) > before) { placeGoal(s, random, GAME.zoneFar); s.events.push("zone"); }
  }

  // Explore flight has no opponents and never ends by itself.
  if (s.mode === "explore") return;
  // --- Creators vs Fans: nobody comes back. A few opposing jets fight the pilot at a time; the rest trade pilots with the pilot's team ---
  if (live && s.mode === "cvf") {
    if (!botsUp(s) && !s.reserve.length) { s.phase = "won"; s.events.push("won"); return; }
    s.waveIn -= dt;
    if (s.waveIn <= 0 && s.reserve.length && botsUp(s) < GAME.sky) {
      const first = s.wave === 0; s.wave = 1;
      for (let i = 0; i < (first ? GAME.sky : 1) && s.reserve.length; i++) spawnWave(s, random, s.reserve.shift());
      s.waveIn = DF.waveGap; if (first) s.events.push("wave");
    }
    s.duelIn -= dt;
    if (s.duelIn <= 0) {
      s.duelIn = GAME.duelEvery;
      if (s.team.length && s.reserve.length) {
        const at = Math.min(s.team.length - 1, Math.floor(random() * s.team.length)), mate = s.team[at], foe = s.reserve[s.reserve.length - 1];
        if (random() < 0.5) { s.team.splice(at, 1); lineOf(s, mate).deaths += 1; lineOf(s, foe).kills += 1; s.events.push("mateDown"); }
        else { s.reserve.pop(); lineOf(s, foe).deaths += 1; lineOf(s, mate).kills += 1; s.events.push("foeDown"); }
      }
    }
    return;
  }

  // --- Waves ---
  if (live && botsUp(s) === 0) {
    if (s.waveIn < 0) {
      if (s.wave >= DF.waves && s.mode === "tdm") { s.phase = "won"; s.events.push("won"); return; }
      s.waveIn = DF.waveGap; s.events.push("cleared");
    } else {
      s.waveIn -= dt;
      if (s.waveIn <= 0) { s.wave += 1; s.waveIn = -1; spawnWave(s, random); s.events.push("wave"); }
    }
  }
}
