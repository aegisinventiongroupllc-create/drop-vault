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
    const shown = media.slice(0, SCREEN.tiles);
    if (!shown.length) return { state: "empty", posts: [] };
    const { data: names } = await supabase.from("public_profiles").select("user_id, display_name").in("user_id", [...new Set(shown.map(row => row.creator_id))]);
    const nameOf = new Map((names ?? []).map(row => [row.user_id, row.display_name || "creator"]));
    // Private files: only members the feed itself would serve get short-lived links here.
    const photos = shown.filter(row => row.media_type !== "video"), { data: signed } = await signTeasers(photos.map(row => row.storage_path));
    const linkOf = new Map(signed.map(row => [row.path, row.signedUrl]));
    const posts = await Promise.all(shown.map(async row => {
      const link = row.media_type !== "video" ? linkOf.get(row.storage_path) : undefined;
      return { name: nameOf.get(row.creator_id) ?? "creator", video: row.media_type === "video", picture: link ? await loadPicture(link) : null };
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

/** Paints the top of the screen, which never scrolls: the sector's title with its flag, and the big note to creators. */
export function paintFeedScreen(canvas: HTMLCanvasElement, title: string, note: string, flag: CanvasImageSource | null = null): void {
  canvas.width = SCREEN.width; canvas.height = SCREEN.head;
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  const W = SCREEN.width, H = SCREEN.head;
  ctx.fillStyle = "#1c0420"; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#ff2d95"; ctx.lineWidth = 10; ctx.strokeRect(5, 5, W - 10, H - 10);
  ctx.textBaseline = "middle"; ctx.textAlign = "center";
  if (flag) { try { ctx.drawImage(flag, 34, 28, 92, 69); } catch { /* the title stands alone */ } }
  ctx.fillStyle = "#ffffff"; ctx.font = "700 38px Syncopate, sans-serif"; ctx.fillText(title.slice(0, 44), W / 2 + (flag ? 50 : 0), 62, W - (flag ? 250 : 100));
  ctx.fillStyle = "#ff2d95"; ctx.fillRect(34, 112, W - 68, 4);
  ctx.fillStyle = "#ffd6ee"; ctx.font = "700 34px Syncopate, sans-serif"; centred(ctx, note, W / 2, 204, W - 110, 34, 3);
}

/**
 * Paints the long feed that scrolls under the title, one post under another like the feed on a phone. The strip is always the same
 * size and is filled from top to bottom, so it can roll round for ever without a gap. A visitor sees the notes only.
 */
export function paintFeedStrip(canvas: HTMLCanvasElement, feed: ScreenFeed, text: { land: string; open: string; note: string }): void {
  canvas.width = SCREEN.width; canvas.height = SCREEN.card * SCREEN.cards;
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  const W = SCREEN.width, H = SCREEN.card, pad = 26;
  ctx.fillStyle = "#06010a"; ctx.fillRect(0, 0, W, canvas.height);
  ctx.textBaseline = "middle"; ctx.textAlign = "center";
  const posts = feed.state === "ok" ? feed.posts.slice(0, SCREEN.tiles) : [];
  const once: (ScreenPost | string)[] = posts.length ? [text.land, ...posts.slice(0, 4), text.note, ...posts.slice(4)] : feed.state === "empty" ? [text.open, text.land, text.note] : [text.land, text.note, text.open];
  for (let i = 0; i < SCREEN.cards; i++) {
    const card = once[i % once.length], x = pad, y = i * H + pad / 2, w = W - pad * 2, h = H - pad;
    if (typeof card === "string") {
      const glow = ctx.createLinearGradient(0, y, 0, y + h); glow.addColorStop(0, "#2a0730"); glow.addColorStop(1, "#12040f");
      ctx.fillStyle = glow; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "#ff2d95"; ctx.lineWidth = 6; ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
      ctx.fillStyle = "#ffffff"; ctx.font = "700 46px Syncopate, sans-serif"; centred(ctx, card, W / 2, y + h / 2, w - 90, 46, 4);
      continue;
    }
    ctx.fillStyle = "#12040f"; ctx.fillRect(x, y, w, h);
    if (card.picture) {
      const source = card.picture as HTMLImageElement, sw = source.naturalWidth || w, sh = source.naturalHeight || h, scale = Math.max(w / sw, h / sh);
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      try { ctx.drawImage(card.picture, x + (w - sw * scale) / 2, y + (h - sh * scale) / 2, sw * scale, sh * scale); } catch { /* the name tile stays */ }
      ctx.restore();
    } else {
      // A video, or a picture that could not be drawn: a play mark, never a stand-in picture.
      ctx.fillStyle = "#ff2d95"; ctx.beginPath(); ctx.moveTo(W / 2 - 34, y + h / 2 - 66); ctx.lineTo(W / 2 + 52, y + h / 2 - 20); ctx.lineTo(W / 2 - 34, y + h / 2 + 26); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "rgba(0,0,0,0.62)"; ctx.fillRect(x, y + h - 62, w, 62);
    ctx.fillStyle = "#ffffff"; ctx.font = "700 32px Inter, sans-serif"; ctx.fillText(card.name.slice(0, 26), W / 2, y + h - 30, w - 40);
    ctx.strokeStyle = "rgba(255,45,149,0.7)"; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
  }
}
