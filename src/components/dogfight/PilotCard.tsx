import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { countryName } from "@/lib/siteTranslate";
import { buildGlow, craftOf } from "@/lib/shipBuild";
import { rankName } from "@/lib/galaxyCareer";
import { stationFeedLink } from "@/lib/stationVisit";
import { SHIP_SHOWCASE } from "@/lib/shipPictures";
import type { LobbyPilot } from "@/lib/matchLobby";
import type { GameIdentity } from "@/lib/gameIdentity";
import useGameIdentity from "@/hooks/useGameIdentity";
import GameProfileAvatar from "@/components/dogfight/GameProfileAvatar";
import AboutMe from "@/components/dogfight/AboutMe";
import FlagArt from "@/components/dogfight/FlagArt";
import { RankBars } from "@/components/dogfight/CareerPanels";
import MyFunFacts from "@/components/dogfight/FunFacts";

/** Your one DTT profile picture, not a second game-only portrait or suit. */
export function OwnLook({ glow, identity: supplied }: { glow: string; identity?: GameIdentity | null }) {
  const loaded = useGameIdentity();
  const identity = supplied === undefined ? loaded : supplied;
  return <GameProfileAvatar testId="own-profile-avatar" identity={identity} glow={glow} className="h-28 w-28" />;
}

type Props = { identity?: GameIdentity | null; pilot: LobbyPilot; mine: boolean; team?: string; /** The station flown from, used when the pilot has no country. */ station: string; /** This pilot's own career numbers. */ stats?: ReactNode; onClose: () => void };
/**
 * A roster pilot's public DTT identity, rank, country, craft and library link.
 * A real pilot may share a short-lived profile-picture link for this match; computer pilots always get the DTT badge.
 */
export default function PilotCard({ identity, pilot, mine, team, station, stats, onClose }: Props) {
  const close = useRef<HTMLButtonElement>(null);
  const glow = mine ? (identity ? buildGlow({ craft: pilot.craft, plasma: -1, glow: identity.color, country: null }) : buildGlow({ craft: pilot.craft, plasma: 0, glow: null, country: null }))
    : pilot.glow ? buildGlow({ craft: pilot.craft, plasma: -1, glow: pilot.glow, country: null }) : "hsl(var(--primary))";
  const craft = pilot.craft;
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
        {mine ? <OwnLook identity={identity} glow={glow} /> : <GameProfileAvatar testId="pilot-card-badge" photo={pilot.photo} name={pilot.callsign} glow={glow} className="h-28 w-28" />}
        <h3 translate="no" className="notranslate mt-3 flex items-center gap-2 font-display text-lg font-bold tracking-wider text-foreground"><RankBars bars={pilot.rank} />{pilot.callsign}</h3>
        <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-bold">
          <span translate="no" className="notranslate text-gold">{rankName(pilot.rank)}</span>
          <span className={pilot.ai ? "lobby-tag" : "lobby-tag lobby-tag-live"}>{kind}</span>
          {team && <span className="lobby-tag text-gold">{team}</span>}
        </p>
        <dl className="mt-3 grid w-full grid-cols-2 gap-2 text-left">
          <div className="pilot-card-fact"><dt>{GALAXY_COPY.representing}</dt><dd className="flex items-center gap-1.5"><FlagArt code={pilot.country} className="h-3.5 w-5 shrink-0" /><span translate="no" className="notranslate min-w-0 truncate">{pilot.country ? countryName(pilot.country, pilot.country) : "--"}</span></dd></div>
          <div className="pilot-card-fact grid items-center"><dd translate="no" className="notranslate truncate" data-testid="pilot-card-craft">{craftOf(craft).name}</dd></div>
        </dl>
        {mine && stats ? <div className="mt-3 w-full text-left" data-testid="pilot-card-stats">{stats}</div>
          : !mine && <p className="mt-3 text-[11px] leading-snug text-foreground/70">{GALAXY_COPY.pilotCardNote}</p>}
        {mine && <div className="mt-3 w-full"><AboutMe inline /></div>}
        {mine && <div className="mt-3 w-full"><MyFunFacts /></div>}
        <div className="mt-4 grid w-full grid-cols-2 gap-2">
          <Link to={stationFeedLink(pilot.country || station)} target="_blank" rel="noopener" data-testid="pilot-card-library" className="match-screen-button match-screen-go flex min-h-11 items-center justify-center px-2 py-1.5 text-center text-[11px] font-bold leading-tight tracking-wider">{GALAXY_COPY.viewLibrary}</Link>
          <button ref={close} type="button" data-testid="pilot-card-close" onClick={onClose} className="match-screen-button min-h-11 px-2 py-1.5 text-[11px] font-bold leading-tight tracking-wider">{GALAXY_COPY.backToMatch}</button>
        </div>
      </div>
    </section>
  </div>;
}

