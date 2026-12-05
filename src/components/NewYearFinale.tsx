import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { countdownDigits, siteLanguage } from "@/lib/launchCountdown";
import { DROP_SECONDS, FINALE_AT, FINALE_END, SHOW_SECONDS, SHOW_SEEN_KEY, dropSecondsLeft, shellsPerSecond, showPhase } from "@/lib/newYearShow";
import { uiTranslation } from "@/lib/uiTranslation";
import "./new-year-finale.css";

export const NEW_YEAR_PREVIEW_EVENT = "dtt:new-year-preview";
/** Owner-only rehearsal, started from the admin dashboard: the last ten seconds and the whole show. */
export const previewNewYearShow = () => window.dispatchEvent(new Event(NEW_YEAR_PREVIEW_EVENT));

type Spark = { x: number; y: number; px: number; py: number; vx: number; vy: number; age: number; life: number; hue: number; light: number; size: number; drag: number; gravity: number; twinkle: boolean };
type Shell = { x: number; lastY: number; fromY: number; toY: number; age: number; rise: number; kind: Kind; hue: number; big: boolean };
type Kind = "peony" | "ring" | "willow" | "heart" | "glitter";
/** DTT pinks only: hot pink, magenta, rose and blush, with white-hot centers. */
const PINKS = [330, 322, 338, 314, 345];
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

function Fireworks({ onDone }: { onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) { done.current(); return; }
    let width = 0, height = 0, unit = 1;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      width = window.innerWidth; height = window.innerHeight; unit = Math.min(width, height) / 420;
      el.width = Math.round(width * ratio); el.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);
    const budget = width < 700 ? 1100 : 2200;
    const sparks: Spark[] = [];
    const shells: Shell[] = [];
    let clock = 0, owed = 0, last = performance.now(), frame = 0, wall = false, heart = false;

    const launch = (kind: Kind, x = width * (0.1 + Math.random() * 0.8), toY = height * (0.12 + Math.random() * 0.36), big = false) =>
      shells.push({ x, lastY: height + 10, fromY: height + 10, toY, age: 0, rise: 0.75 + Math.random() * 0.35, kind, hue: pick(PINKS), big });
    const burst = (shell: Shell) => {
      const room = Math.max(0, budget - sparks.length);
      const count = Math.min(room, Math.round((shell.big ? 150 : 90) * (shell.kind === "ring" ? 0.6 : 1)));
      const power = (shell.big ? 250 : 170) * unit * (0.85 + Math.random() * 0.3);
      for (let index = 0; index < count; index++) {
        const angle = (index / count) * Math.PI * 2 + Math.random() * 0.08;
        let vx = Math.cos(angle), vy = Math.sin(angle), speed = power * (0.35 + Math.random() * 0.65);
        if (shell.kind === "ring") speed = power * 0.9;
        if (shell.kind === "heart") {
          const t = angle;
          vx = 16 * Math.sin(t) ** 3 / 17; vy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17;
          speed = power * 0.95;
        }
        const willow = shell.kind === "willow", glitter = shell.kind === "glitter";
        sparks.push({
          x: shell.x, y: shell.toY, px: shell.x, py: shell.toY, vx: vx * speed, vy: vy * speed, age: 0,
          life: (willow ? 2.6 : glitter ? 2 : 1.35) * (0.75 + Math.random() * 0.5),
          hue: shell.hue + (Math.random() * 10 - 5), light: willow ? 78 : 58 + Math.random() * 18,
          size: (willow ? 2 : 2.9) * Math.max(1, unit * 0.9), drag: willow ? 1.9 : 1.5, gravity: (willow ? 120 : 70) * unit, twinkle: glitter || Math.random() < 0.18,
        });
      }
      // White-hot heart of the burst.
      for (let index = 0; index < 14 && sparks.length < budget; index++) {
        const angle = Math.random() * Math.PI * 2, speed = power * 0.25 * Math.random();
        sparks.push({ x: shell.x, y: shell.toY, px: shell.x, py: shell.toY, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, age: 0, life: 0.5, hue: 330, light: 96, size: 2.6 * unit, drag: 2.4, gravity: 0, twinkle: false });
      }
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now; clock += dt;
      // Fade earlier frames without darkening the page behind the sky.
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,0.15)";
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";

      owed += shellsPerSecond(clock) * dt;
      const finale = clock >= FINALE_AT;
      while (owed >= 1) {
        owed -= 1;
        launch(finale ? pick(["peony", "willow", "glitter", "ring", "peony"] as const) : pick(["peony", "peony", "ring", "glitter", "willow"] as const), undefined, undefined, finale && Math.random() < 0.5);
      }
      if (!heart && clock >= FINALE_AT - 1.2) { heart = true; launch("heart", width / 2, height * 0.3, true); }
      if (!wall && clock >= FINALE_END - 2.5) {
        wall = true;
        for (let index = 0; index < 9; index++) launch("willow", width * (0.06 + index * 0.11), height * (0.16 + (index % 2) * 0.1), true);
        launch("heart", width / 2, height * 0.34, true);
      }

      for (let index = shells.length - 1; index >= 0; index--) {
        const shell = shells[index];
        shell.age += dt;
        const part = Math.min(1, shell.age / shell.rise), eased = 1 - (1 - part) ** 2.2;
        const y = shell.fromY + (shell.toY - shell.fromY) * eased;
        ctx.strokeStyle = `hsla(${shell.hue},100%,82%,${0.9 - part * 0.5})`;
        ctx.lineWidth = 3 * unit;
        ctx.beginPath(); ctx.moveTo(shell.x, shell.lastY); ctx.lineTo(shell.x, y); ctx.stroke();
        shell.lastY = y;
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
        ctx.strokeStyle = `hsla(${spark.hue},100%,${spark.light}%,${alpha})`;
        ctx.lineWidth = spark.size * (0.5 + left * 0.5);
        ctx.beginPath(); ctx.moveTo(spark.px, spark.py); ctx.lineTo(spark.x, spark.y); ctx.stroke();
      }
      if (clock >= SHOW_SECONDS || (clock > FINALE_END && !sparks.length && !shells.length)) { done.current(); return; }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", resize); };
  }, []);
  return <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden="true" data-testid="new-year-fireworks" />;
}

/**
 * New York midnight: the pink DTT ball drops through the last ten seconds, then pink fireworks build to a grand finale.
 * It never blocks taps and grants nothing. Anyone arriving on New Year's Day sees the fireworks once per visit.
 */
export default function NewYearFinale() {
  const [launchAt, setLaunchAt] = useState<number | undefined>(undefined);
  const [phase, setPhase] = useState<"off" | "drop" | "show">("off");
  const [left, setLeft] = useState(DROP_SECONDS);
  const rehearsal = useRef(false);
  const finished = useRef(false);
  const [reduced] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const rehearse = () => { rehearsal.current = true; finished.current = false; setPhase("off"); setLaunchAt(Date.now() + DROP_SECONDS * 1000 + 600); };
    window.addEventListener(NEW_YEAR_PREVIEW_EVENT, rehearse);
    if (import.meta.env.DEV && new URLSearchParams(location.search).get("newyear") === "preview") rehearse();
    return () => window.removeEventListener(NEW_YEAR_PREVIEW_EVENT, rehearse);
  }, []);

  useEffect(() => {
    const tick = () => {
      if (finished.current) return;
      const now = Date.now();
      const next = showPhase(now, launchAt);
      if (next === "drop") { setLeft(dropSecondsLeft(now, launchAt)); setPhase("drop"); return; }
      if (next === "show") {
        let seen = false;
        try { seen = !rehearsal.current && sessionStorage.getItem(SHOW_SEEN_KEY) === "1"; } catch { /* private mode */ }
        if (seen) { finished.current = true; setPhase("off"); return; }
        try { if (!rehearsal.current) sessionStorage.setItem(SHOW_SEEN_KEY, "1"); } catch { /* private mode */ }
        setPhase("show");
        return;
      }
      setPhase("off");
    };
    tick();
    const timer = window.setInterval(tick, 200);
    return () => window.clearInterval(timer);
  }, [launchAt]);

  const end = () => { finished.current = true; setPhase("off"); if (rehearsal.current) { rehearsal.current = false; setLaunchAt(undefined); } };
  useEffect(() => {
    if (phase !== "show" || !reduced) return;
    const timer = window.setTimeout(end, 8000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, reduced]);

  if (phase === "off") return null;
  const language = siteLanguage();
  const progress = phase === "drop" ? (DROP_SECONDS - left + 1) / DROP_SECONDS : 1;
  return createPortal(<div className={`dtt-new-year dtt-new-year-${phase}`} data-testid="new-year-finale" data-idle-interactive>
    {phase === "show" && !reduced && <Fireworks onDone={end} />}
    {phase === "drop" && <>
      <span className="dtt-ny-pole" aria-hidden="true" />
      <span className="dtt-ny-ball" aria-hidden="true" style={{ top: `calc(${6 + progress * 30}vh)`, transition: reduced ? "none" : undefined }} />
      <p key={left} role="timer" aria-live="off" className="dtt-ny-count font-display notranslate" translate="no" data-testid="new-year-count">{countdownDigits(left, language, 1)}</p>
    </>}
    {phase === "show" && <div className="dtt-ny-banner" role="status">
      <p className="dtt-ny-year font-display notranslate" translate="no">{countdownDigits(2027, language, 1)}</p>
      <p className="dtt-ny-title font-display notranslate" translate="no">{uiTranslation("HAPPY NEW YEAR!", language)}</p>
    </div>}
  </div>, document.body);
}
