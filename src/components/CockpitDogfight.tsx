import { lazy, Suspense, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import NeonCountryFlag from "@/components/NeonCountryFlag";
import GalaxyFlightGame from "@/components/GalaxyFlightGame";
import { loadFlagArt } from "@/lib/flagArt";
import { CUSTOMER_WAITLIST_URL } from "@/lib/foundingInvitation";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { DF, newDogfight, type Dogfight, type DogfightEvent, type Power } from "@/lib/dogfight";
import { mouseStick, newControls, screenLean, thumbStick, tiltThrottle, type Rig } from "@/lib/dogfightControls";
import { DogfightAudio } from "@/lib/dogfightAudio";
import { visitorCountry } from "@/lib/shootingStars";
import { countryName } from "@/lib/siteTranslate";

const DogfightScene = lazy(() => import("@/components/dogfight/DogfightScene"));
const SHARE_URL = "https://dropthatthing.com/galaxy";
type Phase = "ready" | "flying" | "won" | "down";
const GAME_KEYS = new Set(["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE", "ShiftLeft", "ShiftRight"]);
/** Short markings that match the cockpit instruments, the same in every language. */
const POWER_CODES = ["WPN", "SHD", "ENG"] as const;

function canRender3d() {
  try { const probe = document.createElement("canvas"); return !!(probe.getContext("webgl2") || probe.getContext("webgl")); } catch { return false; }
}
/** A scene parked in the quiet drift used behind the start and end cards. */
function parked(): Dogfight { const state = newDogfight(); state.phase = "won"; state.waveIn = Infinity; return state; }

/**
 * First-person cockpit dogfight: a free look at a future DTT game. Nothing is saved, bought or won.
 * The view never leaves the pilot's seat. Phones without 3D support get the simple flight instead.
 */
export default function CockpitDogfight() {
  const supported = useMemo(canRender3d, []);
  const touch = useMemo(() => window.matchMedia?.("(pointer: coarse)").matches ?? false, []);
  const stage = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [ready, setReady] = useState(false);
  const [banner, setBanner] = useState("");
  const [kills, setKills] = useState(0);
  const [muted, setMuted] = useState(false);
  const [power, setPower] = useState<Power>(0);
  const [tall, setTall] = useState(false);
  const [home, setHome] = useState<string | undefined>(() => visitorCountry());
  const [shareNote, setShareNote] = useState("");
  const [thumb, setThumb] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const bannerTimer = useRef<number>();

  const rig = useRef<Rig>();
  if (!rig.current) rig.current = { state: parked(), controls: newControls(touch), calm: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, audio: null, flag: null, flagVersion: 0, onEvent: () => undefined };
  const game = rig.current;

  const announce = (text: string) => { setBanner(text); window.clearTimeout(bannerTimer.current); bannerTimer.current = window.setTimeout(() => setBanner(""), 2200); };
  game.onEvent = (event: DogfightEvent, state: Dogfight) => {
    if (event === "wave") announce(`${GALAXY_COPY.wave} ${state.wave}`);
    else if (event === "cleared") announce(GALAXY_COPY.waveCleared);
    else if (event === "power") setPower(state.power);
    else if (event === "won" || event === "down") { setKills(state.kills); setBanner(""); if (document.pointerLockElement) document.exitPointerLock(); setPhase(event); }
  };

  // The region check answers a moment after the page opens; pick the country up when it does.
  useEffect(() => {
    if (phase !== "ready") return;
    const timer = window.setInterval(() => setHome(visitorCountry()), 600);
    return () => window.clearInterval(timer);
  }, [phase]);
  useEffect(() => {
    let current = true;
    if (!home) return;
    void loadFlagArt(home).then(url => {
      if (!current || !url) return;
      const picture = new Image();
      picture.onload = () => { if (current) { game.flag = picture; game.flagVersion += 1; } };
      picture.src = url;
    });
    return () => { current = false; };
  }, [home, game]);

  useEffect(() => {
    const fit = () => setTall(window.innerHeight > window.innerWidth);
    fit(); window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  // Keyboard and mouse. Handlers only record; the game loop reads once per frame.
  useEffect(() => {
    const c = game.controls;
    const flying = () => game.state.phase === "fight";
    const keyDown = (event: KeyboardEvent) => {
      if (!flying()) return;
      if (GAME_KEYS.has(event.code)) { c.keys.add(event.code); event.preventDefault(); }
      if (event.code === "Digit1" || event.code === "Digit2" || event.code === "Digit3") c.powerQ = (Number(event.code.slice(5)) - 1) as Power;
      if (event.code === "KeyF") c.missileQ = true;
    };
    const keyUp = (event: KeyboardEvent) => c.keys.delete(event.code);
    const move = (event: MouseEvent) => { if (flying() && !c.touch) mouseStick(c, event, window.innerWidth, window.innerHeight); };
    const lock = () => { c.locked = document.pointerLockElement === stage.current; if (!c.locked) { c.stick.x = 0; c.stick.y = 0; } };
    const blur = () => { c.keys.clear(); c.mouseFire = false; c.fireBtn = false; c.boostBtn = false; };
    window.addEventListener("keydown", keyDown); window.addEventListener("keyup", keyUp); window.addEventListener("mousemove", move);
    document.addEventListener("pointerlockchange", lock); window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", keyDown); window.removeEventListener("keyup", keyUp); window.removeEventListener("mousemove", move);
      document.removeEventListener("pointerlockchange", lock); window.removeEventListener("blur", blur);
      if (document.pointerLockElement) document.exitPointerLock();
      window.clearTimeout(bannerTimer.current); game.audio?.dispose(); game.audio = null;
    };
  }, [game]);

  // Phone tilt sets the speed. The way the phone is held when the round starts is the resting position.
  const startLean = useRef<number | null>(null);
  useEffect(() => {
    if (!touch) return;
    const tilted = (event: DeviceOrientationEvent) => {
      if (event.beta === null || event.gamma === null) return;
      const lean = screenLean(event.beta, event.gamma);
      if (startLean.current === null) startLean.current = lean;
      game.controls.tilt = tiltThrottle(lean, startLean.current);
    };
    window.addEventListener("deviceorientation", tilted);
    return () => window.removeEventListener("deviceorientation", tilted);
  }, [touch, game]);
  const askTilt = () => {
    startLean.current = null; game.controls.tilt = null;
    const ask = (window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission;
    if (touch && typeof ask === "function") void ask.call(window.DeviceOrientationEvent).catch(() => undefined); // iPhones ask first; refusing keeps a steady cruise
  };

  const grabMouse = () => { if (!touch) { try { void stage.current?.requestPointerLock?.(); } catch { /* steering by pointer position still works */ } } };
  const start = () => {
    if (!game.audio) { try { game.audio = new DogfightAudio(); game.audio.setMuted(muted); } catch { game.audio = null; } }
    game.audio?.resume(); askTilt();
    const c = game.controls; c.keys.clear(); c.stick.x = c.stick.y = c.pad.x = c.pad.y = 0; c.mouseFire = c.fireBtn = c.boostBtn = c.missileQ = false; c.powerQ = null;
    game.state = newDogfight(); setPower(0); setKills(0); setShareNote(""); setBanner(""); setThumb(null);
    setPhase("flying"); grabMouse();
  };
  const toggleSound = () => { const next = !muted; setMuted(next); game.audio?.setMuted(next); };

  const sceneDown = (event: ReactPointerEvent) => {
    if (phase !== "flying" || event.pointerType === "touch") return;
    if (event.button === 0) { game.controls.mouseFire = true; if (!game.controls.locked) grabMouse(); }
    if (event.button === 2) game.controls.missileQ = true;
  };
  const sceneUp = (event: ReactPointerEvent) => { if (event.button === 0) game.controls.mouseFire = false; };

  const thumbDown = (event: ReactPointerEvent<HTMLDivElement>) => { event.currentTarget.setPointerCapture(event.pointerId); setThumb({ x: event.clientX, y: event.clientY, dx: 0, dy: 0 }); thumbStick(game.controls, 0, 0); };
  const thumbMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!thumb) return;
    const dx = event.clientX - thumb.x, dy = event.clientY - thumb.y, far = Math.hypot(dx, dy) || 1, cap = Math.min(1, 56 / far);
    thumbStick(game.controls, dx, dy); setThumb({ ...thumb, dx: dx * cap, dy: dy * cap });
  };
  const thumbUp = () => { setThumb(null); thumbStick(game.controls, 0, 0); };
  const hold = (key: "fireBtn" | "boostBtn") => ({
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => { event.currentTarget.setPointerCapture(event.pointerId); game.controls[key] = true; },
    onPointerUp: () => { game.controls[key] = false; }, onPointerCancel: () => { game.controls[key] = false; },
  });

  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: "DTT · Galaxy Fighter preview", url: SHARE_URL });
      else { await navigator.clipboard.writeText(SHARE_URL); setShareNote(GALAXY_COPY.copied); }
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) setShareNote(SHARE_URL);
    }
  }

  if (!supported) return <div className="mx-auto h-full w-full max-w-[480px]"><GalaxyFlightGame /></div>;

  const place = home ? countryName(home, home) : "DTT";
  const flying = phase === "flying";
  const round = "pointer-events-auto flex touch-none select-none items-center justify-center rounded-full border font-display font-bold tracking-wider active:scale-95";

  return <div ref={stage} data-testid="cockpit-dogfight" data-phase={phase} data-scene-ready={ready ? "" : undefined}
    className={`relative h-full w-full select-none overflow-hidden ${flying && !touch ? "cursor-crosshair" : ""}`}
    onPointerDown={sceneDown} onPointerUp={sceneUp} onContextMenu={event => event.preventDefault()}>
    <Suspense fallback={null}><DogfightScene rig={game} onReady={() => setReady(true)} /></Suspense>

    {flying && <>
      <p role="status" className={`galaxy-neon pointer-events-none absolute inset-x-0 top-16 px-4 text-center font-display text-2xl font-bold transition-opacity duration-300 ${banner ? "opacity-100" : "opacity-0"}`}>{banner}</p>
      <button type="button" aria-pressed={!muted} onClick={toggleSound} className={`tap-target absolute left-1/2 top-4 -translate-x-1/2 rounded-full border border-primary/60 bg-background/60 px-3 py-1.5 text-[11px] font-bold tracking-widest ${muted ? "text-foreground/60 line-through" : "text-primary"}`}>{GALAXY_COPY.sound}</button>

      {touch && <>
        <div data-testid="thumb-zone" className="absolute bottom-0 left-0 h-[62%] w-1/2 touch-none" onPointerDown={thumbDown} onPointerMove={thumbMove} onPointerUp={thumbUp} onPointerCancel={thumbUp}>
          <div aria-hidden="true" className="pointer-events-none h-28 w-28 rounded-full border border-primary/50 bg-background/20"
            style={thumb ? { position: "fixed", left: thumb.x - 56, top: thumb.y - 56 } : { position: "absolute", left: 28, bottom: 28 }}>
            <div className="absolute left-1/2 top-1/2 h-12 w-12 rounded-full border border-primary bg-primary/40" style={{ transform: `translate(calc(-50% + ${thumb?.dx ?? 0}px), calc(-50% + ${thumb?.dy ?? 0}px))` }} />
          </div>
        </div>
        <div className="pointer-events-none absolute bottom-5 right-4 flex flex-col items-end gap-3">
          <button type="button" {...hold("boostBtn")} className={`${round} h-16 w-16 border-foreground/50 bg-background/40 text-[10px] text-foreground`}>{GALAXY_COPY.boost}</button>
          <div className="flex items-end gap-3">
            <button type="button" onPointerDown={() => { game.controls.missileQ = true; }} className={`${round} h-16 w-16 border-foreground/50 bg-background/40 text-[10px] text-foreground`}>{GALAXY_COPY.missile}</button>
            <button type="button" {...hold("fireBtn")} className={`${round} h-24 w-24 border-primary bg-primary/35 text-sm text-foreground`}>{GALAXY_COPY.fire}</button>
          </div>
        </div>
        <div className="pointer-events-none absolute left-4 top-16 flex flex-col gap-2">
          {POWER_CODES.map((code, index) => <button key={code} type="button" translate="no" aria-pressed={power === index} onPointerDown={() => { game.controls.powerQ = index as Power; }}
            className={`notranslate pointer-events-auto h-11 w-14 touch-none rounded-lg border font-display text-[10px] font-bold ${power === index ? "border-primary bg-primary/40 text-foreground" : "border-foreground/40 bg-background/40 text-foreground/80"}`}>{code}</button>)}
        </div>
      </>}
    </>}

    {phase === "ready" && <div className="absolute inset-0 overflow-y-auto">
      <div className="flex min-h-full flex-col items-center justify-center px-6 pb-8 pt-16 text-center">
        <p className="text-xs font-bold tracking-widest text-gold">{GALAXY_COPY.kicker}</p>
        <h1 className="galaxy-neon mt-2 font-display text-3xl font-bold leading-tight">{GALAXY_COPY.title}</h1>
        <div className="galaxy-plate mt-4 w-full max-w-sm rounded-2xl px-5 py-5">
          <p className="text-base font-semibold text-foreground">{GALAXY_COPY.cockpitIntro}</p>
          {home && <p className="mt-2 text-sm font-bold text-primary">{GALAXY_COPY.home}: <span className="notranslate text-foreground" translate="no">{place}</span></p>}
          <p className="mt-3 text-sm text-foreground">{touch ? GALAXY_COPY.howTouch : GALAXY_COPY.howKeys}</p>
          {touch && <p className="mt-2 text-sm text-foreground">{GALAXY_COPY.tilt}</p>}
          {touch && tall && <p className="mt-2 text-xs font-semibold text-primary">{GALAXY_COPY.sideways}</p>}
          <Button type="button" variant="neon" size="lg" className="mt-5 min-h-12 w-full whitespace-normal" onClick={start}>{GALAXY_COPY.start}</Button>
        </div>
        <p className="mt-3 max-w-xs text-xs text-foreground">{GALAXY_COPY.note}</p>
      </div>
    </div>}

    {(phase === "won" || phase === "down") && <div className="absolute inset-0 overflow-y-auto">
      <div className="flex min-h-full flex-col items-center justify-center px-6 pb-10 pt-16 text-center">
        <div className="galaxy-plate w-full max-w-xs rounded-2xl px-5 py-5" data-testid="galaxy-arrived">
          <p className="text-xs font-bold tracking-widest text-primary">{phase === "won" ? GALAXY_COPY.arrived : GALAXY_COPY.lost}</p>
          <p className="galaxy-neon notranslate mt-1 font-display text-xl font-bold leading-tight" translate="no">{place}</p>
          {home && phase === "won" && <div className="mt-2 flex justify-center"><NeonCountryFlag code={home} label={place} /></div>}
          <p className="mt-3 text-sm font-bold text-foreground">{GALAXY_COPY.downed}: <span className="notranslate text-primary" translate="no">{kills}</span></p>
          <p className="mt-3 text-sm text-foreground">{GALAXY_COPY.planets}</p>
          <p className="mt-1 text-sm text-foreground">{GALAXY_COPY.creators}</p>
          <div className="mt-4 flex flex-col gap-2">
            {phase === "down" && <Button type="button" variant="neon" className="h-auto min-h-12 whitespace-normal" onClick={start}>{GALAXY_COPY.again}</Button>}
            <Button variant={phase === "won" ? "neon" : "outline"} asChild className="h-auto min-h-12 whitespace-normal"><Link to="/founding-creators">{GALAXY_COPY.claim}</Link></Button>
            <Button variant="outline" asChild className="h-auto min-h-11 whitespace-normal"><Link to={CUSTOMER_WAITLIST_URL}>{GALAXY_COPY.fans}</Link></Button>
            <div className={phase === "won" ? "grid grid-cols-2 gap-2" : "grid"}>
              {phase === "won" && <Button type="button" variant="outline" className="h-auto min-h-11 whitespace-normal" onClick={start}>{GALAXY_COPY.again}</Button>}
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
