import { useEffect, useRef, useState, type ReactNode } from "react";
import { Newspaper, BarChart3, CalendarDays, Crown, Eye, FileText, Flame, Gem, Globe2, Heart, Inbox, MessageCircle, Settings, ShieldCheck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GLOBE_DESTINATIONS, orbitPositions, orbitVisibility, type GlobeRole } from "@/lib/globeMenu";

const ICONS: Record<string, typeof Flame> = { flame: Flame, drafts: FileText, calendar: CalendarDays, requests: Inbox, verify: ShieldCheck, analytics: BarChart3, messages: MessageCircle, heart: Heart, gem: Gem, crown: Crown, feed: Newspaper, globe: Globe2, profile: UserRound, settings: Settings, eye: Eye };
interface Props { role: GlobeRole | null; tone: string; size: number; children: ReactNode; onPick: (id: string) => void }

/** Options travel a tilted orbit around the globe for both roles: near ones large and bright, far ones small and dim; swipe left or right to spin them. */
const GlobeOrbitMenu = ({ role, size, children, onPick }: Props) => {
  const [open, setOpen] = useState(false);
  const [rotation, setRotation] = useState(-Math.PI / 2);
  const [width, setWidth] = useState(() => window.innerWidth);
  const drag = useRef<{ x: number; r: number; moved: boolean } | null>(null);
  const lastTap = useRef(0);
  const items = role ? GLOBE_DESTINATIONS[role] : [];
  useEffect(() => {
    const resize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  useEffect(() => {
    if (!open || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0; let prev = performance.now();
    const tick = (now: number) => {
      if (!drag.current) setRotation(r => r - (now - prev) * 0.00025);
      prev = now; raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [open]);
  const radiusX = Math.min(size * 0.82, width / 2 - 54);
  // Without motion the options never travel, so none may stay hidden behind the globe.
  const still = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const positions = orbitPositions(items.length, rotation, radiusX, size * (items.length > 8 ? 0.42 : 0.34));
  return (
    <div className="relative" data-idle-interactive style={{ touchAction: open ? "none" : undefined }}
      onPointerDown={e => { if ((e.target as Element).closest("[data-orbit-item]")) return; drag.current = { x: e.clientX, r: rotation, moved: false }; }}
      onPointerMove={e => { const d = drag.current; if (!d) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 6) d.moved = true; if (open) setRotation(d.r - dx / 110); }}
      onPointerCancel={() => { drag.current = null; }}
      onPointerUp={e => {
        const d = drag.current; drag.current = null;
        if (d?.moved || !role || (e.target as Element).closest("[data-orbit-item]")) return;
        const now = Date.now();
        if (now - lastTap.current < 400) { lastTap.current = 0; setOpen(o => !o); } else lastTap.current = now;
      }}>
      <Button variant="ghost" className="relative h-auto shrink-0 rounded-full p-0 hover:bg-transparent" aria-label="DTT globe destinations" aria-expanded={open}
        title="Double-tap to open destinations" onClick={e => { if (e.detail === 0) setOpen(o => !o); }} data-testid="globe-orbit-globe">
        {children}
      </Button>
      {open && positions.map((p, i) => {
        const item = items[i]; const Icon = ICONS[item.icon];
        const shown = still ? 1 : orbitVisibility(p, size / 2);
        return <div key={item.id} className="absolute left-1/2 top-1/2 w-[96px] motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300"
          style={{ marginLeft: p.x - 48, marginTop: p.y - 24, zIndex: 20 + Math.round((p.depth + 1) * 10), opacity: (0.55 + (p.depth + 1) * 0.225) * shown, pointerEvents: shown < 0.4 ? "none" : undefined, transform: `scale(${0.7 + (p.depth + 1) * 0.2})`, willChange: "transform" }}>
          <Button type="button" variant="outline" size="icon" data-orbit-item aria-label={item.label} title={item.label} onClick={() => onPick(item.id)} style={{ animationDelay: `${i * -0.35}s` }}
            className="orbit-pulse mx-auto flex h-12 w-12 rounded-full border-primary/60 bg-card/95 text-foreground neon-glow-sm hover:bg-primary hover:text-primary-foreground">
            {Icon && <Icon className="h-5 w-5" />}
          </Button>
          <span className="pointer-events-none mt-1 block text-center text-[10px] font-bold leading-tight text-foreground">{item.label}</span>
        </div>;
      })}
    </div>
  );
};
export default GlobeOrbitMenu;