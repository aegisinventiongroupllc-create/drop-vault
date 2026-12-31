/**
 * The big feed screen in space, a slowly rolling feed the size of a building. It shows the sector's real teaser feed: the same authorized posts, in the member's own saved picks,
 * that the feed page shows. A visitor, or a member with no picks or no access, sees only the title and the invitation to land.
 */
import { supabase } from "@/integrations/supabase/client";
import { loadMyPicks } from "@/lib/spaceMeet";
import { signTeasers } from "@/lib/teaserUrls";

/**
 * The screen is a tall TV: `head` pixels of title that stay put, over a window `view` pixels high onto a long strip of `cards`
 * cards that rolls upward. The strip never changes size, so its picture can be swapped without rebuilding it.
 */
export const SCREEN = { width: 1024, head: 300, view: 1200, card: 360, cards: 10, tiles: 8 } as const;
export type ScreenPost = { name: string; video: boolean; picture: CanvasImageSource | null };
export type ScreenFeed = { state: "guest" | "empty" | "ok"; posts: ScreenPost[] };
const NONE: ScreenFeed = { state: "guest", posts: [] };

/** A private picture that loads with sharing allowed, or null: one that cannot be drawn safely is simply left out. */
function loadPicture(url: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const picture = new Image(); picture.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 8000);
    picture.onload = () => { window.clearTimeout(timer); resolve(picture); };
    picture.onerror = () => { window.clearTimeout(timer); resolve(null); };
    picture.src = url;
  });
}

/** How often the screen fetches the feed again while a pilot is exploring, so new posts appear without leaving the sector. */
export const SCREEN_REFRESH_MS = 60_000;
/** The posts the screen shows: the newest first, so a pilot flying past sees what was just posted. */
export function newestFirst<T extends { created_at: string }>(rows: readonly T[], most: number = SCREEN.tiles): T[] {
  return [...rows].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, most);
}
/** One still from the start of a private video, or null when this browser cannot open it; the play mark stands in then. */
function loadStill(url: string): Promise<HTMLCanvasElement | null> {
  return new Promise(resolve => {
    const video = document.createElement("video"); video.crossOrigin = "anonymous"; video.muted = true; video.playsInline = true; video.preload = "auto";
    let settled = false;
    const end = (still: HTMLCanvasElement | null) => { if (settled) return; settled = true; window.clearTimeout(timer); video.removeAttribute("src"); video.load(); resolve(still); };
    const timer = window.setTimeout(() => end(null), 8000);
    video.onloadeddata = () => { try { video.currentTime = Math.min(0.5, (video.duration || 1) / 2); } catch { end(null); } };
    video.onseeked = () => {
      try {
        const still = document.createElement("canvas"), scale = Math.min(1, 640 / (video.videoWidth || 640));
        still.width = Math.max(1, Math.round(video.videoWidth * scale)); still.height = Math.max(1, Math.round(video.videoHeight * scale));
        still.getContext("2d")?.drawImage(video, 0, 0, still.width, still.height);
        end(still);
      } catch { end(null); }
    };
    video.onerror = () => end(null);
    video.src = url;
  });
}

/** Which state the screen is in for this viewer. Picks null is a visitor; an empty list is never widened to "everything". */
export function screenState(picks: readonly string[] | null, posts: number): ScreenFeed["state"] {
  if (!picks || !picks.length) return "guest";
  return posts > 0 ? "ok" : "empty";
}

/** The first posts of this country's feed for the signed-in member. Any failure shows the invitation instead. */
export async function loadSpaceFeed(country: string | null): Promise<ScreenFeed> {
  try {
    const picks = await loadMyPicks();
    if (screenState(picks, 0) === "guest") return NONE;
    const { data: media, error } = await supabase.rpc("get_teaser_categories", { _categories: picks as string[], _country: country, _query: "", _offset: 0 });
    if (error || !media) return NONE;
    const shown = newestFirst(media);
    if (!shown.length) return { state: "empty", posts: [] };
    const { data: names } = await supabase.from("public_profiles").select("user_id, display_name").in("user_id", [...new Set(shown.map(row => row.creator_id))]);
    const nameOf = new Map((names ?? []).map(row => [row.user_id, row.display_name || "creator"]));
    // Private files: only members the feed itself would serve get short-lived links here.
    const { data: signed } = await signTeasers(shown.map(row => row.storage_path));
    const linkOf = new Map(signed.map(row => [row.path, row.signedUrl]));
    const posts = await Promise.all(shown.map(async row => {
      const link = linkOf.get(row.storage_path), video = row.media_type === "video";
      return { name: nameOf.get(row.creator_id) ?? "creator", video, picture: !link ? null : video ? await loadStill(link) : await loadPicture(link) };
    }));
    return { state: "ok", posts };
  } catch { return NONE; }
}

/** Text broken into at most `most` lines that fit `width`; languages written without spaces break between characters. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, most: number): string[] {
  const words = text.includes(" ") ? text.split(" ") : [...text], gap = text.includes(" ") ? " " : "", lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? line + gap + word : word;
    if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines.slice(0, most);
}
function centred(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, size: number, most: number): void {
  const lines = wrap(ctx, text, width, most), step = size * 1.25;
  lines.forEach((line, i) => ctx.fillText(line, x, y + (i - (lines.length - 1) / 2) * step, width));
}

/** The three flag colours of the sector the screen stands in; without them the screen keeps DTT pink. */
type Flag = readonly [string, string, string];
const PINK = "#ff2d95";
const faded = (hex: string, alpha: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`; };
/** A line colour running through all three flag colours from left to right, starting with a different one on each card; plain pink without them. */
function sweep(ctx: CanvasRenderingContext2D, colors: Flag | null, from: number, to: number, start = 0): CanvasGradient | string {
  if (!colors) return PINK;
  const paint = ctx.createLinearGradient(from, 0, to, 0);
  [0, 1, 2].forEach(step => paint.addColorStop(step / 2, colors[(start + step) % 3]));
  return paint;
}

/** Paints the top of the screen, which never scrolls: the sector's title with its flag, and the big note to creators. */
export function paintFeedScreen(canvas: HTMLCanvasElement, title: string, note: string, flag: CanvasImageSource | null = null, colors: Flag | null = null): void {
  canvas.width = SCREEN.width; canvas.height = SCREEN.head;
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  const W = SCREEN.width, H = SCREEN.head;
  ctx.fillStyle = "#06020c"; ctx.fillRect(0, 0, W, H);
  const wash = ctx.createLinearGradient(0, 0, 0, H); wash.addColorStop(0, faded(colors?.[0] ?? PINK, 0.26)); wash.addColorStop(1, faded(colors?.[0] ?? PINK, 0));
  ctx.fillStyle = wash; ctx.fillRect(0, 0, W, H);
  if (colors) { // the other two colours glow in from the top corners, so all three meet behind the title
    for (const [x, color] of [[0, colors[1]], [W, colors[2]]] as const) { const side = ctx.createRadialGradient(x, 0, 10, x, 0, 560); side.addColorStop(0, faded(color, 0.3)); side.addColorStop(1, faded(color, 0)); ctx.fillStyle = side; ctx.fillRect(0, 0, W, H); }
  }
  ctx.textBaseline = "middle"; ctx.textAlign = "center";
  if (flag) { try { ctx.drawImage(flag, 34, 28, 92, 69); } catch { /* the title stands alone */ } }
  ctx.fillStyle = "#ffffff"; ctx.font = "700 38px Syncopate, sans-serif"; ctx.fillText(title.slice(0, 44), W / 2 + (flag ? 50 : 0), 62, W - (flag ? 250 : 100));
  ctx.fillStyle = sweep(ctx, colors, 34, W - 34); ctx.fillRect(34, 112, W - 68, colors ? 6 : 4);
  ctx.fillStyle = colors ? "#ffffff" : "#ffd6ee"; ctx.font = "700 34px Syncopate, sans-serif"; centred(ctx, note, W / 2, 204, W - 110, 34, 3);
}

/**
 * Paints the long feed that scrolls under the title, one post under another like the feed on a phone. The strip is always the same
 * size and is filled from top to bottom, so it can roll round for ever without a gap. A visitor sees the notes only.
 */
export function paintFeedStrip(canvas: HTMLCanvasElement, feed: ScreenFeed, text: { land: string; open: string; note: string }, colors: Flag | null = null): void {
  canvas.width = SCREEN.width; canvas.height = SCREEN.card * SCREEN.cards;
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  const W = SCREEN.width, H = SCREEN.card, pad = 26;
  ctx.fillStyle = "#06010a"; ctx.fillRect(0, 0, W, canvas.height);
  ctx.textBaseline = "middle"; ctx.textAlign = "center";
  const posts = feed.state === "ok" ? feed.posts.slice(0, SCREEN.tiles) : [];
  const once: (ScreenPost | string)[] = posts.length ? [text.land, ...posts.slice(0, 4), text.note, ...posts.slice(4)] : feed.state === "empty" ? [text.open, text.land, text.note] : [text.land, text.note, text.open];
  for (let i = 0; i < SCREEN.cards; i++) {
    const tone = colors?.[i % 3] ?? PINK;
    const card = once[i % once.length], x = pad, y = i * H + pad / 2, w = W - pad * 2, h = H - pad;
    if (typeof card === "string") {
      const glow = ctx.createLinearGradient(0, y, 0, y + h); glow.addColorStop(0, "#2a0730"); glow.addColorStop(1, "#12040f");
      ctx.fillStyle = colors ? "#08060c" : glow; ctx.fillRect(x, y, w, h);
      if (colors) { // a dark card lit by the three colours running across it
        const lit = ctx.createLinearGradient(x, y, x + w, y + h); lit.addColorStop(0, faded(colors[i % 3], 0.34)); lit.addColorStop(0.5, faded(colors[(i + 1) % 3], 0.12)); lit.addColorStop(1, faded(colors[(i + 2) % 3], 0.3));
        ctx.fillStyle = lit; ctx.fillRect(x, y, w, h);
      }
      ctx.strokeStyle = sweep(ctx, colors, x, x + w, i); ctx.lineWidth = 6; ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
      ctx.fillStyle = "#ffffff"; ctx.font = "700 46px Syncopate, sans-serif"; centred(ctx, card, W / 2, y + h / 2, w - 90, 46, 4);
      continue;
    }
    ctx.fillStyle = "#12040f"; ctx.fillRect(x, y, w, h);
    if (card.picture) {
      const source = card.picture as HTMLImageElement & HTMLCanvasElement, sw = source.naturalWidth || source.width || w, sh = source.naturalHeight || source.height || h, scale = Math.max(w / sw, h / sh);
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      try { ctx.drawImage(card.picture, x + (w - sw * scale) / 2, y + (h - sh * scale) / 2, sw * scale, sh * scale); } catch { /* the name tile stays */ }
      ctx.restore();
      // A video shows its opening picture with a play mark in the corner.
      if (card.video) { ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.beginPath(); ctx.arc(x + 62, y + 62, 40, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = tone; ctx.beginPath(); ctx.moveTo(x + 50, y + 40); ctx.lineTo(x + 84, y + 62); ctx.lineTo(x + 50, y + 84); ctx.closePath(); ctx.fill(); }
    } else {
      // A video, or a picture that could not be drawn: a play mark, never a stand-in picture.
      ctx.fillStyle = tone; ctx.beginPath(); ctx.moveTo(W / 2 - 34, y + h / 2 - 66); ctx.lineTo(W / 2 + 52, y + h / 2 - 20); ctx.lineTo(W / 2 - 34, y + h / 2 + 26); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "rgba(0,0,0,0.62)"; ctx.fillRect(x, y + h - 62, w, 62);
    ctx.fillStyle = "#ffffff"; ctx.font = "700 32px Inter, sans-serif"; ctx.fillText(card.name.slice(0, 26), W / 2, y + h - 30, w - 40);
    ctx.strokeStyle = colors ? sweep(ctx, colors, x, x + w, i) : "rgba(255,45,149,0.7)"; ctx.lineWidth = colors ? 5 : 3; ctx.strokeRect(x, y, w, h);
  }
}
