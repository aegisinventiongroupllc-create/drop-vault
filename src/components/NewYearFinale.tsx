import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import EntryPassGlobe from "@/components/EntryPassGlobe";
import { rumble } from "@/lib/dogfightHaptics";
import { loadFlagArt } from "@/lib/flagArt";
import { LAUNCH_AT, countdownDigits, siteLanguage } from "@/lib/launchCountdown";
import { BURST_BUZZ, DROP_SECONDS, FINALE_AT, GREETING_SECONDS, HOME_ZONE, SHOW_SECONDS, SHOW_SEEN_KEY, dropSecondsLeft, flagsShown, greetingOrder, liveShow, setRehearsal, shellsPerSecond, showPhase, showRound, type LiveShow } from "@/lib/newYearShow";
import { uiTranslation } from "@/lib/uiTranslation";
import newYearCatalog from "@/i18n/newYearCatalog.json";
import "./new-year-finale.css";

export const NEW_YEAR_PREVIEW_EVENT = "dtt:new-year-preview";
/** Owner-only rehearsal, started from the admin dashboard: the last ten seconds and the whole show. */
export const previewNewYearShow = () => window.dispatchEvent(new Event(NEW_YEAR_PREVIEW_EVENT));

type Spark = { x: number; y: number; px: number; py: number; vx: number; vy: number; age: number; life: number; hue: number; sat: number; light: number; size: number; drag: number; gravity: number; twinkle: boolean };
type Shell = { x: number; fromX: number; lastX: number; lastY: number; fromY: number; toX: number; toY: number; age: number; rise: number; kind: Kind; tone: Tone; big: boolean };
type Kind = "peony" | "ring" | "willow" | "heart" | "glitter" | "comet";
type Tone = { hue: number; sat: number };
/** Real firework colours: gold and deep gold, red, DTT pink, and white-hot. */
const TONES: readonly Tone[] = [{ hue: 42, sat: 100 }, { hue: 32, sat: 100 }, { hue: 42, sat: 100 }, { hue: 356, sat: 100 }, { hue: 330, sat: 100 }];
const GOLD = TONES[0], WHITE: Tone = { hue: 45, sat: 30 };
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const LANGUAGES = ["en", ...Object.keys(newYearCatalog)];
/** Where the DTT globe stands on the screen, and how wide it is. */
const globeAt = (width: number, height: number) => ({ x: width / 2, y: height * 0.66, size: Math.round(Math.min(width * 0.4, height * 0.24, 200)) });

/** A jet seen from above, nose toward `angle`. */
function drawJet(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, scale: number, alpha: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle + Math.PI / 2); ctx.scale(scale, scale); ctx.globalAlpha = alpha;
  const flame = ctx.createRadialGradient(0, 15, 0, 0, 15, 9); flame.addColorStop(0, "rgba(255,255,255,0.95)"); flame.addColorStop(0.35, "rgba(255,90,180,0.8)"); flame.addColorStop(1, "rgba(255,45,149,0)");
  ctx.fillStyle = flame; ctx.beginPath(); ctx.arc(0, 15, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(3.5, -4); ctx.lineTo(16, 8); ctx.lineTo(4.5, 7); ctx.lineTo(7, 14); ctx.lineTo(0, 11.5); ctx.lineTo(-7, 14); ctx.lineTo(-4.5, 7); ctx.lineTo(-16, 8); ctx.lineTo(-3.5, -4); ctx.closePath();
  const hull = ctx.createLinearGradient(-16, 0, 16, 0); hull.addColorStop(0, "#3b3642"); hull.addColorStop(0.5, "#c9c6d2"); hull.addColorStop(1, "#3b3642");
  ctx.fillStyle = hull; ctx.fill(); ctx.strokeStyle = "#ff5fb4"; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.fillStyle = "#19121f"; ctx.beginPath(); ctx.ellipse(0, -7, 1.6, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/**
 * The minute of fireworks, timed from `start` so everyone sees the same moment of the show: shells climb out of the DTT globe and burst
 * into gold domes, white comets and red and pink flowers, the same set three times over, bigger each time. A flight of jets circles the
 * globe, comes to a stop to watch and shakes with every big blast, and the phone rumbles.
 */
function Fireworks({ start }: { start: number }) {
  const sky = useRef<HTMLCanvasElement>(null), flight = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = sky.current, top = flight.current, ctx = el?.getContext("2d"), jets = top?.getContext("2d");
    if (!el || !top || !ctx || !jets) return;
    let width = 0, height = 0, unit = 1;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      width = window.innerWidth; height = window.innerHeight; unit = Math.min(width, height) / 420;
      for (const canvas of [el, top]) { canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio); }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0); jets.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);
    const budget = width < 700 ? 1500 : 3000, count = width < 700 ? 12 : 18;
    const sparks: Spark[] = [];
    const shells: Shell[] = [];
    let owed = 0, last = performance.now(), frame = 0, round = -1, comets = -1, finale = -1, shake = 0, flash = 0, lastBuzz = 0;

    const launch = (kind: Kind, toX = width * (0.06 + Math.random() * 0.88), toY = height * (0.1 + Math.random() * 0.4), big = false, tone: Tone = pick(TONES)) => {
      const globe = globeAt(width, height), fromX = globe.x + (Math.random() - 0.5) * globe.size * 0.5, fromY = globe.y - globe.size * 0.38;
      shells.push({ x: fromX, fromX, lastX: fromX, lastY: fromY, fromY, toX, toY, age: 0, rise: 0.7 + Math.random() * 0.35, kind, tone, big });
    };
    const burst = (shell: Shell) => {
      const room = Math.max(0, budget - sparks.length), comet = shell.kind === "comet";
      const many = Math.min(room, Math.round((comet ? 26 : shell.big ? 190 : 100) * (shell.kind === "ring" ? 0.6 : 1)));
      const power = (comet ? 70 : shell.big ? 300 : 175) * unit * (0.85 + Math.random() * 0.3);
      for (let index = 0; index < many; index++) {
        const angle = (index / many) * Math.PI * 2 + Math.random() * 0.08;
        let vx = Math.cos(angle), vy = Math.sin(angle), speed = power * (0.35 + Math.random() * 0.65);
        if (shell.kind === "ring") speed = power * 0.9;
        if (shell.kind === "heart") {
          const t = angle;
          vx = 16 * Math.sin(t) ** 3 / 17; vy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17;
          speed = power * 0.95;
        }
        const willow = shell.kind === "willow", glitter = shell.kind === "glitter" || comet;
        sparks.push({
          x: shell.toX, y: shell.toY, px: shell.toX, py: shell.toY, vx: vx * speed, vy: vy * speed, age: 0,
          life: (willow ? 3 : glitter ? 2 : 1.4) * (0.75 + Math.random() * 0.5),
          hue: shell.tone.hue + (Math.random() * 8 - 4), sat: shell.tone.sat, light: willow ? 72 : 58 + Math.random() * 18,
          size: (willow ? 2 : 2.9) * Math.max(1, unit * 0.9), drag: willow ? 1.7 : 1.5, gravity: (willow ? 130 : 70) * unit, twinkle: glitter || Math.random() < 0.18,
        });
      }
      // White-hot heart of the burst.
      for (let index = 0; index < 14 && sparks.length < budget; index++) {
        const angle = Math.random() * Math.PI * 2, speed = power * 0.25 * Math.random();
        sparks.push({ x: shell.toX, y: shell.toY, px: shell.toX, py: shell.toY, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, age: 0, life: 0.5, hue: 45, sat: 40, light: 96, size: 2.6 * unit, drag: 2.4, gravity: 0, twinkle: false });
      }
      if (shell.big) { shake = 1; flash = Math.max(flash, 0.5); }
      const now = performance.now();
      if (!comet && now - lastBuzz > 450) { lastBuzz = now; rumble(shell.big ? BURST_BUZZ.big : BURST_BUZZ.shell, false); }
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000), clock = (Date.now() - start) / 1000;
      last = now;
      // Fade earlier frames without darkening the page behind the sky.
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,0.15)";
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      const globe = globeAt(width, height);

      if (clock >= 0 && clock < SHOW_SECONDS) {
        const { round: nth, at } = showRound(clock), barrage = at >= FINALE_AT;
        // Each round opens like a real display: giant gold willows stacked over the globe, one inside the other.
        if (nth !== round && at < 2) { round = nth; [0.3, 0.2, 0.12].forEach((part, index) => launch("willow", width / 2 + (index - 1) * width * 0.06, height * part, true, index === 1 ? TONES[1] : GOLD)); }
        // White comets straight up through the middle of them.
        if (nth !== comets && at >= 4) { comets = nth; for (let index = 0; index < 7; index++) launch("comet", globe.x + (index - 3) * width * 0.05, height * (0.2 + (index % 3) * 0.07), false, WHITE); }
        if (nth !== finale && barrage) { finale = nth; flash = 1; shake = 1; rumble(BURST_BUZZ.finale, false); launch("heart", width / 2, height * 0.26, true, TONES[4]); }
        owed += shellsPerSecond(clock) * dt;
        while (owed >= 1) {
          owed -= 1;
          launch(barrage ? pick(["peony", "willow", "glitter", "ring", "willow"] as const) : pick(["peony", "peony", "ring", "glitter", "willow"] as const), undefined, undefined, barrage && Math.random() < 0.45);
        }
      }

      for (let index = shells.length - 1; index >= 0; index--) {
        const shell = shells[index];
        shell.age += dt;
        const part = Math.min(1, shell.age / shell.rise), eased = 1 - (1 - part) ** 2.2;
        const x = shell.fromX + (shell.toX - shell.fromX) * eased, y = shell.fromY + (shell.toY - shell.fromY) * eased;
        ctx.strokeStyle = `hsla(${shell.tone.hue},${shell.tone.sat}%,84%,${0.9 - part * 0.5})`;
        ctx.lineWidth = (shell.kind === "comet" ? 4.5 : 3) * unit;
        ctx.beginPath(); ctx.moveTo(shell.lastX, shell.lastY); ctx.lineTo(x, y); ctx.stroke();
        shell.lastX = x; shell.lastY = y;
        if (part >= 1) { burst(shell); shells.splice(index, 1); }
      }
      for (let index = sparks.length - 1; index >= 0; index--) {
        const spark = sparks[index];
        spark.age += dt;
        if (spark.age >= spark.life) { sparks.splice(index, 1); continue; }
        const slow = Math.exp(-spark.drag * dt);
        spark.px = spark.x; spark.py = spark.y;
        spark.vx *= slow; spark.vy = spark.vy * slow + spark.gravity * dt;
        spark.x += spark.vx * dt; spark.y += spark.vy * dt;
        const left = 1 - spark.age / spark.life;
        const alpha = spark.twinkle ? left * (0.45 + 0.55 * Math.abs(Math.sin(spark.age * 34 + index))) : left;
        ctx.strokeStyle = `hsla(${spark.hue},${spark.sat}%,${spark.light}%,${alpha})`;
        ctx.lineWidth = spark.size * (0.5 + left * 0.5);
        ctx.beginPath(); ctx.moveTo(spark.px, spark.py); ctx.lineTo(spark.x, spark.y); ctx.stroke();
      }
      // The flash of a big blast lights the sky from the globe upward.
      if (flash > 0.02) {
        const glow = ctx.createRadialGradient(globe.x, globe.y - globe.size * 0.6, 0, globe.x, globe.y - globe.size * 0.6, Math.max(width, height) * 0.7);
        glow.addColorStop(0, `rgba(255,236,200,${flash * 0.22})`); glow.addColorStop(1, "rgba(255,236,200,0)");
        ctx.fillStyle = glow; ctx.fillRect(0, 0, width, height);
      }
      flash = Math.max(0, flash - dt * 2); shake = Math.max(0, shake - dt * 2.2);

      // The jets: circling for the first seconds, easing to a stop and turning to the globe, shaking with each big blast.
      jets.clearRect(0, 0, width, height);
      const slowing = Math.min(1, Math.max(0, (clock - 3) / 4)), flown = clock < 3 ? clock : 3 + (slowing - slowing * slowing / 2) * 4, stopped = slowing;
      for (let n = 0; n < count; n++) {
        const ring = n % 2, angle = (n / count) * Math.PI * 2 + flown * (0.5 - ring * 0.12), wide = globe.size * (0.82 + ring * 0.42), depth = Math.sin(angle);
        const x = globe.x + Math.cos(angle) * wide, y = globe.y + depth * wide * 0.3 - ring * globe.size * 0.08;
        // Behind the globe a jet is hidden by it.
        if (depth < 0 && Math.hypot(x - globe.x, y - globe.y) < globe.size * 0.5) continue;
        const along = Math.atan2(Math.cos(angle) * 0.3, -Math.sin(angle)), toward = Math.atan2(globe.y - globe.size * 0.5 - y, globe.x - x);
        const turn = along + Math.atan2(Math.sin(toward - along), Math.cos(toward - along)) * stopped;
        drawJet(jets, x + (Math.random() - 0.5) * shake * 7, y + (Math.random() - 0.5) * shake * 7, turn, (1 + 0.45 * (depth + 1) / 2) * Math.max(0.9, unit), 0.55 + 0.45 * (depth + 1) / 2);
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", resize); };
  }, [start]);
  return <>
    <canvas ref={sky} className="absolute inset-0 h-full w-full" aria-hidden="true" data-testid="new-year-fireworks" />
    <canvas ref={flight} className="absolute inset-0 h-full w-full" style={{ zIndex: 2 }} aria-hidden="true" data-testid="new-year-jets" />
  </>;
}

/** The flags of the countries reaching midnight this hour. A flag with no picture is left out. */
function Flags({ codes }: { codes: readonly string[] }) {
  const [art, setArt] = useState<Record<string, string>>({});
  useEffect(() => {
    let current = true;
    for (const code of codes) if (!(code in art)) void loadFlagArt(code).then(url => { if (current && url) setArt(known => ({ ...known, [code]: url })); });
    return () => { current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codes.join()]);
  const names = useMemo(() => { try { return new Intl.DisplayNames([siteLanguage()], { type: "region" }); } catch { return null; } }, []);
  return <div className="dtt-ny-flags" data-testid="new-year-flags">
    {codes.filter(code => art[code]).map(code => <img key={code} src={art[code]} alt={names?.of(code) ?? code} width={48} height={36} />)}
  </div>;
}

/**
 * New Year around the world. In New York the pink DTT ball drops through the last ten seconds; then, there and at every other country's
 * own midnight, a minute of fireworks bursts out of the DTT globe under that hour's flags and HAPPY NEW YEAR in every language.
 * It never blocks the page and grants nothing. Anyone arriving on New Year's Day sees the fireworks once per visit. In flight in the
 * game the fireworks are the real ones around the globe in space, so only the greeting is shown here.
 */
export default function NewYearFinale() {
  const [launchAt, setLaunchAt] = useState<number | undefined>(undefined);
  const [show, setShow] = useState<LiveShow | null>(null);
  const [dropping, setDropping] = useState(false);
  const [left, setLeft] = useState(DROP_SECONDS);
  const [beat, setBeat] = useState(0);
  const [flying, setFlying] = useState(false);
  const rehearsal = useRef(false), replay = useRef<LiveShow | null>(null), closed = useRef<number | null>(null);
  const [reduced] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const rehearse = () => { const at = Date.now() + DROP_SECONDS * 1000 + 600; rehearsal.current = true; closed.current = null; replay.current = null; setRehearsal(at); setLaunchAt(at); };
    window.addEventListener(NEW_YEAR_PREVIEW_EVENT, rehearse);
    if (import.meta.env.DEV && new URLSearchParams(location.search).get("newyear") === "preview") rehearse();
    return () => { window.removeEventListener(NEW_YEAR_PREVIEW_EVENT, rehearse); setRehearsal(null); };
  }, []);

  useEffect(() => {
    const seen = () => { try { return sessionStorage.getItem(SHOW_SEEN_KEY) === "1"; } catch { return false; } };
    const mark = () => { try { sessionStorage.setItem(SHOW_SEEN_KEY, "1"); } catch { /* private mode */ } };
    const tick = () => {
      const now = Date.now();
      let next = liveShow(now);
      // The owner's rehearsal ends with its minute.
      if (rehearsal.current && launchAt !== undefined && now >= launchAt + SHOW_SECONDS * 1000) { rehearsal.current = false; setRehearsal(null); setLaunchAt(undefined); return; }
      if (next) { if (!rehearsal.current && next.start >= LAUNCH_AT) mark(); }
      else if (replay.current && now < replay.current.start + SHOW_SECONDS * 1000) next = replay.current;
      else if (!rehearsal.current && showPhase(now) === "show" && !seen()) { mark(); next = replay.current = { start: now, zone: HOME_ZONE }; }
      if (next && closed.current === next.start) next = null;
      // With reduced motion the greeting stands still for a few seconds only.
      if (next && reduced && now - next.start > 8000) next = null;
      setShow(was => (was?.start === next?.start ? was : next));
      const drop = !next && showPhase(now, launchAt) === "drop";
      setDropping(drop);
      if (drop) setLeft(dropSecondsLeft(now, launchAt));
      if (next) { setBeat(Math.floor((now - next.start) / 1000 / GREETING_SECONDS)); setFlying(!!document.querySelector('[data-testid="cockpit-dogfight"][data-phase="flying"]')); }
    };
    tick();
    const timer = window.setInterval(tick, 200);
    return () => window.clearInterval(timer);
  }, [launchAt, reduced]);

  const order = useMemo(() => greetingOrder(LANGUAGES, siteLanguage().toLowerCase()), []);
  if (!show && !dropping) return null;
  const language = siteLanguage();
  const progress = dropping ? (DROP_SECONDS - left + 1) / DROP_SECONDS : 1;
  const spoken = order[beat % order.length], inGame = typeof location !== "undefined" && location.pathname.startsWith("/galaxy");
  const place = typeof window === "undefined" ? { x: 0, y: 0, size: 160 } : globeAt(window.innerWidth, window.innerHeight);
  return createPortal(<div className={`dtt-new-year dtt-new-year-${show ? "show" : "drop"} ${flying ? "dtt-new-year-flight" : ""}`} data-testid="new-year-finale" data-idle-interactive>
    {show && !reduced && !flying && <Fireworks start={show.start} />}
    {show && !flying && <div className="dtt-ny-globe" style={{ left: place.x, top: place.y, width: place.size, height: place.size }} aria-hidden="true"><EntryPassGlobe size={place.size} solid sharp motionless={reduced} speed={0.3} /></div>}
    {dropping && <>
      <span className="dtt-ny-pole" aria-hidden="true" />
      <span className="dtt-ny-ball" aria-hidden="true" style={{ top: `calc(${6 + progress * 30}vh)`, transition: reduced ? "none" : undefined }} />
      <p key={left} role="timer" aria-live="off" className="dtt-ny-count font-display notranslate" translate="no" data-testid="new-year-count">{countdownDigits(left, language, 1)}</p>
    </>}
    {show && <div className="dtt-ny-banner" role="status">
      <Flags codes={flagsShown(show.zone.countries, beat * GREETING_SECONDS)} />
      <p key={spoken} className="dtt-ny-title font-display notranslate" translate="no" lang={spoken} dir="auto" data-testid="new-year-greeting">{uiTranslation("HAPPY NEW YEAR!", spoken)}</p>
      <p className="dtt-ny-year font-display notranslate" translate="no">{countdownDigits(2027, spoken, 1)}</p>
    </div>}
    {show && !flying && <div className="dtt-ny-actions">
      {!inGame && <a className="dtt-ny-watch font-display" href="/galaxy" data-testid="new-year-watch">{uiTranslation("PICK A JET AND WATCH FROM SPACE", language)}</a>}
      <button type="button" className="dtt-ny-close" aria-label="Close" data-testid="new-year-close" onClick={() => { closed.current = show.start; setShow(null); }}>✕</button>
    </div>}
  </div>, document.body);
}
