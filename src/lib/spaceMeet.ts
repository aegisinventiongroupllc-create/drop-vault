/**
 * Stop-and-talk in DTT Space Galaxy: pilots who come to a full stop in a station's space can write to each other.
 * Everything goes through server functions: they decide who may take part, show each pilot only people whose picks match,
 * and never send account ids, names or emails to other pilots, only game handles.
 */
import { supabase } from "@/integrations/supabase/client";
import { creatorHandle } from "@/lib/creatorSharing";

/** The quick emojis a pilot can send. The server accepts exactly these. */
export const MEET_EMOJIS = ["❤️", "😘", "🔥", "😂", "😏"] as const;
export const MEET_TEXT_MAX = 280;
export type MeetLook = "girl" | "boy";
export type MeetPilot = { handle: string; craft: string; look: MeetLook | null; creator: boolean; me: boolean };
export type MeetMessage = { id: number; handle: string; look: MeetLook | null; kind: "text" | "emoji" | "link"; body: string; mine: boolean };
/** signin: no usable account. picks: nothing chosen to look for yet. ok: talking. off: the server could not be reached. */
export type MeetState = "signin" | "picks" | "ok" | "off";
export type MeetSync = { state: MeetState; creator: boolean; pilots: MeetPilot[]; messages: MeetMessage[] };

const HANDLE = /^[A-Z]{3,8}-\d{2}$/;
const lookOf = (value: unknown): MeetLook | null => value === "girl" || value === "boy" ? value : null;

/** A message as it may be sent: trimmed, single-spaced control characters, at most 280 characters and no web links. Null when it cannot be sent. */
export function meetText(value: string): string | null {
  // eslint-disable-next-line no-control-regex
  const text = value.replace(/[\u0000-\u001f\u007f]/g, " ").trim();
  if (!text || text.length > MEET_TEXT_MAX || /(https?:\/\/|www\.)/i.test(text)) return null;
  return text;
}

/** Server replies are outside data: anything malformed is dropped rather than shown. */
export function parseMeet(data: unknown): MeetSync {
  const raw = (data ?? {}) as Record<string, unknown>;
  const state: MeetState = raw.state === "ok" || raw.state === "picks" || raw.state === "signin" ? raw.state : "off";
  const list = (value: unknown) => Array.isArray(value) ? value as Record<string, unknown>[] : [];
  const pilots = list(raw.pilots).filter(p => p && typeof p.handle === "string" && HANDLE.test(p.handle))
    .map(p => ({ handle: p.handle as string, craft: typeof p.craft === "string" ? p.craft : "", look: lookOf(p.look), creator: p.creator === true, me: p.me === true }));
  const messages = list(raw.messages).flatMap((m): MeetMessage[] => {
    if (!m || typeof m.handle !== "string" || !HANDLE.test(m.handle) || typeof m.body !== "string" || !Number.isFinite(Number(m.id))) return [];
    const base = { id: Number(m.id), handle: m.handle, look: lookOf(m.look), mine: m.mine === true };
    if (m.kind === "emoji") return (MEET_EMOJIS as readonly string[]).includes(m.body) ? [{ ...base, kind: "emoji", body: m.body }] : [];
    if (m.kind === "link") { const handle = creatorHandle(m.body); return handle ? [{ ...base, kind: "link", body: handle }] : []; }
    if (m.kind === "text") { const text = meetText(m.body); return text ? [{ ...base, kind: "text", body: text }] : []; }
    return [];
  });
  return { state, creator: raw.creator === true, pilots, messages };
}

/** Says "I am stopped here" and returns who else is, plus the messages after `after`. A visitor who is not signed in causes no request. */
export async function syncMeet(room: string, handle: string, craft: string, look: MeetLook | null, after: number): Promise<MeetSync> {
  const off: MeetSync = { state: "off", creator: false, pilots: [], messages: [] };
  try {
    const { data: auth } = await supabase.auth.getSession();
    if (!auth.session) return { ...off, state: "signin" };
    const { data, error } = await supabase.rpc("space_meet_sync", { _room: room, _handle: handle, _craft: craft, _look: look ?? "", _after: after });
    return error ? off : parseMeet(data);
  } catch { return off; }
}

export async function sendMeet(room: string, kind: MeetMessage["kind"], body: string): Promise<boolean> {
  try { const { data, error } = await supabase.rpc("space_meet_send", { _room: room, _kind: kind, _body: body }); return !error && data === true; } catch { return false; }
}

export async function leaveMeet(): Promise<void> {
  try { const { data } = await supabase.auth.getSession(); if (data.session) await supabase.rpc("space_meet_leave"); } catch { /* the entry expires on its own */ }
}

const LOOK_KEY = "dtt-galaxy-look";
export function readLook(): MeetLook | null { try { return lookOf(window.localStorage.getItem(LOOK_KEY)); } catch { return null; } }
export function saveLook(look: MeetLook): void { try { window.localStorage.setItem(LOOK_KEY, look); } catch { /* lasts for this visit */ } }
