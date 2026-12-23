/**
 * The pilot's short live clip (a few seconds of their face in the Cyber Pilot Suit), recorded and kept on this device only.
 * Like the badge it is kept apart per account, never sent to the lobby or any backend, and only the finished clip is stored.
 */
import { savePilotPortrait } from "@/lib/pilotPortrait";
import { helmetView, validPilotLooks, type PilotLooks, type PilotView } from "@/lib/pilotHelmet";
export const CLIP = { seconds: 4, countdown: 3, maxBytes: 4_000_000, fps: 20 } as const;
const TYPES = ["video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"] as const;
export const validClip = (value: unknown): value is Blob => typeof Blob !== "undefined" && value instanceof Blob && value.size > 0 && value.size <= CLIP.maxBytes && /^video\/(?:mp4|webm)\b/.test(value.type);
/** The recording format this browser can make from a drawing, or null where live clips are not possible. */
export function clipFormat(): string | null {
  if (typeof MediaRecorder === "undefined" || typeof HTMLCanvasElement === "undefined" || !("captureStream" in HTMLCanvasElement.prototype) || !navigator.mediaDevices?.getUserMedia) return null;
  return TYPES.find(type => MediaRecorder.isTypeSupported(type)) ?? null;
}

const DB = "dtt-galaxy-pilot", STORE = "clips";
function store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => { request.result.createObjectStore(STORE); };
    request.onsuccess = () => resolve(request.result.transaction(STORE, mode).objectStore(STORE));
    request.onerror = () => reject(request.error);
  });
}
const done = <T,>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });

let shown: string | null = null;
let looks: PilotLooks | null = null, activeOwner = "", opening = 0;
let lookUrls: Partial<Record<PilotView, string>> = {};
const listeners = new Set<() => void>();
const show = (clip: Blob | null) => { if (shown) URL.revokeObjectURL(shown); shown = clip ? URL.createObjectURL(clip) : null; listeners.forEach(listener => listener()); };
export const subscribeClip = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
/** A playable address for the clip on screen right now: this account's own, or none. */
export const shownClip = () => shown;
export const shownPilotLooks = () => looks;
export const pilotLookUrl = (view: PilotView) => lookUrls[view] ?? null;
function showLooks(value: PilotLooks | null) {
  Object.values(lookUrls).forEach(url => URL.revokeObjectURL(url)); lookUrls = {};
  looks = value;
  if (value) for (const view of ["full", "open", "closed"] as const) if (value.clips[view]) lookUrls[view] = URL.createObjectURL(value.clips[view]);
  show(value ? value.clips[helmetView(value.view, value.alwaysHelmet)] ?? null : null);
}
export async function savePilotLooks(owner: string, value: PilotLooks): Promise<boolean> {
  if (!owner || !validPilotLooks(value)) return false;
  activeOwner = owner; const request = ++opening;
  try { await done((await store("readwrite")).put(value, owner)); } catch { /* retain this visit's private preview */ }
  if (activeOwner !== owner || request !== opening) return false;
  showLooks(value); return true;
}
export async function choosePilotView(view: PilotView, alwaysHelmet = looks?.alwaysHelmet ?? false): Promise<void> {
  if (!looks || !activeOwner) return;
  const selected = helmetView(view, alwaysHelmet), owner = activeOwner, next = { ...looks, view: selected, alwaysHelmet };
  if (next.badges[selected]) savePilotPortrait(owner, next.badges[selected]!);
  await savePilotLooks(owner, next);
}

/** Shows the clip this account saved on this device; another account or a visitor never sees it. */
export async function openPilotClip(owner: string): Promise<boolean> {
  const request = ++opening; activeOwner = owner; showLooks(null);
  let clip: Blob | null = null;
  let savedLooks: PilotLooks | null = null;
  try { const saved = await done((await store("readonly")).get(owner)); if (validPilotLooks(saved)) savedLooks = saved; else clip = validClip(saved) ? saved : null; } catch { /* private browsing */ }
  if (request !== opening || activeOwner !== owner) return false;
  if (savedLooks) { showLooks(savedLooks); return true; }
  show(clip);
  return !!clip;
}
export async function savePilotClip(owner: string, clip: Blob): Promise<boolean> {
  if (!owner || !validClip(clip)) return false;
  activeOwner = owner; opening++; showLooks(null);
  try { await done((await store("readwrite")).put(clip, owner)); } catch { /* storage full or private browsing: the clip lasts for this visit */ }
  show(clip);
  return true;
}
export async function clearPilotClip(owner: string): Promise<void> {
  try { await done((await store("readwrite")).delete(owner)); } catch { /* nothing saved */ }
  opening++; showLooks(null);
}
