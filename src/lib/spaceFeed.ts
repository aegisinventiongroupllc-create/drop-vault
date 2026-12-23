/**
 * The big feed screen in space. It shows the sector's real teaser feed: the same authorized posts, in the member's own saved picks,
 * that the feed page shows. A visitor, or a member with no picks or no access, sees only the title and the invitation to land.
 */
import { supabase } from "@/integrations/supabase/client";
import { loadMyPicks } from "@/lib/spaceMeet";
import { signTeasers } from "@/lib/teaserUrls";

export const SCREEN = { width: 1280, height: 720, tiles: 6 } as const;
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

/** Paints the screen: the sector's title across the top, the feed's posts in a grid (or the open-spots note), and how to open the feed. */
export function paintFeedScreen(canvas: HTMLCanvasElement, title: string, feed: ScreenFeed, text: { land: string; open: string }, flag: CanvasImageSource | null = null): void {
  canvas.width = SCREEN.width; canvas.height = SCREEN.height;
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  const W = SCREEN.width, H = SCREEN.height, glass = ctx.createLinearGradient(0, 0, 0, H);
  glass.addColorStop(0, "#1c0420"); glass.addColorStop(1, "#06010a");
  ctx.fillStyle = glass; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#ff2d95"; ctx.lineWidth = 10; ctx.strokeRect(5, 5, W - 10, H - 10);
  ctx.textBaseline = "middle"; ctx.textAlign = "center";
  if (flag) { try { ctx.drawImage(flag, 40, 34, 96, 72); } catch { /* the title stands alone */ } }
  ctx.fillStyle = "#ffffff"; ctx.font = "700 44px Syncopate, sans-serif"; ctx.fillText(title.slice(0, 44), W / 2 + (flag ? 50 : 0), 72, W - (flag ? 260 : 120));
  ctx.fillStyle = "#ff2d95"; ctx.fillRect(40, 124, W - 80, 4);
  const top = 146, bottom = H - 84;
  if (feed.state === "ok") {
    const cols = 3, rows = 2, gap = 18, w = (W - 80 - gap * (cols - 1)) / cols, h = (bottom - top - gap * (rows - 1)) / rows;
    feed.posts.slice(0, SCREEN.tiles).forEach((post, i) => {
      const x = 40 + (i % cols) * (w + gap), y = top + Math.floor(i / cols) * (h + gap);
      ctx.fillStyle = "#12040f"; ctx.fillRect(x, y, w, h);
      if (post.picture) {
        const source = post.picture as HTMLImageElement, sw = source.naturalWidth || w, sh = source.naturalHeight || h, scale = Math.max(w / sw, h / sh);
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
        try { ctx.drawImage(post.picture, x + (w - sw * scale) / 2, y + (h - sh * scale) / 2, sw * scale, sh * scale); } catch { /* the name tile stays */ }
        ctx.restore();
      } else {
        // A video, or a picture that could not be drawn: a play mark, never a stand-in picture.
        ctx.fillStyle = "#ff2d95"; ctx.beginPath(); ctx.moveTo(x + w / 2 - 22, y + h / 2 - 44); ctx.lineTo(x + w / 2 + 34, y + h / 2 - 14); ctx.lineTo(x + w / 2 - 22, y + h / 2 + 16); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "rgba(0,0,0,0.62)"; ctx.fillRect(x, y + h - 46, w, 46);
      ctx.fillStyle = "#ffffff"; ctx.font = "700 24px Inter, sans-serif"; ctx.fillText(post.name.slice(0, 26), x + w / 2, y + h - 22, w - 24);
      ctx.strokeStyle = "rgba(255,45,149,0.7)"; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
    });
  } else {
    ctx.fillStyle = "#ffd6ee"; ctx.font = "700 40px Syncopate, sans-serif";
    ctx.fillText((feed.state === "empty" ? text.open : text.land).slice(0, 60), W / 2, (top + bottom) / 2, W - 160);
  }
  ctx.fillStyle = "#ff2d95"; ctx.font = "700 30px Syncopate, sans-serif"; ctx.fillText(text.land.slice(0, 60), W / 2, H - 44, W - 120);
}
