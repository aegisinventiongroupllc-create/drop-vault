/**
 * A device's line to the referee server during a shared match (rules and messages: lib/liveMatch).
 * It reports this pilot's jet and shots, and shows what the referee rules: where the real opposing pilots are, what hit and who is down.
 * With no referee in reach, or on any failure, the match simply runs as it always has, against computer pilots.
 */
import { DF, burst, forward, length, liveDown, liveEnemy, liveHit, liveKill, type Dogfight, type Enemy, type Pilot, type Q, type V3 } from "@/lib/dogfight";
import { LIVE, encodeClient, facingQuat, gunLife, parseServer, type ClientMsg, type SeatInfo, type ServerMsg, type SkyRow } from "@/lib/liveMatch";
import type { CraftId } from "@/lib/shipBuild";

/** The referee server's address: the owner's own game server. */
export const REFEREE_URL = "wss://game.dropthatthing.com";
/** While building, `?referee=ws://localhost:8787` points the game at a referee on this machine. Never read in the published game. */
export function refereeUrl(): string {
  if (import.meta.env.DEV && typeof window !== "undefined") { const own = new URLSearchParams(window.location.search).get("referee"); if (own && /^wss?:\/\/[\w.:-]+$/.test(own)) return own; }
  return REFEREE_URL;
}

/** This pilot's seat in a called match: the match everyone in it shares, and the team the lobby dealt them. */
export type LiveSeat = { match: string; id: string; callsign: string; country: string; craft: CraftId; team: 0 | 1; seed: number };
export type LiveStatus = "connecting" | "live" | "off";
export type LiveLink = {
  status: () => LiveStatus;
  /** Real opposing pilots in the sky right now. */
  rivals: () => number;
  /** Once a frame, right after the fight's own step. */
  sync: (s: Dogfight, dt: number) => void;
  close: () => void;
};
/** The part of a WebSocket this needs, so a test can stand in for it. */
export type Wire = { send: (data: string) => void; close: () => void; onopen: (() => void) | null; onmessage: ((event: { data: unknown }) => void) | null; onclose: (() => void) | null; onerror: (() => void) | null };

const JOIN_MS = 5000;
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export function openLive(seat: LiveSeat, connect: () => Wire = () => new WebSocket(refereeUrl()) as unknown as Wire): LiveLink {
  let status: LiveStatus = "connecting", wire: Wire | null = null, mySeat = -1;
  const inbox: ServerMsg[] = [], roster = new Map<number, SeatInfo>(), sky = new Map<number, SkyRow & { age: number }>();
  let poseIn = 0, took = 0, seq = 0, lastTotal = -1, over = 0, cleared = false, ruledDown = false, toldDown = false;
  const stop = () => { if (status === "off") return; status = "off"; try { wire?.close(); } catch { /* already closed */ } };
  const send = (msg: ClientMsg) => { if (status !== "live") return; try { wire!.send(encodeClient(msg)); } catch { stop(); } };
  try {
    wire = connect();
    const timer = setTimeout(() => { if (status === "connecting") stop(); }, JOIN_MS);
    wire.onopen = () => { try { wire!.send(encodeClient({ k: "j", hello: { version: LIVE.version, match: seat.match, id: seat.id, callsign: seat.callsign, country: seat.country, craft: seat.craft, team: seat.team } })); } catch { stop(); } };
    wire.onmessage = event => {
      const msg = typeof event.data === "string" ? parseServer(event.data) : null; if (!msg) return;
      if (msg.k === "e") return stop();
      if (msg.k === "w" && status === "connecting") { clearTimeout(timer); status = "live"; }
      if (status === "live") inbox.push(msg);
    };
    wire.onclose = () => { clearTimeout(timer); stop(); };
    wire.onerror = () => { clearTimeout(timer); stop(); };
  } catch { status = "off"; }

  const pilotOf = (at: number): Pilot | null => { const info = roster.get(at); return info ? { name: info.callsign, country: info.country } : null; };
  const jetOf = (s: Dogfight, at: number): Enemy | undefined => s.enemies.find(enemy => enemy.live === at && enemy.hp > 0);
  const rival = (at: number) => { const info = roster.get(at); return !!info && info.team !== seat.team; };

  function take(s: Dogfight, msg: ServerMsg) {
    switch (msg.k) {
      case "w":
        // The referee places both teams facing each other; the rest of the sky is this device's own.
        mySeat = msg.seat; s.shared = true; roster.clear(); for (const info of msg.roster) roster.set(info.seat, info);
        if (s.phase === "fight") { s.pos = { ...msg.pos }; s.quat = facingQuat(msg.facing); s.rates = { p: 0, y: 0, r: 0 }; }
        break;
      case "i": roster.set(msg.pilot.seat, msg.pilot); break;
      case "o": { const jet = jetOf(s, msg.seat); if (jet) jet.hp = 0; roster.delete(msg.seat); sky.delete(msg.seat); break; }
      case "s":
        // The referee's count of this craft's shield and hull stands, once it has taken in every hit this device reported.
        if (s.phase === "fight" && msg.ack === seq && took === 0) { s.shield = Math.min(s.ship.shield, msg.shield); s.hull = Math.min(s.ship.hull, Math.max(0.01, msg.hull)); }
        for (const row of msg.rows) sky.set(row.seat, { ...row, age: 0 });
        for (const row of msg.rows) if (rival(row.seat) && !jetOf(s, row.seat) && s.phase === "fight") { const pilot = pilotOf(row.seat); if (pilot) liveEnemy(s, pilot, row.seat, row.pos, forward(row.quat)); }
        break;
      case "f": {
        const by = pilotOf(msg.seat); if (!by || !rival(msg.seat)) break;
        s.bolts.push({ pos: { ...msg.pos }, vel: { ...msg.vel }, life: gunLife(msg.gun), mine: false, ghost: true, by }); s.events.push("enemyFire"); break;
      }
      case "m": {
        const by = pilotOf(msg.seat); if (!by || msg.target !== mySeat || s.phase !== "fight") break;
        s.torpedoes.push({ id: s.nextId++, pos: { ...msg.pos }, dir: { ...msg.dir }, life: DF.torpLife, by, ghost: true }); s.alarmIn = 0; s.events.push("torpedo"); break;
      }
      case "h": {
        if (msg.on === mySeat) { liveHit(s, msg.shield, Math.max(0.01, msg.hull), msg.from); break; }
        const jet = jetOf(s, msg.on); if (jet) { jet.shield = msg.shield; jet.hp = Math.max(0.01, msg.hull); if (msg.by !== mySeat) burst(s, jet.pos, 6, 30, 0, Math.random); }
        break;
      }
      case "d": {
        if (msg.on === mySeat) { ruledDown = true; liveDown(s, msg.by >= 0 ? pilotOf(msg.by) : null); break; }
        const jet = jetOf(s, msg.on); if (jet) liveKill(s, jet, msg.by === mySeat); sky.delete(msg.on); break;
      }
    }
  }

  function sync(s: Dogfight, dt: number) {
    if (status === "off") {
      // The line is gone: the real pilots leave this sky and the match carries on against computer pilots.
      s.shared = false;
      if (!cleared) { cleared = true; for (const enemy of s.enemies) if (enemy.live !== undefined) enemy.hp = 0; }
      return;
    }
    if (status !== "live") return;
    // Damage this device's own rules dealt since the last frame (computer jets, asteroids) is reported; it can only cost this pilot.
    const total = s.shield + s.hull;
    if (lastTotal >= 0 && total < lastTotal - 0.01) took += lastTotal - total;
    for (const msg of inbox.splice(0)) take(s, msg);
    lastTotal = s.shield + s.hull;
    // The real pilots' jets: carried forward along their heading between the referee's reports, and eased so they never jump.
    for (const enemy of s.enemies) {
      if (enemy.live === undefined || enemy.hp <= 0) continue;
      const row = sky.get(enemy.live); if (!row) continue;
      row.age = Math.min(0.3, row.age + dt);
      const ahead = forward(row.quat), at: V3 = { x: row.pos.x + ahead.x * row.speed * row.age, y: row.pos.y + ahead.y * row.speed * row.age, z: row.pos.z + ahead.z * row.speed * row.age };
      const off = { x: at.x - enemy.pos.x, y: at.y - enemy.pos.y, z: at.z - enemy.pos.z }, k = length(off) > 400 ? 1 : ease(14, dt);
      enemy.pos = { x: enemy.pos.x + off.x * k, y: enemy.pos.y + off.y * k, z: enemy.pos.z + off.z * k };
      enemy.dir = ahead; enemy.speed = row.speed; enemy.shield = row.shield; enemy.hp = Math.max(0.01, row.hull);
    }
    const fighting = s.phase === "fight";
    if (fighting) {
      // This pilot's own shots and torpedoes go to the referee, who flies them again and rules on them.
      for (const bolt of s.bolts) { if (!bolt.mine || bolt.sent) continue; bolt.sent = true; if (sky.size) send({ k: "f", gun: bolt.alt ? 1 : 0, pos: bolt.pos, vel: bolt.vel }); }
      for (const missile of s.missilesOut) { if (missile.sent) continue; missile.sent = true; const prey = s.enemies.find(enemy => enemy.id === missile.target); if (prey?.live !== undefined) send({ k: "m", target: prey.live }); }
    } else if (s.phase === "down" && !ruledDown && !toldDown) { toldDown = true; took = LIVE.tookMax; } // shot down by a computer jet or an asteroid: the referee is told, so everyone sees it
    poseIn -= dt;
    if (fighting ? poseIn <= 0 : took > 0) {
      poseIn = LIVE.poseEvery;
      if (took > 0) seq += 1;
      send({ k: "p", pos: s.pos, quat: s.quat as Q, speed: s.speed, evade: s.spin > 0 || s.flip > 0, took: Math.min(took, LIVE.tookMax), seq }); took = 0;
    }
    // The round is over for this pilot: the line closes and their jet leaves the others' sky.
    if (!fighting) { over += dt; if (over > 1.5) stop(); }
  }
  return { status: () => status, rivals: () => [...sky.keys()].filter(rival).length, sync, close: stop };
}
