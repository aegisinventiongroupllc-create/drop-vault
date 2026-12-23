import { useEffect, useRef, useState } from "react";
import HexColorWheel from "@/components/HexColorWheel";
import SelfieCamera from "@/components/SelfieCamera";
import { normalizeSelfie } from "@/lib/normalizeSelfie";
import { savePilotPortrait, shrinkPortrait } from "@/lib/pilotPortrait";
import { DEFAULT_FACE, DEFAULT_HEAD, FULL_SUIT, drawCyberPilot, drawFullPilot, fullPilotBadge, loadFullSuitImage, loadPilotImage, loadSuitImage, tintedSuit, type FacePlacement } from "@/lib/cyberPilot";
import { neonOf } from "@/lib/shipBuild";
import { getAutoLang } from "@/lib/siteTranslate";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import catalog from "@/i18n/cyberPilot.json";

const action = "relative min-h-11 rounded-lg border border-primary/60 bg-primary/15 px-3 py-2 text-xs font-bold tracking-wider text-foreground";
const PRIVATE = "Your photo stays here. Only the finished badge is saved on this device, not on your public profile. This does not verify identity.";
const TIP = "Your hair shows around your head. A plain wall behind you gives the cleanest look.";
function text(key: string): string {
  const language = getAutoLang() || localStorage.getItem("dtt_locale") || "en";
  return (catalog as Record<string, Record<string, string>>)[language]?.[key] ?? key;
}
export default function CyberPilotSuit({ owner, glow, onSaved }: { owner: string; glow: string; onSaved: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), generation = useRef(0), photoGeneration = useRef(0);
  const [face, setFace] = useState<string | null>(null), [placement, setPlacement] = useState<FacePlacement>(DEFAULT_FACE);
  const [sync, setSync] = useState(false), [color, setColor] = useState(glow);
  const [camera, setCamera] = useState(false), [ready, setReady] = useState(false), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  const [closed, setClosed] = useState(false);
  /** Helmet on: close-up with the visor. Helmet off: the whole suit holding the helmet, so hair shows. */
  const [full, setFull] = useState(false);
  const start = full ? DEFAULT_HEAD : DEFAULT_FACE;
  // 0 = helmet open with the face showing, 1 = visor shut. Kept outside state so the slide can run every frame.
  const visor = useRef(0), paint = useRef<() => void>(() => {});
  const light = sync ? glow : neonOf(color);
  useEffect(() => {
    const request = ++generation.current; setReady(false);
    void Promise.all([full ? loadFullSuitImage() : loadSuitImage(), face ? loadPilotImage(face) : Promise.resolve(null)]).then(([suit, photo]) => {
      if (request !== generation.current || !canvas.current) return;
      const helmet = full ? tintedSuit(suit, light, FULL_SUIT.width, FULL_SUIT.suitHeight) : tintedSuit(suit, light);
      paint.current = () => { if (!canvas.current) return; if (full) drawFullPilot(canvas.current, helmet, photo, light, placement); else drawCyberPilot(canvas.current, helmet, photo, light, placement, visor.current); };
      paint.current(); setReady(true);
    }).catch(() => { if (request === generation.current) setFailed(true); });
    return () => { generation.current++; };
  }, [face, light, placement, full]);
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
  useEffect(() => () => { photoGeneration.current++; }, []);
  const photo = async (file: File) => {
    const request = ++photoGeneration.current; setBusy(true); setFailed(false);
    try {
      if (!file.type.startsWith("image/") || file.size > 15 * 1024 * 1024) throw new Error("unreadable");
      const normalized = await normalizeSelfie(file);
      const url = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(normalized); });
      const small = await shrinkPortrait(url, 640);
      if (request === photoGeneration.current) { visor.current = 1; setClosed(false); setFace(small); setPlacement(start); }
    } catch { if (request === photoGeneration.current) setFailed(true); }
    finally { if (request === photoGeneration.current) setBusy(false); }
  };
  const save = () => {
    try { if (!ready || !(face || (closed && !full)) || !canvas.current || !savePilotPortrait(owner, full ? fullPilotBadge(canvas.current) : canvas.current.toDataURL("image/jpeg", 0.88))) throw new Error("unreadable"); onSaved(); }
    catch { setFailed(true); }
  };
  return <section data-testid="cyber-pilot-builder" translate="no" className="notranslate w-full rounded-xl border border-primary/40 bg-background/70 p-3">
    <h3 className="text-sm font-bold tracking-widest text-primary">CYBER PILOT SUIT</h3>
    <div role="group" aria-label="CYBER PILOT SUIT" className="mt-3 grid grid-cols-2 gap-2">
      {([[false, "HELMET ON"], [true, "HELMET OFF · FULL SUIT"]] as const).map(([value, label]) => <button key={label} type="button" data-testid={value ? "suit-full" : "suit-helmet"} aria-pressed={full === value}
        className={`${action} ${full === value ? "border-primary bg-primary/30 shadow-[0_0_12px_hsl(var(--primary)/.6)]" : "border-foreground/30 bg-transparent"}`} onClick={() => { if (full !== value) { setFull(value); setClosed(false); visor.current = 0; setPlacement(value ? DEFAULT_HEAD : DEFAULT_FACE); } }}>{text(label)}</button>)}
    </div>
    <canvas ref={canvas} width={512} height={512} role="img" aria-label="Cyber Pilot Suit preview" data-ready={ready} data-glow={light} data-style={full ? "full" : "helmet"} data-helmet={closed ? "closed" : "open"} className={`mx-auto my-3 w-full rounded-xl border border-primary/30 ${full ? "max-w-72" : "aspect-square max-w-80"}`} style={full ? { aspectRatio: `${FULL_SUIT.width} / ${FULL_SUIT.height}` } : undefined} />
    {full && <p className="mb-3 text-xs leading-relaxed text-foreground/70">{text(TIP)}</p>}
    <button type="button" className={`${action} w-full`} disabled={busy} onClick={() => setCamera(true)}>{busy ? "…" : text("ADD YOUR FACE PHOTO")}</button>
    {!full && <button type="button" data-testid="helmet-toggle" aria-pressed={closed} className={`${action} mt-2 w-full`} onClick={() => setClosed(value => !value)}>{text(closed ? "OPEN HELMET" : "CLOSE HELMET")}</button>}
    {face && <div className="mt-3 grid gap-2 text-left">
      {([["zoom", "Face zoom", 1, 3], ["x", "Face left or right", -1, 1], ["y", "Face up or down", -1, 1]] as const).map(([key, label, min, max]) => <label key={key} className="text-xs font-semibold">{text(label)}<input aria-label={text(label)} type="range" min={min} max={max} step={0.01} value={placement[key]} onChange={e => setPlacement(p => ({ ...p, [key]: Number(e.target.value) }))} className="block h-11 w-full accent-primary" /></label>)}
      <button type="button" className={action} onClick={() => setPlacement(start)}>{text("RESET FACE POSITION")}</button>
    </div>}
    <label className="mt-3 flex min-h-11 items-center gap-3 text-left text-xs font-semibold"><input type="checkbox" checked={sync} onChange={e => setSync(e.target.checked)} className="h-5 w-5 accent-primary" />{text("MATCH MY SHIP’S NEON COLOR")}</label>
    {!sync && <div className="mt-2"><HexColorWheel color={color} onChange={setColor} slider={false} label={text("SUIT NEON COLOR")} /><label className="mt-2 flex min-h-11 items-center justify-center gap-3 text-xs font-semibold">{text("SUIT NEON COLOR")}<input aria-label="Suit neon color value" type="color" value={color} onChange={e => setColor(e.target.value)} className="h-11 w-14 bg-transparent" /></label></div>}
    <p className="my-3 text-xs leading-relaxed text-foreground/70">{text(PRIVATE)}</p>
    {failed && <p role="alert" className="my-2 text-xs text-destructive">{GALAXY_COPY.pilotFailed}</p>}
    <button type="button" disabled={!(face || (closed && !full)) || !ready || busy} className={`${action} w-full disabled:opacity-40`} onClick={save}>{text("SAVE CYBER PILOT")}</button>
    <SelfieCamera open={camera} onOpenChange={setCamera} onPhoto={file => void photo(file)} title={text("ADD YOUR FACE PHOTO")} description={text(PRIVATE)} />
  </section>;
}