import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { countryName } from "@/lib/siteTranslate";
import { buildGlow, craftOf, neonOf, type ShipBuild } from "@/lib/shipBuild";
import type { GameIdentity } from "@/lib/gameIdentity";
import { killRatio, rankBars, rankName, readCareer, standing, type Career } from "@/lib/galaxyCareer";
import { myCallsign } from "@/lib/matchLobby";
import { pilotShareLink, type SharedPilot } from "@/lib/pilotShare";
import { dashboardLink } from "@/lib/globeMenu";
import { SHIP_LIGHTS, SHIP_SHOWCASE } from "@/lib/shipPictures";
import FlagArt from "@/components/dogfight/FlagArt";
import { CareerCard, RankBars } from "@/components/dogfight/CareerPanels";
import { OwnLook } from "@/components/dogfight/PilotCard";
import AboutMe from "@/components/dogfight/AboutMe";
import MyFunFacts from "@/components/dogfight/FunFacts";

/** Sends the pilot's card link through the phone's share sheet, or copies it where there is none. The note says what happened. */
export function SharePilot({ pilot }: { pilot: SharedPilot }) {
  const [note, setNote] = useState("");
  const share = async () => {
    const url = pilotShareLink(pilot);
    try {
      if (navigator.share) await navigator.share({ title: "DTT Space Galaxy", text: `${pilot.name} · ${craftOf(pilot.craft).name}`, url });
      else { await navigator.clipboard.writeText(url); setNote(GALAXY_COPY.copied); }
    } catch (error) { if (!(error instanceof Error && error.name === "AbortError")) setNote(url); }
  };
  return <>
    <button type="button" data-testid="share-profile" onClick={() => void share()} className="match-screen-button match-screen-go min-h-11 w-full px-2 py-1.5 text-[11px] font-bold leading-tight tracking-wider">{GALAXY_COPY.shareProfile}</button>
    {note && <p role="status" data-testid="share-profile-note" translate="no" className="notranslate mt-1 break-all text-center text-[11px] font-semibold text-primary">{note}</p>}
  </>;
}

/**
 * The pilot's own profile, opened by tapping their picture: look, craft, stats, bio and likes, fun facts and a link to show it off.
 * Bio, likes and fun facts are saved to the signed-in account by their own forms; the picture is the same DTT profile picture used in the match.
 */
export default function MyPilotProfile({ identity, build, home, career = readCareer(), onClose }: { identity?: GameIdentity | null; build: ShipBuild; home?: string | null; career?: Career; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null), glow = identity ? neonOf(identity.color) : buildGlow(build), craft = craftOf(build.craft), now = standing(career.xp), name = identity?.name ?? myCallsign();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => { let live = true; void supabase.auth.getSession().then(({ data }) => { if (live) setSignedIn(!!data.session); }).catch(() => { if (live) setSignedIn(false); }); return () => { live = false; }; }, []);
  useEffect(() => {
    close.current?.focus();
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  const shared: SharedPilot = { name, country: home ?? "", craft: craft.id, glow, level: now.level, kills: career.kills, deaths: career.deaths, wins: career.wins };
  return createPortal(<div className="pilot-card-veil pilot-profile-veil" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-label={GALAXY_COPY.myProfile} data-testid="my-pilot-profile" className="pilot-card">
      <img src={SHIP_SHOWCASE[craft.id].small} alt="" aria-hidden="true" decoding="async" className="pilot-card-craft" />
      <img src={SHIP_LIGHTS[craft.id]} alt="" aria-hidden="true" decoding="async" className="pilot-card-craft craft-lights" />
      <div className="relative flex flex-col items-center px-4 pb-4 pt-5 text-center">
        <p className="mb-2 text-[10px] font-bold tracking-[.24em] text-primary">{GALAXY_COPY.myProfile}</p>
        <OwnLook identity={identity} glow={glow} />
        <h3 translate="no" className="notranslate mt-3 flex items-center gap-2 font-display text-lg font-bold tracking-wider text-foreground"><RankBars bars={rankBars(now.level)} />{name}</h3>
        <p translate="no" className="notranslate mt-1 text-[10px] font-bold text-gold">{rankName(rankBars(now.level))}</p>
        <dl className="mt-3 grid w-full grid-cols-2 gap-2 text-left">
          <div className="pilot-card-fact"><dt>{GALAXY_COPY.representing}</dt><dd className="flex items-center gap-1.5"><FlagArt code={home ?? ""} className="h-3.5 w-5 shrink-0" /><span translate="no" className="notranslate min-w-0 truncate">{home ? countryName(home, home) : "--"}</span></dd></div>
          <div className="pilot-card-fact grid items-center"><dd translate="no" className="notranslate truncate" data-testid="my-profile-craft">{craft.name}</dd></div>
        </dl>
        <div className="mt-3 w-full text-left" data-testid="my-profile-stats" data-ratio={killRatio(career)}><CareerCard career={career} /></div>
        {/* Bio, likes and age range: saved to the account; the form itself says who sees them. */}
        {signedIn && <div className="mt-3 w-full"><AboutMe inline /></div>}
        {signedIn && <div className="mt-3 w-full"><MyFunFacts /></div>}
        {signedIn === false && <div data-testid="my-profile-signin" className="mt-3 w-full rounded-xl border border-primary/40 px-3 py-3">
          <p className="text-xs leading-relaxed text-foreground">{GALAXY_COPY.profileSignIn}</p>
          <Link to="/?nointro=1" className="match-screen-button mt-2 flex min-h-11 items-center justify-center px-2 text-[11px] font-bold tracking-wider text-primary">{GALAXY_COPY.demoJoin}</Link>
        </div>}
        <div className="mt-4 w-full"><SharePilot pilot={shared} /></div>
        {/* One tap from the pilot back to the member's DTT profile; the link only picks the page, sign-in and gates still apply. */}
        {signedIn && <Link to={dashboardLink("profile")} data-testid="my-profile-dtt" className="match-screen-button mt-2 flex min-h-11 w-full items-center justify-center px-2 py-1.5 text-[11px] font-bold leading-tight tracking-wider text-primary">{GALAXY_COPY.backToProfile}</Link>}
        <button ref={close} type="button" data-testid="my-profile-close" onClick={onClose} className="match-screen-button mt-2 min-h-11 w-full px-2 py-1.5 text-[11px] font-bold leading-tight tracking-wider">{GALAXY_COPY.cancel}</button>
      </div>
    </section>
  </div>, document.body);
}
