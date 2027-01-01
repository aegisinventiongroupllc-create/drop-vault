import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import type { Rig } from "@/lib/dogfightControls";
import { radarStick, rearHeld } from "@/lib/dogfightControls";
import { RADAR_TURN, radarContact, radarGlow, radarHeading } from "@/lib/dogfightRadar";
import { DF, HALOS, landmarksFor, aimQuat } from "@/lib/dogfight";
import { LIFE } from "@/lib/exploreLife";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { getAutoLang } from "@/lib/siteTranslate";
import { uiTranslation } from "@/lib/uiTranslation";

const TAU = Math.PI * 2;

/**
 * The radar scope on the display, the same for every craft and in both views. It looks down on the fighter, nose up:
 * a turning sweep repaints each contact as it passes, and the contact fades until the next pass like a real scope.
 * Interceptors are red arrows pointing the way they fly, the locked one is ringed, ahead-rocks are warm specks, the active hazard is a gold diamond and the home station is a pink diamond.
 * It only reads the fight; it steps aside while the pilot holds the large look-back open over its row.
 */
export default function RadarScope({ rig, tall, glow, label, className = "" }: { rig: Rig; tall: boolean; glow: string; label: string; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const steering = useRef(false);
  const steerLabel = uiTranslation(GALAXY_COPY.radarSteer, getAutoLang() || "en");
  const point = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - (box.left + box.width / 2)) / Math.max(1, box.width / 2);
    const y = -(event.clientY - (box.top + box.height / 2)) / Math.max(1, box.height / 2);
    radarStick(rig.controls, x, y);
  };
  const release = (event?: ReactPointerEvent<HTMLCanvasElement>) => {
    event?.stopPropagation(); steering.current = false; radarStick(rig.controls, 0, 0);
  };
  useEffect(() => {
    const node = canvas.current, ctx = node?.getContext("2d");
    if (!node || !ctx) return;
    const css = getComputedStyle(node);
    const hud = (alpha: number) => `hsl(${css.getPropertyValue("--hud").trim() || "187 100% 74%"} / ${alpha})`;
    const pink = (alpha: number) => `hsl(${css.getPropertyValue("--primary").trim() || "330 100% 60%"} / ${alpha})`;
    const ratio = Math.min(3, window.devicePixelRatio || 1), side = node.clientWidth || 104;
    node.width = node.height = Math.round(side * ratio);
    const R = side / 2 - 7;
    /** What the sweep last painted for each contact: where it was and when. */
    const seen = new Map<number, { x: number; y: number; turn: number; level: number; at: number }>();
    let frame = 0, shown = -1;

    const draw = (ms: number) => {
      frame = requestAnimationFrame(draw);
      const s = rig.state, t = ms / 1000;
      // In the gunner seat of a linked pair the scope turns with the seat, so "ahead" is where the guns point.
      const eye = aimQuat(s);
      node.style.visibility = s.phase === "fight" && rearHeld(rig.controls) ? "hidden" : "visible";
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, side, side); ctx.translate(side / 2, side / 2);

      // Glass, rim and bearing marks.
      const glass = ctx.createRadialGradient(0, 0, 2, 0, 0, R);
      glass.addColorStop(0, "hsl(190 60% 12% / .82)"); glass.addColorStop(1, "hsl(200 70% 4% / .88)");
      ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fillStyle = glass; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = hud(0.9); ctx.shadowColor = hud(0.9); ctx.shadowBlur = 6; ctx.stroke(); ctx.shadowBlur = 0;
      ctx.lineWidth = 1;
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * TAU, long = i % 9 === 0, mid = i % 3 === 0;
        ctx.beginPath(); ctx.moveTo(Math.sin(a) * R, -Math.cos(a) * R); const inner = R + (long ? 6 : mid ? 4 : 2.5);
        ctx.lineTo(Math.sin(a) * inner, -Math.cos(a) * inner); ctx.strokeStyle = hud(long ? 0.95 : 0.55); ctx.stroke();
      }
      // Range rings and cross lines.
      ctx.strokeStyle = hud(0.28);
      for (const ring of [1 / 3, 2 / 3]) { ctx.beginPath(); ctx.arc(0, 0, R * ring, 0, TAU); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-R, 0); ctx.lineTo(R, 0); ctx.moveTo(0, -R); ctx.lineTo(0, R); ctx.stroke();
      // The cone the guns cover, straight ahead.
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-Math.sin(0.3) * R, -Math.cos(0.3) * R); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(0.3) * R, -Math.cos(0.3) * R);
      ctx.strokeStyle = pink(0.4); ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);

      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.clip();
      // The sweep and the glow it leaves behind. With reduced motion the scope is steady and always current.
      const sweep = rig.calm ? -1 : ((t / RADAR_TURN) % 1) * TAU;
      if (sweep >= 0) {
        for (let i = 0; i < 28; i++) {
          const from = sweep - ((i + 1) / 28) * 1.5, to = sweep - (i / 28) * 1.5;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, from - Math.PI / 2, to - Math.PI / 2 + 0.01); ctx.closePath();
          ctx.fillStyle = hud(0.3 * (1 - i / 28) ** 2); ctx.fill();
        }
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(sweep) * R, -Math.cos(sweep) * R); ctx.strokeStyle = hud(0.95); ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineWidth = 1;
      }
      /** Has the sweep crossed this bearing since the last frame? */
      const crossed = (x: number, y: number) => { if (sweep < 0) return true; const lag = (sweep - Math.atan2(x, y) + TAU * 2) % TAU; return lag < 0.35; };
      const paint = (id: number, x: number, y: number, turn: number, level: number) => {
        const old = seen.get(id);
        if (!old || crossed(x, y)) { const next = { x, y, turn, level, at: t }; seen.set(id, next); return next; }
        return old;
      };

      // Asteroids: ahead-rocks are warm and brighter than the rest, so the pilot can choose a side before the warning.
      for (const rock of s.rocks) {
        const c = radarContact(s.pos, eye, rock.pos);
        if (c.far) continue;
        ctx.fillStyle = c.y > 0.12 ? "rgb(255 190 85 / .82)" : hud(0.4);
        ctx.fillRect(c.x * R - 0.75, -c.y * R - 0.75, 1.5, 1.5);
      }
      // The fast-flight warning uses the longer hazard range and pins the rock to the rim if necessary.
      if (s.hazard) {
        const c = radarContact(s.pos, eye, s.hazard.pos, DF.rockWarnRange), x = c.x * (R - 5), y = -c.y * (R - 5);
        ctx.save(); ctx.translate(x, y);
        ctx.strokeStyle = "rgb(255 211 91)"; ctx.fillStyle = "rgb(255 135 45 / .9)"; ctx.lineWidth = 1.8;
        ctx.shadowColor = "rgb(255 153 45)"; ctx.shadowBlur = rig.calm ? 3 : 8;
        ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(5, 0); ctx.lineTo(0, 6); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0; ctx.restore();
        ctx.strokeStyle = "rgb(255 190 70 / .38)"; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
      }
      // Fast debris on its way: orange marks.
      ctx.fillStyle = "rgb(255 150 60)";
      for (const chunk of s.debris) { const c = radarContact(s.pos, eye, chunk.pos); if (!c.far) { ctx.beginPath(); ctx.arc(c.x * R, -c.y * R, 1.9, 0, TAU); ctx.fill(); } }
      // Enemy torpedoes chasing the fighter: flashing red marks.
      ctx.fillStyle = rig.calm || Math.sin(t * 18) > 0 ? "rgb(255 40 40)" : "rgb(255 215 215)";
      for (const torp of s.torpedoes) { if (torp.spent) continue; const c = radarContact(s.pos, eye, torp.pos); ctx.beginPath(); ctx.arc(c.x * (R - 4), -c.y * (R - 4), 2.8, 0, TAU); ctx.fill(); }
      // Halo hubs: a pink ring with a cross, pinned to the rim while out of range.
      for (const hub of HALOS) {
        const c = radarContact(s.pos, eye, hub), x = c.x * (R - 4), y = -c.y * (R - 4);
        ctx.strokeStyle = pink(c.far ? 0.6 : 1); ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, y, 3.6, 0, TAU); ctx.moveTo(x - 2, y); ctx.lineTo(x + 2, y); ctx.moveTo(x, y - 2); ctx.lineTo(x, y + 2); ctx.stroke();
      }
      // The game's goal (beacon or zone to hold): a gold square, pinned to the rim while out of range.
      if (s.goal) {
        const c = radarContact(s.pos, eye, s.goal), x = c.x * (R - 4), y = -c.y * (R - 4);
        ctx.fillStyle = "rgb(255 198 74)"; ctx.strokeStyle = "rgb(255 240 200)"; ctx.lineWidth = 1;
        ctx.fillRect(x - 3.2, y - 3.2, 6.4, 6.4); ctx.strokeRect(x - 3.2, y - 3.2, 6.4, 6.4);
      }
      // Home station: a pink diamond, pinned to the rim while it is out of range.
      {
        const c = radarContact(s.pos, eye, landmarksFor(s).station.at), x = c.x * (R - 4), y = -c.y * (R - 4);
        ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x + 3.2, y); ctx.lineTo(x, y + 4); ctx.lineTo(x - 3.2, y); ctx.closePath();
        ctx.strokeStyle = pink(1); ctx.fillStyle = pink(c.far ? 0.25 : 0.7); ctx.fill(); ctx.stroke();
      }
      // The pink DTT globe: a pink ring, pinned to the rim while it is out of range.
      {
        const c = radarContact(s.pos, eye, landmarksFor(s).globe.at), x = c.x * (R - 4), y = -c.y * (R - 4);
        ctx.beginPath(); ctx.arc(x, y, 3.6, 0, TAU); ctx.strokeStyle = pink(1); ctx.fillStyle = pink(c.far ? 0.25 : 0.7); ctx.fill(); ctx.stroke();
      }
      // Explore flight: speed gates are gold hoops and things to shoot gold specks; coming close to a structure sends one ping out across the scope.
      if (s.life) {
        ctx.strokeStyle = "rgb(233 185 73)"; ctx.fillStyle = "rgb(233 185 73 / .85)"; ctx.lineWidth = 1.2;
        for (const ring of s.life.rings) { const c = radarContact(s.pos, eye, ring.at), x = c.x * (R - 4), y = -c.y * (R - 4); ctx.globalAlpha = c.far ? 0.5 : 1; ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.stroke(); }
        ctx.globalAlpha = 1;
        for (const prop of s.life.props) { if (prop.back > 0) continue; const c = radarContact(s.pos, eye, prop.pos); if (!c.far) ctx.fillRect(c.x * R - 1.2, -c.y * R - 1.2, 2.4, 2.4); }
        const age = s.life.ping / LIFE.pingShow;
        if (age < 1 && s.life.pingAt) {
          const c = radarContact(s.pos, eye, s.life.pingAt), x = c.x * (R - 4), y = -c.y * (R - 4), out = rig.calm ? 0.6 : age;
          ctx.strokeStyle = pink(1 - age); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, Math.max(1, R * out), 0, TAU); ctx.stroke();
          ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 4 + 6 * out, 0, TAU); ctx.stroke(); ctx.lineWidth = 1;
          if (node.dataset.ping !== "1") node.dataset.ping = "1";
        } else if (node.dataset.ping === "1") node.dataset.ping = "0";
      }
      // Interceptors.
      let live = 0;
      for (const enemy of s.enemies) {
        if (enemy.hp <= 0) continue;
        live += 1;
        const c = radarContact(s.pos, eye, enemy.pos);
        const mark = paint(enemy.id, c.x, c.y, radarHeading(eye, enemy.dir), c.level);
        const bright = sweep < 0 ? 1 : radarGlow(t - mark.at), x = mark.x * (R - 4), y = -mark.y * (R - 4), locked = enemy.id === s.lockId;
        ctx.save(); ctx.translate(x, y);
        ctx.shadowColor = "rgb(255 60 40)"; ctx.shadowBlur = 8 * bright;
        ctx.save(); ctx.rotate(mark.turn);
        ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(3.6, 3.6); ctx.lineTo(0, 1.6); ctx.lineTo(-3.6, 3.6); ctx.closePath();
        ctx.fillStyle = `rgb(255 ${Math.round(70 + 90 * bright)} ${Math.round(50 + 60 * bright)} / ${bright})`; ctx.fill(); ctx.restore();
        ctx.shadowBlur = 0;
        // Higher or lower than the fighter.
        if (mark.level) { ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(6, mark.level > 0 ? -6 : 6); ctx.strokeStyle = `rgb(255 200 190 / ${bright})`; ctx.stroke(); }
        if (locked) { ctx.beginPath(); ctx.arc(0, 0, 8 + (rig.calm ? 0 : Math.sin(t * 8)), 0, TAU); ctx.strokeStyle = !s.armed ? pink(1) : s.lock >= 1 ? "rgb(255 42 42)" : "rgb(61 255 122)"; ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineWidth = 1; }
        ctx.restore();
      }
      for (const id of seen.keys()) if (!s.enemies.some(enemy => enemy.id === id && enemy.hp > 0)) seen.delete(id);
      // Rockets the pilot has in the air.
      ctx.fillStyle = "rgb(255 255 255 / .95)";
      for (const missile of s.missilesOut) { const c = radarContact(s.pos, eye, missile.pos); if (!c.far) { ctx.beginPath(); ctx.arc(c.x * R, -c.y * R, 1.4, 0, TAU); ctx.fill(); } }
      ctx.restore();

      // The fighter itself, in the pilot's colour.
      ctx.beginPath(); ctx.moveTo(0, -5.5); ctx.lineTo(4, 4); ctx.lineTo(0, 2); ctx.lineTo(-4, 4); ctx.closePath();
      ctx.fillStyle = glow; ctx.shadowColor = glow; ctx.shadowBlur = 6; ctx.fill(); ctx.shadowBlur = 0;
      // Range of the outer ring.
      ctx.font = "700 7px ui-monospace, monospace"; ctx.fillStyle = hud(0.8); ctx.textAlign = "left"; ctx.fillText(String(DF.radar), 3, R - 3);
      if (live !== shown) { shown = live; node.dataset.contacts = String(live); }
      node.dataset.hazard = s.hazard ? String(s.hazard.id) : "";
    };
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); release(); };
  }, [rig, tall, glow]);
  return <canvas ref={canvas} role="img" aria-label={`${label}. ${steerLabel}`} title={steerLabel} data-testid="radar-scope"
    onPointerDown={event => { event.preventDefault(); event.stopPropagation(); steering.current = true; try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* capture is optional */ } point(event); }}
    onPointerMove={event => { if (!steering.current) return; event.stopPropagation(); point(event); }}
    onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
    className={`pointer-events-auto h-[104px] w-[104px] touch-none cursor-crosshair ${className}`} />;
}
