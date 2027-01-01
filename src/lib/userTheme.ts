import { supabase } from "@/integrations/supabase/client";
import { createContext, useContext, useEffect, useState } from "react";
// Personal dashboard colors, saved on this device. Display-only.
export type ThemeKey = "primary" | "background" | "card" | "outline" | "foreground" | "globe" | "globeBorder" | "galaxy";
export type StarStyle = "living" | "deepfield" | "milkyway" | "cluster" | "diamond" | "blueMeteor" | "crescent" | "cosmicGold" | "violetWorld" | "celestialStorm" | "goldenMoon";
export const DEFAULT_STAR_STYLE: StarStyle = "cluster";
export type UserTheme = Partial<Record<ThemeKey, string>> & { globeNeon?: boolean; globeBorderNeon?: boolean; starStyle?: StarStyle; brbStyle?: StarStyle; brbTone?: string; dashboardSky?: boolean; dashboardStars?: boolean; dashboardStarTone?: string; welcomePopup?: boolean };

export const STAR_STYLES: { id: StarStyle; label: string }[] = [
  { id: "living", label: "Living stars" },
  { id: "deepfield", label: "Deep field" },
  { id: "milkyway", label: "Milky Way" },
  { id: "cluster", label: "Star cluster" },
  { id: "diamond", label: "Diamond Dust" },
  { id: "blueMeteor", label: "Blue meteor" },
  { id: "crescent", label: "Crescent stars" },
  { id: "cosmicGold", label: "Cosmic gold" },
  { id: "violetWorld", label: "Violet world" },
  { id: "celestialStorm", label: "Celestial storm" },
  { id: "goldenMoon", label: "Golden moon" },
];

const KEY = "dtt_user_theme";
const HEX = /^#[0-9a-f]{6}$/i;
let revision = 0;
let saving = 0;
let syncedUser: string | undefined;

export const THEME_PARTS: { key: ThemeKey; label: string; vars: string[] }[] = [
  { key: "primary", label: "Buttons & highlights", vars: ["--primary", "--accent", "--ring"] },
  { key: "background", label: "Background", vars: ["--background"] },
  { key: "card", label: "Boxes & cards", vars: ["--card", "--popover"] },
  { key: "outline", label: "Box outlines", vars: ["--dashboard-outline"] },
  { key: "foreground", label: "Text", vars: ["--foreground", "--card-foreground"] },
  { key: "globe", label: "Globe tone", vars: ["--globe-personal-tone"] },
  { key: "globeBorder", label: "Country outlines", vars: ["--globe-border-tone"] },
  { key: "galaxy", label: "Galaxy & star color", vars: ["--galaxy-tone"] },
];

export function hexToHsl(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

export function validateTheme(t: unknown): UserTheme {
  if (!t || typeof t !== "object") return {};
  const values = t as Record<string, unknown>;
  const out: UserTheme = {};
  for (const p of THEME_PARTS) {
    const value = values[p.key];
    if (typeof value === "string" && HEX.test(value)) out[p.key] = value;
  }
  if (typeof values.globeNeon === "boolean") out.globeNeon = values.globeNeon;
  if (typeof values.globeBorderNeon === "boolean") out.globeBorderNeon = values.globeBorderNeon;
  if (typeof values.starStyle === "string" && STAR_STYLES.some((s) => s.id === values.starStyle)) out.starStyle = values.starStyle as StarStyle;
  if (typeof values.brbStyle === "string" && STAR_STYLES.some((s) => s.id === values.brbStyle)) out.brbStyle = values.brbStyle as StarStyle;
  if (typeof values.brbTone === "string" && HEX.test(values.brbTone)) out.brbTone = values.brbTone;
  if (typeof values.dashboardSky === "boolean") out.dashboardSky = values.dashboardSky;
  if (typeof values.dashboardStars === "boolean") out.dashboardStars = values.dashboardStars;
  if (typeof values.dashboardStarTone === "string" && HEX.test(values.dashboardStarTone)) out.dashboardStarTone = values.dashboardStarTone;
  if (typeof values.welcomePopup === "boolean") out.welcomePopup = values.welcomePopup;
  return out;
}

/** The creator welcome-back popup shows unless its owner switched it off. */
export function welcomePopupEnabled(theme: UserTheme): boolean {
  return validateTheme(theme).welcomePopup !== false;
}

/** Text and highlight tones chosen too dark for a dark page are lifted on screen only; the saved color is unchanged. */
export function readableOnDark(hsl: string, backgroundHsl?: string): string {
  const lightness = (value?: string) => Number(value?.match(/(\d+)%$/)?.[1] ?? NaN);
  const background = lightness(backgroundHsl);
  if (background >= 40) return hsl;
  const own = lightness(hsl);
  return own < 55 ? hsl.replace(/\d+%$/, "60%") : hsl;
}

export function loadTheme(): UserTheme {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) || "{}");
    return validateTheme(t);
  } catch { return {}; }
}

/** Unsaved account defaults never replace explicitly saved colors. */
export function resolveDashboardTheme(theme: UserTheme): UserTheme {
  return { primary: "#ff0080", outline: "#ff0080", ...validateTheme(theme) };
}

export function applyTheme(theme: UserTheme = loadTheme()) {
  const root = document.documentElement;
  const appearance = resolveDashboardTheme(theme);
  root.toggleAttribute("data-dashboard-outline", true);
  for (const p of THEME_PARTS) {
    const v = appearance[p.key];
    const legible = p.key === "primary" || p.key === "foreground";
    const background = appearance.background && HEX.test(appearance.background) ? hexToHsl(appearance.background) : "0 0% 0%";
    for (const cssVar of p.vars) {
      if (v && HEX.test(v)) root.style.setProperty(cssVar, legible ? readableOnDark(hexToHsl(v), background) : hexToHsl(v));
      else root.style.removeProperty(cssVar);
    }
  }
}

// Unsaved example shown on screen while someone tries colors; never stored.
let previewing: UserTheme | null = null;

/** The theme currently on screen: an unsaved example if one is active, else the saved one. */
export function activeTheme(): UserTheme {
  return previewing ?? loadTheme();
}

export function saveTheme(theme: UserTheme) {
  revision += 1;
  previewing = null;
  const safe = validateTheme(theme);
  localStorage.setItem(KEY, JSON.stringify(safe));
  applyTheme(safe);
  window.dispatchEvent(new Event("dtt-theme"));
}

/** Live example only: applies on screen so the person can judge it, saves nothing. */
export function previewTheme(theme: UserTheme) {
  revision += 1;
  previewing = validateTheme(theme);
  applyTheme(previewing);
  window.dispatchEvent(new Event("dtt-theme"));
}

/** Ends an unsaved example and shows the saved look again. */
export function endPreview() {
  if (!previewing) return;
  revision += 1;
  previewing = null;
  applyTheme(loadTheme());
  window.dispatchEvent(new Event("dtt-theme"));
}

/** Reset clears colors only; sky pictures, stars on/off and sign-in choices stay. */
export function resetColors(theme: UserTheme): UserTheme {
  const next = { ...validateTheme(theme) };
  for (const p of THEME_PARTS) delete next[p.key];
  delete next.brbTone;
  delete next.dashboardStarTone;
  delete next.globeNeon;
  delete next.globeBorderNeon;
  return next;
}

/** Applies only what the person changed since they started onto the latest saved look, so a choice saved elsewhere meanwhile survives. */
export function mergeLook(latest: UserTheme, started: UserTheme, draft: UserTheme): UserTheme {
  const from = validateTheme(started) as Record<string, unknown>;
  const to = validateTheme(draft) as Record<string, unknown>;
  const next = { ...validateTheme(latest) } as Record<string, unknown>;
  for (const key of new Set([...Object.keys(from), ...Object.keys(to)])) {
    if (from[key] === to[key]) continue;
    if (to[key] === undefined) delete next[key];
    else next[key] = to[key];
  }
  return validateTheme(next);
}

/** A separate idle sky overrides the main galaxy only after an explicit selection. */
export function resolveIdleSky(theme: UserTheme): { style: StarStyle; tone?: string } {
  return {
    style: theme.brbStyle ?? theme.starStyle ?? DEFAULT_STAR_STYLE,
    tone: theme.brbStyle ? theme.brbTone : theme.brbTone ?? theme.galaxy,
  };
}

/** Idle billboards use dashboard colors, never a visitor's stale account theme. */
export function resolveIdleBillboardTheme(theme: UserTheme, signedIn: boolean): UserTheme {
  if (!signedIn) return {};
  const safe = validateTheme(theme);
  return { primary: safe.primary, card: safe.card, foreground: safe.foreground };
}

/** True once a member has saved any globe color of their own; visitors and untouched accounts keep the pink DTT globe. */
export function hasPersonalGlobe(theme: UserTheme): boolean {
  const safe = validateTheme(theme);
  return !!safe.globe || !!safe.globeBorder || safe.globeNeon === true || safe.globeBorderNeon === true;
}

/** True once a member has saved a globe color or a galaxy of their own; the default pink look never counts. */
export function hasPersonalLook(theme: UserTheme): boolean {
  const safe = validateTheme(theme);
  return hasPersonalGlobe(safe) || !!safe.galaxy || !!safe.starStyle;
}

/** The signed-in account that owns the saved look on this device, if any. */
export function themeOwner(): string | null {
  try { return localStorage.getItem(`${KEY}_owner`); } catch { return null; }
}

export type GlobeOverride = { tone?: string; borderTone?: string; whiteLights?: boolean };
export const GlobeOverrideContext = createContext<GlobeOverride | null>(null);

/** The DTT pink globe and galaxy every visitor and untouched account sees. Lives here so scenes can use it without importing a globe component. */
export const ENTRY_GLOBE: GlobeOverride = {
  tone: "#ff4da6",
  borderTone: "#d6337f",
  whiteLights: true,
};

export function usePersonalGlobe() {
  const override = useContext(GlobeOverrideContext);
  const [theme, setTheme] = useState(activeTheme);
  const [reduced, setReduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const update = () => setTheme(activeTheme());
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => setReduced(media.matches);
    window.addEventListener("dtt-theme", update);
    media.addEventListener("change", motion);
    return () => { window.removeEventListener("dtt-theme", update); media.removeEventListener("change", motion); };
  }, []);
  const idleSky = resolveIdleSky(theme);
  if (override) return { tone: override.tone ?? theme.globe, neon: false, borderTone: override.borderTone ?? theme.globeBorder, borderNeon: false, whiteLights: override.whiteLights === true, galaxyTone: theme.galaxy, starStyle: theme.starStyle ?? DEFAULT_STAR_STYLE, brbStyle: idleSky.style, brbTone: idleSky.tone, dashboardSky: theme.dashboardSky === true, reduced };
  return { tone: theme.globe, neon: theme.globeNeon === true, borderTone: theme.globeBorder, borderNeon: theme.globeBorderNeon === true, whiteLights: false, galaxyTone: theme.galaxy, starStyle: theme.starStyle ?? DEFAULT_STAR_STYLE, brbStyle: idleSky.style, brbTone: idleSky.tone, dashboardSky: theme.dashboardSky === true, reduced };
}

// ---- Account sync: colors follow the person to every device ----

// Account writes run one after another in the order they were asked for, so an older look never lands on top of a newer one.
let writes: Promise<unknown> = Promise.resolve();

async function writeTheme(theme: UserTheme) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;
    localStorage.setItem(`${KEY}_owner`, user.id);
    const safe = validateTheme(theme);
    const pendingKey = `${KEY}_pending_${user.id}`;
    localStorage.setItem(pendingKey, JSON.stringify(safe));
    const { error } = await supabase.from("profiles").update({ ui_theme: safe as never }).eq("user_id", user.id);
    if (!error) localStorage.removeItem(pendingKey);
    return !error;
  } catch {
    return false;
  }
}

export function saveThemeToAccount(theme: UserTheme): Promise<boolean> {
  saving += 1;
  const run = writes.then(() => writeTheme(theme));
  writes = run;
  return run.finally(() => { saving -= 1; });
}

export function startThemeSync() {
  const pull = async (uid: string | undefined) => {
    if (!uid || saving || syncedUser === uid) return;
    syncedUser = uid;
    const pending = localStorage.getItem(`${KEY}_pending_${uid}`);
    if (pending) {
      try { saveTheme(validateTheme(JSON.parse(pending))); } catch {}
      return;
    }
    if (localStorage.getItem(`${KEY}_owner`) !== uid) { localStorage.removeItem(KEY); applyTheme({}); window.dispatchEvent(new Event("dtt-theme")); }
    const before = revision;
    const { data } = await supabase.from("profiles").select("ui_theme").eq("user_id", uid).maybeSingle();
    const t = (data as { ui_theme?: UserTheme } | null)?.ui_theme;
    if (before !== revision || saving) return;
    localStorage.setItem(`${KEY}_owner`, uid);
    if (t && typeof t === "object") {
      localStorage.setItem(KEY, JSON.stringify(validateTheme(t)));
      applyTheme(loadTheme());
      window.dispatchEvent(new Event("dtt-theme"));
    }
  };
  supabase.auth.onAuthStateChange((evt, session) => {
    if (evt === "SIGNED_IN" || evt === "INITIAL_SESSION") void pull(session?.user?.id);
    if (evt === "INITIAL_SESSION" && !session) { localStorage.removeItem(KEY); applyTheme({}); window.dispatchEvent(new Event("dtt-theme")); }
    if (evt === "SIGNED_OUT") { localStorage.removeItem(`${KEY}_owner`); syncedUser = undefined; localStorage.removeItem(KEY); applyTheme({}); window.dispatchEvent(new Event("dtt-theme")); }
  });
}
