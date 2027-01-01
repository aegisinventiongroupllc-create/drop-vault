/**
 * Stop-and-talk in DTT Space Galaxy: pilots who come to a full stop in a station's space can write to each other.
 * Everything goes through server functions: they decide who may take part, show each pilot only people whose picks match,
 * and never send account ids, names or emails to other pilots, only game handles.
 */
import { supabase } from "@/integrations/supabase/client";
import { creatorHandle } from "@/lib/creatorSharing";
import { BROWSING_CATEGORIES, type BrowsingCategory } from "@/lib/creatorCategories";

/** The quick emojis a pilot can send. The server accepts exactly these. */
export const MEET_EMOJIS = ["❤️", "😘", "🔥", "😂", "😏"] as const;
export const MEET_TEXT_MAX = 280;
export type MeetLook = "girl" | "boy";
/** busy: a creator who is in a talk. partner: the pilot I am talking with. waiting/place: the creator I am in line for and my turn. link: a creator's own library handle. */
/** What a fan chose to say about themselves. The server sends it only to creators they meet, and to the fan. */
export const PILOT_INTERESTS = ["gaming", "music", "fitness", "travel", "movies", "sports", "cars", "food"] as const;
export type PilotInterest = typeof PILOT_INTERESTS[number];
export const PILOT_AGES = ["18-24", "25-34", "35-44", "45-54", "55+"] as const;
export type PilotAge = typeof PILOT_AGES[number];
export const PILOT_BIO_MAX = 160;
export type PilotCard = { bio: string; interests: PilotInterest[]; age: PilotAge | null };
/** A bio as it may be saved: one line, at most 160 characters, no web links. Empty is allowed; null means it cannot be saved. */
export function pilotBio(value: string): string | null {
  // eslint-disable-next-line no-control-regex
  const text = value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim();
  return text.length > PILOT_BIO_MAX || /(https?:\/\/|www\.)/i.test(text) ? null : text;
}
/** Anything outside the fixed lists is dropped; an empty card is null so nothing is drawn for it. */
export function parsePilotCard(value: unknown): PilotCard | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const bio = typeof raw.bio === "string" ? pilotBio(raw.bio) ?? "" : "";
  const interests = Array.isArray(raw.interests) ? PILOT_INTERESTS.filter(item => (raw.interests as unknown[]).includes(item)) : [];
  const age = (PILOT_AGES as readonly unknown[]).includes(raw.age) ? raw.age as PilotAge : null;
  return bio || interests.length || age ? { bio, interests, age } : null;
}
/** Game fun facts a pilot chose to share. Unlike the bio, the server sends them to every fan and creator who meets this pilot. */
export const PILOT_FACTS = ["game", "since", "snack", "song", "talent"] as const;
export type PilotFact = typeof PILOT_FACTS[number];
export const PILOT_FACT_MAX = 40;
export type PilotFacts = Partial<Record<PilotFact, string>>;
/** One answer as it may be saved: one line, at most 40 characters, no web links. Empty is allowed; null means it cannot be saved. */
export function pilotFact(value: string): string | null {
  // eslint-disable-next-line no-control-regex
  const text = value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim();
  return text.length > PILOT_FACT_MAX || /(https?:\/\/|www\.)/i.test(text) ? null : text;
}
/** Only the fixed questions with a usable answer are kept; anything else is dropped. */
export function parsePilotFacts(value: unknown): PilotFacts {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {}, facts: PilotFacts = {};
  for (const key of PILOT_FACTS) { const text = typeof raw[key] === "string" ? pilotFact(raw[key] as string) : null; if (text) facts[key] = text; }
  return facts;
}
export type MeetPilot = { handle: string; craft: string; look: MeetLook | null; creator: boolean; me: boolean; busy: boolean; partner: boolean; waiting: boolean; place: number | null; link: string | null; about: PilotCard | null; facts: PilotFacts };
export type MeetMessage = { id: number; handle: string; look: MeetLook | null; kind: "text" | "emoji" | "link"; body: string; mine: boolean; /** Sent inside a one-to-one talk. */ private: boolean };
/** signin: no usable account. verify: signed in, but DTT has not yet confirmed this person is an adult (or approved this creator). picks: nothing chosen to look for yet. ok: talking. off: the server could not be reached. */
export type MeetState = "signin" | "verify" | "picks" | "ok" | "off";
/** hidden: this creator's craft is incognito. talk: the handle of the pilot I am talking with. queue: fans waiting for this creator. */
export type MeetSync = { state: MeetState; creator: boolean; hidden: boolean; talk: string | null; queue: number; pilots: MeetPilot[]; messages: MeetMessage[] };

const HANDLE = /^(?:[A-Z]{3,8}-\d{2}|[A-Za-z0-9_][A-Za-z0-9_.]{2,23})$/;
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
  const state: MeetState = raw.state === "ok" || raw.state === "picks" || raw.state === "signin" || raw.state === "verify" ? raw.state : "off";
  const list = (value: unknown) => Array.isArray(value) ? value as Record<string, unknown>[] : [];
  const pilots = list(raw.pilots).filter(p => p && typeof p.handle === "string" && HANDLE.test(p.handle))
    .map(p => ({ handle: p.handle as string, craft: typeof p.craft === "string" ? p.craft : "", look: lookOf(p.look), creator: p.creator === true, me: p.me === true,
      busy: p.busy === true, partner: p.partner === true, waiting: p.waiting === true, place: p.waiting === true && Number(p.place) >= 1 ? Math.floor(Number(p.place)) : null, link: p.creator === true ? creatorHandle(p.link) : null, about: p.creator === true ? null : parsePilotCard(p.about), facts: parsePilotFacts(p.facts) }));
  const messages = list(raw.messages).flatMap((m): MeetMessage[] => {
    if (!m || typeof m.handle !== "string" || !HANDLE.test(m.handle) || typeof m.body !== "string" || !Number.isFinite(Number(m.id))) return [];
    const base = { id: Number(m.id), handle: m.handle, look: lookOf(m.look), mine: m.mine === true, private: m.private === true };
    if (m.kind === "emoji") return (MEET_EMOJIS as readonly string[]).includes(m.body) ? [{ ...base, kind: "emoji", body: m.body }] : [];
    if (m.kind === "link") { const handle = creatorHandle(m.body); return handle ? [{ ...base, kind: "link", body: handle }] : []; }
    if (m.kind === "text") { const text = meetText(m.body); return text ? [{ ...base, kind: "text", body: text }] : []; }
    return [];
  });
  return { state, creator: raw.creator === true, hidden: raw.hidden === true, talk: typeof raw.talk === "string" && HANDLE.test(raw.talk) ? raw.talk : null, queue: Number(raw.queue) > 0 ? Math.floor(Number(raw.queue)) : 0, pilots, messages };
}

/** Says "I am stopped here" and returns who else is, plus the messages after `after`. A visitor who is not signed in causes no request. */
export async function syncMeet(room: string, handle: string, craft: string, look: MeetLook | null, after: number, hidden = false): Promise<MeetSync> {
  const off: MeetSync = { state: "off", creator: false, hidden: false, talk: null, queue: 0, pilots: [], messages: [] };
  try {
    const { data: auth } = await supabase.auth.getSession();
    if (!auth.session) return { ...off, state: "signin" };
    const { data, error } = await supabase.rpc("space_meet_sync", { _room: room, _handle: handle, _craft: craft, _look: look ?? "", _after: after, _hidden: hidden });
    return error ? off : parseMeet(data);
  } catch { return off; }
}

export async function sendMeet(room: string, kind: MeetMessage["kind"], body: string): Promise<boolean> {
  try { const { data, error } = await supabase.rpc("space_meet_send", { _room: room, _kind: kind, _body: body }); return !error && data === true; } catch { return false; }
}

/** A fan asks to talk with a visible creator: it starts at once when the creator is free, otherwise the fan joins the line. */
export async function askMeet(handle: string): Promise<boolean> {
  try { const { data, error } = await supabase.rpc("space_meet_ask", { _handle: handle }); return !error && data === true; } catch { return false; }
}
/** Ends the talk, or leaves the line. */
export async function endMeet(): Promise<void> {
  try { await supabase.rpc("space_meet_end"); } catch { /* the talk ends on its own when a pilot leaves */ }
}

/** Blocks another stopped pilot and files a report for DTT: the two no longer see each other or each other's messages. */
export async function reportMeet(handle: string): Promise<boolean> {
  try { const { data, error } = await supabase.rpc("space_meet_report", { _handle: handle }); return !error && data === true; } catch { return false; }
}

export async function leaveMeet(): Promise<void> {
  try { const { data } = await supabase.auth.getSession(); if (data.session) await supabase.rpc("space_meet_leave"); } catch { /* the entry expires on its own */ }
}

const SEEK_KEY = "dtt-galaxy-seek";
const cleanSeek = (value: unknown): BrowsingCategory[] => Array.isArray(value) ? BROWSING_CATEGORIES.filter(category => value.includes(category)) : [];
/** Who a visitor said they are looking for, kept on the device until they sign in. */
export function readSeek(): BrowsingCategory[] { try { return cleanSeek(JSON.parse(window.localStorage.getItem(SEEK_KEY) ?? "[]")); } catch { return []; } }
export function saveSeek(seek: BrowsingCategory[]): void { try { window.localStorage.setItem(SEEK_KEY, JSON.stringify(cleanSeek(seek))); } catch { /* lasts for this visit */ } }
/** The signed-in member's saved picks (the same ones the feed and search use), or null for a visitor. Nothing chosen yet is an empty list, never "everything". */
export async function loadMyPicks(): Promise<BrowsingCategory[] | null> {
  try {
    const { data: auth } = await supabase.auth.getSession(); const id = auth.session?.user.id; if (!id) return null;
    const { data } = await supabase.from("account_preferences").select("content_categories, customer_preference").eq("user_id", id).maybeSingle();
    if (!data) return [];
    if (data.content_categories) return cleanSeek(data.content_categories);
    return data.customer_preference === "both" ? ["women", "men"] : cleanSeek([data.customer_preference]);
  } catch { return null; }
}
/** Saves who the member is looking for to their account, so the feed, search and the people they meet all follow it. */
export async function saveMyPicks(seek: BrowsingCategory[]): Promise<boolean> {
  try { const { error } = await supabase.rpc("save_my_content_preferences", { _categories: cleanSeek(seek) }); return !error; } catch { return false; }
}
/**
 * A choice made before signing in follows the visitor into their account: once signed in, if the account has nothing chosen yet,
 * the device choice is saved to it. An account that already has picks is never overwritten. Returns the picks now in force.
 */
export async function adoptSeek(): Promise<BrowsingCategory[] | null> {
  const saved = await loadMyPicks(); if (saved === null) return null;
  const device = readSeek();
  if (saved.length || !device.length) return saved;
  return (await saveMyPicks(device)) ? device : saved;
}
/** BOTH means Women and Men together; the trans categories stay their own explicit choices. */
export function toggleBoth(seek: BrowsingCategory[]): BrowsingCategory[] {
  const both = seek.includes("women") && seek.includes("men");
  return BROWSING_CATEGORIES.filter(item => item === "women" || item === "men" ? !both : seek.includes(item));
}
const HIDDEN_KEY = "dtt-galaxy-incognito";
/** A creator's incognito choice is remembered on the device; the server applies it only to creators. */
export function readHidden(): boolean { try { return window.localStorage.getItem(HIDDEN_KEY) === "1"; } catch { return false; } }
export function saveHidden(hidden: boolean): void { try { window.localStorage.setItem(HIDDEN_KEY, hidden ? "1" : "0"); } catch { /* lasts for this visit */ } }

/** The signed-in member's own "about me" details; null for a visitor or when they cannot be read. */
export async function loadMyCard(): Promise<PilotCard | null> {
  try {
    const { data: auth } = await supabase.auth.getSession(); const id = auth.session?.user.id; if (!id) return null;
    const { data, error } = await supabase.from("account_preferences").select("pilot_bio, pilot_interests, pilot_age_range").eq("user_id", id).maybeSingle();
    if (error || !data) return null;
    return parsePilotCard({ bio: data.pilot_bio, interests: data.pilot_interests, age: data.pilot_age_range }) ?? { bio: "", interests: [], age: null };
  } catch { return null; }
}
export async function saveMyCard(card: PilotCard): Promise<boolean> {
  const bio = pilotBio(card.bio); if (bio === null) return false;
  try { const { data, error } = await supabase.rpc("save_my_pilot_card", { _bio: bio, _interests: PILOT_INTERESTS.filter(item => card.interests.includes(item)), _age: card.age ?? "" }); return !error && data === true; } catch { return false; }
}

/** The signed-in member's own game fun facts; null for a visitor or when they cannot be read. */
export async function loadMyFacts(): Promise<PilotFacts | null> {
  try {
    const { data: auth } = await supabase.auth.getSession(); const id = auth.session?.user.id; if (!id) return null;
    const { data, error } = await supabase.from("account_preferences").select("pilot_facts").eq("user_id", id).maybeSingle();
    return error || !data ? null : parsePilotFacts(data.pilot_facts);
  } catch { return null; }
}
/** Saves the answers that can be saved; false when one of them cannot, or the server refuses. */
export async function saveMyFacts(facts: PilotFacts): Promise<boolean> {
  const clean: PilotFacts = {};
  for (const key of PILOT_FACTS) { const text = pilotFact(facts[key] ?? ""); if (text === null) return false; if (text) clean[key] = text; }
  try { const { data, error } = await supabase.rpc("save_my_pilot_facts", { _facts: clean }); return !error && data === true; } catch { return false; }
}
