/**
 * The DTT Space Galaxy referee server: one always-on program on the owner's own machine (DigitalOcean), separate from the DTT site.
 * It runs the rules in src/lib/liveMatch for every shared match. It keeps nothing: no accounts, no database, no files, no chat.
 * A match exists only while pilots are connected to it.
 */
import { createServer, type IncomingMessage, type Server } from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import { LIVE, encodeServer, joinRoom, leaveRoom, newRoom, parseClient, snapshot, stepRoom, takeFire, takePose, takeTorp, welcome, type Room, type ServerMsg } from "../src/lib/liveMatch";

/** The sites whose pages may open a match here. */
export const SITES = ["https://dropthatthing.com", "https://www.dropthatthing.com", "https://dropthatthing.lovable.app"];
/** The most messages one device may send in a second (a jet reports 20 times, the guns up to about 25), the most devices at once, and from one address. */
const LIMIT = { perSecond: 90, sockets: 2000, perAddress: 8, joinMs: 5000 } as const;

type Seat = { socket: WebSocket; room: Room | null; seat: number; count: number; address: string };
export type Referee = { port: number; rooms: () => number; pilots: () => number; close: () => Promise<void> };

/** Only the local HTTPS proxy may supply a visitor address; a direct client cannot spoof its rate-limit bucket. */
function clientAddress(request: IncomingMessage): string {
  const direct = request.socket.remoteAddress ?? "unknown";
  const localProxy = direct === "127.0.0.1" || direct === "::1" || direct === "::ffff:127.0.0.1";
  const forwarded = request.headers["x-forwarded-for"];
  if (localProxy && typeof forwarded === "string") return forwarded.split(",")[0].trim().slice(0, 128) || direct;
  return direct;
}

export function startReferee(options: { port?: number; host?: string; origins?: string[]; /** Accept pages from anywhere: for tests on this machine only. */ anyOrigin?: boolean } = {}): Promise<Referee> {
  const origins = new Set([...SITES, ...(options.origins ?? [])]);
  const rooms = new Map<string, Room>(), seats = new Set<Seat>(), perAddress = new Map<string, number>();
  const pilots = () => { let total = 0; for (const room of rooms.values()) total += room.pilots.size; return total; };
  const http: Server = createServer((request, response) => {
    response.setHeader("x-content-type-options", "nosniff");
    response.setHeader("referrer-policy", "no-referrer");
    // A plain page to check the referee is up. It shows counts only.
    if (request.method === "GET" && request.url === "/health") { response.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }); response.end(JSON.stringify({ ok: true, version: LIVE.version, matches: rooms.size, pilots: pilots() })); return; }
    response.writeHead(404, { "content-type": "text/plain", "cache-control": "no-store" }); response.end("DTT Space Galaxy referee");
  });
  http.headersTimeout = 10_000;
  http.requestTimeout = 15_000;
  http.keepAliveTimeout = 5_000;
  const wss = new WebSocketServer({ server: http, maxPayload: 2048, perMessageDeflate: false,
    verifyClient: info => options.anyOrigin || origins.has(info.origin ?? "") });
  const say = (socket: WebSocket, msg: ServerMsg) => { if (socket.readyState === socket.OPEN) socket.send(encodeServer(msg)); };
  const drop = (who: Seat) => {
    if (!seats.delete(who)) return;
    const remaining = Math.max(0, (perAddress.get(who.address) ?? 1) - 1);
    if (remaining) perAddress.set(who.address, remaining); else perAddress.delete(who.address);
    if (who.room) { leaveRoom(who.room, who.seat); }
    try { who.socket.terminate(); } catch { /* already gone */ }
  };
  wss.on("connection", (socket, request) => {
    // Behind the web server in front of this program, the visitor's address arrives in a header it sets.
    const address = clientAddress(request);
    if (seats.size >= LIMIT.sockets || (perAddress.get(address) ?? 0) >= LIMIT.perAddress) { say(socket, { k: "e", why: "busy" }); socket.close(); return; }
    const who: Seat = { socket, room: null, seat: -1, count: 0, address };
    seats.add(who); perAddress.set(address, (perAddress.get(address) ?? 0) + 1);
    const hurry = setTimeout(() => { if (!who.room) drop(who); }, LIMIT.joinMs);
    socket.on("message", (data, binary) => {
      if (binary || ++who.count > LIMIT.perSecond) return drop(who);
      const msg = parseClient(String(data));
      if (!msg) return;
      if (msg.k === "j") {
        if (who.room) return;
        if (msg.hello.version !== LIVE.version) { say(socket, { k: "e", why: "version" }); return drop(who); }
        let room = rooms.get(msg.hello.match);
        if (!room) { if (rooms.size >= LIVE.rooms) { say(socket, { k: "e", why: "busy" }); return drop(who); } room = newRoom(msg.hello.match); rooms.set(room.id, room); }
        // One device per pilot: joining again takes the seat over from the old connection.
        for (const other of seats) if (other !== who && other.room === room && room.pilots.get(other.seat)?.id === msg.hello.id) { other.room = null; drop(other); }
        const pilot = joinRoom(room, msg.hello);
        if (!pilot) { say(socket, { k: "e", why: "full" }); return drop(who); }
        who.room = room; who.seat = pilot.seat; clearTimeout(hurry);
        say(socket, welcome(room, pilot));
        return;
      }
      if (!who.room) return;
      if (msg.k === "p") takePose(who.room, who.seat, msg);
      else if (msg.k === "f") takeFire(who.room, who.seat, msg);
      else takeTorp(who.room, who.seat, msg.target);
    });
    socket.on("close", () => { clearTimeout(hurry); drop(who); });
    socket.on("error", () => { clearTimeout(hurry); drop(who); });
  });

  let steps = 0, last = Date.now(), owed = 0;
  const clock = setInterval(() => {
    // Real time decides how many steps are due, so a busy moment never slows the match down.
    const now = Date.now(); owed = Math.min(0.25, owed + (now - last) / 1000); last = now;
    while (owed >= LIVE.tick) {
      owed -= LIVE.tick; steps += 1;
      for (const room of rooms.values()) stepRoom(room, LIVE.tick);
    }
    for (const who of seats) {
      if (!who.room) continue;
      // A pilot the rules took out (silent too long) loses the connection as well.
      if (!who.room.pilots.has(who.seat)) { who.room = null; drop(who); }
    }
    for (const room of rooms.values()) {
      for (const { msg, skip } of room.out.splice(0)) { const text = encodeServer(msg); for (const who of seats) if (who.room === room && who.seat !== skip && who.socket.readyState === who.socket.OPEN) who.socket.send(text); }
      if (steps % LIVE.snapEvery === 0) for (const who of seats) { if (who.room !== room) continue; const sky = snapshot(room, who.seat); if (sky) say(who.socket, sky); }
      if (!room.pilots.size || room.t > LIVE.maxAge) { for (const who of [...seats]) if (who.room === room) { who.room = null; drop(who); } rooms.delete(room.id); }
    }
  }, 1000 * LIVE.tick);
  const second = setInterval(() => { for (const who of seats) who.count = 0; }, 1000);

  return new Promise((resolve, reject) => {
    http.once("error", reject);
    http.listen(options.port ?? 8787, options.host ?? "127.0.0.1", () => {
      const at = http.address(), port = typeof at === "object" && at ? at.port : options.port ?? 8787;
      resolve({ port, rooms: () => rooms.size, pilots, close: () => new Promise<void>(done => { clearInterval(clock); clearInterval(second); for (const who of [...seats]) drop(who); wss.close(() => http.close(() => done())); }) });
    });
  });
}
