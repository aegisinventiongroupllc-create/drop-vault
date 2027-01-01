import { useEffect, useRef, useState, type ReactNode } from "react";
import { Newspaper, BarChart3, BookOpenCheck, CalendarDays, Copyright, Crown, Eye, FileText, Flame, Gamepad2, Gem, Globe2, Heart, Inbox, Info, Landmark, LockKeyhole, Mail, MapPinned, MessageCircle, MessageSquareText, RotateCcw, Rocket, Scale, ScrollText, Settings, ShieldCheck, TriangleAlert, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GLOBE_DESTINATIONS, orbitPositions, orbitVisibility, type GlobeDestination, type GlobeRole } from "@/lib/globeMenu";
import { legalOrbitPositions, legalSwipeOffset } from "@/lib/legalOrbit";

const ICONS: Record<string, typeof Flame> = { flame: Flame, drafts: FileText, calendar: CalendarDays, requests: Inbox, verify: ShieldCheck, analytics: BarChart3, messages: MessageCircle, heart: Heart, gem: Gem, crown: Crown, feed: Newspaper, globe: Globe2, profile: UserRound, settings: Settings, eye: Eye, about: Info, rules: Scale, document: ScrollText, privacy: LockKeyhole, refund: RotateCcw, aml: Landmark, risk: TriangleAlert, countries: MapPinned, complaints: MessageSquareText, records: BookOpenCheck, copyright: Copyright, contact: Mail, gaming: Gamepad2, rocket: Rocket };
interface Props { role: GlobeRole | null; tone: string; size: number; children: ReactNode; onPick: (id: string) => void; destinations?: GlobeDestination[]; compact?: boolean; singleTap?: boolean; /** Options are already out when the menu first appears. */ startOpen?: boolean }

/** Options travel a tilted orbit around the globe: near ones large and bright, far ones small and dim; swipe left or right to spin them. */
const GlobeOrbitMenu = ({ role, size, children, onPick, destinations, compact = false, singleTap = false, startOpen = false }: Props) => {
  const [open, setOpen] = useState(startOpen);
  // Non-compact menus open with the first destinations in front of the globe, never hidden behind it.
  const [rotation, setRotation] = useState(compact ? -Math.PI / 2 : Math.PI / 2);
  const [width, setWidth] = useState(() => window.innerWidth);
  const drag = useRef<{ x: number; r: number; moved: boolean } | null>(null);
  const lastTap = useRef(0);
  const hover = useRef(false);
  const suppressPickUntil = useRef(0);
  // A finger on the menu holds the options still for a moment, so a tap lands on the option it aimed at.
  const holdUntil = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  const items = destinations ?? (role ? GLOBE_DESTINATIONS[role] : []);
  useEffect(() => {
    const resize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  useEffect(() => {
    if (!open || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0; let prev = performance.now();
    const tick = (now: number) => {
      if (!drag.current && !hover.current && now >= holdUntil.current) setRotation(r => r + (now - prev) * (compact ? 0.0005 : -0.00025));
      prev = now; raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [open, compact]);
  const radiusX = Math.min(size * (compact ? 1.3 : 0.82), width / 2 - (compact ? 44 : 54));
  // Without motion the options never travel, so none may stay hidden behind the globe.
  const still = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Compact menus carry many labelled options: the near half swings low so neighbours never cover each other's words.
  const frontY = compact ? size * 1.14 : undefined;
  const radiusY = compact ? (still ? size * 1.14 : size * 0.5) : size * (items.length > 8 ? 0.39 : 0.34);
  const positions = orbitPositions(items.length, rotation, radiusX, radiusY, frontY);
  const itemWidth = compact ? 76 : 88;
  const trackWidth = Math.min(width - 32, size * 3);
  const frontPositions = legalOrbitPositions(items.length, rotation * 110, trackWidth);
  useEffect(() => {
    hover.current = false;
    if (open && compact) root.current?.scrollIntoView?.({ block: "nearest", behavior: still ? "auto" : "smooth" });
  }, [open, compact, still]);
  return (
    <div ref={root} className="relative text-center" data-idle-interactive
      style={{ touchAction: open ? (compact ? "pan-y" : "none") : undefined, ...(compact ? { width: trackWidth, marginTop: 30, marginBottom: open ? (still ? 336 : 96) : 8, scrollMarginTop: 40, scrollMarginBottom: still ? 350 : 116 } : {}) }}
      onPointerDown={e => { // A swipe may start on an option as well as on the globe; a swipe never counts as picking that option.
        if (open) holdUntil.current = performance.now() + 2500; drag.current = { x: e.clientX, r: rotation, moved: false }; }}
      onPointerMove={e => { const d = drag.current; if (!d) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 6) { d.moved = true; e.currentTarget.setPointerCapture?.(e.pointerId); } if (open) setRotation(compact ? legalSwipeOffset(d.r, dx) : d.r - dx / 110); }}
      onPointerCancel={() => { drag.current = null; }}
      onPointerUp={e => {
        const d = drag.current; drag.current = null;
        if (d?.moved) suppressPickUntil.current = Date.now() + 400;
        if (d?.moved || !items.length || (e.target as Element).closest("[data-orbit-item]")) return;
        const now = Date.now();
        // Single-tap menus answer the first tap and swallow the second of a double-tap, so both gestures do the same thing.
        if (singleTap) { if (now - lastTap.current < 400) lastTap.current = 0; else { lastTap.current = now; setOpen(o => !o); } }
        else if (now - lastTap.current < 400) { lastTap.current = 0; setOpen(o => !o); } else lastTap.current = now;
      }}>
      <Button variant="ghost" className="relative h-auto shrink-0 rounded-full p-0 hover:bg-transparent" aria-label="DTT globe destinations" aria-expanded={open}
        title={singleTap ? "Tap to open destinations" : "Double-tap to open destinations"} onClick={e => { if (e.detail === 0) setOpen(o => !o); }} data-testid="globe-orbit-globe">
        {children}
      </Button>
      {/* Members landing on the bare globe need one line saying how it opens; it leaves once the options are out. */}
      {!compact && !open && items.length > 0 && <p data-testid="globe-open-hint" className="pointer-events-none absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap text-[10px] font-bold tracking-[0.2em] text-foreground/75 [text-shadow:0_1px_4px_hsl(var(--background))]">{singleTap ? "TAP THE GLOBE" : "DOUBLE-TAP THE GLOBE"}</p>}
      {open && <div className={compact ? "pointer-events-none absolute inset-x-0 top-0 overflow-hidden" : "contents"} style={compact ? { height: still ? 460 : 260 } : undefined}>{positions.map((p, i) => {
        const item = items[i]; const Icon = ICONS[item.icon];
        const shown = still ? 1 : orbitVisibility(p, size / 2);
        // Compact options also fade on the far side, so only readable ones are on screen.
        const far = compact && !still ? Math.max(0, Math.min(1, 1 + p.depth * 6)) : 1;
        const opacity = (0.72 + (p.depth + 1) * 0.14) * shown * far;
        const scale = compact ? 0.75 + (p.depth + 1) * 0.125 : 0.8 + (p.depth + 1) * 0.11;
        const front = frontPositions[i];
        const x = compact ? (still ? (i % 3 - 1) * 108 : front.x) : p.x;
        const y = compact ? (still ? 108 + Math.floor(i / 3) * 78 : front.y) : p.y;
        const visible = !compact || still || front.visible;
        return <div key={item.id} className={`absolute left-1/2 top-1/2 ${compact ? "" : "motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300"}`}
          style={{ top: compact ? size / 2 : undefined, width: itemWidth, marginLeft: x - itemWidth / 2, marginTop: compact && !still ? y + size / 2 + 6 : y - 28, zIndex: compact ? 30 : 20 + Math.round((p.depth + 1) * 10), opacity: compact || still ? 1 : opacity, visibility: visible ? "visible" : "hidden", pointerEvents: compact ? (visible ? "auto" : "none") : shown < 0.4 ? "none" : undefined, transform: `scale(${compact ? 1 : scale})`, willChange: "transform" }}>
          {/* Icon and words are one control, so a finger can land on either. */}
          <Button type="button" variant="ghost" data-orbit-item aria-label={item.label} title={item.label} tabIndex={visible ? 0 : -1} onClick={() => { if (Date.now() >= suppressPickUntil.current) onPick(item.id); }}
            onPointerEnter={e => { if (e.pointerType !== "touch") hover.current = true; }} onPointerLeave={() => { hover.current = false; }}
            className="group flex h-auto w-full flex-col items-center gap-1 whitespace-normal rounded-xl p-0 hover:bg-transparent hover:text-foreground">
            <span style={{ animationDelay: `${i * -0.35}s` }} className={compact ? "flex h-11 w-11 items-center justify-center rounded-full border border-primary/60 bg-card/95 text-foreground neon-glow-sm group-hover:bg-primary group-hover:text-primary-foreground" : "orbit-orb orbit-pulse flex h-14 w-14 items-center justify-center rounded-full text-primary-foreground"}>
              {Icon && <Icon className={compact ? "h-5 w-5" : "h-6 w-6"} strokeWidth={compact ? 2 : 2.25} />}
            </span>
            <span className={compact ? "block text-center text-xs font-bold leading-tight text-foreground [text-shadow:0_1px_4px_hsl(var(--background))]" : "orbit-label"}>{compact ? item.compactLabel ?? item.label : item.label}</span>
          </Button>
        </div>;
      })}</div>}
    </div>
  );
};
export default GlobeOrbitMenu;
