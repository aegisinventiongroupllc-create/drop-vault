import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import HexColorWheel from "@/components/HexColorWheel";
import MiniGlobe from "@/components/MiniGlobe";
import { Button } from "@/components/ui/button";
import { getFogIntensity, setFogIntensity } from "@/lib/vipFog";
import { setVipGlow, useVipGlow } from "@/components/VipBackdrop";
import { DEFAULT_STAR_STYLE, STAR_STYLES, THEME_PARTS, endPreview, loadTheme, mergeLook, previewTheme, resetColors, resolveIdleSky, saveTheme, saveThemeToAccount, type StarStyle, type ThemeKey, type UserTheme } from "@/lib/userTheme";
import GalaxyReel from "@/components/GalaxyReel";
import TwinklingStars from "@/components/TwinklingStars";
import { SKY_BACKDROPS } from "@/lib/skyBackdrops";
import { toast } from "@/hooks/use-toast";
import FoldBox from "@/components/FoldBox";
import LockScreenWallpaper from "@/components/LockScreenWallpaper";

const SWATCHES = ["#ff0080", "#3b82f6", "#c0c0c0", "#fbbf24", "#22c55e", "#a855f7", "#ef4444", "#14b8a6", "#000000", "#0f0f0f", "#1e293b", "#ffffff"];

export type DashboardColorPickerHandle = { saveLook: () => Promise<boolean>; undo: () => void; reset: () => void };
/** A color owned by the page around the picker (the DTT logo letters) that shares the one wheel. */
export type ExtraColorPart = { id: string; label: string; color: string; onChange: (hex: string) => void };
type Props = { extraParts?: ExtraColorPart[]; embedded?: boolean; onLookState?: (state: { open: boolean; dirty: boolean }) => void };
type LookPart = { id: string; label: string; fallback: string };

const LOOK_PARTS: LookPart[] = [
  ...THEME_PARTS.map((p) => ({ id: p.key as string, label: p.label, fallback: p.key === "galaxy" ? "#ffffff" : "#ff0080" })),
  { id: "brbTone", label: "Be Right Back sky", fallback: "#ffffff" },
  { id: "dashboardStarTone", label: "Twinkling stars", fallback: "#ff0080" },
];

/**
 * Every look choice in one place: one wheel, one sky list, one preview and one Save.
 * Changes are a live example until saved; saving keeps the panel open.
 */
const DashboardColorPicker = forwardRef<DashboardColorPickerHandle, Props>(({ extraParts = [], embedded = false, onLookState }, ref) => {
  const [theme, setTheme] = useState<UserTheme>(loadTheme);
  const [open, setOpen] = useState(false);
  const [part, setPart] = useState("primary");
  const [skyFor, setSkyFor] = useState<"galaxy" | "brb">("galaxy");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNote, setSavedNote] = useState(false);
  const vip = useVipGlow();
  const [fog, setFog] = useState(getFogIntensity);
  // Where the person started, so saving writes only what they changed.
  const started = useRef<UserTheme | null>(null);
  const draft = useRef(theme);
  draft.current = theme;
  const dirtyNow = useRef(false);

  useEffect(() => {
    const h = () => { if (!dirtyNow.current) setTheme(loadTheme()); };
    window.addEventListener("dtt-theme", h);
    return () => window.removeEventListener("dtt-theme", h);
  }, []);
  // Leaving the page drops an unsaved example.
  useEffect(() => () => { if (dirtyNow.current) endPreview(); }, []);

  const edit = (next: UserTheme) => {
    if (!started.current) started.current = loadTheme();
    dirtyNow.current = true;
    setDirty(true);
    setSavedNote(false);
    setTheme(next);
    previewTheme(next);
  };
  const saveLook = async () => {
    if (!dirtyNow.current) return false;
    setSaving(true);
    const next = mergeLook(loadTheme(), started.current ?? {}, draft.current);
    started.current = null;
    dirtyNow.current = false;
    setDirty(false);
    setTheme(next);
    saveTheme(next);
    const synced = await saveThemeToAccount(next);
    setSaving(false);
    setSavedNote(true);
    toast({ title: synced ? "Your look is saved" : "Look saved on this device", description: synced ? undefined : "Account sync is unavailable. Your choices are kept on this device." });
    return true;
  };
  const undo = () => {
    started.current = null;
    dirtyNow.current = false;
    setDirty(false);
    endPreview();
    setTheme(loadTheme());
  };
  const reset = () => edit(resetColors(draft.current));
  useImperativeHandle(ref, () => ({ saveLook, undo, reset }));
  const report = useRef(onLookState);
  report.current = onLookState;
  useEffect(() => { report.current?.({ open, dirty }); }, [open, dirty]);
  // The preview pins just under the page's own top bar, so it stays in view while choosing.
  const [pinTop, setPinTop] = useState(0);
  useEffect(() => {
    if (!open) return;
    const measure = () => {
      const bar = document.querySelector<HTMLElement>("[data-creator-section-bar], [data-page-bar]");
      setPinTop(bar ? bar.offsetHeight + (parseFloat(getComputedStyle(bar).top) || 0) : 0);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [open]);

  const extra = extraParts.find((p) => p.id === part);
  const own = LOOK_PARTS.find((p) => p.id === part) ?? LOOK_PARTS[0];
  const label = extra?.label ?? own.label;
  const colorOf = (p: LookPart) => (theme as Record<string, unknown>)[p.id] as string | undefined ?? p.fallback;
  const color = extra?.color ?? colorOf(own);
  const setColor = (hex: string) => {
    if (extra) return extra.onChange(hex);
    if (own.id === "dashboardStarTone") return edit({ ...theme, dashboardStarTone: hex, dashboardStars: true });
    if (own.id === "brbTone") return edit({ ...theme, brbTone: hex });
    edit({ ...theme, [own.id as ThemeKey]: hex });
  };
  const pickSky = (id: StarStyle) => edit(skyFor === "galaxy" ? { ...theme, starStyle: id } : { ...theme, brbStyle: id });
  const sameAsGalaxy = () => { const next = { ...theme }; delete next.brbStyle; delete next.brbTone; edit(next); };
  const idle = resolveIdleSky(theme);
  const show = !extra && own.id === "dashboardStarTone" ? "stars" : (!extra && own.id === "brbTone") || skyFor === "brb" ? "brb" : "galaxy";
  const partButton = (id: string, text: string, fill: string) => (
    <button key={id} type="button" aria-pressed={part === id} aria-label={`Open color wheel for ${text}`}
      onClick={(e) => { setPart(id); e.currentTarget.scrollIntoView?.({ inline: "center", block: "nearest", behavior: "smooth" }); }}
      className={`flex min-h-11 shrink-0 snap-start items-center gap-2 whitespace-nowrap rounded-full border-2 px-3 text-[11px] font-bold text-foreground ${part === id ? "border-primary bg-primary/15" : "border-border"}`}>
      <svg viewBox="0 0 10 10" className="h-5 w-5 shrink-0 rounded-full border border-border"><circle cx="5" cy="5" r="5" fill={fill} /></svg>
      <span>{text}</span>
    </button>
  );
  const toggle = (text: string, checked: boolean, onChange: (on: boolean) => void, disabled = false) => (
    <label className="dtt-panel flex items-center justify-between gap-3 p-3 text-xs font-bold text-foreground">
      <span>{text}</span>
      <input type="checkbox" aria-label={text} checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 shrink-0 accent-primary" />
    </label>
  );
  const status = dirty ? (embedded ? "Unsaved changes — tap Save at the bottom." : "Unsaved changes") : savedNote ? "Saved" : "";

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card/50 p-3 text-left sm:p-4" aria-label="Dashboard appearance">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Your colors & look</p>
        <Button variant="ghost" size="sm" type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="shrink-0 text-[10px] font-bold tracking-widest text-primary">
          {open ? "HIDE COLORS" : "SHOW COLORS"}
        </Button>
      </div>
      <LockScreenWallpaper />
      {open && (
        <>
          {/* Pinned while choosing, so every change shows without scrolling back up. */}
          <div className="sticky z-20 -mx-3 bg-background px-3 py-2 sm:-mx-4 sm:px-4" style={{ top: pinTop }}>
            <div data-testid="look-preview" className="relative h-32 w-full overflow-hidden rounded-md border border-border bg-background">
              {show === "stars" ? <TwinklingStars color={theme.dashboardStarTone ?? "#ff0080"} />
                : show === "brb" ? <GalaxyReel styleOverride={idle.style} toneOverride={idle.tone ?? ""} />
                : <><GalaxyReel /><div className="absolute inset-y-0 left-0 flex w-1/2 items-center justify-center"><MiniGlobe size={84} lights speed={0.25} backdrop={false} /></div></>}
              <span className="absolute left-2 top-2 rounded bg-background/70 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-widest text-foreground">
                {show === "stars" ? "Twinkling stars" : show === "brb" ? "Be Right Back sky" : "Your galaxy"}{dirty ? " — not saved yet" : ""}
              </span>
              {/* A small sample of the page, so button, box, outline, text and logo colors show too. */}
              <div data-testid="look-sample" aria-hidden className="absolute bottom-2 right-2 top-8 flex w-[46%] flex-col justify-center rounded-md bg-background p-1.5">
                <div className="rounded border bg-card p-1.5" style={{ borderColor: "hsl(var(--dashboard-outline))", boxShadow: "var(--dashboard-outline-rest)" }}>
                  <p className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-foreground">
                    <span>Your text</span>
                    {extraParts.length > 0 && <span className="font-display text-xs">{extraParts.map((p) => <span key={p.id} style={{ color: p.color }}>{p.label.slice(-1)}</span>)}</span>}
                  </p>
                  <span className="mt-1 inline-block rounded bg-primary px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-primary-foreground">Button</span>
                </div>
              </div>
            </div>
          </div>

          <div className="dtt-panel space-y-3 p-3" data-testid="one-color-wheel">
            <p className="text-[11px] font-black uppercase tracking-widest text-foreground">1 · Pick what to color <span className="font-bold normal-case tracking-normal text-muted-foreground">— swipe for more</span></p>
            <div className="-mx-3 flex snap-x gap-1.5 overflow-x-auto px-3 pb-1" role="group" aria-label="Parts you can color">
              {LOOK_PARTS.map((p) => partButton(p.id, p.label, colorOf(p)))}
              {extraParts.map((p) => partButton(p.id, p.label, p.color))}
            </div>
            <p className="text-[11px] font-black uppercase tracking-widest text-foreground">2 · Pick the color for {label}</p>
            <div className="flex flex-wrap justify-center gap-2.5 p-1">
              {SWATCHES.map((hex) => {
                const on = color === hex;
                return (
                  <button key={hex} type="button" aria-label={`Use ${hex}`} aria-pressed={on} onClick={() => setColor(hex)}
                    className={`h-8 w-8 rounded-full p-0.5 transition-transform duration-200 hover:scale-110 active:scale-95 ${on ? "scale-110 ring-2 ring-foreground ring-offset-2 ring-offset-background" : "ring-1 ring-border/60"}`}>
                    <svg viewBox="0 0 20 20" className="h-full w-full">
                      <defs>
                        <radialGradient id={`g-${hex.slice(1)}`} cx="35%" cy="30%" r="75%">
                          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
                          <stop offset="35%" stopColor={hex} stopOpacity="1" />
                          <stop offset="100%" stopColor={hex} stopOpacity="0.75" />
                        </radialGradient>
                      </defs>
                      <circle cx="10" cy="10" r="10" fill={`url(#g-${hex.slice(1)})`} />
                    </svg>
                  </button>
                );
              })}
            </div>
            <HexColorWheel color={color} label={`Color wheel for ${label}`} onChange={setColor} />
            {!extra && own.id === "brbTone" && theme.brbTone && (
              <Button variant="ghost" type="button" className="w-full text-xs" onClick={() => { const next = { ...theme }; delete next.brbTone; edit(next); }}>Original sky colors</Button>
            )}

            <p className="text-[11px] font-black uppercase tracking-widest text-foreground">3 · Pick your sky</p>
            <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Which sky to change">
              {([["galaxy", "My galaxy"], ["brb", "Be Right Back screen"]] as const).map(([id, text]) => (
                <button key={id} type="button" aria-pressed={skyFor === id} onClick={() => setSkyFor(id)}
                  className={`min-h-11 rounded-md border-2 px-2 text-[11px] font-black uppercase tracking-widest text-foreground ${skyFor === id ? "border-primary bg-primary/15" : "border-border"}`}>{text}</button>
              ))}
            </div>
            {skyFor === "brb" && (
              <button type="button" aria-pressed={!theme.brbStyle} onClick={sameAsGalaxy}
                className={`min-h-11 w-full rounded-md border-2 px-2 text-[11px] font-bold text-foreground ${!theme.brbStyle ? "border-primary bg-primary/15" : "border-border"}`}>Same as my galaxy</button>
            )}
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Sky pictures">
              {STAR_STYLES.map((s) => {
                const active = skyFor === "galaxy" ? (theme.starStyle ?? DEFAULT_STAR_STYLE) === s.id : theme.brbStyle === s.id;
                return (
                  <button key={s.id} type="button" aria-pressed={active} aria-label={`${s.label} sky`} onClick={() => pickSky(s.id)}
                    className={`overflow-hidden rounded-md border-2 text-left ${active ? "border-primary" : "border-border"}`}>
                    {s.id === "living" ? (
                      <div className="flex h-10 w-full items-center justify-center bg-background text-[10px] font-bold tracking-widest text-muted-foreground">✦ ✧ ✦</div>
                    ) : (
                      <img src={SKY_BACKDROPS[s.id]} alt="" className="h-10 w-full object-cover" loading="lazy" />
                    )}
                    <span className="block px-1.5 py-1 text-[9px] font-black uppercase leading-tight tracking-wide text-foreground">{s.label}</span>
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={() => window.dispatchEvent(new Event("dtt-brb-preview"))} className="min-h-11 w-full rounded-md border-2 border-border px-2 text-[11px] font-black uppercase tracking-widest text-primary">Preview Be Right Back screen</button>
          </div>

          <FoldBox title="More options" defaultOpen={false}>
            <div className="space-y-3">
              {toggle("Twinkling stars behind my dashboard", theme.dashboardStars === true, (on) => edit({ ...theme, dashboardStars: on }))}
              {toggle("Use my Be Right Back sky behind my dashboard", theme.dashboardSky === true, (on) => edit({ ...theme, dashboardSky: on }))}
              {toggle("Multicolor neon globe sparkles", theme.globeNeon === true, (on) => edit({ ...theme, globeNeon: on }))}
              {toggle("Multicolor country outlines", theme.globeBorderNeon === true, (on) => edit({ ...theme, globeBorderNeon: on }))}
              {toggle("VIP room glow — neon lights and fog in your highlight color", vip, setVipGlow)}
              <label className="dtt-panel block space-y-2 p-3 text-xs font-bold text-foreground">
                <span className="flex justify-between"><span>Fog intensity</span><span>{fog}%</span></span>
                <input type="range" aria-label="Fog intensity" min={0} max={100} step={1} value={fog} disabled={!vip}
                  onChange={(e) => { const value = Number(e.target.value); setFog(value); setFogIntensity(value); }}
                  className="w-full accent-primary disabled:opacity-40" />
                <span className="flex justify-between text-muted-foreground"><span>Clear</span><span>Heavy fog</span></span>
              </label>
            </div>
          </FoldBox>

          {embedded ? (
            <p role="status" className={`min-h-4 text-center text-[11px] font-bold uppercase tracking-widest ${dirty ? "text-primary" : "text-muted-foreground"}`}>{status}</p>
          ) : (
            // Always within reach: Save, Undo and Reset ride along at the bottom of the screen.
            <div className="sticky bottom-0 z-20 -mx-3 space-y-2 border-t border-primary/30 bg-background/95 px-3 pb-3 pt-2 backdrop-blur sm:-mx-4 sm:px-4">
              <p role="status" className={`min-h-4 text-center text-[11px] font-bold uppercase tracking-widest ${dirty ? "text-primary" : "text-muted-foreground"}`}>{status}</p>
              <div className="flex gap-2">
                <Button variant="outline" type="button" disabled={!dirty} onClick={undo} aria-label="UNDO CHANGES" className="h-11 px-3 text-[11px] font-bold tracking-widest text-muted-foreground">UNDO</Button>
                <Button variant="outline" type="button" onClick={reset} aria-label="RESET TO DTT COLORS" className="h-11 px-3 text-[11px] font-bold tracking-widest text-muted-foreground">RESET</Button>
                <Button type="button" disabled={!dirty || saving} onClick={() => void saveLook()} className="h-11 flex-1 text-xs font-black uppercase">{saving ? "Saving…" : "Save my look"}</Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
});

export default DashboardColorPicker;
