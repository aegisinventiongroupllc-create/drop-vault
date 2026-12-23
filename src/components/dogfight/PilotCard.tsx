import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { countryName } from "@/lib/siteTranslate";
import { buildGlow, craftOf, readBuild } from "@/lib/shipBuild";
import { rankName } from "@/lib/galaxyCareer";
import { stationFeedLink } from "@/lib/stationVisit";
import { SHIP_SHOWCASE } from "@/lib/shipPictures";
import { GUEST_PILOT, openPilotPortrait } from "@/lib/pilotPortrait";
import { choosePilotView, openPilotClip, pilotLookUrl, shownClip, shownPilotLooks, subscribeClip } from "@/lib/pilotClip";
import { helmetText, helmetView, type PilotView } from "@/lib/pilotHelmet";
import type { LobbyPilot } from "@/lib/matchLobby";
import PilotFace, { useHalo } from "@/components/dogfight/PilotFace";
import AboutMe from "@/components/dogfight/AboutMe";
import FlagArt from "@/components/dogfight/FlagArt";
import { RankBars } from "@/components/dogfight/CareerPanels";
import MyFunFacts from "@/components/dogfight/FunFacts";

/** This pilot's own look: their saved live clip when they made one, otherwise their badge. Both exist on this device only. */
export function OwnLook({ glow: jet }: { glow: string }) {
  const glow = useHalo(jet);
  const clip = useSyncExternalStore(subscribeClip, shownClip, () => null);
  const looks = useSyncExternalStore(subscribeClip, shownPilotLooks, () => null);
  const still = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    let current = true;
    // The clip and badge are kept per account, so the signed-in account's own are opened, or the visitor's.
    void supabase.auth.getSession().then(({ data }) => { if (!current) return; const owner = data.session?.user.id ?? GUEST_PILOT; openPilotPortrait(owner); void openPilotClip(owner); }).catch(() => undefined);
    return () => { current = false; };
  }, []);
  if (looks) {
    const view = helmetView(looks.view, looks.alwaysHelmet), url = pilotLookUrl(view), badge = looks.badges[view];
    return <div className="flex w-full flex-col items-center gap-2" data-testid="pilot-helmet-look" data-view={view}>
      {url && !still ? <video key={view} data-testid="pilot-card-clip" src={url} autoPlay loop muted playsInline data-view={view} className="pilot-card-clip motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300" style={{ borderColor: glow, boxShadow: `0 0 18px ${glow}`, aspectRatio: view === "full" ? "512 / 823" : "1" }} />
        : badge ? <img src={badge} alt="Your Cyber Pilot Suit" className="h-28 w-28 rounded-full border-2 object-cover" style={{ borderColor: glow }} /> : <PilotFace glow={jet} className="h-28 w-28" />}
      <div role="group" aria-label="Your helmet" className="flex flex-wrap justify-center gap-2">
        {(["full", "open", "closed"] as PilotView[]).filter(key => (!looks.alwaysHelmet || key !== "full") && (looks.clips[key] || looks.badges[key])).map(key => <button key={key} type="button" data-testid={`profile-helmet-${key}`} aria-pressed={view === key} onClick={() => void choosePilotView(key)} className="match-screen-button min-h-11 px-3 text-[10px] font-bold tracking-wider">{helmetText(key === "full" ? "HELMET OFF · FULL SUIT" : key === "open" ? "OPEN HELMET" : "CLOSE HELMET")}</button>)}
      </div>
      <label className="flex min-h-11 items-center gap-2 text-xs"><input type="checkbox" checked={looks.alwaysHelmet} onChange={e => void choosePilotView(view, e.target.checked)} />{helmetText("Always wear my helmet")}</label>
    </div>;
  }
  if (clip && !still) return <video data-testid="pilot-card-clip" src={clip} autoPlay loop muted playsInline className="pilot-card-clip motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300" style={{ borderColor: glow, boxShadow: `0 0 18px ${glow}` }} />;
  return <PilotFace glow={jet} className="h-28 w-28" />;
}

type Props = { pilot: LobbyPilot; mine: boolean; team?: string; /** The station flown from, used when the pilot has no country. */ station: string; /** This pilot's own career numbers. */ stats?: ReactNode; onClose: () => void };
/**
 * The card that opens when a name in the match roster is pressed: look, rank, country, craft and a way to that country's creator libraries.
 * Only this pilot's own picture is shown; other pilots' pictures stay on their devices and are never sent to the lobby.
 */
export default function PilotCard({ pilot, mine, team, station, stats, onClose }: Props) {
  const close = useRef<HTMLButtonElement>(null), glow = mine ? buildGlow(readBuild()) : "hsl(var(--primary))", craft = craftOf(pilot.craft);
  useEffect(() => {
    close.current?.focus();
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  const kind = mine ? GALAXY_COPY.you : pilot.ai ? GALAXY_COPY.cpu : pilot.badge === "creator" ? GALAXY_COPY.creatorBadge : GALAXY_COPY.fanBadge;
  return <div className="pilot-card-veil" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-label={pilot.callsign} data-testid="pilot-profile-card" data-mine={mine || undefined} className="pilot-card">
      <img src={SHIP_SHOWCASE[pilot.craft].small} alt="" aria-hidden="true" decoding="async" className="pilot-card-craft" />
      <div className="relative flex flex-col items-center px-4 pb-4 pt-5 text-center">
        {mine ? <OwnLook glow={glow} /> : <span data-testid="pilot-card-badge" className="grid h-28 w-28 place-items-center rounded-full border-2 border-primary bg-background/70 shadow-[0_0_18px_hsl(var(--primary)/.7)]"><span aria-hidden="true" translate="no" className="notranslate font-display text-2xl font-black tracking-wider text-primary">DTT</span></span>}
        <h3 translate="no" className="notranslate mt-3 flex items-center gap-2 font-display text-lg font-bold tracking-wider text-foreground"><RankBars bars={pilot.rank} />{pilot.callsign}</h3>
        <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-bold">
          <span translate="no" className="notranslate text-gold">{rankName(pilot.rank)}</span>
          <span className={pilot.ai ? "lobby-tag" : "lobby-tag lobby-tag-live"}>{kind}</span>
          {team && <span className="lobby-tag text-gold">{team}</span>}
        </p>
        <dl className="mt-3 grid w-full grid-cols-2 gap-2 text-left">
          <div className="pilot-card-fact"><dt>{GALAXY_COPY.representing}</dt><dd className="flex items-center gap-1.5"><FlagArt code={pilot.country} className="h-3.5 w-5 shrink-0" /><span translate="no" className="notranslate min-w-0 truncate">{pilot.country ? countryName(pilot.country, pilot.country) : "--"}</span></dd></div>
          <div className="pilot-card-fact grid items-center"><dd translate="no" className="notranslate truncate" data-testid="pilot-card-craft">{craft.name}</dd></div>
        </dl>
        {mine && stats ? <div className="mt-3 w-full text-left" data-testid="pilot-card-stats">{stats}</div>
          : !mine && <p className="mt-3 text-[11px] leading-snug text-foreground/70">{GALAXY_COPY.pilotCardNote}</p>}
        {/* A signed-in pilot's own fun facts, editable while the match counts down. */}
        {mine && <div className="mt-3 w-full"><AboutMe inline /></div>}
        {mine && <div className="mt-3 w-full"><MyFunFacts /></div>}
        <div className="mt-4 grid w-full grid-cols-2 gap-2">
          {/* A new tab, so the match keeps counting down here; the feed applies its own sign-in, 18+ and entry checks. */}
          <Link to={stationFeedLink(pilot.country || station)} target="_blank" rel="noopener" data-testid="pilot-card-library" className="match-screen-button match-screen-go flex min-h-11 items-center justify-center px-2 py-1.5 text-center text-[11px] font-bold leading-tight tracking-wider">{GALAXY_COPY.viewLibrary}</Link>
          <button ref={close} type="button" data-testid="pilot-card-close" onClick={onClose} className="match-screen-button min-h-11 px-2 py-1.5 text-[11px] font-bold leading-tight tracking-wider">{GALAXY_COPY.backToMatch}</button>
        </div>
      </div>
    </section>
  </div>;
}
