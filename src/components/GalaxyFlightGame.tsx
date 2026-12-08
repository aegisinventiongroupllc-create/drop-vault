import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import NeonCountryFlag from "@/components/NeonCountryFlag";
import { loadFlagArt } from "@/lib/flagArt";
import { CUSTOMER_WAITLIST_URL } from "@/lib/foundingInvitation";
import { FLIGHT, GALAXY_COPY, flightProgress, newFlight, shipHeight, steer, stepFlight, type Flight } from "@/lib/galaxyFlight";
import { visitorCountry } from "@/lib/shootingStars";
import { countryName } from "@/lib/siteTranslate";

const SHARE_URL = "https://dropthatthing.com/galaxy";
type Phase = "ready" | "flying" | "arrived";
type SkyStar = { x: number; y: number; z: number };

const ease = (value: number) => { const k = Math.max(0, Math.min(1, value)); return k * k * (3 - 2 * k); };
const mix = (from: number, to: number, k: number) => from + (to - from) * k;

/** Canvas paint cannot read the page's color tokens, so the DTT pinks are named once here. */
const PINK = "#ff2d95", PINK_SOFT = "#ff8cc6", PINK_DEEP = "#7a0040";

function drawSky(ctx: CanvasRenderingContext2D, stars: SkyStar[], w: number, h: number, dt: number, speed: number) {
  ctx.lineCap = "round";
  for (const star of stars) {
    star.y += dt * (0.05 + star.z * 0.42) * speed;
    if (star.y > 1.05) { star.y = -0.05; star.x = Math.random(); }
    const x = star.x * w, y = star.y * h, tail = 1 + star.z * speed * 9;
    ctx.strokeStyle = `rgba(255, ${170 + Math.round(star.z * 60)}, 235, ${0.12 + star.z * 0.45})`;
    ctx.lineWidth = 0.5 + star.z * 1.1;
    ctx.beginPath(); ctx.moveTo(x, y - tail); ctx.lineTo(x, y); ctx.stroke();
  }
}

function drawPlanet(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, flag: HTMLImageElement | null, now: number) {
  const glow = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 1.7);
  glow.addColorStop(0, "rgba(255, 45, 149, .55)"); glow.addColorStop(1, "rgba(255, 45, 149, 0)");
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 1.7, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  const base = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  base.addColorStop(0, PINK_SOFT); base.addColorStop(0.5, PINK); base.addColorStop(1, PINK_DEEP);
  ctx.fillStyle = base; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  if (flag && flag.naturalWidth > 0) {
    // The flag covers the whole disc, like a painted world.
    const fh = r * 2, fw = fh * 4 / 3;
    ctx.globalAlpha = 0.94; ctx.drawImage(flag, x - fw / 2, y - fh / 2, fw, fh); ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `800 ${Math.round(r * 0.62)}px Syncopate, sans-serif`; ctx.fillText("DTT", x, y + r * 0.04);
  }
  // Sphere shading: a highlight toward the top left and night on the far side.
  const shade = ctx.createRadialGradient(x - r * 0.42, y - r * 0.46, r * 0.1, x, y, r * 1.05);
  shade.addColorStop(0, "rgba(255,255,255,.42)"); shade.addColorStop(0.35, "rgba(255,255,255,0)");
  shade.addColorStop(0.72, "rgba(20,0,12,.28)"); shade.addColorStop(1, "rgba(10,0,6,.82)");
  ctx.fillStyle = shade; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();

  ctx.strokeStyle = "rgba(255, 170, 215, .95)"; ctx.lineWidth = Math.max(1.5, r * 0.022);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  // Thin ring, front half only, so it reads as circling the planet.
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.32 + Math.sin(now / 2600) * 0.03);
  ctx.strokeStyle = "rgba(255, 200, 232, .85)"; ctx.lineWidth = Math.max(1.5, r * 0.035);
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.5, r * 0.3, 0, 0.06, Math.PI - 0.06); ctx.stroke();
  ctx.restore();
}

function drawFighter(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, bank: number, now: number, shield: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(bank); ctx.scale(scale, scale);
  // Twin engine flames.
  const flicker = 22 + Math.sin(now / 38) * 5 + Math.sin(now / 13) * 3;
  for (const side of [-1, 1]) {
    const flame = ctx.createLinearGradient(0, 28, 0, 28 + flicker);
    flame.addColorStop(0, "rgba(255,255,255,.95)"); flame.addColorStop(0.35, "rgba(255,110,190,.85)"); flame.addColorStop(1, "rgba(255,45,149,0)");
    ctx.fillStyle = flame; ctx.beginPath();
    ctx.moveTo(side * 9 - 4, 28); ctx.quadraticCurveTo(side * 9, 28 + flicker * 1.25, side * 9 + 4, 28); ctx.fill();
  }
  // Hull.
  ctx.shadowColor = PINK; ctx.shadowBlur = 18;
  const hull = ctx.createLinearGradient(0, -38, 0, 30);
  hull.addColorStop(0, "#ffffff"); hull.addColorStop(0.3, PINK_SOFT); hull.addColorStop(0.68, PINK); hull.addColorStop(1, PINK_DEEP);
  ctx.fillStyle = hull; ctx.beginPath();
  ctx.moveTo(0, -38); ctx.lineTo(6, -15); ctx.lineTo(9, 5); ctx.lineTo(31, 20); ctx.lineTo(31, 27); ctx.lineTo(11, 22);
  ctx.lineTo(13, 30); ctx.lineTo(-13, 30); ctx.lineTo(-11, 22); ctx.lineTo(-31, 27); ctx.lineTo(-31, 20); ctx.lineTo(-9, 5); ctx.lineTo(-6, -15);
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 1.2; ctx.stroke();
  // Spine and wing lines.
  ctx.strokeStyle = "rgba(90,0,45,.55)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-9, 5); ctx.lineTo(-11, 22); ctx.moveTo(9, 5); ctx.lineTo(11, 22); ctx.moveTo(0, 2); ctx.lineTo(0, 28); ctx.stroke();
  // Cockpit glass.
  const glass = ctx.createLinearGradient(0, -22, 0, 0);
  glass.addColorStop(0, "#ffe9f5"); glass.addColorStop(0.45, "#3b0a2a"); glass.addColorStop(1, "#14000c");
  ctx.fillStyle = glass; ctx.beginPath(); ctx.ellipse(0, -11, 3.6, 10, 0, 0, Math.PI * 2); ctx.fill();
  // Wing-tip lights.
  ctx.fillStyle = Math.sin(now / 160) > 0 ? "#ffffff" : PINK_SOFT;
  ctx.beginPath(); ctx.arc(-30, 23, 1.8, 0, Math.PI * 2); ctx.arc(30, 23, 1.8, 0, Math.PI * 2); ctx.fill();
  if (shield > 0) {
    ctx.strokeStyle = `rgba(255,255,255,${Math.min(1, shield * 2.6)})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawAction(ctx: CanvasRenderingContext2D, flight: Flight) {
  // Laser bolts: a soft wide stroke under a white core.
  ctx.lineCap = "round";
  for (const [width, color] of [[7, "rgba(255,45,149,.45)"], [2.4, "#ffffff"]] as const) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
    for (const bolt of flight.bolts) { ctx.moveTo(bolt.x, bolt.y); ctx.lineTo(bolt.x, bolt.y - 16); }
    ctx.stroke();
  }
  for (const meteor of flight.meteors) {
    // Faint heat trail behind the rock.
    const trail = ctx.createLinearGradient(meteor.x, meteor.y - meteor.r * 3.4, meteor.x, meteor.y);
    trail.addColorStop(0, "rgba(255,45,149,0)"); trail.addColorStop(1, "rgba(255,120,190,.38)");
    ctx.fillStyle = trail; ctx.beginPath();
    ctx.moveTo(meteor.x - meteor.r * 0.8, meteor.y); ctx.lineTo(meteor.x, meteor.y - meteor.r * 3.4); ctx.lineTo(meteor.x + meteor.r * 0.8, meteor.y); ctx.fill();
    ctx.save(); ctx.translate(meteor.x, meteor.y); ctx.rotate(meteor.rot);
    const rock = ctx.createRadialGradient(-meteor.r * 0.35, -meteor.r * 0.35, meteor.r * 0.1, 0, 0, meteor.r);
    rock.addColorStop(0, "#b8527f"); rock.addColorStop(0.55, "#4d1632"); rock.addColorStop(1, "#1b0612");
    ctx.fillStyle = rock; ctx.beginPath();
    meteor.shape.forEach((reach, index) => {
      const angle = index / meteor.shape.length * Math.PI * 2, px = Math.cos(angle) * meteor.r * reach, py = Math.sin(angle) * meteor.r * reach;
      if (index) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    });
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = meteor.hp > 1 ? "rgba(255,255,255,.9)" : "rgba(255,120,190,.85)"; ctx.lineWidth = meteor.hp > 1 ? 2 : 1.3; ctx.stroke();
    ctx.restore();
  }
  ctx.globalCompositeOperation = "lighter";
  for (const spark of flight.sparks) {
    const life = spark.life / spark.max;
    ctx.fillStyle = `rgba(255, ${Math.round(120 + life * 135)}, ${Math.round(190 + life * 65)}, ${life})`;
    ctx.beginPath(); ctx.arc(spark.x, spark.y, spark.size * (0.4 + life), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
}

/** One short, free flight to the visitor's country planet. A look at a future game: nothing is saved, bought or won. */
export default function GalaxyFlightGame() {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const flight = useRef<Flight>(newFlight(390, 700));
  const phaseNow = useRef<Phase>("ready");
  const flagArt = useRef<HTMLImageElement | null>(null);
  const clearedText = useRef<HTMLSpanElement>(null);
  const progressBar = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [cleared, setCleared] = useState(0);
  const [home, setHome] = useState<string | undefined>(() => visitorCountry());
  const [shareNote, setShareNote] = useState("");

  const go = (next: Phase) => { phaseNow.current = next; setPhase(next); };

  // The region check answers a moment after the page opens; pick the country up when it does.
  useEffect(() => {
    if (phase !== "ready") return;
    const timer = window.setInterval(() => setHome(visitorCountry()), 600);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    let current = true;
    flagArt.current = null;
    if (!home) return;
    void loadFlagArt(home).then(url => {
      if (!current || !url) return;
      const picture = new Image();
      picture.onload = () => { if (current) flagArt.current = picture; };
      picture.src = url;
    });
    return () => { current = false; };
  }, [home]);

  useEffect(() => {
    const box = stage.current, surface = canvas.current, ctx = surface?.getContext("2d");
    if (!box || !surface || !ctx) return;
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const stars: SkyStar[] = Array.from({ length: 80 }, () => ({ x: Math.random(), y: Math.random(), z: 0.15 + Math.random() * 0.85 }));
    const keys = new Set<string>();
    let w = 390, h = 700, dpr = 1, frame = 0, last = performance.now(), shownCleared = -1;

    const resize = () => {
      const rect = box.getBoundingClientRect();
      w = Math.max(240, rect.width); h = Math.max(320, rect.height); dpr = Math.min(window.devicePixelRatio || 1, 2);
      surface.width = Math.round(w * dpr); surface.height = Math.round(h * dpr);
      const round = flight.current, share = round.w ? round.shipX / round.w : 0.5, aim = round.w ? round.targetX / round.w : 0.5;
      round.w = w; round.h = h; round.shipX = share * w; steer(round, aim * w);
    };
    resize();
    const watcher = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
    watcher?.observe(box);

    const point = (event: PointerEvent) => {
      if (phaseNow.current !== "flying") return;
      steer(flight.current, event.clientX - surface.getBoundingClientRect().left);
    };
    const keyDown = (event: KeyboardEvent) => { if (event.key === "ArrowLeft" || event.key === "ArrowRight") { keys.add(event.key); if (phaseNow.current === "flying") event.preventDefault(); } };
    const keyUp = (event: KeyboardEvent) => keys.delete(event.key);
    surface.addEventListener("pointerdown", point); surface.addEventListener("pointermove", point);
    window.addEventListener("keydown", keyDown); window.addEventListener("keyup", keyUp);

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const round = flight.current, mode = phaseNow.current;
      if (mode === "flying") {
        if (keys.has("ArrowLeft")) steer(round, round.targetX - 460 * dt);
        if (keys.has("ArrowRight")) steer(round, round.targetX + 460 * dt);
        const left = FLIGHT.seconds - round.t;
        if (left < 1.2) steer(round, w / 2); // autopilot for the landing
        stepFlight(round, dt);
        if (round.cleared !== shownCleared) { shownCleared = round.cleared; if (clearedText.current) clearedText.current.textContent = String(shownCleared); }
        if (progressBar.current) progressBar.current.style.width = `${flightProgress(round) * 100}%`;
        if (round.arrived) { setCleared(round.cleared); phaseNow.current = "arrived"; setPhase("arrived"); }
      } else if (mode === "ready") shownCleared = -1;

      const left = FLIGHT.seconds - round.t;
      const near = mode === "ready" ? 0 : ease((round.t - (FLIGHT.seconds - FLIGHT.approach)) / FLIGHT.approach);
      const speed = calm ? 0.35 : mode === "ready" ? 0.7 : mode === "arrived" ? 0.25 : (1 + flightProgress(round) * 3.2) * (1 - near * 0.8);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      drawSky(ctx, stars, w, h, dt, speed);

      const planetR = Math.min(w * 0.36, 168) * mix(0.3, 1, near), planetX = w / 2, planetY = mix(-planetR * 1.4, h * 0.3, near);
      if (near > 0) drawPlanet(ctx, planetX, planetY, planetR, flagArt.current, now);

      if (mode === "flying") {
        drawAction(ctx, round);
        const landing = ease(1 - left / 1.2);
        drawFighter(ctx, round.shipX, mix(shipHeight(round), planetY + planetR * 0.15, landing * landing), mix(1, 0.12, landing),
          Math.max(-0.38, Math.min(0.38, (round.targetX - round.shipX) * 0.012)), now, round.flash);
      } else if (mode === "ready") {
        drawFighter(ctx, w / 2 + Math.sin(now / 900) * w * 0.12, h - 58 + Math.sin(now / 520) * 5, 0.95, Math.cos(now / 900) * 0.16, now, 0);
      }
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame); watcher?.disconnect();
      surface.removeEventListener("pointerdown", point); surface.removeEventListener("pointermove", point);
      window.removeEventListener("keydown", keyDown); window.removeEventListener("keyup", keyUp);
    };
  }, []);

  const start = () => {
    const rect = stage.current?.getBoundingClientRect();
    flight.current = newFlight(rect?.width || 390, rect?.height || 700);
    setHome(visitorCountry()); setShareNote(""); setCleared(0);
    if (clearedText.current) clearedText.current.textContent = "0";
    if (progressBar.current) progressBar.current.style.width = "0%";
    go("flying");
  };

  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: "DTT · Galaxy Fighter preview", url: SHARE_URL });
      else { await navigator.clipboard.writeText(SHARE_URL); setShareNote(GALAXY_COPY.copied); }
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) setShareNote(SHARE_URL);
    }
  }

  const place = home ? countryName(home, home) : "DTT";

  return <div ref={stage} data-idle-interactive data-testid="galaxy-flight" data-phase={phase} className="relative h-full w-full select-none overflow-hidden">
    <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full touch-none" />

    <div className={`pointer-events-none absolute inset-x-0 top-0 px-4 pt-24 transition-opacity duration-300 ${phase === "flying" ? "opacity-100" : "opacity-0"}`} aria-hidden={phase !== "flying"}>
      <div className="flex items-end justify-between gap-3 text-[11px] font-bold tracking-widest">
        <p className="text-left text-foreground"><span className="block text-primary">{GALAXY_COPY.cleared}</span><span ref={clearedText} data-testid="galaxy-cleared" className="notranslate font-display text-2xl" translate="no">0</span></p>
        <p className="text-right text-foreground"><span className="block text-primary">{GALAXY_COPY.warp}</span><span className="notranslate text-sm" translate="no">{place}</span></p>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-foreground/20"><div ref={progressBar} className="h-full w-0 rounded-full bg-primary" /></div>
    </div>

    {phase === "ready" && <div className="absolute inset-0 flex flex-col items-center justify-start px-6 pt-24 text-center">
      <p className="text-xs font-bold tracking-widest text-gold">{GALAXY_COPY.kicker}</p>
      <h1 className="galaxy-neon mt-3 font-display text-3xl font-bold leading-tight">{GALAXY_COPY.title}</h1>
      <div className="galaxy-plate mt-5 w-full max-w-xs rounded-2xl px-5 py-5">
        <p className="text-base font-semibold text-foreground">{GALAXY_COPY.intro}</p>
        {home && <p className="mt-2 text-sm font-bold text-primary">{GALAXY_COPY.home}: <span className="notranslate text-foreground" translate="no">{place}</span></p>}
        <p className="mt-3 text-sm text-foreground">{GALAXY_COPY.how}</p>
        <Button type="button" variant="neon" size="lg" className="mt-5 min-h-12 w-full whitespace-normal" onClick={start}>{GALAXY_COPY.start}</Button>
      </div>
      <p className="mt-3 max-w-xs text-xs text-foreground">{GALAXY_COPY.note}</p>
    </div>}

    {phase === "arrived" && <div className="absolute inset-0 overflow-y-auto">
      <div className="flex min-h-full flex-col items-center justify-center px-6 pb-10 pt-24 text-center">
        <div className="galaxy-plate w-full max-w-xs rounded-2xl px-5 py-5" data-testid="galaxy-arrived">
          <p className="text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.arrived}</p>
          <p className="galaxy-neon notranslate mt-1 font-display text-xl font-bold leading-tight" translate="no">{place}</p>
          {home && <div className="mt-2 flex justify-center"><NeonCountryFlag code={home} label={place} /></div>}
          <p className="mt-3 text-sm font-bold text-foreground">{GALAXY_COPY.cleared}: <span className="notranslate text-primary" translate="no">{cleared}</span></p>
          <p className="mt-3 text-sm text-foreground">{GALAXY_COPY.planets}</p>
          <p className="mt-1 text-sm text-foreground">{GALAXY_COPY.creators}</p>
          <div className="mt-4 flex flex-col gap-2">
            <Button variant="neon" asChild className="h-auto min-h-12 whitespace-normal"><Link to="/founding-creators">{GALAXY_COPY.claim}</Link></Button>
            <Button variant="outline" asChild className="h-auto min-h-11 whitespace-normal"><Link to={CUSTOMER_WAITLIST_URL}>{GALAXY_COPY.fans}</Link></Button>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" className="h-auto min-h-11 whitespace-normal" onClick={start}>{GALAXY_COPY.again}</Button>
              <Button type="button" variant="outline" className="h-auto min-h-11 whitespace-normal" onClick={() => void share()}>{GALAXY_COPY.share}</Button>
            </div>
          </div>
          {shareNote && <p role="status" className="mt-2 break-all text-xs text-foreground">{shareNote}</p>}
        </div>
        <p className="mt-4 max-w-xs text-xs text-foreground">{GALAXY_COPY.note}</p>
      </div>
    </div>}
  </div>;
}
