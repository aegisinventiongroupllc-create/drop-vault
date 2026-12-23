import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { NeonSwatches } from "@/components/dogfight/NeonPicker";
import { setNeonPart, shownSuit, subscribeNeon } from "@/lib/pilotColors";
import SelfieCamera from "@/components/SelfieCamera";
import { normalizeSelfie } from "@/lib/normalizeSelfie";
import { savePilotPortrait } from "@/lib/pilotPortrait";
import { DEFAULT_FACE, FULL_SUIT, HEAD_SIZE, PILOT_SCALE, SUIT_BODIES, drawCyberPilot, drawFullPilot, facePlacement, fullPilotBadge, helmetBadge, loadFullSuitImage, loadSuitImage, saveSuitBody, savedSuitBody, tintedSuit, type SuitBody } from "@/lib/cyberPilot";
import { loadCutter, roughCutout, type Cutout } from "@/lib/pilotCutout";
import { CLIP, clipFormat, savePilotLooks, validClip } from "@/lib/pilotClip";
import { helmetView, type PilotView } from "@/lib/pilotHelmet";
import { neonOf } from "@/lib/shipBuild";
import { getAutoLang } from "@/lib/siteTranslate";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import catalog from "@/i18n/cyberPilot.json";

const action = "relative min-h-11 rounded-lg border border-primary/60 bg-primary/15 px-3 py-2 text-xs font-bold tracking-wider text-foreground disabled:opacity-40";
const chosen = "border-primary bg-primary/30 shadow-[0_0_12px_hsl(var(--primary)/.6)]", unchosen = "border-foreground/30 bg-transparent";
const PRIVATE = "Your photo stays here. Only the finished badge is saved on this device, not on your public profile. This does not verify identity.";
const TIP = "Your head is set into the suit and your hair falls over it. A plain wall behind you gives the cleanest cut.";
const CLIP_TIP = "Blow a kiss, wink or smile for a few seconds. The clip is made and kept on this device only.";
const BODY_LABEL: Record<SuitBody, string> = { men: "MEN’S SUIT", women: "WOMEN’S SUIT" };
function text(key: string): string {
  const language = getAutoLang() || localStorage.getItem("dtt_locale") || "en";
  return (catalog as Record<string, Record<string, string>>)[language]?.[key] ?? key;
}
/** The photo as a drawing surface no larger than the cutter needs, whole rather than cropped so long hair is kept. */
async function photoCanvas(file: File): Promise<HTMLCanvasElement> {
  if (!file.type.startsWith("image/") || file.size > 15 * 1024 * 1024) throw new Error("unreadable");
  const bitmap = await createImageBitmap(await normalizeSelfie(file, 1280)), canvas = document.createElement("canvas");
  canvas.width = bitmap.width; canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx || !bitmap.width) throw new Error("unreadable");
  ctx.drawImage(bitmap, 0, 0); bitmap.close?.();
  return canvas;
}
export default function CyberPilotSuit({ owner, glow, onSaved }: { owner: string; glow: string; onSaved: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), generation = useRef(0), photoGeneration = useRef(0);
  /** The pilot's head: a photo, or the newest camera frame while a live clip is made. Kept outside state so it can change every frame. */
  const subject = useRef<Cutout | null>(null);
  const [has, setHas] = useState(false), [version, setVersion] = useState(0), [size, setSize] = useState(1);
  /** The suit's own neon; none picked means it matches the jet. */
  const suitPick = useSyncExternalStore(subscribeNeon, shownSuit, () => null);
  const [camera, setCamera] = useState(false), [ready, setReady] = useState(false), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  const [closed, setClosed] = useState(false), [alwaysHelmet, setAlwaysHelmet] = useState(false);
  const variants = useRef<Partial<Record<PilotView, HTMLCanvasElement>>>({});
  const [clips, setClips] = useState<Partial<Record<PilotView, Blob>>>({});
  /** Helmet on: close-up with the visor. Helmet off: the whole suit holding the helmet, with the head set into the collar. */
  const [full, setFull] = useState(false), [body, setBody] = useState<SuitBody>(savedSuitBody);
  const view: PilotView = full ? "full" : closed ? "closed" : "open";
  const [stage, setStage] = useState<"off" | "starting" | "count" | "recording">("off"), [count, setCount] = useState<number>(CLIP.countdown);
  const [clip, setClip] = useState<Blob | null>(null), [clipUrl, setClipUrl] = useState<string | null>(null);
  const live = useRef<(() => void) | null>(null), canRecord = useRef(clipFormat()).current;
  // 0 = helmet open with the face showing, 1 = visor shut. Kept outside state so the slide can run every frame.
  const visor = useRef(0), paint = useRef<(still?: boolean) => void>(() => {});
  /** The idle movement's clock starts here, so a recorded loop begins and ends on the same pose. */
  const clock = useRef(0), [saving, setSaving] = useState(false);
  const calm = useRef(typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches).current;
  const light = suitPick ? neonOf(suitPick) : glow;
  useEffect(() => {
    const request = ++generation.current; setReady(false);
    void Promise.all([loadFullSuitImage(body), loadSuitImage()]).then(([suit, helmet]) => {
      if (request !== generation.current || !canvas.current) return;
      const fullArmor = tintedSuit(suit, light, FULL_SUIT.width * PILOT_SCALE, FULL_SUIT.suitHeight * PILOT_SCALE), helmetArmor = tintedSuit(helmet, light);
      const armor = full ? fullArmor : helmetArmor;
      for (const key of ["full", "open", "closed"] as const) variants.current[key] ??= document.createElement("canvas");
      paint.current = still => {
        const target = canvas.current, head = subject.current; if (!target) return;
        const seconds = still || calm ? undefined : (performance.now() - clock.current) / 1000;
        if (full) drawFullPilot(target, armor, head, light, size, seconds, body);
        else drawCyberPilot(target, armor, head?.person ?? null, light, head ? facePlacement(head.width, head.height, head.face, size) : DEFAULT_FACE, visor.current, seconds);
        // All looks use the same current face frame; switching a helmet never asks for another selfie.
        if (live.current || still) {
          drawFullPilot(variants.current.full!, fullArmor, head, light, size, seconds, body);
          for (const key of ["open", "closed"] as const) drawCyberPilot(variants.current[key]!, helmetArmor, head?.person ?? null, light, head ? facePlacement(head.width, head.height, head.face, size) : DEFAULT_FACE, key === "closed" ? 1 : 0, seconds);
        }
      };
      paint.current(); setReady(true);
    }).catch(() => { if (request === generation.current) setFailed(true); });
    return () => { generation.current++; };
  }, [light, full, body, size, version]);
  // All looks share one recording. Only a changed color, body or face size needs a new clip.
  const look = useRef(""); useEffect(() => { const now = `${light}|${body}|${size}`; if (look.current && look.current !== now) { setClip(null); setClips({}); } look.current = now; }, [light, full, body, size]);
  useEffect(() => { const selected = clips[view] ?? clip; if (!selected) { setClipUrl(null); return; } const url = URL.createObjectURL(selected); setClipUrl(url); return () => URL.revokeObjectURL(url); }, [clip, clips, view]);
  useEffect(() => {
    if (!ready || full) return;
    const target = closed ? 1 : 0, from = visor.current;
    if (from === target) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { visor.current = target; paint.current(); return; }
    // Linear in time: the drawing eases each stage itself, so the plates, flash and scan rings each get a smooth start and stop.
    let frame = 0; const began = performance.now(), length = (target ? 1700 : 1300) * Math.abs(target - from);
    const step = (now: number) => {
      const t = Math.min(1, (now - began) / length);
      visor.current = from + (target - from) * t; paint.current();
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [closed, ready, full]);
  // The pilot is alive in both looks: the suit's veins swell slowly, and the full-suit pilot breathes and shifts. A live camera clip paints its own frames instead.
  useEffect(() => {
    if (!ready || calm || clipUrl) return;
    let frame = 0, last = 0;
    const step = (now: number) => { frame = requestAnimationFrame(step); if (live.current || now - last < 33) return; last = now; paint.current(); };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [ready, full, calm, clipUrl, light, body, size, version]);
  useEffect(() => () => { photoGeneration.current++; live.current?.(); }, []);
  /** One loop of the pilot's idle movement, recorded from the drawing so the saved avatar moves wherever it is shown. */
  const movingLoop = (target: HTMLCanvasElement) => new Promise<Blob | null>(resolve => {
    if (!canRecord || calm) { resolve(null); return; }
    try {
      const parts: Blob[] = [], recorder = new MediaRecorder(target.captureStream(CLIP.fps), { mimeType: canRecord, videoBitsPerSecond: 2_500_000 });
      recorder.ondataavailable = event => { if (event.data.size) parts.push(event.data); };
      recorder.onstop = () => { const made = new Blob(parts, { type: canRecord.split(";")[0] }); resolve(validClip(made) ? made : null); };
      recorder.onerror = () => resolve(null);
      clock.current = performance.now(); recorder.start();
      window.setTimeout(() => { if (recorder.state === "recording") recorder.stop(); else resolve(null); }, FULL_SUIT.loop * 1000);
    } catch { resolve(null); }
  });
  const photo = async (file: File) => {
    const request = ++photoGeneration.current; setBusy(true); setFailed(false);
    try {
      const picture = await photoCanvas(file);
      // The cutter runs on this device. Where it cannot, the photo is still used under a soft oval.
      const cut = await loadCutter().then(run => run(picture)).catch(() => roughCutout(picture));
      if (request !== photoGeneration.current) return;
      subject.current = cut; visor.current = 0; setClosed(false); setClip(null); setClips({}); setHas(true); setVersion(value => value + 1);
    } catch { if (request === photoGeneration.current) setFailed(true); }
    finally { if (request === photoGeneration.current) setBusy(false); }
  };
  /** Camera frames are cut and drawn into the suit as they arrive; after a short countdown the finished drawing is recorded. */
  const record = async () => {
    const target = canvas.current; if (!canRecord || !target || live.current) return;
    let stream: MediaStream | undefined, frame = 0, recorder: MediaRecorder | undefined, over = false, cancelled = false;
    const timers: number[] = [], recorders: MediaRecorder[] = [];
    const end = () => { over = true; cancelAnimationFrame(frame); timers.forEach(timer => window.clearTimeout(timer)); stream?.getTracks().forEach(track => track.stop()); recorders.forEach(item => { if (item.state === "recording") item.stop(); }); live.current = null; setStage("off"); };
    live.current = () => { cancelled = true; end(); };
    setFailed(false); setClip(null); setClips({}); setStage("starting");
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 960 } } });
      if (over) { stream.getTracks().forEach(track => track.stop()); return; }
      const video = document.createElement("video"); video.muted = true; video.playsInline = true; video.srcObject = stream; await video.play();
      const cut = await loadCutter().catch(() => null);
      if (over) return;
      const shrink = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight)), shot = document.createElement("canvas");
      shot.width = Math.round(video.videoWidth * shrink); shot.height = Math.round(video.videoHeight * shrink);
      const ctx = shot.getContext("2d"); if (!ctx || !shot.width) throw new Error("unreadable");
      let frames = 0, last = 0;
      const tick = (now: number) => {
        if (over) return; frame = requestAnimationFrame(tick);
        if (now - last < 1000 / CLIP.fps) return; last = now;
        // Mirrored, the way people see themselves in a selfie camera.
        ctx.setTransform(-1, 0, 0, 1, shot.width, 0); ctx.drawImage(video, 0, 0, shot.width, shot.height);
        // Hair is refreshed every third frame in either look, so the saved helmet-off clip always retains it.
        try { subject.current = cut ? cut(shot, subject.current, { hair: frames % 3 === 0 }) : roughCutout(shot); } catch { /* keep the last good frame */ }
        frames++; paint.current();
      };
      frame = requestAnimationFrame(tick); setHas(true);
      setCount(CLIP.countdown); setStage("count");
      for (let second = 1; second < CLIP.countdown; second++) timers.push(window.setTimeout(() => setCount(CLIP.countdown - second), second * 1000));
      timers.push(window.setTimeout(() => {
        try {
        const completed: Partial<Record<PilotView, Blob>> = {};
        for (const key of ["full", "open", "closed"] as const) {
          const parts: Blob[] = [], surface = variants.current[key];
          if (!surface) throw new Error("unreadable");
          recorder = new MediaRecorder(surface.captureStream(CLIP.fps), { mimeType: canRecord, videoBitsPerSecond: 1_800_000 });
          recorders.push(recorder);
          recorder.ondataavailable = event => { if (event.data.size) parts.push(event.data); };
          recorder.onerror = () => { cancelled = true; end(); setFailed(true); };
          recorder.onstop = () => {
            if (cancelled) return;
            const made = new Blob(parts, { type: canRecord.split(";")[0] });
            if (!validClip(made)) { setFailed(true); return; }
            completed[key] = made;
            if (Object.keys(completed).length === 3) { setClips(completed); setClip(completed[view]!); }
          };
          recorder.start();
        }
        setStage("recording");
        timers.push(window.setTimeout(end, CLIP.seconds * 1000));
        } catch { cancelled = true; end(); setFailed(true); }
      }, CLIP.countdown * 1000));
    } catch { cancelled = true; end(); setFailed(true); }
  };
  const save = async () => {
    const target = canvas.current; setSaving(true);
    try {
      if (!ready || !(has || (closed && !full)) || !target) throw new Error("unreadable");
      // Without a live clip, the full-suit pilot still gets a short moving loop of its own.
      const moving = clip ?? (full ? await movingLoop(target) : null);
      if (canvas.current !== target) return;
      paint.current(true);
      const badges = { full: fullPilotBadge(variants.current.full!), open: helmetBadge(variants.current.open!), closed: helmetBadge(variants.current.closed!) };
      const selected = helmetView(view, alwaysHelmet);
      if (!savePilotPortrait(owner, badges[selected])) throw new Error("unreadable");
      if (!await savePilotLooks(owner, { version: 1, view: selected, alwaysHelmet, clips: Object.keys(clips).length ? clips : moving ? { [view]: moving } : {}, badges })) throw new Error("unreadable");
      onSaved();
    } catch { setFailed(true); }
    finally { setSaving(false); }
  };
  const working = stage !== "off" || saving, shape = full ? { aspectRatio: `${FULL_SUIT.width} / ${FULL_SUIT.height}` } : undefined, frameClass = `w-full rounded-xl border border-primary/30 ${full ? "" : "aspect-square"}`;
  return <section data-testid="cyber-pilot-builder" translate="no" className="notranslate w-full rounded-xl border border-primary/40 bg-background/70 p-3">
    <h3 className="text-sm font-bold tracking-widest text-primary">CYBER PILOT SUIT</h3>
    <div role="group" aria-label="CYBER PILOT SUIT" className="mt-3 grid grid-cols-2 gap-2">
      {([[false, "HELMET ON"], [true, "HELMET OFF · FULL SUIT"]] as const).map(([value, label]) => <button key={label} type="button" disabled={working || (value && alwaysHelmet)} data-testid={value ? "suit-full" : "suit-helmet"} aria-pressed={full === value}
        className={`${action} ${full === value ? chosen : unchosen}`} onClick={() => { if (full !== value) { setFull(value); setClosed(false); visor.current = 0; } }}>{text(label)}</button>)}
    </div>
    {full && <div role="group" aria-label="CYBER PILOT SUIT" className="mt-2 grid grid-cols-2 gap-2">
      {SUIT_BODIES.map(value => <button key={value} type="button" disabled={working} data-testid={`suit-body-${value}`} aria-pressed={body === value} className={`${action} ${body === value ? chosen : unchosen}`} onClick={() => { setBody(value); saveSuitBody(value); }}>{text(BODY_LABEL[value])}</button>)}
    </div>}
    <div className={`relative mx-auto my-3 ${full ? "max-w-72" : "max-w-80"}`}>
      <canvas ref={canvas} width={512} height={512} role="img" aria-label="Cyber Pilot Suit preview" data-testid="pilot-suit-canvas" data-ready={ready} data-photo={version} data-glow={light} data-style={full ? "full" : "helmet"} data-body={full ? body : undefined} data-helmet={closed ? "closed" : "open"} className={`${frameClass} ${clipUrl ? "invisible" : ""}`} style={shape} />
      {clipUrl && <video key={view} data-testid="pilot-clip-preview" src={clipUrl} autoPlay loop muted playsInline aria-label={text("RECORD A LIVE CLIP")} className={`absolute inset-0 h-full ${frameClass} object-cover motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300`} />}
      {stage === "count" && <p role="status" data-testid="clip-count" className="absolute inset-x-0 bottom-3 text-center font-display text-5xl font-bold text-foreground [text-shadow:0_0_16px_hsl(var(--primary))]">{count}</p>}
      {stage === "recording" && <p role="status" data-testid="clip-recording" className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-background/80 px-3 py-1 text-[11px] font-bold tracking-widest text-foreground"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-destructive" />{text("RECORDING")}</p>}
    </div>
    {full && <p className="mb-3 text-xs leading-relaxed text-foreground/70">{text(TIP)}</p>}
    <button type="button" className={`${action} w-full`} disabled={busy || working} onClick={() => setCamera(true)}>{busy ? "…" : text("ADD YOUR FACE PHOTO")}</button>
    {canRecord && <>
      {stage !== "off" ? <button type="button" data-testid="clip-cancel" className={`${action} mt-2 w-full`} onClick={() => live.current?.()}>{GALAXY_COPY.cancel}</button>
        : <button type="button" data-testid="clip-record" className={`${action} mt-2 w-full`} disabled={busy || !ready || saving} onClick={() => void record()}>{text(clip ? "RECORD AGAIN" : "RECORD A LIVE CLIP")}</button>}
      {clip && !working && <button type="button" data-testid="clip-remove" className={`${action} mt-2 w-full border-foreground/30 bg-transparent`} onClick={() => { setClip(null); setClips({}); }}>{text("REMOVE CLIP")}</button>}
      <p className="mt-2 text-xs leading-relaxed text-foreground/70">{text(CLIP_TIP)}</p>
    </>}
    {!full && <button type="button" data-testid="helmet-toggle" aria-pressed={closed} disabled={working} className={`${action} mt-2 w-full`} onClick={() => setClosed(value => !value)}>{text(closed ? "OPEN HELMET" : "CLOSE HELMET")}</button>}
    <label className="mt-3 flex min-h-11 items-center gap-3 text-xs font-semibold"><input type="checkbox" data-testid="always-helmet" checked={alwaysHelmet} disabled={working} onChange={e => { setAlwaysHelmet(e.target.checked); if (e.target.checked) { setFull(false); setClosed(true); } }} />{text("Always wear my helmet")}</label>
    {has && !working && <label className="mt-3 block text-left text-xs font-semibold">{text("Face zoom")}<input aria-label={text("Face zoom")} type="range" min={HEAD_SIZE.min} max={HEAD_SIZE.max} step={0.01} value={size} onChange={e => setSize(Number(e.target.value))} className="block h-11 w-full accent-primary" /></label>}
    <div className="mt-3" data-testid="suit-neon">
      <p className="mb-2 text-left text-xs font-semibold">{text("SUIT NEON COLOR")}</p>
      {!working && <NeonSwatches value={light} label={text("SUIT NEON COLOR")} onPick={hex => setNeonPart("suit", hex)} />}
      <button type="button" data-testid="suit-match-jet" aria-pressed={!suitPick} disabled={working} className={`${action} mt-2 w-full ${suitPick ? unchosen : chosen}`} onClick={() => setNeonPart("suit", null)}>{text("MATCH MY SHIP’S NEON COLOR")}</button>
    </div>
    <p className="my-3 text-xs leading-relaxed text-foreground/70">{text(PRIVATE)}</p>
    {failed && <p role="alert" className="my-2 text-xs text-destructive">{GALAXY_COPY.pilotFailed}</p>}
    <button type="button" disabled={!(has || (closed && !full)) || !ready || busy || working} data-saving={saving || undefined} className={`${action} w-full`} onClick={() => void save()}>{saving ? "…" : text("SAVE CYBER PILOT")}</button>
    <SelfieCamera open={camera} onOpenChange={setCamera} onPhoto={file => void photo(file)} title={text("ADD YOUR FACE PHOTO")} description={text(PRIVATE)} />
  </section>;
}
