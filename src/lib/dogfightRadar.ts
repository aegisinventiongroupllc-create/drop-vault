import { DF, LANDMARKS, type Q, type V3 } from "@/lib/dogfight";

/** Where the home station floats in the battle (lib/dogfight LANDMARKS keeps the fighter outside it). */
export const STATION_AT = [LANDMARKS.station.at.x, LANDMARKS.station.at.y, LANDMARKS.station.at.z] as const;

/** One thing on the radar scope, as the pilot sees it: x right, y ahead, each -1..1 with the fighter at the centre. */
export type RadarContact = { x: number; y: number; /** Higher (1) or lower (-1) than the fighter, 0 when level. */ level: -1 | 0 | 1; /** Past the edge of the scope and pinned to its rim. */ far: boolean };

/** Turn a place in the battle into the fighter's own frame: right, up, ahead. */
function intoShip(q: Q, v: V3): V3 {
  // Rotate by the opposite of the fighter's turn.
  const x = -q.x, y = -q.y, z = -q.z, w = q.w;
  const tx = 2 * (y * v.z - z * v.y), ty = 2 * (z * v.x - x * v.z), tz = 2 * (x * v.y - y * v.x);
  return { x: v.x + w * tx + (y * tz - z * ty), y: v.y + w * ty + (z * tx - x * tz), z: v.z + w * tz + (x * ty - y * tx) };
}

/**
 * Where something shows on the scope. The scope looks down on the fighter with its nose pointing up:
 * bearing comes from left/right and ahead/behind, distance from the true gap, so a far contact never sits on top of the fighter.
 */
export function radarContact(ship: V3, quat: Q, at: V3, range: number = DF.radar): RadarContact {
  const local = intoShip(quat, { x: at.x - ship.x, y: at.y - ship.y, z: at.z - ship.z });
  const gap = Math.hypot(local.x, local.y, local.z), flat = Math.hypot(local.x, local.z);
  const reach = Math.min(1, gap / range);
  // Straight above or below has no bearing; show it just ahead of centre rather than at a made-up side.
  const bx = flat > 1e-6 ? local.x / flat : 0, by = flat > 1e-6 ? -local.z / flat : 1;
  const level = Math.abs(local.y) < range * 0.08 ? 0 : local.y > 0 ? 1 : -1;
  return { x: bx * reach, y: by * reach, level, far: gap > range };
}

/** The way a contact is flying, as an angle on the scope: 0 straight up the scope (the same way as the fighter), growing clockwise. */
export function radarHeading(quat: Q, dir: V3): number {
  const local = intoShip(quat, dir);
  return Math.atan2(local.x, -local.z);
}

/** Seconds for one turn of the sweep. A contact is repainted when the sweep passes it and fades until the next pass. */
export const RADAR_TURN = 2.2;
/** How bright a contact is, 0.3..1, from the seconds since the sweep last crossed it. */
export const radarGlow = (age: number) => Math.max(0.3, 1 - 0.7 * Math.min(1, age / RADAR_TURN));
