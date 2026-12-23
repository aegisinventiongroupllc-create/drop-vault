import catalog from "@/i18n/cyberPilot.json";
import { getAutoLang } from "@/lib/siteTranslate";
import { validClip, CLIP } from "@/lib/pilotClip";
import { validPortrait } from "@/lib/pilotPortrait";

export const PILOT_VIEWS = ["full", "open", "closed"] as const;
export type PilotView = typeof PILOT_VIEWS[number];
export type PilotLooks = { version: 1; view: PilotView; alwaysHelmet: boolean; clips: Partial<Record<PilotView, Blob>>; badges: Partial<Record<PilotView, string>> };
/** Helmet-only means no bare-head full-suit view; the owner can still lift their visor. */
export function helmetView(view: PilotView, alwaysHelmet: boolean): PilotView {
  return alwaysHelmet && view === "full" ? "closed" : view;
}
export function validPilotLooks(value: unknown): value is PilotLooks {
  if (!value || typeof value !== "object") return false;
  const v = value as PilotLooks;
  if (v.version !== 1 || !PILOT_VIEWS.includes(v.view) || typeof v.alwaysHelmet !== "boolean" || !v.clips || !v.badges) return false;
  return Object.entries(v.clips).every(([key, clip]) => PILOT_VIEWS.includes(key as PilotView) && validClip(clip))
    && Object.values(v.clips).reduce((sum, clip) => sum + clip.size, 0) <= CLIP.maxBytes * 3
    && Object.entries(v.badges).every(([key, badge]) => PILOT_VIEWS.includes(key as PilotView) && validPortrait(badge))
    && PILOT_VIEWS.some(key => !!v.clips[key] || !!v.badges[key]);
}

export function helmetText(key: string): string {
  const lang = getAutoLang() || localStorage.getItem("dtt_locale") || "en";
  return (catalog as Record<string, Record<string, string>>)[lang]?.[key] ?? key;
}
