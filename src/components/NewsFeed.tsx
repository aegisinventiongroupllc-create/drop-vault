import GlobePicker from "@/components/GlobePicker";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { signTeaser } from "@/lib/teaserUrls";
import { FEED_CATEGORIES, FEED_PAGES, FeedCategory, FeedTab, countryFeedTitle, feedActive, feedCountry, feedPage, feedPageLink, feedTabs, flagOf, plainCaption, postAge, postLink } from "@/lib/feed";
import ProfileAvatar from "@/components/ProfileAvatar";
import { countryName } from "@/lib/siteTranslate";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import DttGlobeIcon from "@/components/DttGlobeIcon";
import PageTitleCard, { usePageTone } from "@/components/PageTitleCard";
import { DTT_PUBLIC_ORIGIN } from "@/lib/publicBranding";
import TrendingCreators from "@/components/TrendingCreators";
import { selectableCountries } from "@/lib/countryOptions";

type Post = { id: string; creator_id: string; country_code: string; creator_category: string; caption: string; media_path: string | null; media_type: string | null; vault_preview: boolean; created_at: string; display_name: string | null; avatar_config: unknown; profile_photo_path: string | null; likes: number; comments: number; liked: boolean };
type Comment = { id: string; user_id: string; body: string; created_at: string };

const CAT_LABEL: Record<string, string> = { women: "Women", men: "Men", trans_women: "Trans Women", trans_men: "Trans Men" };

function Media({ path, type }: { path: string; type: string | null }) {
  const [url, setUrl] = useState<string | null>(null);
  const load = useCallback(async () => { const r = await signTeaser(path); setUrl(r.data?.signedUrl ?? null); }, [path]);
  if (!url) return <button onClick={() => void load()} className="flex aspect-[4/5] w-full items-center justify-center bg-muted text-xs font-bold tracking-widest text-foreground">TAP TO PLAY POST</button>;
  return type === "video"
    ? <video src={url} className="w-full" controls autoPlay playsInline onError={() => setUrl(null)} />
    : <img src={url} alt="" className="w-full" onError={() => setUrl(null)} />;
}

function Comments({ post, me, onCount }: { post: Post; me: string | null; onCount: (n: number) => void }) {
  const [rows, setRows] = useState<Comment[]>([]);
  const [text, setText] = useState("");
  const load = useCallback(async () => {
    const { data } = await supabase.from("feed_post_comments").select("id,user_id,body,created_at").eq("post_id", post.id).order("created_at").limit(100);
    setRows(data ?? []); onCount(data?.length ?? 0);
  }, [post.id, onCount]);
  useEffect(() => { void load(); }, [load]);
  const send = async () => {
    if (!me || !text.trim()) return;
    const { error } = await supabase.from("feed_post_comments").insert({ post_id: post.id, user_id: me, body: text.trim().slice(0, 500) });
    if (error) toast.error("Couldn't post your comment."); else { setText(""); void load(); }
  };
  const remove = async (id: string) => { await supabase.from("feed_post_comments").delete().eq("id", id); void load(); };
  return <div className="space-y-2 border-t border-border pt-3">
    {rows.map(c => <div key={c.id} className="flex items-start justify-between gap-2 text-sm">
      <p className="whitespace-pre-wrap break-words text-foreground">{c.body}</p>
      {(c.user_id === me || post.creator_id === me) && <button onClick={() => void remove(c.id)} className="text-[10px] font-bold text-muted-foreground">DELETE</button>}
    </div>)}
    <div className="flex gap-2">
      <input value={text} maxLength={500} onChange={e => setText(e.target.value)} placeholder="Write a reply…" aria-label="Write a reply" className="flex-1 rounded-full border border-border bg-background/60 px-3 py-2 text-sm text-foreground" />
      <Button size="sm" onClick={() => void send()}>REPLY</Button>
    </div>
  </div>;
}

function PostCard({ post, me, tone, onOpen, onTip, onUnlock }: { post: Post; me: string | null; tone: string; onOpen: (name: string) => void; onTip: (name: string) => void; onUnlock: (name: string) => void }) {
  const [liked, setLiked] = useState(post.liked);
  const [likes, setLikes] = useState(Number(post.likes));
  const [comments, setComments] = useState(Number(post.comments));
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(false);
  const name = post.display_name || "Creator";
  const caption = plainCaption(post.caption ?? "");
  const toggleLike = async () => {
    if (!me) return;
    const next = !liked; setLiked(next); setLikes(n => n + (next ? 1 : -1));
    const { error } = next ? await supabase.from("feed_post_likes").insert({ post_id: post.id, user_id: me }) : await supabase.from("feed_post_likes").delete().eq("post_id", post.id).eq("user_id", me);
    if (error) { setLiked(!next); setLikes(n => n + (next ? -1 : 1)); }
  };
  const share = async () => { await navigator.clipboard?.writeText(postLink(DTT_PUBLIC_ORIGIN, post.id)); toast.success("Post link copied"); };
  const action = "min-h-11 flex-1 rounded-lg text-[11px] font-bold tracking-widest text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground";
  return <article data-testid="feed-post" className="overflow-hidden rounded-2xl border bg-card/90 backdrop-blur" style={{ borderColor: `color-mix(in srgb, ${tone} 30%, transparent)`, boxShadow: `0 18px 50px hsl(var(--background) / .6), 0 0 22px color-mix(in srgb, ${tone} 12%, transparent)` }}>
    <header className="flex items-center gap-3 p-4 pb-3">
      <button type="button" onClick={() => onOpen(name)} aria-label={`Open ${name}'s page`} className="shrink-0 rounded-full p-0.5" style={{ background: `linear-gradient(135deg, ${tone}, hsl(var(--foreground) / .35))` }}>
        <ProfileAvatar config={post.avatar_config as never} creatorPhotoPath={post.profile_photo_path} label={name} className="h-11 w-11 rounded-full bg-background" />
      </button>
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => onOpen(name)} className="block max-w-full truncate text-left font-bold text-foreground hover:underline">{name} <span style={{ color: tone }} aria-label="Verified creator">✔</span></button>
        <p className="truncate text-[11px] text-muted-foreground">{postAge(post.created_at)} · {flagOf(post.country_code)} {post.country_code} · <span className="font-bold" style={{ color: tone }}>{CAT_LABEL[post.creator_category]}</span></p>
      </div>
      <button type="button" onClick={() => onOpen(name)} className="tap-target relative shrink-0 rounded-full border px-3 py-1.5 text-[10px] font-bold tracking-widest text-foreground hover:bg-foreground/5" style={{ borderColor: `color-mix(in srgb, ${tone} 60%, transparent)` }}>VIEW PAGE</button>
    </header>
    {caption && <p className="px-4 pb-3 text-[15px] leading-relaxed text-foreground"><span className={`whitespace-pre-wrap break-words ${full ? "" : "line-clamp-3"}`}>{caption}</span>{!full && caption.length > 160 && <button type="button" onClick={() => setFull(true)} className="font-bold text-muted-foreground hover:text-foreground">… more</button>}</p>}
    {post.media_path && !post.vault_preview && <Media path={post.media_path} type={post.media_type} />}
    {post.vault_preview && <div className="relative overflow-hidden">
      <div className="aspect-[4/5] w-full blur-xl" style={{ background: `radial-gradient(circle, ${tone}, transparent 75%)` }} />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/40 px-4 text-center">
        <p className="text-xs font-bold tracking-widest text-foreground">LOCKED VAULT PREVIEW</p>
        <Button onClick={() => onUnlock(name)} className="h-auto min-h-11 whitespace-normal">UNLOCK VAULT (1 BIT-TOKEN / 14 DAYS)</Button>
      </div>
    </div>}
    {!post.vault_preview && me !== post.creator_id && <div className="space-y-1 px-4 pt-3">
      <Button className="h-auto min-h-11 w-full whitespace-normal py-2" onClick={() => onUnlock(name)}>UNLOCK @{name.toUpperCase()} · 1 BIT-TOKEN</Button>
      <p className="text-center text-[11px] text-muted-foreground">Add their complete private vault to your library for 14 days of unlimited access.</p>
    </div>}
    <p className="flex items-center justify-between px-4 pt-3 text-xs text-muted-foreground"><span><span style={{ color: tone }}>♥</span> {likes}</span><button type="button" onClick={() => setOpen(o => !o)} className="hover:text-foreground hover:underline">{comments} {comments === 1 ? "comment" : "comments"}</button></p>
    <div className="mx-4 mt-2 flex gap-1 border-t border-border py-1">
      <button type="button" onClick={() => void toggleLike()} aria-pressed={liked} style={liked ? { color: tone } : undefined} className={action}>{liked ? "♥" : "♡"} LIKE</button>
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className={action}>COMMENT</button>
      <button type="button" onClick={() => void share()} className={action}>SHARE</button>
      <button type="button" onClick={() => onTip(name)} className={action} style={{ color: tone }}>TIP</button>
    </div>
    {open && <div className="px-4 pb-4"><Comments post={post} me={me} onCount={setComments} /></div>}
  </article>;
}

/** Shown while a country page has no posts yet: the layout of a post with an open place, never a made-up creator. */
function PreviewPost({ tone, page, place, creator, n }: { tone: string; page: string; place: string; creator: boolean; n: number }) {
  return <article data-testid="feed-preview-post" aria-label="Preview of a post" className="overflow-hidden rounded-2xl border border-dashed bg-card/70" style={{ borderColor: `color-mix(in srgb, ${tone} 40%, transparent)` }}>
    <header className="flex items-center gap-3 p-4 pb-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-dashed text-lg font-bold" style={{ borderColor: tone, color: tone }}>+</div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold text-foreground">OPEN SPOT {n}</p>
        <p className="truncate text-[11px] text-muted-foreground">COMING SOON · <span className="font-bold" style={{ color: tone }}>{page}</span> · {place}</p>
      </div>
    </header>
    <p className="px-4 pb-3 text-[15px] leading-relaxed text-muted-foreground">{creator ? `Your post could be the first one here. Fans who fly to ${place} land on this page.` : `The first ${page.toLowerCase()} creators from ${place} will post full videos, photos, and updates here.`}</p>
    <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden px-4" style={{ background: `radial-gradient(circle at 50% 38%, color-mix(in srgb, ${tone} 55%, transparent), transparent 62%), linear-gradient(160deg, hsl(var(--card)), hsl(var(--background)))` }}>
      <p className="text-center font-display text-2xl font-black tracking-[.18em] text-foreground/80">COMING SOON</p>
    </div>
    <div className="mx-4 flex gap-1 border-t border-border py-3 text-center text-[11px] font-bold tracking-widest text-muted-foreground/60" aria-hidden="true"><span className="flex-1">♡ LIKE</span><span className="flex-1">COMMENT</span><span className="flex-1">SHARE</span><span className="flex-1">TIP</span></div>
  </article>;
}

function Composer({ me, tone, onPosted }: { me: string; tone: string; onPosted: () => void }) {
  const [caption, setCaption] = useState("");
  const [teasers, setTeasers] = useState<{ id: string; title: string | null }[]>([]);
  const [mediaId, setMediaId] = useState("");
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => { void supabase.from("creator_media").select("id,title").eq("creator_id", me).eq("bucket", "teasers").order("created_at", { ascending: false }).limit(20).then(({ data }) => setTeasers(data ?? [])); }, [me]);
  const post = async () => {
    setBusy(true);
    const { error } = await supabase.from("feed_posts").insert({ creator_id: me, caption: caption.slice(0, 1000), media_id: mediaId || null, vault_preview: locked, country_code: "XX", creator_category: "women" });
    setBusy(false);
    if (error) toast.error(error.message.includes("APPROVED") ? "Posting opens after your age check is approved." : error.message.includes("COUNTRY") ? "Add your country and category in your profile first." : "Couldn't post. Try again.");
    else { setCaption(""); setMediaId(""); setLocked(false); setOpen(false); onPosted(); }
  };
  if (!open) return <button type="button" data-testid="feed-compose" onClick={() => setOpen(true)} className="flex min-h-14 w-full items-center gap-3 rounded-full border bg-card/80 px-4 text-left backdrop-blur hover:bg-card" style={{ borderColor: `color-mix(in srgb, ${tone} 55%, transparent)` }}>
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg font-bold text-background" style={{ background: tone }}>+</span>
    <span className="text-sm text-muted-foreground">What are you dropping today?</span>
  </button>;
  return <section className="rounded-2xl border bg-card/80 p-4 space-y-3" style={{ borderColor: tone }} aria-label="Create post">
    <h2 className="text-xs font-bold tracking-widest text-foreground">CREATE POST</h2>
    <Textarea value={caption} maxLength={1000} onChange={e => setCaption(e.target.value)} placeholder="Share an update with your fans…" aria-label="Post text" />
    <select value={mediaId} onChange={e => setMediaId(e.target.value)} aria-label="Add feed media" className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground">
      <option value="">No feed media</option>
      {teasers.map(t => <option key={t.id} value={t.id}>{t.title || "Feed post"}</option>)}
    </select>
    <label className="flex items-center gap-2 text-xs text-foreground"><input type="checkbox" checked={locked} onChange={e => setLocked(e.target.checked)} /> Show as a locked vault preview</label>
    <p className="text-[10px] text-muted-foreground">Posts go to your own country and category automatically.</p>
    <Button disabled={busy || (!caption.trim() && !mediaId && !locked)} onClick={() => void post()}>{busy ? "POSTING…" : "POST"}</Button>
  </section>;
}

export default function NewsFeed({ role, countryFilter, onCountry, onOpenCreator, initialTab = "latest", categories, onPreferences }: { role: "creator" | "customer"; /** The creator categories this member picked: only these are offered. Left out for creators. */ categories?: string[]; onPreferences?: () => void; countryFilter?: string; onCountry?: (code: string) => void; onOpenCreator?: (name: string) => void; initialTab?: FeedTab }) {
  // Members who never picked a globe colour get the DTT pink.
  const tone = usePageTone();
  const [me, setMe] = useState<string | null>(null);
  // No page asked for and none remembered: a creator opens on the category saved at sign-up.
  const fresh = useRef(!feedPage(window.location.search) && !localStorage.getItem("dtt_feed_category"));
  const [switching, setSwitching] = useState(false);
  // A shared link only opens its page for a member who picked it; otherwise the page they were last on stays.
  const [category, setCategory] = useState<FeedCategory>(() => { const asked = feedPage(window.location.search); return (asked && feedTabs(categories).some(c => c.id === asked) ? asked : null) ?? (localStorage.getItem("dtt_feed_category") as FeedCategory) ?? "women"; });
  const [tab, setTab] = useState<FeedTab>(initialTab);
  const [posts, setPosts] = useState<Post[]>([]);
  const [offset, setOffset] = useState(0);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  // Tapping the country label opens the globe; the choice stays on this feed unless the page owns the country.
  const [picked, setPicked] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const markets = useMemo(() => selectableCountries(), []);
  const chooseCountry = (code: string) => { if (onCountry) onCountry(code); else setPicked(code); };
  const country = feedCountry(onCountry ? countryFilter : picked ?? countryFilter);
  // A member only ever gets the categories they picked, in every country; a saved tab outside them falls back to their first pick.
  const tabs = feedTabs(categories), active = feedActive(category, categories);
  const scopeKey = `${role}|${country}|${active}|${tab}|${categories?.join(",") ?? "creator"}`;
  const currentScope = useRef(scopeKey);
  currentScope.current = scopeKey;
  const [loadedScope, setLoadedScope] = useState<string | null>(null);
  const visiblePosts = loadedScope === scopeKey ? posts : [];
  useEffect(() => { void supabase.auth.getUser().then(async ({ data }) => {
    const id = data.user?.id ?? null; setMe(id);
    if (!id || role !== "creator" || !fresh.current) return;
    const { data: own } = await supabase.from("profiles").select("vault_side").eq("user_id", id).maybeSingle();
    const side = own?.vault_side as FeedCategory | undefined;
    if (side && (FEED_PAGES as readonly string[]).includes(side) && fresh.current) setCategory(side);
  }); }, [role]);
  useEffect(() => { localStorage.setItem("dtt_feed_category", category); }, [category]);
  const load = useCallback(async (from: number) => {
    setLoading(true);
    const { data, error } = await supabase.rpc("get_feed_posts", { _country: country, _category: active, _tab: tab, _offset: from });
    if (currentScope.current !== scopeKey) return;
    setLoading(false);
    if (error) { toast.error("Couldn't load the feed."); return; }
    const rows = (data ?? []) as Post[];
    setPosts(p => from === 0 ? rows : [...p, ...rows.filter(row => !p.some(existing => existing.id === row.id))]); setLoadedScope(scopeKey); setOffset(from + rows.length); setMore(rows.length === 20);
  }, [country, active, tab, scopeKey]);
  useEffect(() => { void load(0); }, [load]);
  // Endless scrolling: the next page loads as the end of the list comes into view; the button stays for browsers without it.
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = end.current;
    if (!el || !more || loading || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(e => { if (e[0]?.isIntersecting) void load(offset); }, { rootMargin: "600px" });
    io.observe(el); return () => io.disconnect();
  }, [more, loading, offset, load]);
  const place = country === "WW" ? "Worldwide" : countryName(country, country);
  const page = FEED_CATEGORIES.find(c => c.id === active)?.label ?? "";
  // The star strip: each creator on this page once, in the order their posts appear.
  const stars = useMemo(() => { const seen = new Set<string>(); return visiblePosts.filter(p => !seen.has(p.creator_id) && seen.add(p.creator_id)).slice(0, 12); }, [visiblePosts]);
  const sharePage = async () => { await navigator.clipboard?.writeText(feedPageLink(DTT_PUBLIC_ORIGIN, country, active)); toast.success("Page link copied"); };
  const edge = `color-mix(in srgb, ${tone} 45%, transparent)`;
  const open = (n: string) => onOpenCreator?.(n);
  if (!tabs.length) return <div className="mx-auto w-full max-w-xl space-y-4 px-3 pb-10" data-testid="news-feed">
    <PageTitleCard as="h2" title={countryFeedTitle(country)}><p className="mt-3 text-sm text-foreground">No browsing categories selected. Your feed stays empty until you choose who you are looking for.</p>
      {onPreferences && <button type="button" onClick={onPreferences} className="mt-3 min-h-11 text-xs font-bold text-primary">CHANGE WHO I'M LOOKING FOR</button>}
    </PageTitleCard>
  </div>;
  return <div className="mx-auto w-full max-w-xl space-y-4 px-3 pb-10 sm:px-4" data-testid="news-feed">
    <PageTitleCard as="h2" title={countryFeedTitle(country)} top={<div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={() => setPicking(true)} aria-label="Choose a country on the globe" className="tap-target relative flex min-h-9 min-w-0 items-center gap-2 rounded-full border bg-background/55 px-3 py-1 text-xs font-bold tracking-wider text-foreground backdrop-blur hover:bg-background/75" style={{ borderColor: edge }}><DttGlobeIcon />{country !== "WW" && <span aria-hidden="true">{flagOf(country)}</span>}<span className="truncate uppercase">{place}</span><span aria-hidden="true">▾</span></button>
        <select aria-label="Quick country switch" value={country} onChange={event => chooseCountry(event.target.value)} className="min-h-11 w-full min-w-0 rounded-xl border border-border bg-background px-3 text-xs font-bold text-foreground sm:w-44">
          <option value="WW">Worldwide</option>
          {markets.map(market => <option key={market.code} value={market.code}>{countryName(market.code, market.name)}</option>)}
        </select>
      </div>}>
      <p data-testid="feed-page-title" className="mt-2 text-xs font-bold tracking-widest text-foreground/80" style={{ textShadow: "0 1px 10px hsl(var(--background))" }}>ENDLESS <span style={{ color: tone }}>{page}</span> · {place.toUpperCase()}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 pb-1">
        <button type="button" data-testid="feed-share-page" onClick={() => void sharePage()} className="tap-target relative text-[10px] font-bold tracking-widest text-foreground underline underline-offset-4">SHARE THIS PAGE</button>
        {/* The page comes from what was saved at sign-up; the other pages stay tucked away until asked for. */}
        {tabs.length > 1 && <button type="button" data-testid="feed-switch" aria-expanded={switching} onClick={() => setSwitching(o => !o)} className="tap-target relative text-[10px] font-bold tracking-widest text-foreground/80 underline underline-offset-4">SWITCH PAGE {switching ? "▴" : "▾"}</button>}
      </div>
      {switching && <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" role="tablist" aria-label="Category page">
        {tabs.map(c => <button key={c.id} type="button" role="tab" aria-selected={active === c.id} onClick={() => { fresh.current = false; setCategory(c.id); setSwitching(false); }} className={`min-h-11 rounded-xl border px-2 py-2 text-[11px] font-bold tracking-widest backdrop-blur transition-colors ${active === c.id ? "text-background" : "bg-background/60 text-foreground hover:bg-background/80"} ${c.id === "adaptive" ? "col-span-2 sm:col-span-4" : ""}`} style={active === c.id ? { background: tone, borderColor: tone } : { borderColor: "hsl(var(--foreground) / .18)" }}>{c.label}</button>)}
        {categories && onPreferences && <button type="button" data-testid="feed-picks" onClick={onPreferences} className="col-span-2 min-h-11 text-[10px] font-bold tracking-widest text-foreground/80 underline underline-offset-4 sm:col-span-4">CHANGE WHO I'M LOOKING FOR</button>}
      </div>}
    </PageTitleCard>
    {picking && <GlobePicker selected={country === "WW" ? "GLOBAL" : country} onSelect={chooseCountry} onClose={() => setPicking(false)} />}
    {me && <TrendingCreators country={country} category={active} place={place} page={page} tone={tone} viewer={me} onOpen={open} onTrending={() => setTab("trending")} />}
    <section aria-label={`Stars of ${place}`}>
      <h3 className="mb-2 px-1 text-[11px] font-bold tracking-widest text-muted-foreground">STARS OF {place.toUpperCase()}</h3>
      <div className="-mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-2 sm:-mx-4 sm:px-4" style={{ scrollbarWidth: "none" }}>
        {stars.map(p => { const n = p.display_name || "Creator"; return <button key={p.creator_id} type="button" data-testid="feed-star" onClick={() => open(n)} className="relative flex h-40 w-24 shrink-0 snap-start flex-col items-center justify-end overflow-hidden rounded-2xl border bg-card/80 p-2" style={{ borderColor: edge, backgroundImage: `linear-gradient(180deg, color-mix(in srgb, ${tone} 30%, transparent), transparent 70%)` }}>
          <span className="absolute top-3 rounded-full p-0.5" style={{ background: tone }}><ProfileAvatar config={p.avatar_config as never} creatorPhotoPath={p.profile_photo_path} label={n} className="h-16 w-16 rounded-full bg-background" /></span>
          <span className="w-full truncate text-center text-xs font-bold text-foreground">{n}</span>
        </button>; })}
        {Array.from({ length: Math.max(0, 5 - stars.length) }, (_, i) => <div key={i} data-testid="feed-open-spot" className="flex h-40 w-24 shrink-0 snap-start flex-col items-center justify-center gap-2 rounded-2xl border border-dashed bg-card/50 p-2 text-center" style={{ borderColor: edge }}>
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed text-lg font-bold" style={{ borderColor: tone, color: tone }}>+</span>
          <span className="text-[10px] font-bold leading-tight tracking-widest text-muted-foreground">OPEN SPOT<br />COMING SOON</span>
        </div>)}
      </div>
    </section>
    {role === "creator" && me && <Composer me={me} tone={tone} onPosted={() => void load(0)} />}
    <div className="sticky top-0 z-10 -mx-3 flex gap-1 border-y border-border bg-background/85 px-3 backdrop-blur sm:-mx-4 sm:px-4" role="tablist" aria-label="Feed order">
      {(["trending", "following", "latest"] as FeedTab[]).map(t => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`min-h-11 flex-1 border-b-2 py-3 text-[11px] font-bold tracking-widest ${tab === t ? "" : "border-transparent text-muted-foreground hover:text-foreground"}`} style={tab === t ? { color: tone, borderColor: tone } : undefined}>{t === "following" ? (role === "customer" ? "MY GIRLS / FOLLOWING" : "FOLLOWING") : t.toUpperCase()}</button>)}
    </div>
    {visiblePosts.map((p, i) => <Fragment key={p.id}>
      <PostCard post={p} me={me} tone={tone} onOpen={open} onTip={open} onUnlock={open} />
      {me && (i + 1) % 6 === 0 && tab !== "trending" && <TrendingCreators compact country={country} category={active} place={place} page={page} tone={tone} viewer={me} onOpen={open} onTrending={() => setTab("trending")} />}
    </Fragment>)}
    {loading && visiblePosts.length === 0 && <div className="h-64 animate-pulse rounded-2xl bg-card/60 motion-reduce:animate-none" aria-label="Loading the feed" />}
    {!loading && visiblePosts.length === 0 && <div data-testid="feed-preview" className="space-y-4">
      <p className="rounded-xl border px-3 py-2.5 text-center text-xs text-foreground" style={{ borderColor: edge }}>{tab === "trending" ? "No trending posts here yet. Choose LATEST to discover new creators." : <><span className="font-bold tracking-widest" style={{ color: tone }}>PREVIEW</span> · {tab === "following" ? "Posts from creators you follow will show here." : `No ${page.toLowerCase()} posts from ${place} yet. This is how the page will look.`}</>}</p>
      {tab === "latest" && [1, 2].map(n => <PreviewPost key={n} n={n} tone={tone} page={page} place={place} creator={role === "creator"} />)}
    </div>}
    <div ref={end} aria-hidden="true" />
    {more && <Button variant="outline" className="w-full" disabled={loading} onClick={() => void load(offset)}>{loading ? "LOADING…" : "LOAD MORE"}</Button>}
  </div>;
}
