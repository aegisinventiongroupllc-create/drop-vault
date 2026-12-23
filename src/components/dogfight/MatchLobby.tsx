import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { countryName } from "@/lib/siteTranslate";
import { craftOf, type CraftId } from "@/lib/shipBuild";
import { joinLobby, type LobbySeat } from "@/lib/dogfightSupabase";
import { GLOBAL_STATION, LOBBY, MODES, aiPool, buildRoster, myCallsign, revealed, rosterByCountry, seatsFor, stationsFor, type LobbyPilot, type ModeId } from "@/lib/matchLobby";
import { rankName } from "@/lib/galaxyCareer";
import { stationFeedLink } from "@/lib/stationVisit";
import StationSelect from "@/components/dogfight/StationSelect";
import FlagArt from "@/components/dogfight/FlagArt";
import { RankBars } from "@/components/dogfight/CareerPanels";
import { ArrowUpRight, Rocket } from "lucide-react";

type Props = { home?: string | null; craft: CraftId; rank: number; onPrime: () => void; onPulse: (last: boolean) => void; onDeploy: (station: string, mode: ModeId, roster: LobbyPilot[]) => void; /** The pilot's own stats, shown while the found match counts down. */ stats?: ReactNode };

function StationName({ code }: { code: string }) {
  if (code === GLOBAL_STATION) return <span>{GALAXY_COPY.globalOrbit}</span>;
  return <><span className="notranslate" translate="no">{countryName(code, code)}</span> <span>{GALAXY_COPY.station}</span></>;
}

function Seat({ pilot, mine = false, team }: { pilot?: LobbyPilot; mine?: boolean; /** Creators against fans: the team this seat flies for. */ team?: string }) {
  if (!pilot) return <li className="lobby-seat lobby-seat-open" aria-hidden="true"><span className="lobby-scan" /></li>;
  return <li className="lobby-seat" data-testid="lobby-seat" data-ai={pilot.ai || undefined} data-rank={pilot.rank} data-mine={mine || undefined} style={mine ? { borderLeftColor: "hsl(var(--primary))" } : undefined}>
    <p className="notranslate flex items-center gap-1.5 font-display text-[11px] font-bold text-foreground" translate="no">
      <RankBars bars={pilot.rank} />
      <span className="min-w-0 truncate">{pilot.callsign}</span>
    </p>
    <p className="mt-0.5 flex min-w-0 flex-wrap items-center gap-1 text-[9px] font-semibold leading-tight">
      <span translate="no" className="notranslate text-gold">{rankName(pilot.rank)}</span>
      <span className={pilot.ai ? "lobby-tag" : "lobby-tag lobby-tag-live"}>{mine ? GALAXY_COPY.you : pilot.ai ? GALAXY_COPY.cpu : pilot.badge === "creator" ? GALAXY_COPY.creatorBadge : GALAXY_COPY.fanBadge}</span>
      {team && <span data-testid="seat-team" className="lobby-tag text-gold">{team}</span>}
    </p>
    <p className="lobby-holo notranslate mt-0.5 truncate text-[9px]" translate="no">{craftOf(pilot.craft).name}</p>
  </li>;
}

/**
 * Station hub and Find Match lobby. Real pilots come from the separate game backend when it is connected;
 * otherwise, and for every open seat, computer pilots fill the roster. The match itself is the cockpit battle.
 */
export default function MatchLobby({ home, craft, rank, onPrime, onPulse, onDeploy, stats }: Props) {
  /** Any other country the pilot picked from the full list joins the station choices. */
  const [extra, setExtra] = useState<string | null>(null);
  const stations = useMemo(() => [...new Set([...stationsFor(home), ...(extra ? [extra] : [])])], [home, extra]);
  const picked = useRef(false);
  const [station, setStation] = useState(stations[0]);
  useEffect(() => { if (!picked.current || !stations.includes(station)) setStation(stations[0]); }, [stations]); // eslint-disable-line react-hooks/exhaustive-deps
  const [mode, setMode] = useState<ModeId>("tdm");
  const [stage, setStage] = useState<"idle" | "searching" | "locked">("idle");
  const [seats, setSeats] = useState<LobbyPilot[]>([]);
  const [shown, setShown] = useState(0);
  const [ping, setPing] = useState<number | null>(null);
  const [count, setCount] = useState<number>(LOBBY.countdown);
  const [badge, setBadge] = useState<"creator" | "fan">("fan");
  const callsign = useMemo(myCallsign, []);
  const roster = useRef<HTMLDivElement>(null), locked = useRef<LobbyPilot[]>([]);
  const [meId, setMeId] = useState("");
  const act = useRef({ onPulse, onDeploy }); act.current = { onPulse, onDeploy };
  const deployNow = useRef<() => void>(() => undefined);

  // The Creator badge is only shown for an account the main backend confirms is a creator. Signed-out visitors cause no request.
  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession(); const id = data.session?.user.id; if (!id) return;
        const { data: creator } = await supabase.rpc("has_role", { _user_id: id, _role: "creator" });
        if (current && creator === true) setBadge("creator");
      } catch { /* stays a fan badge */ }
    })();
    return () => { current = false; };
  }, []);

  useEffect(() => {
    if (stage !== "searching") return;
    const me: LobbyPilot = { id: globalThis.crypto?.randomUUID?.() ?? `local-${Date.now()}`, callsign, badge, craft, rank, country: home && /^[A-Z]{2}$/.test(home) ? home : "", ai: false };
    const pool = aiPool(Math.random, seatsFor(mode) - 1), real: LobbyPilot[] = [], began = performance.now();
    setMeId(me.id);
    let seat: LobbySeat | null = null, open = true;
    // Creators against fans is searched in one worldwide queue, so pilots from every country meet; the station only picks the sector flown in.
    void joinLobby(me, mode === "cvf" ? GLOBAL_STATION : station, mode, pilot => real.push(pilot)).then(joined => { if (!open) joined.leave(); else { seat = joined; setPing(joined.ping); } });
    const tick = () => {
      const elapsed = performance.now() - began, all = buildRoster(me, real, pool, mode).all;
      setSeats(all); locked.current = all; setShown(revealed(elapsed, all.length));
      if (elapsed >= LOBBY.fillMs) { setShown(all.length); setCount(LOBBY.countdown); setStage("locked"); }
    };
    tick(); const timer = window.setInterval(tick, 200);
    roster.current?.scrollIntoView?.({ block: "center", behavior: "smooth" });
    return () => { open = false; window.clearInterval(timer); seat?.leave(); };
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (stage !== "locked") return;
    act.current.onPulse(false);
    // The wait is long enough to look at stats or a creator feed, so only its last seconds tick.
    let left: number = LOBBY.countdown, gone = false;
    const go = () => { if (gone) return; gone = true; window.clearInterval(timer); act.current.onDeploy(station, mode, locked.current); };
    const timer = window.setInterval(() => {
      left -= 1; setCount(left);
      if (left <= 0) go(); else if (left <= LOBBY.beeps) act.current.onPulse(left === 1);
    }, 1000);
    deployNow.current = go;
    return () => { gone = true; window.clearInterval(timer); };
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  const busy = stage !== "idle";
  const find = () => { onPrime(); setPing(null); setSeats([]); setShown(0); setStage("searching"); };
  /** Everyone found so far, by country, highest rank first; seats still being filled show as scanning. */
  const groups = rosterByCountry(seats.slice(0, shown)), waiting = Math.max(0, seatsFor(mode) - Math.min(shown, seats.length));
  const chosen = MODES.find(item => item.id === mode) ?? MODES[0];
  /** Creators against fans: which team a seat flies for, from this pilot's own badge. */
  const teamOf = (pilot: LobbyPilot) => mode !== "cvf" ? undefined : (pilot.side === 0) === (badge === "creator") ? GALAXY_COPY.teamCreators : GALAXY_COPY.teamFans;

  return <section data-testid="match-lobby" className="lobby-panel lobby-command w-full text-left">
    <details className="lobby-station-settings px-4 pb-4 pt-4" open={busy}>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-xs font-bold tracking-wider text-foreground">
        <span>{GALAXY_COPY.dock}</span><span className="text-primary"><StationName code={station} /></span>
      </summary>
      <div className="flex items-center gap-3">
        <h2 className="lobby-holo shrink-0 text-[10px] font-bold tracking-[.2em]">{GALAXY_COPY.dock}</h2>
        <span className="lobby-section-line" aria-hidden="true" />
      </div>
      <div role="radiogroup" aria-label={GALAXY_COPY.dock} className="mt-3 grid grid-cols-2 gap-2">
        {stations.map(code => <button key={code} type="button" role="radio" aria-checked={station === code} disabled={busy} data-testid={`station-${code}`}
          onClick={() => { picked.current = true; setStation(code); }} className="lobby-chip lobby-station flex min-h-12 items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[11px] font-bold leading-tight">
          <span className="lobby-code notranslate" translate="no">{code === GLOBAL_STATION ? "GO" : code}</span>
          <span className="min-w-0 break-words"><StationName code={code} /></span>
        </button>)}
      </div>
      <StationSelect value={station} disabled={busy} onPick={code => { picked.current = true; setExtra(code); setStation(code); }} />

      <div className="mt-3 grid grid-cols-2 gap-2" data-testid="station-billboards">
        <Link to="/founding-creators" className="lobby-board lobby-action flex min-h-[4.5rem] flex-col justify-between rounded-xl px-3 py-2.5">
          <span className="lobby-holo text-[9px] font-bold tracking-widest"><StationName code={station} /></span>
          <span className="mt-1 text-[11px] font-bold leading-tight text-foreground">{GALAXY_COPY.featured}</span>
          <span className="mt-1 flex items-center justify-between gap-1 text-[10px] font-bold tracking-wider text-primary">{GALAXY_COPY.spaceOpen}<ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /></span>
        </Link>
        <Link to={stationFeedLink(station)} data-testid="station-feed" className="lobby-board lobby-action flex min-h-[4.5rem] flex-col justify-between rounded-xl px-3 py-2.5">
          <span className="lobby-holo text-[9px] font-bold tracking-widest"><StationName code={station} /></span>
          <span className="mt-auto flex items-end justify-between gap-1 pt-3 text-[11px] font-bold leading-tight text-primary">{GALAXY_COPY.openFeed}<ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" /></span>
        </Link>
      </div>
    </details>

    <div className="lobby-mission-settings px-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="lobby-holo text-[10px] font-bold tracking-[.2em]">{GALAXY_COPY.mode}</h2>
        <span className="lobby-mode-tag notranslate" translate="no">{chosen.tag}</span>
      </div>
      <div role="radiogroup" aria-label={GALAXY_COPY.mode} className="notranslate mt-3 grid grid-cols-2 gap-2" translate="no">
        {MODES.map(item => <button key={item.id} type="button" role="radio" aria-checked={mode === item.id} disabled={busy} onClick={() => setMode(item.id)}
          className="lobby-chip lobby-mode flex min-h-[4.5rem] flex-col items-start justify-between gap-2 rounded-xl px-3 py-2.5 text-left font-display text-[10px] font-bold tracking-wider">
          <span className="leading-relaxed">{item.name}</span><span className="lobby-mode-tag">{item.tag}</span>
        </button>)}
      </div>
      <div data-testid="mode-help" data-mode={mode} role="status" className="lobby-objective mt-3 px-3 py-3">
        <p className="text-[9px] font-bold tracking-[.2em] text-primary">{GALAXY_COPY.howToWin}</p>
        <p className="mt-1.5 text-sm font-semibold leading-relaxed text-foreground/90">{GALAXY_COPY[chosen.help]}</p>
      </div>

      {stage === "idle" && <button type="button" data-testid="find-match" aria-label={GALAXY_COPY.findMatch} onClick={find}
        className="lobby-find mt-4 flex min-h-14 w-full items-center justify-center gap-3 rounded-xl px-6 font-display text-sm font-bold tracking-[.16em]"><Rocket className="h-5 w-5" aria-hidden="true" />{GALAXY_COPY.findMatch}</button>}

      <div ref={roster}>
        {busy && <div className="mt-4" data-testid="lobby-roster">
          {stage === "searching" ? <div role="status" className="lobby-search flex items-center gap-2 rounded-xl px-2.5 py-2">
            <p className="min-w-0 flex-1 text-[10px] font-bold leading-tight tracking-wider">{GALAXY_COPY.searching}… <span className="notranslate text-primary" translate="no">{ping === null ? "LOCAL" : `${ping}ms PING`}</span></p>
            <button type="button" onClick={() => setStage("idle")} className="lobby-chip min-h-11 rounded-lg px-3 text-[11px] font-bold tracking-widest">{GALAXY_COPY.cancel}</button>
          </div> : <div role="status" data-testid="match-found" className="lobby-found rounded-xl px-3 py-3 text-center">
            <p className="font-display text-sm font-bold tracking-widest text-foreground">{GALAXY_COPY.matchFound}</p>
            <p className="mt-1 text-[10px] font-bold tracking-[.2em] text-primary">{GALAXY_COPY.deploying}</p>
            <p className="notranslate mt-1 font-display text-3xl font-bold tabular-nums text-foreground" translate="no" data-testid="match-count">{Math.floor(Math.max(0, count) / 60)}:{String(Math.max(0, count) % 60).padStart(2, "0")}</p>
            <p className="mt-2 text-xs font-semibold leading-snug text-foreground">{GALAXY_COPY.waitNote}</p>
            {stats && <div className="mt-2 text-left" data-testid="wait-stats">{stats}</div>}
            <div className="mt-2 grid grid-cols-2 gap-2">
              {/* A new tab, so the found match keeps counting down here. */}
              <Link to={stationFeedLink(station)} target="_blank" rel="noopener" data-testid="wait-feed" className="lobby-chip flex min-h-11 items-center justify-center rounded-lg px-2 py-1.5 text-center text-[11px] font-bold leading-tight tracking-wider text-primary">{GALAXY_COPY.openFeed}</Link>
              <button type="button" data-testid="deploy-now" onClick={() => deployNow.current()} className="lobby-chip min-h-11 rounded-lg px-2 py-1.5 text-[11px] font-bold leading-tight tracking-wider">{GALAXY_COPY.deployNow}</button>
            </div>
          </div>}
          <h3 className="lobby-holo mt-3 text-[11px] font-bold tracking-[.22em]">{GALAXY_COPY.roster}</h3>
          <div className="mt-1 grid gap-2">
            {groups.map(group => <div key={group.country || "none"} data-testid="roster-country" data-country={group.country} className="min-w-0">
              <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-widest text-primary">
                <FlagArt code={group.country} className="h-3.5 w-5" />
                <span translate="no" className="notranslate min-w-0 truncate">{group.country ? countryName(group.country, group.country) : "--"}</span>
                <span translate="no" className="notranslate text-foreground">{group.pilots.length}</span>
              </p>
              <ul className="mt-1 grid grid-cols-2 gap-1">{group.pilots.map(pilot => <Seat key={pilot.id} pilot={pilot} mine={pilot.id === meId} team={teamOf(pilot)} />)}</ul>
            </div>)}
            {waiting > 0 && <ul className="grid grid-cols-2 gap-1">{Array.from({ length: waiting }, (_, row) => <Seat key={row} />)}</ul>}
          </div>
          <p className="mt-2 text-[10px] leading-snug text-foreground">{GALAXY_COPY.backfill}</p>
        </div>}
      </div>
    </div>
  </section>;
}
