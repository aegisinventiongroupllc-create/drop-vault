/**
 * The pilot's short live clip (a few seconds of their face in the Cyber Pilot Suit), recorded and kept on this device only.
 * Like the badge it is kept apart per account, never sent to the lobby or any backend, and only the finished clip is stored.
 */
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
const listeners = new Set<() => void>();
const show = (clip: Blob | null) => { if (shown) URL.revokeObjectURL(shown); shown = clip ? URL.createObjectURL(clip) : null; listeners.forEach(listener => listener()); };
export const subscribeClip = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
/** A playable address for the clip on screen right now: this account's own, or none. */
export const shownClip = () => shown;

/** Shows the clip this account saved on this device; another account or a visitor never sees it. */
export async function openPilotClip(owner: string): Promise<boolean> {
  let clip: Blob | null = null;
  try { const saved = await done((await store("readonly")).get(owner)); clip = validClip(saved) ? saved : null; } catch { /* private browsing */ }
  show(clip);
  return !!clip;
}
export async function savePilotClip(owner: string, clip: Blob): Promise<boolean> {
  if (!owner || !validClip(clip)) return false;
  try { await done((await store("readwrite")).put(clip, owner)); } catch { /* storage full or private browsing: the clip lasts for this visit */ }
  show(clip);
  return true;
}
export async function clearPilotClip(owner: string): Promise<void> {
  try { await done((await store("readwrite")).delete(owner)); } catch { /* nothing saved */ }
  show(null);
}
