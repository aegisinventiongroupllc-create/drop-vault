import { isBlockedCountry } from "@/lib/restrictedCountries";

/**
 * Hangar for the Galaxy Fighter preview: the player picks a body, a weapon fit and a plasma colour,
 * and the pick changes how the DTT fighter flies. Pure rules, no drawing. The build is kept on this
 * device only; nothing is bought, unlocked or won.
 */
export type ShipStats = {
  /** Multipliers on the stock fighter. */
  speed: number; turn: number; fireEvery: number; damage: number; heat: number;
  /** Absolute values. */
  shield: number; hull: number; rack: number; reload: number;
  /** Colour of this fighter's cannon bolts. */
  plasma: string;
};
/** Neon chart: the fighter's running lights, engine glow and cannon bolts all take this colour. Pink is first and the default. */
export const PLASMA = ["#ff8ad0", "#ff3da5", "#ff5a5a", "#ff9a3d", "#ffd36e", "#f4ff5c", "#7dff8a", "#3dffd0", "#7df3ff", "#5c9bff", "#c9a2ff", "#ffffff"] as const;
/** Pilot faces from the oldest, most widely drawn emoji set, so every phone and computer shows them. */
export const PILOT_EMOJI = ["😎", "😈", "👽", "👻", "🤖", "🦄", "🦁", "🐱", "🔥", "⭐", "💖", "👑"] as const;
/** The fighter every round used before the hangar existed: the middle body with the balanced cannons. */
export const STOCK: ShipStats = { speed: 1, turn: 1, fireEvery: 1, damage: 1, heat: 1, shield: 100, hull: 100, rack: 4, reload: 7, plasma: PLASMA[0] };

/** Model names are the same in every language, like the markings on the cockpit. */
export const BODIES = [
  { id: "scout", name: "DTT-02 SCOUT", speed: 1.18, turn: 1.2, shield: 75, hull: 75 },
  { id: "striker", name: "DTT-04 STRIKER", speed: 1, turn: 1, shield: 100, hull: 100 },
  { id: "bulwark", name: "DTT-08 BULWARK", speed: 0.88, turn: 0.85, shield: 135, hull: 140 },
] as const;
export const WEAPONS = [
  { id: "pulse", name: "PULSE", fireEvery: 1, damage: 1, heat: 1, rack: 4, reload: 7 },
  { id: "lance", name: "LANCE", fireEvery: 1.8, damage: 2.4, heat: 1.6, rack: 2, reload: 9 },
  { id: "hunter", name: "HUNTER", fireEvery: 1, damage: 0.75, heat: 1, rack: 4, reload: 3.5 },
] as const;
export type BodyId = (typeof BODIES)[number]["id"];
export type WeaponId = (typeof WEAPONS)[number]["id"];
/** `country` is the flag the pilot chose to fly for; null means "use the country this device is in". */
export type ShipBuild = { body: BodyId; weapon: WeaponId; plasma: number; emoji: number; country: string | null };
export const DEFAULT_BUILD: ShipBuild = { body: "striker", weapon: "pulse", plasma: 0, emoji: 0, country: null };

export function shipStats(build: ShipBuild): ShipStats {
  const body = BODIES.find(item => item.id === build.body) ?? BODIES[1], weapon = WEAPONS.find(item => item.id === build.weapon) ?? WEAPONS[0];
  return {
    speed: body.speed, turn: body.turn, shield: body.shield, hull: body.hull,
    fireEvery: weapon.fireEvery, damage: weapon.damage, heat: weapon.heat, rack: weapon.rack, reload: weapon.reload,
    plasma: PLASMA[build.plasma] ?? PLASMA[0],
  };
}

/** Five 0..1 gauges for the hangar card, measured against the best fit on offer. */
export function shipGauges(stats: ShipStats) {
  const share = (value: number, best: number) => Math.max(0.08, Math.min(1, value / best));
  return {
    speed: share(stats.speed, 1.18), turning: share(stats.turn, 1.2), armor: share(stats.shield + stats.hull, 275),
    firepower: share(stats.damage / stats.fireEvery, 2.4 / 1.8), missiles: share(stats.rack / stats.reload, 4 / 3.5),
  };
}

/** Anything unreadable or unknown falls back to the stock fighter, so a saved build can never grant odd numbers. */
export function parseBuild(raw: string | null): ShipBuild {
  try {
    const saved = JSON.parse(raw ?? "null") as Partial<ShipBuild> | null;
    if (!saved || typeof saved !== "object") return { ...DEFAULT_BUILD };
    return {
      body: BODIES.some(item => item.id === saved.body) ? saved.body as BodyId : DEFAULT_BUILD.body,
      weapon: WEAPONS.some(item => item.id === saved.weapon) ? saved.weapon as WeaponId : DEFAULT_BUILD.weapon,
      plasma: Number.isInteger(saved.plasma) && saved.plasma! >= 0 && saved.plasma! < PLASMA.length ? saved.plasma! : 0,
      emoji: Number.isInteger(saved.emoji) && saved.emoji! >= 0 && saved.emoji! < PILOT_EMOJI.length ? saved.emoji! : 0,
      country: typeof saved.country === "string" && /^[A-Z]{2}$/.test(saved.country) && !isBlockedCountry(saved.country) ? saved.country : null,
    };
  } catch { return { ...DEFAULT_BUILD }; }
}
const KEY = "dtt-galaxy-ship";
export function readBuild(): ShipBuild { try { return parseBuild(window.localStorage.getItem(KEY)); } catch { return { ...DEFAULT_BUILD }; } }
export function saveBuild(build: ShipBuild): void { try { window.localStorage.setItem(KEY, JSON.stringify(build)); } catch { /* private browsing: the build lasts for this visit only */ } }
