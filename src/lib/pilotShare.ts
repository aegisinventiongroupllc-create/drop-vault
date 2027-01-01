/**
 * A pilot's shareable card: call sign, country, craft, neon colour and career numbers packed into one link.
 * It carries no picture and no account detail; faces stay on the pilot's own device. The numbers are the sender's own and win nothing.
 */
import { CRAFT, type CraftId } from "@/lib/shipBuild";
import { MAX_LEVEL } from "@/lib/galaxyCareer";
import { DTT_PUBLIC_ORIGIN } from "@/lib/publicBranding";

export type SharedPilot = { name: string; country: string; craft: CraftId; glow: string; level: number; kills: number; deaths: number; wins: number };
const NAME = /^(?:[A-Z]{3,8}-\d{2}|[A-Za-z0-9_][A-Za-z0-9_.]{2,23})$/, COUNTRY = /^[A-Z]{2}$/, COLOR = /^[0-9a-f]{6}$/, COUNT = /^\d{1,7}$/;
export const PILOT_PARAM = "pilot";

export function pilotShareLink(pilot: SharedPilot, origin: string = DTT_PUBLIC_ORIGIN): string {
  const whole = (value: number, most: number) => String(Math.max(0, Math.min(most, Math.floor(Number.isFinite(value) ? value : 0))));
  const parts = [pilot.name, COUNTRY.test(pilot.country) ? pilot.country : "XX", pilot.craft, pilot.glow.replace("#", "").toLowerCase(), whole(Math.max(1, pilot.level), MAX_LEVEL), whole(pilot.kills, 9_999_999), whole(pilot.deaths, 9_999_999), whole(pilot.wins, 9_999_999)];
  return `${origin}/galaxy?${PILOT_PARAM}=${parts.join(".")}`;
}

/** A link is outside data: anything malformed shows no card at all. */
export function parsePilotShare(raw: string | null | undefined): SharedPilot | null {
  if (!raw || raw.length > 80) return null;
  const [name, country, craft, glow, level, kills, deaths, wins, extra] = raw.split(".");
  const ship = CRAFT.find(item => item.id === craft);
  if (extra !== undefined || !NAME.test(name ?? "") || !(country === "XX" || COUNTRY.test(country ?? "")) || !ship || !COLOR.test(glow ?? "")) return null;
  if (![level, kills, deaths, wins].every(value => COUNT.test(value ?? ""))) return null;
  const rank = Number(level); if (rank < 1 || rank > MAX_LEVEL) return null;
  return { name, country: country === "XX" ? "" : country, craft: ship.id, glow: `#${glow}`, level: rank, kills: Number(kills), deaths: Number(deaths), wins: Number(wins) };
}
