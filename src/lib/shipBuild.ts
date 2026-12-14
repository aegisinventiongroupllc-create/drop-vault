import { isBlockedCountry } from "@/lib/restrictedCountries";

/**
 * Hangar for the Galaxy Fighter preview: the player picks one of four DTT craft. Each craft has its own
 * flight feel, its own three fixed weapons and its own cockpit; the only thing a pilot recolours is the
 * neon glow. Pure rules, no drawing. The pick is kept on this device only; nothing is bought, unlocked or won.
 */
/** A gun that fires bolts while its control is held. Both guns of a craft share one heat gauge. */
export type Gun = {
  name: string; code: string;
  /** Seconds between shots, damage per bolt (an interceptor has 4), heat per shot (1 overheats). */
  fireEvery: number; damage: number; heat: number;
  /** Bolt speed, seconds a bolt lives, bolts per shot and how far out from the nose the outer barrels sit. */
  speed: number; life: number; barrels: number; offset: number;
  /** Drawn thickness of the bolt. */
  size: number;
  /** Turret: swings onto the nearest interceptor ahead by itself. */
  turret?: boolean;
  /** Lance: the bolt carries on through an interceptor into the next. */
  pierce?: boolean;
  /** Flak: the shell bursts on contact or at the end of its reach, hurting and jamming the guns of everything in this radius. */
  blast?: number; stun?: number;
  /** Siphon: each hit feeds this much back into the shield. */
  siphon?: number;
};
/**
 * The third weapon, fired with a tap from a reloading rack.
 * missile and torpedo need a full lock; cluster picks its own targets ahead; flechette is an unguided cone of darts.
 */
export type Heavy = {
  name: string; code: string; kind: "missile" | "torpedo" | "cluster" | "flechette";
  rack: number; reload: number; salvo: number; damage: number; blast: number; speed: number; turn: number;
};
export type ShipStats = {
  craft: CraftId | "stock";
  /** Multipliers on the stock fighter. */
  speed: number; turn: number;
  /** Absolute values. */
  shield: number; hull: number;
  primary: Gun; secondary: Gun; heavy: Heavy;
  /** Neon glow: this fighter's bolts and running lights. */
  plasma: string;
};
/** Stock neon colours: pink is first and the default; the rest keep picks saved before the colour wheel. */
export const PLASMA = ["#ff8ad0", "#ff3da5", "#ff5a5a", "#ff9a3d", "#ffd36e", "#f4ff5c", "#7dff8a", "#3dffd0", "#7df3ff", "#5c9bff", "#c9a2ff", "#ffffff"] as const;

/** Every craft's bullets fly at this one fast speed; a gun's reach is set by how long its bullets last. */
export const BOLT_SPEED = 1100;
const PULSE: Gun = { name: "PULSE CANNONS", code: "PULSE", fireEvery: 0.14, damage: 1, heat: 0.085, speed: BOLT_SPEED, life: 0.845, barrels: 2, offset: 1.1, size: 1 };
/** The plain fighter the flight rules are tested against: twin pulse cannons and four lock-on missiles that always kill. */
export const STOCK: ShipStats = {
  craft: "stock", speed: 1, turn: 1, shield: 100, hull: 100, plasma: PLASMA[0], primary: PULSE, secondary: PULSE,
  heavy: { name: "MISSILES", code: "MSL", kind: "missile", rack: 4, reload: 7, salvo: 1, damage: 99, blast: 0, speed: 240, turn: 3.2 },
};

/** Every craft flies at the same fast speed (owner's rule); they differ in turning, armor and weapons. */
export const FLIGHT_SPEED = 1.3;

/** Model and weapon names are the same in every language, like the markings on the cockpit. */
export const CRAFT = [
  {
    id: "aegis", name: "DTT-04 AEGIS STRIKER", role: "HEAVY ASSAULT FIGHTER", speed: FLIGHT_SPEED, turn: 0.95, shield: 110, hull: 120,
    primary: { name: "KINETIC RAILGUNS", code: "RAIL", fireEvery: 0.42, damage: 2.6, heat: 0.17, speed: BOLT_SPEED, life: 0.982, barrels: 2, offset: 1.3, size: 1.5 },
    secondary: { name: "ROTARY PLASMA TURRET", code: "TURRET", fireEvery: 0.09, damage: 0.45, heat: 0.05, speed: BOLT_SPEED, life: 0.52, barrels: 1, offset: 0, size: 0.7, turret: true },
    heavy: { name: "MICRO-MISSILES", code: "MICRO", kind: "missile", rack: 6, reload: 3.5, salvo: 2, damage: 2.5, blast: 0, speed: 280, turn: 4 },
  },
  {
    id: "viper", name: "DTT-07 VIPER-WRAITH", role: "STEALTH INTERCEPTOR", speed: FLIGHT_SPEED, turn: 1.22, shield: 70, hull: 70,
    primary: { name: "ION BEAM REPEATERS", code: "ION", fireEvery: 0.1, damage: 0.7, heat: 0.06, speed: BOLT_SPEED, life: 0.898, barrels: 2, offset: 0.8, size: 0.8 },
    secondary: { name: "PULSE LASER AUTOCANNONS", code: "PULSE", fireEvery: 0.06, damage: 0.32, heat: 0.035, speed: BOLT_SPEED, life: 0.742, barrels: 2, offset: 3.4, size: 0.55 },
    heavy: { name: "QUANTUM TORPEDOES", code: "TORP", kind: "torpedo", rack: 2, reload: 10, salvo: 1, damage: 99, blast: 70, speed: 190, turn: 2.4 },
  },
  {
    id: "storm", name: "DTT-11 STORM-BRINGER", role: "HEAVY BEAM GUNSHIP", speed: FLIGHT_SPEED, turn: 0.8, shield: 140, hull: 150,
    primary: { name: "CHARGED PARTICLE LANCE", code: "LANCE", fireEvery: 0.9, damage: 5, heat: 0.34, speed: BOLT_SPEED, life: 1, barrels: 1, offset: 0, size: 2.6, pierce: true },
    secondary: { name: "EMP FLAK CANNONS", code: "FLAK", fireEvery: 0.5, damage: 1.2, heat: 0.2, speed: BOLT_SPEED, life: 0.19, barrels: 2, offset: 1.6, size: 1.2, blast: 38, stun: 3 },
    heavy: { name: "GUIDED CLUSTER ROCKETS", code: "ROCKETS", kind: "cluster", rack: 2, reload: 9, salvo: 4, damage: 2.5, blast: 0, speed: 230, turn: 3.4 },
  },
  {
    id: "solnova", name: "DTT-09 SOL-NOVA", role: "PLASMA-SIPHON STRIKE FIGHTER", speed: FLIGHT_SPEED, turn: 1.08, shield: 95, hull: 90,
    primary: { name: "PLASMA SIPHON BLASTERS", code: "SIPHON", fireEvery: 0.16, damage: 0.9, heat: 0.08, speed: BOLT_SPEED, life: 0.818, barrels: 2, offset: 1, size: 1, siphon: 3 },
    secondary: { name: "FUSION AUTOCANNONS", code: "FUSION", fireEvery: 0.24, damage: 1.5, heat: 0.13, speed: BOLT_SPEED, life: 0.827, barrels: 2, offset: 1.8, size: 1.2 },
    heavy: { name: "KINETIC FLECHETTE GUNS", code: "FLECH", kind: "flechette", rack: 5, reload: 2.2, salvo: 9, damage: 1.1, blast: 0, speed: BOLT_SPEED, turn: 0 },
  },
] as const satisfies readonly ({ id: string; name: string; role: string; speed: number; turn: number; shield: number; hull: number; primary: Gun; secondary: Gun; heavy: Heavy })[];
export type CraftId = (typeof CRAFT)[number]["id"];
export const craftOf = (id: string) => CRAFT.find(item => item.id === id) ?? CRAFT[0];

const HEX = /^#[0-9a-f]{6}$/i;
/**
 * Any colour the pilot picks, pushed to a bright neon: full brightness with strong but never flat colour.
 * Greys have no colour to brighten, so they glow white.
 */
export function neonOf(hex: string): string {
  if (!HEX.test(hex)) return PLASMA[0];
  const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255);
  const max = Math.max(r, g, b), spread = max - Math.min(r, g, b);
  if (max === 0 || spread / max < 0.1) return "#ffffff";
  const hue = max === r ? ((g - b) / spread + 6) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
  const depth = Math.min(0.82, Math.max(0.55, spread / max));
  const channel = (n: number) => { const k = (n + hue) % 6; return Math.round(255 * (1 - depth * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, "0"); };
  return `#${channel(5)}${channel(3)}${channel(1)}`;
}
/**
 * `plasma` is -1 for `glow`, the colour picked on the neon wheel (or the pilot's saved profile colour), or a stock colour's place.
 * `country` is the flag the pilot chose to fly for; null means "use the country this device is in".
 */
export type ShipBuild = { craft: CraftId; plasma: number; glow: string | null; country: string | null };
export const DEFAULT_BUILD: ShipBuild = { craft: "aegis", plasma: 0, glow: null, country: null };
export const buildGlow = (build: ShipBuild): string => (build.plasma === -1 && build.glow ? neonOf(build.glow) : PLASMA[build.plasma] ?? PLASMA[0]);

export function shipStats(build: ShipBuild): ShipStats {
  const craft = craftOf(build.craft);
  return { craft: craft.id, speed: craft.speed, turn: craft.turn, shield: craft.shield, hull: craft.hull, primary: craft.primary, secondary: craft.secondary, heavy: craft.heavy, plasma: buildGlow(build) };
}

/** Five 0..1 gauges for the hangar card, measured against the best craft on offer. */
export function shipGauges(stats: ShipStats) {
  const share = (value: number, best: number) => Math.max(0.08, Math.min(1, value / best));
  const rate = (gun: Gun) => gun.damage * gun.barrels / gun.fireEvery, punch = (ship: Pick<ShipStats, "primary" | "secondary">) => rate(ship.primary) + rate(ship.secondary);
  const heavy = (item: Heavy) => Math.min(item.damage, 4) * item.salvo / item.reload;
  const best = <T,>(score: (craft: (typeof CRAFT)[number]) => T) => Math.max(...CRAFT.map(craft => Number(score(craft))));
  return {
    speed: share(stats.speed, best(craft => craft.speed)), turning: share(stats.turn, best(craft => craft.turn)), armor: share(stats.shield + stats.hull, best(craft => craft.shield + craft.hull)),
    firepower: share(punch(stats), best(punch)), missiles: share(heavy(stats.heavy), best(craft => heavy(craft.heavy))),
  };
}

/** Anything unreadable or unknown falls back to the first craft in pink, so a saved pick can never grant odd numbers. */
export function parseBuild(raw: string | null): ShipBuild {
  try {
    const saved = JSON.parse(raw ?? "null") as Partial<ShipBuild> | null;
    if (!saved || typeof saved !== "object") return { ...DEFAULT_BUILD };
    const glow = typeof saved.glow === "string" && HEX.test(saved.glow) ? saved.glow.toLowerCase() : null;
    return {
      craft: CRAFT.some(item => item.id === saved.craft) ? saved.craft as CraftId : DEFAULT_BUILD.craft,
      plasma: saved.plasma === -1 && glow ? -1 : Number.isInteger(saved.plasma) && saved.plasma! >= 0 && saved.plasma! < PLASMA.length ? saved.plasma! : 0,
      glow,
      country: typeof saved.country === "string" && /^[A-Z]{2}$/.test(saved.country) && !isBlockedCountry(saved.country) ? saved.country : null,
    };
  } catch { return { ...DEFAULT_BUILD }; }
}
const KEY = "dtt-galaxy-ship";
export function readBuild(): ShipBuild { try { return parseBuild(window.localStorage.getItem(KEY)); } catch { return { ...DEFAULT_BUILD }; } }
export function saveBuild(build: ShipBuild): void { try { window.localStorage.setItem(KEY, JSON.stringify(build)); } catch { /* private browsing: the pick lasts for this visit only */ } }
