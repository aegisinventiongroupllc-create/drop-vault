// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { startReferee, type Referee } from "../../game-server/referee";
import { LIVE, encodeClient, parseServer, type ClientMsg, type ServerMsg } from "@/lib/liveMatch";
import { BOLT_SPEED } from "@/lib/shipBuild";

/** One device on the wire: everything the referee sent it, and a wait for a message of one kind. */
function device(port: number, origin = "https://dropthatthing.com") {
  const socket = new WebSocket(`ws://127.0.0.1:${port}`, { origin }), got: ServerMsg[] = [];
  socket.on("message", data => { const msg = parseServer(String(data)); if (msg) got.push(msg); });
  socket.on("error", () => undefined);
  const open = new Promise<boolean>(resolve => { socket.once("open", () => resolve(true)); socket.once("unexpected-response", () => resolve(false)); socket.once("error", () => resolve(false)); });
  const until = async <K extends ServerMsg["k"]>(k: K, ms = 4000) => {
    for (const started = Date.now(); Date.now() - started < ms;) { const hit = got.find((msg): msg is Extract<ServerMsg, { k: K }> => msg.k === k); if (hit) return hit; await new Promise(resolve => setTimeout(resolve, 10)); }
    throw new Error(`no "${k}" message arrived`);
  };
  return { socket, got, open, until, send: (msg: ClientMsg) => socket.send(encodeClient(msg)) };
}
const join = (id: string, team: 0 | 1, callsign: string, version: number = LIVE.version): ClientMsg => ({ k: "j", hello: { version, match: "match-live-01", id: `pilot-${id}-0001`, callsign, country: "US", craft: "aegis", team } });

describe("referee server", () => {
  let referee: Referee;
  beforeAll(async () => { referee = await startReferee({ port: 0 }); });
  afterAll(async () => { await referee.close(); });

  it("serves a small health response with safe HTTP headers", async () => {
    const response = await fetch(`http://127.0.0.1:${referee.port}/health`);
    expect(response.status).toBe(200);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(await response.json()).toMatchObject({ ok: true });
    const missing = await fetch(`http://127.0.0.1:${referee.port}/`);
    expect(missing.status).toBe(404);
  });

  it("turns away pages from other sites and devices on another version", async () => {
    const stranger = device(referee.port, "https://example.com");
    expect(await stranger.open).toBe(false);
    const old = device(referee.port); await old.open; old.send(join("old", 0, "ONYX-10", LIVE.version + 1));
    expect((await old.until("e")).why).toBe("version");
  });

  it("two devices in one match: one fires, the referee rules the hit and tells both", async () => {
    const one = device(referee.port), two = device(referee.port);
    expect(await one.open).toBe(true); expect(await two.open).toBe(true);
    one.send(join("a", 0, "VIPER-11")); const mine = await one.until("w");
    two.send(join("b", 1, "NOVA-22")); const theirs = await two.until("w");
    expect(theirs.roster.map(seat => seat.callsign)).toEqual(["VIPER-11"]);
    expect((await one.until("i")).pilot.callsign).toBe("NOVA-22");
    expect(referee.rooms()).toBe(1); expect(referee.pilots()).toBe(2);
    const level = { x: 0, y: 0, z: 0, w: 1 }, gap = theirs.pos.z - mine.pos.z;
    const report = setInterval(() => { one.send({ k: "p", pos: mine.pos, quat: level, speed: 0, evade: false, took: 0, seq: 0 }); two.send({ k: "p", pos: theirs.pos, quat: level, speed: 0, evade: false, took: 0, seq: 0 }); }, 50);
    try {
      one.send({ k: "f", gun: 0, pos: mine.pos, vel: { x: 0, y: 0, z: Math.sign(gap) * BOLT_SPEED } });
      // The other device is shown the shot, and both are told the same ruling.
      expect((await two.until("f")).seat).toBe(mine.seat);
      const ruled = await two.until("h"), told = await one.until("h");
      expect(ruled).toEqual(expect.objectContaining({ by: mine.seat, on: theirs.seat, shield: 88, hull: 100 }));
      expect(told).toEqual(ruled);
      // The pilot who was hit reads the same shield in the referee's next report of the sky.
      let sky: Extract<ServerMsg, { k: "s" }> | undefined;
      for (const started = Date.now(); !sky && Date.now() - started < 3000;) { sky = two.got.find((msg): msg is Extract<ServerMsg, { k: "s" }> => msg.k === "s" && msg.shield < 100); if (!sky) await new Promise(resolve => setTimeout(resolve, 20)); }
      expect(sky?.shield).toBe(88);
    } finally { clearInterval(report); }
    // One leaves: the other is told, and the match closes once it is empty.
    two.socket.close();
    expect((await one.until("o")).seat).toBe(theirs.seat);
    one.socket.close();
    for (const started = Date.now(); referee.rooms() > 0 && Date.now() - started < 3000;) await new Promise(resolve => setTimeout(resolve, 20));
    expect(referee.rooms()).toBe(0);
  });
});
