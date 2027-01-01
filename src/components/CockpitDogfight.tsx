import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import NeonCountryFlag from "@/components/NeonCountryFlag";
import GalaxyFlightGame from "@/components/GalaxyFlightGame";
import { loadFlagArt } from "@/lib/flagArt";
import { CUSTOMER_WAITLIST_URL } from "@/lib/foundingInvitation";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { DF, GAME, HALOS, newDogfight, scoreboard, teamsLeft, type Dogfight, type GameMode, type DogfightEvent, type PerkKind, type Pilot, type Power, type ScoreRow } from "@/lib/dogfight";
import { gravityLean, mouseStick, newControls, screenLean, tapBoost, tapBrake, thumbStick, tiltThrottle, type Rig } from "@/lib/dogfightControls";
import { DogfightAudio, savedLaserSound } from "@/lib/dogfightAudio";
import { readTally, recordFlight, type Tally } from "@/lib/dogfightTally";
import { beginFlight, loadMyRecord, loadStandings, loadStations, saveFlight, standingsFor, type CountryRecord } from "@/lib/galaxyRecords";
import { recordSkill } from "@/lib/matchLobby";
import { levelFor, mergeAccount, readCareer, recordCareerFlight, saveCareer, standing, type Career } from "@/lib/galaxyCareer";
import { stationScale, type StationCount } from "@/lib/galaxyStations";
import { CareerCard, FlightLog, ScoreTable } from "@/components/dogfight/CareerPanels";
import StationGrowthNote from "@/components/dogfight/StationGrowthNote";
import StationDock from "@/components/dogfight/StationDock";
import SpaceComms from "@/components/dogfight/SpaceComms";
import { adoptSeek } from "@/lib/spaceMeet";
import { canDock, canLand, chooseWarp, hitBearing, lowSupplies, padGuide, shipNear, type Supply } from "@/lib/dogfight";
import StationSelect from "@/components/dogfight/StationSelect";
import { countryFeedTitle } from "@/lib/feed";
import { loadFlagArt as loadScreenFlag } from "@/lib/flagArt";
import { DTT_SKY_PALETTE, loadCountryPalette } from "@/lib/countryColors";
import { stationFeedLink, stationVisit } from "@/lib/stationVisit";
import { watchExplorers } from "@/lib/dogfightSupabase";
import { uiTranslation } from "@/lib/uiTranslation";
import { getAutoLang } from "@/lib/siteTranslate";
import { SCREEN_REFRESH_MS, loadSpaceFeed, paintFeedScreen, paintFeedStrip, type ScreenFeed } from "@/lib/spaceFeed";
import ShipHangar from "@/components/dogfight/ShipHangar";
import { SHIP_LIGHTS, SHIP_SHOWCASE } from "@/lib/shipPictures";
import MatchLobby from "@/components/dogfight/MatchLobby";
import GameGuide from "@/components/dogfight/GameGuide";
import { GLOBAL_STATION, aiPool, myCallsign, seededRandom, type LobbyPilot } from "@/lib/matchLobby";
import { openLive, type LiveSeat } from "@/lib/liveClient";
import RadarScope from "@/components/dogfight/RadarScope";
import ExploreGuide from "@/components/dogfight/ExploreGuide";
import { buildGlow, craftOf, readBuild, saveBuild, shipStats, type ShipBuild } from "@/lib/shipBuild";
import PilotFace from "@/components/dogfight/PilotFace";
import { countryFlag } from "@/lib/countryOptions";
import { visitorCountry } from "@/lib/shootingStars";
import { supabase } from "@/integrations/supabase/client";
import SuggestionBox from "@/components/SuggestionBox";
import { welcomePilot } from "@/lib/galaxyDemo";
import { countryName } from "@/lib/siteTranslate";

const DogfightScene = lazy(() => import("@/components/dogfight/DogfightScene"));
const SHARE_URL = "https://dropthatthing.com/galaxy";
type Phase = "ready" | "flying" | "won" | "down";
/** How long after a full stop the pilot can still open comms, in milliseconds. */
const TALK_WINDOW = 4000;
/** Milliseconds without a press before the secondary controls tuck away. */
const CRUISE_AFTER = 4000;
const GAME_KEYS = new Set(["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE", "KeyC", "KeyB", "KeyZ", "ShiftLeft", "ShiftRight"]);
/** Short markings that match the cockpit instruments, the same in every language. */
const POWER_CODES = ["WPN", "SHD", "ENG"] as const;
/** Perk markings, the same in every language like the weapon codes; the start screen explains them in the visitor's language. */
const PERK_CODES: Record<PerkKind, string> = { armor: "INVINCIBLE", salvo: "2X TORPEDOES", ghost: "INVISIBLE" };
/** How long the shot-down pilot watches the winner fly by before the result card opens. */
const FLYBY_MS = 4500;
const ALERTS = ["clear", "lock", "launch"] as const;
/** Seconds of torpedo flight the timing bar shows from end to end. */
const TIMER_SPAN = 2.5;

/** A computer pilot's home flag and call sign, as shown when they are shot down or win the fight. */
function PilotTag({ pilot, large = false }: { pilot: Pilot; large?: boolean }) {
  const [art, setArt] = useState<string | null>(null);
  useEffect(() => { let current = true; setArt(null); if (pilot.country) void loadFlagArt(pilot.country).then(url => { if (current) setArt(url); }); return () => { current = false; }; }, [pilot.country]);
  return <span className="notranslate inline-flex items-center justify-center gap-2" translate="no" data-testid="pilot-tag">
    {art ? <img src={art} alt={pilot.country} className={`${large ? "h-9 w-12" : "h-5 w-7"} rounded-sm border border-foreground/40 object-cover`} /> : pilot.country ? <span aria-hidden="true">{countryFlag(pilot.country)}</span> : null}
    <span className={`font-display font-bold tracking-wider ${large ? "galaxy-neon text-2xl" : ""}`}>{pilot.name}</span>
  </span>;
}

/** A computer pilot's badge: the first letters of the call sign, like a stencilled squadron marking. */
const pilotMark = (name: string) => name.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "DT";
/** What the game in play asks for right now: how far the beacon, hub or zone is, and the count so far. */
type GoalRead = { mode: GameMode; carrying: boolean; score: number; held: number; dist: number; mine: number; theirs: number };
type TargetRead = { pilot: Pilot; hull: number; range: number; speed: number };

/** Who is in the target box: their badge, flag and call sign, and live readings of their jet. */
function TargetCard({ target, color, cpu }: { target: TargetRead; color?: string; cpu: string }) {
  return <div data-testid="target-card" role="status" className="hud-panel w-40 px-2 py-1.5 text-left" style={color ? { borderColor: color, boxShadow: `0 0 14px ${color}99` } : undefined}>
    <div className="flex items-center gap-2">
      <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary bg-background/70 font-display text-xs font-bold tracking-wider text-foreground" style={color ? { borderColor: color } : undefined}>{pilotMark(target.pilot.name)}</span>
      <div className="min-w-0 text-xs leading-tight"><PilotTag pilot={target.pilot} /><p className="hud-label text-[8px]">{cpu}</p></div>
    </div>
    <dl translate="no" className="notranslate mt-1 grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-0.5 text-[10px] font-bold tracking-widest">
      <dt>HULL</dt><dd className="h-1.5 overflow-hidden rounded-full bg-foreground/20"><span className="block h-full rounded-full bg-primary" style={{ width: `${Math.round(target.hull * 100)}%` }} /></dd>
      <dt>RNG</dt><dd className="text-foreground">{(target.range / 100).toFixed(1)} KM</dd>
      <dt>SPD</dt><dd className="text-foreground">{Math.round(target.speed * 10)}</dd>
    </dl>
  </div>;
}

function canRender3d() {
  try { const probe = document.createElement("canvas"); return !!(probe.getContext("webgl2") || probe.getContext("webgl")); } catch { return false; }
}
/** A scene parked in the quiet drift used behind the start and end cards. */
function goalRead(s: Dogfight): GoalRead | null {
  if (s.mode === "tdm" || s.mode === "explore" || s.phase !== "fight") return null;
  const gap = (at: { x: number; y: number; z: number }) => Math.hypot(at.x - s.pos.x, at.y - s.pos.y, at.z - s.pos.z);
  return { mode: s.mode, carrying: s.carrying, score: s.score, held: Math.floor(s.held), dist: Math.round(s.goal ? gap(s.goal) : Math.min(...HALOS.map(gap))), ...teamsLeft(s) };
}
function parked(): Dogfight { const state = newDogfight(); state.phase = "won"; state.waveIn = Infinity; return state; }

/**
 * First-person cockpit dogfight: a free look at a future DTT game. Nothing is saved, bought or won.
 * The view never leaves the pilot's seat. Phones without 3D support get the simple flight instead.
 */
/** Filming view: with ?clean in the address the controls work but are not drawn. It changes nothing about the fight. */
/** Only a country-specific return from the feed resumes flight. A visitor's bare ?explore keeps the hangar open until they launch. */
const exploreLink = () => {
  if (typeof window === "undefined") return null;
  const code = new URLSearchParams(window.location.search).get("explore");
  return code ? { code: stationVisit(`?station=${code}`) } : null;
};
const CLEAN_VIEW = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("clean");

export default function CockpitDogfight() {
  const supported = useMemo(canRender3d, []);
  const touch = useMemo(() => window.matchMedia?.("(pointer: coarse)").matches ?? false, []);
  const stage = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [exploreEntry] = useState(() => new URLSearchParams(window.location.search).has("explore"));
  const [ready, setReady] = useState(false);
  const [banner, setBanner] = useState("");
  const [bannerPilot, setBannerPilot] = useState<Pilot | null>(null);
  const [killer, setKiller] = useState<Pilot | "rock" | "solid" | null>(null);
  const [tally, setTally] = useState<Tally>(() => readTally());
  const [kills, setKills] = useState(0);
  /** The pilot's level, rank and flight history; what the last flight added; and that round's scoreboard. */
  const [career, setCareer] = useState<Career>(() => readCareer());
  const [gain, setGain] = useState<{ xp: number; leveled: boolean } | null>(null);
  const [board, setBoard] = useState<ScoreRow[]>([]);
  const callsign = useMemo(myCallsign, []);
  /** Active members per country: the sector's station is drawn at the size its country has earned. */
  const [stations, setStations] = useState<StationCount[]>([]);
  useEffect(() => { let current = true; void loadStations().then(rows => { if (current) setStations(rows); }).catch(() => undefined); return () => { current = false; }; }, []);
  const [build, setBuild] = useState<ShipBuild>(() => readBuild());
  const changeBuild = (next: ShipBuild) => { setBuild(next); saveBuild(next); };
  const craft = craftOf(build.craft);
  const [muted, setMuted] = useState(false);
  const [power, setPower] = useState<Power>(0);
  const [view, setView] = useState<"cockpit" | "aerial">("cockpit");
  const [gauges, setGauges] = useState({ linked: false, shield: 1, hull: 1, heat: 0, heavy: 0, speed: 0, throttle: 0, armed: false, lock: 0, target: null as TargetRead | null, perk: null as PerkKind | null, perkLeft: 0, halo: false, charge: 1, dock: false, stopped: false, goal: null as GoalRead | null, low: [] as Supply[], padDist: 0, padTurn: 0, rivals: 0, hazard: null as { distance: number; eta: number } | null, respawn: 0 });
  const [tall, setTall] = useState(false);
  const [located, setHome] = useState<string | undefined>(() => visitorCountry());
  /** The flag this pilot flies for: their own pick, otherwise the country the device is in. */
  const home = build.country ?? located;
  /** The station the pilot deployed from; its name is on the orbital billboards. */
  const [sector, setSector] = useState<string | null>(null);
  const sectorCode = sector ?? home ?? GLOBAL_STATION;
  // The country a wormhole jump is heading for: its colours fill the tunnel and are already on the far side's structures at arrival.
  const [jump, setJump] = useState<string | null>(null);
  const colorCode = jump ?? sectorCode;
  const sectorName = sectorCode === GLOBAL_STATION ? "GLOBAL ORBIT" : `${countryName(sectorCode, sectorCode).toUpperCase()} STATION`;
  const [shareNote, setShareNote] = useState("");
  const [records, setRecords] = useState<CountryRecord[]>([]);
  const [guest, setGuest] = useState(false);
  const homeRef = useRef(home); homeRef.current = home;
  const grow = stationScale(stations.find(row => row.country === sectorCode)?.members ?? 0);
  /** A finished flight joins the signed-in pilot's country record; everyone then sees the country standings. */
  /** The last match flown, so FLY AGAIN plays the same game, and whether this pilot flies for the creators' team. */
  const lastMatch = useRef<{ roster?: LobbyPilot[]; mode: GameMode }>({ mode: "tdm" });
  const [creatorSide, setCreatorSide] = useState(false);
  /** Explore flight: on while it is flown, whether the craft is over the landing pad, and the view to give back after a light-speed jump. */
  const [explore, setExplore] = useState(false), [land, setLand] = useState(false);
  const viewBefore = useRef<"cockpit" | "aerial" | null>(null);
  const linkViewBefore = useRef<"cockpit" | "aerial" | null>(null);
  /** Held at the pick-any-country wormhole: the list is open, and the country chosen so far. */
  const [choosing, setChoosing] = useState(false), [pick, setPick] = useState("");
  const fileFlight = (kills: number, won: boolean) => {
    void saveFlight(homeRef.current, kills, won).then(result => { setGuest(result === "guest"); return loadStandings(); }).then(setRecords).catch(() => undefined);
  };
  const [thumb, setThumb] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const bannerTimer = useRef<number>();
  // Anyone flies as often as they like without an account. A new pilot is sent the welcome email once.
  const [pilot, setPilot] = useState<{ known: boolean; id: string | null; creator: boolean }>({ known: false, id: null, creator: false });
  useEffect(() => {
    let current = true;
    const seen = (id: string | null) => {
      if (!current) return;
      setPilot(was => ({ known: true, id, creator: id === was.id ? was.creator : false }));
      if (!id) return;
      void welcomePilot(id);
      // Who a visitor said they are looking for before signing in is saved to their account once they are in.
      void adoptSeek();
      // A signed-in pilot's saved rank follows them to this device.
      void loadMyRecord().then(saved => { if (current && saved) setCareer(was => { const next = mergeAccount(was, saved); if (next !== was) saveCareer(next); return next; }); }).catch(() => undefined);
      void Promise.resolve(supabase.rpc("has_role", { _user_id: id, _role: "creator" })).then(({ data }) => { if (current && data === true) setPilot(was => was.id === id ? { ...was, creator: true } : was); }).catch(() => undefined);
    };
    void supabase.auth.getSession().then(({ data }) => seen(data.session?.user.id ?? null)).catch(() => seen(null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => seen(session?.user.id ?? null));
    return () => { current = false; data.subscription.unsubscribe(); };
  }, []);
  /** Shot down by a pilot: the result card waits while the winner flies by. */
  const [watching, setWatching] = useState(false);
  const watchTimer = useRef<number>();

  /** When the pilot last pressed anything: the controls stay out for CRUISE_AFTER after it. */
  const touchedAt = useRef(0);
  const dockRef = useRef<() => void>(() => undefined), boostRef = useRef<(at?: number) => void>(() => undefined), talkRef = useRef<() => void>(() => undefined);
  /** When the craft last stood completely still: comms can be opened for a few seconds after, so a thumb can leave STOP to press it. */
  const stoppedAt = useRef(-1e9);
  const rig = useRef<Rig>();
  if (!rig.current) rig.current = { state: parked(), controls: newControls(touch), calm: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, audio: null, flag: null, flagVersion: 0, clean: CLEAN_VIEW, view: "cockpit", rearFrame: null, onEvent: () => undefined };
  const game = rig.current;

  /** Reset this sector's destination choices and preserve the shared feed screen. */
  const openGates = () => { game.explore = { codes: [], version: (game.explore?.version ?? 0) + 1, screen: game.explore?.screen ?? null, strip: game.explore?.strip ?? null, screenVersion: game.explore?.screenVersion ?? 0 }; };
  useEffect(() => {
    if (!explore || phase !== "flying") return;
    return watchExplorers(sectorCode, count => { game.state.explorers = count; });
  }, [explore, phase, sectorCode, game]);
  const announce = (text: string, pilot: Pilot | null = null) => { setBanner(text); setBannerPilot(pilot); window.clearTimeout(bannerTimer.current); bannerTimer.current = window.setTimeout(() => setBanner(""), 2200); };
  game.onEvent = (event: DogfightEvent, state: Dogfight) => {
    if (event === "wave") announce(`${GALAXY_COPY.wave} ${state.wave}`);
    else if (event === "cleared") announce(GALAXY_COPY.waveCleared);
    else if (event === "power") setPower(state.power);
    else if (event === "boom") { setKills(state.kills); if (state.lastDown) announce(GALAXY_COPY.downed, state.lastDown); }
    else if (event === "shardHit") announce(GALAXY_COPY.crystalHit);
    else if (event === "dodge" || event === "evade") announce(GALAXY_COPY.dodged);
    else if (event === "incoming") announce(GALAXY_COPY.incoming);
    else if (event === "locking") announce(GALAXY_COPY.lockingOn, state.threat?.by ?? null);
    else if (event === "torpedo") announce(GALAXY_COPY.torpedo, state.torpedoes[state.torpedoes.length - 1]?.by ?? null);
    else if (event === "spun") announce(GALAXY_COPY.dodged);
    else if (event === "perk" && state.perk) announce(PERK_CODES[state.perk]);
    else if (event === "haloIn") announce(GALAXY_COPY.halo);
    else if (event === "low") announce(GALAXY_COPY.lowSupplies);
    else if (event === "link") { game.controls.brakeLock = false; setStopOn(false); linkViewBefore.current = game.view; game.view = "cockpit"; setView("cockpit"); }
    else if (event === "unlink") { if (linkViewBefore.current) { game.view = linkViewBefore.current; setView(linkViewBefore.current); linkViewBefore.current = null; } }
    // A wormhole jump is always watched from the pilot's seat, like a film; the view chosen before comes back on the far side.
    else if (event === "warpPick") { if (document.pointerLockElement) document.exitPointerLock(); setThumb(null); setPick(""); setChoosing(true); }
    else if (event === "warpIn") { viewBefore.current = game.view; game.view = "cockpit"; setView("cockpit"); announce(GALAXY_COPY.lightSpeed); }
    else if (event === "warpOut") {
      const code = game.explore?.codes[state.arrived];
      if (code) { setSector(code); openGates(); announce(countryFeedTitle(code)); }
      setJump(null);
      if (viewBefore.current) { game.view = viewBefore.current; setView(viewBefore.current); viewBefore.current = null; }
    }
    else if (event === "grab") announce(GALAXY_COPY.objCarry);
    else if (event === "capture") announce(`${GALAXY_COPY.objBeacon} ${state.score}/${GAME.beacons}`);
    else if (event === "zone") announce(GALAXY_COPY.objZone);
    else if (event === "respawn") {
      game.controls.keys.clear(); game.controls.boostLock = false; game.controls.brakeLock = false; game.controls.boostBtn = false; game.controls.brakeBtn = false; game.controls.fireBtn = false; game.controls.altBtn = false; game.controls.missileQ = false; game.controls.zoomBtn = false;
      setBoostLock(false); setStopOn(false); setZoomOn(false); setKiller(null); setBanner("");
    }
    else if (event === "won" || event === "down") { setKills(state.kills); setKiller(event === "down" ? state.downedBy : null);
      // An environment crash is a short return, not the end of the flight or a career loss.
      if (event === "down" && state.respawn) { setBanner(""); return; }
      // The career is read before the old kill count is updated, so a first flight is not counted twice.
      const before = levelFor(readCareer().xp), next = recordCareerFlight(state.kills, event === "won"); setTally(recordFlight(state.kills));
      recordSkill(event === "won", state.kills, lastMatch.current.roster); setCareer(next); setGain({ xp: next.log[0]?.xp ?? 0, leveled: levelFor(next.xp) > before }); setBoard(scoreboard(state, { name: callsign, country: homeRef.current ?? "" })); fileFlight(state.kills, event === "won"); setBanner(""); if (document.pointerLockElement) document.exitPointerLock(); if (event === "down" && state.flyby !== null) { setWatching(true); window.clearTimeout(watchTimer.current); watchTimer.current = window.setTimeout(() => setWatching(false), FLYBY_MS); } setPhase(event); }
  };

  const switchView = () => { linkViewBefore.current = null; game.view = game.view === "cockpit" ? "aerial" : "cockpit"; setView(game.view); };
  // Readings for the on-screen display: the speed scale and missile count always, the full gauges from above where the cockpit dials are out of sight.
  useEffect(() => {
    if (phase !== "flying") return;
    const read = () => { const s = game.state, held = s.enemies.find(enemy => enemy.id === s.lockId); if (s.phase === "fight" && s.speed === 0 && !s.docked) stoppedAt.current = performance.now(); setLand(canLand(s)); setShip(shipNear(s) >= 0); setGauges({ linked: s.linked, dock: canDock(s), stopped: s.phase === "fight" && !s.docked && performance.now() - stoppedAt.current < TALK_WINDOW, throttle: s.throttle, target: held ? { pilot: held.pilot, hull: Math.max(0, (held.hp + (held.shield ?? 0)) / (DF.enemyHp + DF.enemyShield)), range: Math.hypot(held.pos.x - s.pos.x, held.pos.y - s.pos.y, held.pos.z - s.pos.z), speed: held.speed } : null, shield: Math.max(0, s.shield / s.ship.shield), hull: Math.max(0, s.hull / s.ship.hull), heat: Math.min(1, s.heat), heavy: s.missiles, speed: s.speed, armed: s.armed, lock: s.lock, perk: s.perk, perkLeft: s.perkT, halo: s.inHalo, charge: Math.min(1, (Math.max(0, s.shield) / s.ship.shield + Math.max(0, s.hull) / s.ship.hull + Math.min(1, s.missiles / DF.missileRack)) / 3), goal: goalRead(s), low: lowSupplies(s), rivals: game.live?.rivals() ?? 0, hazard: s.hazard ? { distance: s.hazard.distance, eta: s.hazard.eta } : null, respawn: s.respawn?.left ?? 0, ...(pad => ({ padDist: pad.dist, padTurn: pad.bearing }))(padGuide(s)) }); };
    read(); const timer = window.setInterval(read, 120);
    return () => window.clearInterval(timer);
  }, [phase, game]);

  // Torpedo timer: read every frame so the moment to spin is shown exactly, without re-rendering the page.
  const alarm = useRef<HTMLDivElement>(null), aura = useRef<HTMLDivElement>(null), hitArc = useRef<HTMLDivElement>(null), shieldGlow = useRef<HTMLDivElement>(null), scope = useRef<HTMLDivElement>(null);
  const meter = useRef<HTMLDivElement>(null), needle = useRef<HTMLSpanElement>(null), clock = useRef<HTMLSpanElement>(null), spinKey = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (phase !== "flying") return;
    let frame = 0, was = "", warned = "", shown = "", refilling = false, sighted = false, cruising = false, surging = false;
    const tick = () => {
      const s = game.state, level = ALERTS[s.phase === "fight" ? s.alert : 0];
      if (level !== warned) { warned = level; alarm.current?.setAttribute("data-state", level); }
      // The perk in use tints the whole view; an invisible craft shows a faint flash on each pulse.
      const worn = s.phase !== "fight" || !s.perk ? "none" : s.perk === "ghost" && s.pulse < DF.ghostShow ? "ghost-show" : s.perk;
      if (worn !== shown) { shown = worn; aura.current?.setAttribute("data-perk", worn); }
      // Where the last hit came from: a red arc turned toward the attacker, fading as it ages.
      const from = hitBearing(s);
      if (hitArc.current) { hitArc.current.style.opacity = from === null ? "0" : String(Math.min(1, (DF.hitShow - s.hitAge) / (DF.hitShow * 0.6))); if (from !== null) hitArc.current.style.transform = `rotate(${from}rad)`; }
      const refill = s.phase === "fight" && s.recharging, zoom = s.phase === "fight" && s.zoomed;
      if (refill !== refilling) { refilling = refill; shieldGlow.current?.toggleAttribute("data-on", refill); }
      if (zoom !== sighted) { sighted = zoom; scope.current?.toggleAttribute("data-on", zoom); }
      // Cruising: a few seconds with no press and nothing threatening. Secondary controls tuck back so the galaxy has the screen; any press brings them out.
      const quiet = s.phase === "fight" && !s.docked && !s.choosing && s.alert === 0 && !s.zoomed && performance.now() - touchedAt.current > CRUISE_AFTER;
      if (quiet !== cruising) { cruising = quiet; stage.current?.toggleAttribute("data-cruise", quiet); }
      const pushed = s.phase === "fight" && s.surge > 0;
      if (pushed !== surging) { surging = pushed; stage.current?.toggleAttribute("data-surge", pushed); }
      const eta = s.phase === "fight" ? s.eta : null, now = eta === null ? "clear" : eta <= DF.spinCue ? "now" : "wait";
      if (now !== was) { was = now; meter.current?.setAttribute("data-state", now); spinKey.current?.setAttribute("data-state", now); }
      if (eta !== null) {
        if (needle.current) needle.current.style.left = `${(1 - Math.min(1, eta / TIMER_SPAN)) * 100}%`;
        if (clock.current) clock.current.textContent = eta.toFixed(1);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase, game]);

  // The region check answers a moment after the page opens; pick the country up when it does.
  useEffect(() => {
    if (phase !== "ready") return;
    const timer = window.setInterval(() => setHome(visitorCountry()), 600);
    return () => window.clearInterval(timer);
  }, [phase]);
  useEffect(() => {
    let current = true;
    if (!home) return;
    void loadFlagArt(home).then(url => {
      if (!current || !url) return;
      const picture = new Image();
      picture.onload = () => { if (current) { game.flag = picture; game.flagVersion += 1; } };
      picture.src = url;
    });
    return () => { current = false; };
  }, [home, game]);
  // A visited station flies its own country's flag, not the pilot's; the pilot's marker keeps the home flag.
  useEffect(() => {
    let current = true;
    const visiting = sectorCode !== GLOBAL_STATION && sectorCode !== home ? sectorCode : null;
    game.stationFlag = null; game.flagVersion += 1;
    if (!visiting) return;
    void loadFlagArt(visiting).then(url => {
      if (!current || !url) return;
      const picture = new Image();
      picture.onload = () => { if (current) { game.stationFlag = picture; game.flagVersion += 1; } };
      picture.src = url;
    });
    return () => { current = false; };
  }, [sectorCode, home, game]);

  useEffect(() => {
    // Turning the phone re-fits the cockpit and the thumb controls; a held thumb is let go so the stick cannot stay stuck.
    const fit = () => {
      const next = window.innerHeight > window.innerWidth;
      setTall(was => { if (was !== next) { setThumb(null); const c = game.controls; c.pad.x = c.pad.y = c.radar.x = c.radar.y = 0; c.fireBtn = c.altBtn = c.boostBtn = c.brakeBtn = c.rearBtn = false; } return next; });
    };
    fit(); window.addEventListener("resize", fit); window.addEventListener("orientationchange", fit); window.visualViewport?.addEventListener("resize", fit);
    return () => { window.removeEventListener("resize", fit); window.removeEventListener("orientationchange", fit); window.visualViewport?.removeEventListener("resize", fit); };
  }, [game]);

  // Keyboard and mouse. Handlers only record; the game loop reads once per frame.
  useEffect(() => {
    const c = game.controls;
    const flying = () => game.state.phase === "fight";
    const keyDown = (event: KeyboardEvent) => {
      if (!flying()) return;
      touchedAt.current = performance.now();
      if (event.code === "Escape") {
        if (document.pointerLockElement) document.exitPointerLock();
        c.locked = false; c.keys.clear(); c.mouseFire = false;
        c.stick.x = c.stick.y = c.radar.x = c.radar.y = 0;
        return;
      }
      if (event.code === "KeyT" && !event.repeat) { event.preventDefault(); talkRef.current(); return; }
      if (event.code === "KeyL" && !event.repeat) { event.preventDefault(); dockRef.current(); return; }
      if (event.code === "KeyH" && !event.repeat) { event.preventDefault(); returnToHangar(); return; }
      if ((event.code === "ShiftLeft" || event.code === "ShiftRight") && !event.repeat) boostRef.current(event.timeStamp);
      if (GAME_KEYS.has(event.code)) { c.keys.add(event.code); event.preventDefault(); }
      if (event.code === "Digit1" || event.code === "Digit2" || event.code === "Digit3") c.powerQ = (Number(event.code.slice(5)) - 1) as Power;
      if (event.code === "KeyF") c.missileQ = true;
      if (event.code === "KeyX" && !event.repeat) c.spinQ = true;
      if (event.code === "KeyG" && !event.repeat) c.flipQ = true;
      if (event.code === "KeyJ" && !event.repeat) c.linkQ = true;
      if (event.code === "KeyV" && !event.repeat) { game.view = game.view === "cockpit" ? "aerial" : "cockpit"; setView(game.view); }
    };
    const keyUp = (event: KeyboardEvent) => c.keys.delete(event.code);
    const move = (event: MouseEvent) => { if (flying() && !c.touch) mouseStick(c, event, window.innerWidth, window.innerHeight); };
    const lock = () => { c.locked = document.pointerLockElement === stage.current; if (!c.locked) { c.stick.x = 0; c.stick.y = 0; } };
    const blur = () => { c.keys.clear(); c.mouseFire = false; c.fireBtn = false; c.altBtn = false; c.boostBtn = false; c.brakeBtn = false; c.rearBtn = false; c.radar.x = c.radar.y = 0; };
    window.addEventListener("keydown", keyDown); window.addEventListener("keyup", keyUp); window.addEventListener("mousemove", move);
    document.addEventListener("pointerlockchange", lock); window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", keyDown); window.removeEventListener("keyup", keyUp); window.removeEventListener("mousemove", move);
      document.removeEventListener("pointerlockchange", lock); window.removeEventListener("blur", blur);
      if (document.pointerLockElement) document.exitPointerLock();
      window.clearTimeout(bannerTimer.current); window.clearTimeout(watchTimer.current); game.audio?.dispose(); game.audio = null;
    };
  }, [game]);

  // Phone tilt sets the speed. The way the phone is held when the round starts is the resting position.
  // Phones that report no orientation still report gravity, so that is the second source. Without either, the speed bar sets the speed.
  const startLean = useRef<number | null>(null), turned = useRef(false);
  const [tiltLive, setTiltLive] = useState(false);
  type AskFirst = { requestPermission?: () => Promise<string> } | undefined;
  useEffect(() => {
    if (!touch) return;
    const apple = typeof (window.DeviceOrientationEvent as unknown as AskFirst)?.requestPermission === "function";
    const lean = (value: number) => {
      if (startLean.current === null) startLean.current = value;
      game.controls.tilt = tiltThrottle(value, startLean.current, game.controls.cruise);
      setTiltLive(true);
    };
    const tilted = (event: DeviceOrientationEvent) => { if (event.beta === null || event.gamma === null) return; turned.current = true; lean(screenLean(event.beta, event.gamma)); };
    const moved = (event: DeviceMotionEvent) => {
      const pull = event.accelerationIncludingGravity;
      if (turned.current || !pull || pull.x === null || pull.y === null || pull.z === null) return;
      const value = gravityLean(pull.x, pull.y, pull.z, apple);
      if (value !== null) lean(value);
    };
    window.addEventListener("deviceorientation", tilted); window.addEventListener("devicemotion", moved);
    return () => { window.removeEventListener("deviceorientation", tilted); window.removeEventListener("devicemotion", moved); };
  }, [touch, game]);
  const askTilt = () => {
    startLean.current = null; game.controls.tilt = null; setTiltLive(false);
    if (!touch) return;
    // iPhones ask first; refusing keeps the speed bar.
    for (const source of [window.DeviceOrientationEvent, window.DeviceMotionEvent] as unknown as AskFirst[]) {
      if (typeof source?.requestPermission === "function") void source.requestPermission().catch(() => undefined);
    }
  };
  /** The speed bar: where the thumb rests is the speed, and tilt then adjusts from there with the current hold as the new resting position. */
  const speedSet = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.type === "pointerdown") { try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* the press still counts without capture */ } }
    else if (!event.currentTarget.hasPointerCapture?.(event.pointerId) && event.buttons === 0) return;
    const box = (event.currentTarget.firstElementChild ?? event.currentTarget).getBoundingClientRect();
    game.controls.cruise = Math.max(0, Math.min(1, 1 - (event.clientY - box.top) / box.height));
    game.controls.tilt = null; startLean.current = null;
  };

  const grabMouse = () => { if (!touch) { try { void stage.current?.requestPointerLock?.(); } catch { /* steering by pointer position still works */ } } };
  /** Docking at the station freezes the fight; deploying resumes it, at this station or another country's. */
  const [docked, setDocked] = useState(false);
  const dock = () => {
    if (!canDock(game.state)) return;
    game.state.docked = true;
    const c = game.controls; c.keys.clear(); c.stick.x = c.stick.y = c.pad.x = c.pad.y = c.radar.x = c.radar.y = 0; c.mouseFire = c.fireBtn = c.altBtn = c.boostBtn = c.brakeBtn = c.rearBtn = false;
    if (document.pointerLockElement) document.exitPointerLock();
    setThumb(null); setDocked(true);
  };
  dockRef.current = dock;
  /** Landing on a parts ship stands the flight still and opens its counter; the shelves are empty until the owner stocks them. */
  const [ship, setShip] = useState(false), [restock, setRestock] = useState(false), [boostLock, setBoostLock] = useState(false), [stopOn, setStopOn] = useState(false), [zoomOn, setZoomOn] = useState(false);
  /** The target sight's button switches it on and off, so a thumb is free to steer and shoot while it is up. */
  const zoomTapped = () => { const next = !game.controls.zoomBtn; game.controls.zoomBtn = next; setZoomOn(next); };
  const landShip = () => {
    if (shipNear(game.state) < 0) return;
    game.state.docked = true;
    const c = game.controls; c.keys.clear(); c.stick.x = c.stick.y = c.pad.x = c.pad.y = c.radar.x = c.radar.y = 0; c.mouseFire = c.fireBtn = c.altBtn = c.boostBtn = c.brakeBtn = c.rearBtn = false;
    if (document.pointerLockElement) document.exitPointerLock();
    setThumb(null); setRestock(true);
  };
  const leaveShip = () => { game.state.docked = false; setRestock(false); grabMouse(); };
  // Timed by when the finger or key actually went down, not when the page got round to it: a busy fight can deliver a press late, which made a real double tap look like two slow ones.
  const boostTapped = (at: number = performance.now()) => setBoostLock(tapBoost(game.controls, at));
  boostRef.current = boostTapped;
  /** Comms: a pilot who has come to a full stop can write to other stopped pilots; the fight stands still meanwhile. */
  const [comms, setComms] = useState(false);
  const talk = () => {
    const s = game.state;
    if (s.phase !== "fight" || s.docked || performance.now() - stoppedAt.current > TALK_WINDOW) return;
    s.docked = true;
    const c = game.controls; c.keys.clear(); c.stick.x = c.stick.y = c.pad.x = c.pad.y = c.radar.x = c.radar.y = 0; c.mouseFire = c.fireBtn = c.altBtn = c.boostBtn = c.brakeBtn = c.rearBtn = false;
    if (document.pointerLockElement) document.exitPointerLock();
    setThumb(null); setComms(true);
  };
  talkRef.current = talk;
  const hangUp = () => { game.state.docked = false; setComms(false); grabMouse(); };
  const deploy = (code: string) => { setSector(code); game.state.docked = false; setDocked(false); grabMouse(); };
  const returnToHangar = () => {
    setDocked(false); setComms(false); setRestock(false); game.controls.boostLock = false; setBoostLock(false); game.controls.brakeLock = false; setStopOn(false); setZoomOn(false);
    // Abandon, never finish or score, the current round. Keep the pilot's chosen look.
    game.state = parked();
    Object.assign(game.controls, newControls(touch));
    game.audio?.dispose(); game.audio = null;
    if (document.pointerLockElement) document.exitPointerLock();
    window.clearTimeout(bannerTimer.current); window.clearTimeout(watchTimer.current); setWatching(false);
    setThumb(null); setBanner(""); setBannerPilot(null); setKiller(null); setKills(0);
    game.live?.close(); game.live = null;
    setShareNote(""); setGain(null); setBoard([]); setPhase("ready");
  };
  /** Sound may only begin from a press, so Find Match wakes it for the lock-in pulse. */
  const primeAudio = () => {
    if (!game.audio) { try { game.audio = new DogfightAudio(); game.audio.setMuted(muted); } catch { game.audio = null; } }
    game.audio?.resume();
  };
  /** The match roster's computer pilots fly the interceptors; a flight started without a lobby gets its own. Real pilots are never shown as targets. */
  const start = (roster: LobbyPilot[] | undefined = lastMatch.current.roster, mode: GameMode = lastMatch.current.mode, live?: LiveSeat) => {
    lastMatch.current = { roster, mode };
    // A match called with other real pilots is flown through the referee server; every other flight, and FLY AGAIN, is this device's own.
    game.live?.close(); game.live = live && mode !== "explore" ? openLive(live) : null;
    // Creators against fans: the other team's computer pilots are the opponents and this team's are the wingmen. Elsewhere every computer pilot is an opponent.
    const cvf = mode === "cvf", seats = roster ?? [], flown = (seat: LobbyPilot) => ({ name: seat.callsign, country: seat.country });
    const foes = seats.filter(seat => seat.ai && (!cvf || seat.side === 1)).map(flown), mates = cvf ? seats.filter(seat => seat.ai && seat.side === 0).map(flown) : [];
    setCreatorSide(seats[0]?.badge === "creator");
    // Explore flight is not a scored flight: nothing is recorded for it.
    setExplore(mode === "explore"); setLand(false); setChoosing(false);
    if (mode !== "explore") void beginFlight();
    window.clearTimeout(watchTimer.current); setWatching(false);
    primeAudio(); askTilt();
    const c = game.controls; c.keys.clear(); c.stick.x = c.stick.y = c.pad.x = c.pad.y = c.radar.x = c.radar.y = 0; c.mouseFire = c.fireBtn = c.altBtn = c.boostBtn = c.brakeBtn = c.rearBtn = c.zoomBtn = c.missileQ = c.spinQ = c.flipQ = c.brakeLock = false; c.powerQ = null; setZoomOn(false); setStopOn(false);
    game.state = newDogfight(live ? seededRandom(live.seed) : Math.random, shipStats(build), mode === "explore" ? [] : foes.length ? foes : aiPool(Math.random, undefined, mode, homeRef.current).filter(seat => seat.callsign !== callsign).map(seat => ({ name: seat.callsign, country: seat.country })), mode, mates); setGain(null); setBoard([]); if (game.audio) { game.audio.craft = build.craft; game.audio.laserStyle = savedLaserSound(); } setPower(0); setKills(0); setShareNote(""); setBanner(""); setBannerPilot(null); setKiller(null); setThumb(null);
    setPhase("flying"); grabMouse();
  };
  /** Peaceful flight among the country wormholes, in the given country's sector or the pilot's own. */
  const startExplore = (code?: string | null) => {
    const here = code ?? (sectorCode === GLOBAL_STATION ? homeRef.current ?? "US" : sectorCode);
    setSector(here); openGates(); game.view = "cockpit"; setView("cockpit"); start(undefined, "explore");
  };
  /** The pick-any-country wormhole: jump to the chosen country, or back out of its mouth. */
  const jumpTo = (code: string | null) => {
    if (code) {
      void loadCountryPalette(code); setJump(code);
      if (game.explore) { game.explore.codes[game.state.selectedGate] = code; game.explore.version += 1; }
    }
    chooseWarp(game.state, !!code); setChoosing(false); grabMouse();
  };
  // Coming back from a feed page lands straight in explore flight, once the scene has drawn.
  const arrival = useRef(exploreLink());
  useEffect(() => { const link = arrival.current; if (link && ready && phase === "ready") { arrival.current = null; startExplore(link.code); } }, [ready, phase]); // eslint-disable-line react-hooks/exhaustive-deps
  // The big screen shows this sector's real feed for a member; a visitor sees the title and the invitation to land.
  useEffect(() => {
    if (!explore) return;
    let current = true, feed: ScreenFeed = { state: "guest", posts: [] }, flag: HTMLImageElement | null = null;
    const canvas = document.createElement("canvas"), strip = document.createElement("canvas"), global = sectorCode === GLOBAL_STATION;
    const say = (text: string) => uiTranslation(text, getAutoLang() || "en");
    // The screen wears the sector's flag colours, like everything else floating in that country's galaxy.
    let colors: readonly [string, string, string] | null = null;
    const show = () => { if (!current) return; paintFeedScreen(canvas, countryFeedTitle(global ? "GLOBAL" : sectorCode), say(GALAXY_COPY.screenNote), flag, colors); paintFeedStrip(strip, feed, { land: say(GALAXY_COPY.landPad), open: say(GALAXY_COPY.screenOpen), note: say(GALAXY_COPY.screenNote) }, colors); if (game.explore) { game.explore.screen = canvas; game.explore.strip = strip; game.explore.screenVersion += 1; } };
    show();
    if (!global) void loadCountryPalette(sectorCode).then(found => { if (current && found !== DTT_SKY_PALETTE) { colors = found.colors; show(); } });
    if (!global) void loadScreenFlag(sectorCode).then(url => { if (!url || !current) return; const picture = new Image(); picture.onload = () => { flag = picture; show(); }; picture.src = url; });
    // The feed is read again every minute while exploring, so new posts reach the screen during a flight. A failed read keeps what is showing.
    const read = (first: boolean) => void loadSpaceFeed(global ? null : sectorCode).then(found => { if (first || found.state === "ok") { feed = found; show(); } });
    read(true);
    const again = window.setInterval(() => { if (document.visibilityState === "visible") read(false); }, SCREEN_REFRESH_MS);
    return () => { current = false; window.clearInterval(again); };
  }, [explore, sectorCode, game]);
  const toggleSound = () => { const next = !muted; setMuted(next); game.audio?.setMuted(next); };

  const sceneDown = (event: ReactPointerEvent) => {
    if (phase !== "flying" || event.pointerType === "touch") return;
    if (event.button === 0) { game.controls.mouseFire = true; if (!game.controls.locked) grabMouse(); }
    if (event.button === 2) game.controls.missileQ = true;
  };
  const sceneUp = (event: ReactPointerEvent) => { if (event.button === 0) game.controls.mouseFire = false; };

  const thumbDown = (event: ReactPointerEvent<HTMLDivElement>) => { event.currentTarget.setPointerCapture(event.pointerId); setThumb({ x: event.clientX, y: event.clientY, dx: 0, dy: 0 }); thumbStick(game.controls, 0, 0); };
  const thumbMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!thumb) return;
    const dx = event.clientX - thumb.x, dy = event.clientY - thumb.y, far = Math.hypot(dx, dy) || 1, cap = Math.min(1, 56 / far);
    thumbStick(game.controls, dx, dy); setThumb({ ...thumb, dx: dx * cap, dy: dy * cap });
  };
  const thumbUp = () => { setThumb(null); thumbStick(game.controls, 0, 0); };
  const hold = (key: "fireBtn" | "altBtn" | "boostBtn" | "brakeBtn" | "rearBtn") => ({
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => { game.controls[key] = true; try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* the press still counts without capture */ } },
    onPointerUp: () => { game.controls[key] = false; }, onPointerCancel: () => { game.controls[key] = false; },
  });

  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: "DTT Space Galaxy preview", url: SHARE_URL });
      else { await navigator.clipboard.writeText(SHARE_URL); setShareNote(GALAXY_COPY.copied); }
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) setShareNote(SHARE_URL);
    }
  }

  if (!supported) return <div className="mx-auto h-full w-full max-w-[480px]"><GalaxyFlightGame /></div>;

  const place = home ? countryName(home, home) : "DTT";
  const flying = phase === "flying";
  const round = "hud-key pointer-events-auto flex touch-none select-none flex-col items-center justify-center rounded-full font-display font-bold tracking-wider active:scale-95";
  const chip = "hud-panel tap-target pointer-events-auto relative flex min-h-9 min-w-0 items-center justify-center px-1.5 py-1 text-center text-[10px] font-bold leading-tight tracking-wider";
  const speedMark = Math.max(0, Math.min(1, touch ? gauges.throttle : gauges.speed / 150));
  /** The target card shows while the green or red box is on a jet; craft with no box to switch on show it for the jet in their sights. */
  /** Guided third weapons are switched on first, then fired once the target box is red; flechettes fire at once. */
  const guided = craft.heavy.kind !== "flechette";
  const lockState = !guided ? "none" : !gauges.armed ? "off" : gauges.lock >= 1 ? "locked" : "tracking";
  const lockColor = lockState === "locked" ? "#ff2a2a" : lockState === "tracking" ? "#3dff7a" : undefined;

  const goal = gauges.goal;
  /** The perk in use, with its seconds left, in a row of its own. */
  const perkBar = flying && <div className={`pointer-events-none flex min-w-0 flex-col items-start gap-1 ${tall ? "max-w-[8.5rem]" : "max-w-[15rem]"}`}>
    <div className={`flex gap-1.5 ${tall ? "flex-col items-start" : "flex-wrap justify-start"}`}>
      {!docked && !comms && !choosing && <button type="button" data-testid="mode-switch" data-mode={explore ? "explore" : "fight"} onPointerDown={event => event.stopPropagation()} onClick={() => (explore ? start(undefined, "tdm") : startExplore())} className="hud-panel pointer-events-auto min-h-9 px-2.5 py-1 text-[10px] font-bold leading-tight tracking-wider text-foreground" style={{ borderColor: "hsl(var(--gold))" }}>{explore ? GALAXY_COPY.fightMode : GALAXY_COPY.exploreMode}</button>}
      {!explore && !docked && !comms && <button type="button" data-testid="link-jets" aria-pressed={gauges.linked} onPointerDown={event => event.stopPropagation()} onClick={() => { game.controls.linkQ = true; }} className="hud-panel pointer-events-auto min-h-9 px-2.5 py-1 text-[10px] font-bold leading-tight tracking-wider text-foreground" style={{ borderColor: "hsl(var(--primary))", boxShadow: gauges.linked ? "0 0 14px hsl(var(--primary))" : undefined }}>{gauges.linked ? GALAXY_COPY.unlinkJets : GALAXY_COPY.linkJets}</button>}
    </div>
    {land && !docked && !comms && <Link to={`${stationFeedLink(sectorCode)}&from=explore`} data-testid="land-now" onPointerDown={event => event.stopPropagation()} className="hud-panel pointer-events-auto flex min-h-11 items-center px-3 py-1 text-[11px] font-bold leading-tight tracking-wider text-foreground" style={{ borderColor: "hsl(var(--primary))", boxShadow: "0 0 12px hsl(var(--primary))" }}>{GALAXY_COPY.landNow}</Link>}
    {ship && !docked && !comms && <button type="button" data-testid="ship-land" onPointerDown={event => event.stopPropagation()} onClick={landShip} className="hud-panel pointer-events-auto min-h-11 px-3 py-1 text-[11px] font-bold leading-tight tracking-wider text-foreground" style={{ borderColor: "hsl(var(--primary))", boxShadow: "0 0 12px hsl(var(--primary))" }}>{GALAXY_COPY.landShip}</button>}
    {boostLock && <p data-testid="boost-locked" role="status" className="hud-panel px-2 py-1 text-[10px] font-bold leading-tight tracking-wider text-foreground" style={{ borderColor: "hsl(var(--primary))", boxShadow: "0 0 12px hsl(var(--primary))" }}>{GALAXY_COPY.boostLocked}</p>}
    {gauges.linked && <p data-testid="gunner-seat" role="status" className="hud-panel px-2 py-1 text-[10px] font-bold leading-tight tracking-wider text-foreground" style={{ borderColor: "hsl(var(--primary))" }}>{GALAXY_COPY.gunnerSeat}</p>}
    {gauges.stopped && !comms && !docked && <button type="button" data-testid="talk-now" onClick={talk} className="hud-panel pointer-events-auto min-h-11 px-3 py-1 text-[11px] font-bold leading-tight tracking-wider text-foreground" style={{ borderColor: "hsl(var(--primary))", boxShadow: "0 0 12px hsl(var(--primary))" }}>{GALAXY_COPY.talkNow}{!touch && <span translate="no" className="notranslate ml-1 text-primary">[T]</span>}</button>}
    {gauges.dock && !docked && <button type="button" data-testid="dock-now" onClick={dock} className="hud-panel pointer-events-auto min-h-11 px-3 py-1 text-[11px] font-bold leading-tight tracking-wider text-foreground" style={{ borderColor: "hsl(var(--primary))", boxShadow: "0 0 12px hsl(var(--primary))" }}>{GALAXY_COPY.dockNow}{!touch && <span translate="no" className="notranslate ml-1 text-primary">[L]</span>}</button>}
    {gauges.rivals > 0 && <p data-testid="live-chip" role="status" className="hud-panel px-2 py-1 text-[10px] font-bold leading-tight tracking-wider text-foreground" style={{ borderColor: "hsl(var(--primary))", boxShadow: "0 0 12px hsl(var(--primary))" }}>{GALAXY_COPY.liveMatch} <span translate="no" className="notranslate font-display text-primary">{gauges.rivals}</span></p>}
    {goal && <p data-testid="goal-chip" data-mode={goal.mode} role="status" className="hud-panel px-2 py-1 text-[10px] font-bold leading-tight tracking-wider text-foreground" style={{ borderColor: "hsl(var(--gold))" }}>
      {goal.mode === "cvf" ? <>{creatorSide ? GALAXY_COPY.teamCreators : GALAXY_COPY.teamFans} <span translate="no" className="notranslate font-display text-primary">{goal.mine}</span> · {creatorSide ? GALAXY_COPY.teamFans : GALAXY_COPY.teamCreators} <span translate="no" className="notranslate font-display text-primary">{goal.theirs}</span></>
        : <>{goal.mode === "hardpoint" ? GALAXY_COPY.objZone : goal.carrying ? GALAXY_COPY.objCarry : GALAXY_COPY.objBeacon} <span translate="no" className="notranslate font-display text-primary">{goal.mode === "hardpoint" ? `${goal.held}/${GAME.zoneHold}` : `${goal.score}/${GAME.beacons}`} · {goal.dist} M</span></>}
    </p>}
    {gauges.halo && <p data-testid="halo-active" role="status" className="hud-panel px-2 py-1 text-[10px] font-bold leading-tight tracking-wider" style={{ borderColor: "hsl(var(--primary))", boxShadow: "0 0 12px hsl(var(--primary))" }}>{GALAXY_COPY.halo} <span translate="no" className="notranslate font-display text-primary">{Math.round(gauges.charge * 100)}%</span></p>}
    {gauges.perk && <p data-testid="perk-active" data-perk={gauges.perk} translate="no" role="status" className="hud-panel notranslate pointer-events-none px-2 py-1 text-[10px] font-bold tracking-wider" style={{ borderColor: buildGlow(build), boxShadow: `0 0 12px ${buildGlow(build)}` }}>{PERK_CODES[gauges.perk]} <span className="font-display text-primary">{Math.ceil(gauges.perkLeft)}</span></p>}
  </div>;

  return <div ref={stage} data-testid="cockpit-dogfight" data-phase={phase} data-explore-country={explore && sectorCode !== GLOBAL_STATION ? sectorCode : undefined} data-clean={CLEAN_VIEW ? "" : undefined} data-scene-ready={ready ? "" : undefined}
    className={`relative h-full w-full select-none overflow-hidden ${flying && !touch ? "cursor-crosshair" : ""}`}
    onPointerDownCapture={() => { touchedAt.current = performance.now(); stage.current?.removeAttribute("data-cruise"); }} onPointerDown={sceneDown} onPointerUp={sceneUp} onContextMenu={event => event.preventDefault()}>
    <Suspense fallback={null}><DogfightScene rig={game} sector={sectorName} grow={grow} country={explore && colorCode !== GLOBAL_STATION ? colorCode : null} sky={explore && sectorCode !== GLOBAL_STATION ? sectorCode : null} onReady={() => setReady(true)} /></Suspense>
    <div aria-hidden="true" className="flight-lens" />
    {/* Red warning over the whole view: a slow blink while an enemy locks on, a fast one with the alarm once the missile is in flight. */}
    {flying && explore && <ExploreGuide rig={game} tall={tall} touch={touch} labels={{ gate: GALAXY_COPY.pickGate, pad: GALAXY_COPY.openFeed, station: GALAXY_COPY.station }} />}
    {flying && <div ref={shieldGlow} aria-hidden="true" data-testid="shield-glow" className="shield-glow" />}
    {flying && <div ref={scope} aria-hidden="true" data-testid="zoom-scope" className="zoom-scope" />}
    {flying && <div ref={hitArc} aria-hidden="true" data-testid="hit-arc" className="hit-arc" />}
    {flying && <div ref={aura} aria-hidden="true" data-testid="perk-aura" data-perk="none" className="perk-aura" style={{ "--perk-glow": buildGlow(build) } as CSSProperties} />}
    {flying && comms && <SpaceComms room={sectorCode} place={sectorName} handle={callsign} craft={build.craft} onClose={hangUp} />}
    {flying && choosing && <div data-testid="wormhole-pick" role="dialog" aria-modal="true" aria-label={GALAXY_COPY.pickGate} className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-background/70 p-3" onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}>
      <section className="lobby-panel w-full max-w-sm px-4 py-4 text-left">
        <h2 className="font-display text-base font-bold tracking-wider text-foreground">{GALAXY_COPY.pickGate}</h2>
        <StationSelect value={pick} onPick={setPick} testId="wormhole-country" preferred={home} />
        <Button variant="neon" data-testid="wormhole-jump" disabled={!pick} className="mt-3 h-auto min-h-12 w-full whitespace-normal" onClick={() => jumpTo(pick)}>{GALAXY_COPY.jump}</Button>
        <Button variant="outline" data-testid="wormhole-cancel" className="mt-2 h-auto min-h-11 w-full whitespace-normal" onClick={() => jumpTo(null)}>{GALAXY_COPY.cancel}</Button>
      </section>
    </div>}
    {flying && restock && <div data-testid="ship-restock" role="dialog" aria-modal="true" aria-label={GALAXY_COPY.restock} className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-background/70 p-3" onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}>
      <section className="lobby-panel w-full max-w-sm px-4 py-5 text-center">
        <p className="lobby-holo text-[11px] font-bold tracking-[.22em]"><span className="notranslate" translate="no">DTT</span> {GALAXY_COPY.partsShip}</p>
        <h2 className="mt-2 font-display text-xl font-bold tracking-wider text-primary">{GALAXY_COPY.restock}</h2>
        <p className="mt-2 text-sm leading-snug text-foreground">{GALAXY_COPY.restockHelp}</p>
        <Button variant="neon" data-testid="ship-deploy" className="mt-4 h-auto min-h-12 w-full whitespace-normal" onClick={leaveShip}>{GALAXY_COPY.deploy}</Button>
      </section>
    </div>}
    {flying && docked && <StationDock code={sectorCode} members={stations.find(row => row.country === sectorCode)?.members ?? 0} onDeploy={deploy} />}
    {flying && <div ref={alarm} aria-hidden="true" data-testid="missile-alert" data-state="clear" className="missile-alert" />}
    {watching && phase === "down" && killer && killer !== "rock" && killer !== "solid" && <div data-testid="flyby" role="status" className="pointer-events-none absolute inset-x-0 bottom-[max(2.5rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-2 px-4 text-center">
      <p className="galaxy-neon font-display text-lg font-bold tracking-widest">{GALAXY_COPY.shotBy}</p>
      <div className="text-foreground"><PilotTag pilot={killer} large /></div>
    </div>}

    {flying && <>
      {/* Everything along the top sits in rows that cannot cover each other: keys, score and power, then readings, mirror and radar, then alerts. */}
      {(() => {
        const keys = <div data-testid="flight-keys" className="grid min-w-0 flex-1 grid-cols-3 gap-1.5">
          <button type="button" aria-pressed={!muted} onPointerDown={event => event.stopPropagation()} onClick={toggleSound} className={`${chip} hud-quiet ${muted ? "line-through opacity-70" : ""}`}>{GALAXY_COPY.sound}</button>
          <button type="button" data-testid="view-switch" data-view={view} onPointerDown={event => event.stopPropagation()} onClick={switchView} className={`${chip} hud-quiet`}>{view === "cockpit" ? GALAXY_COPY.aerialView : GALAXY_COPY.cockpitView}</button>
          <button type="button" data-testid="return-to-hangar" onPointerDown={event => event.stopPropagation()} onClick={returnToHangar} className={`${chip} hud-quiet`}>{GALAXY_COPY.hangar}</button>
        </div>;
        const score = <p data-testid="kill-count" className="hud-panel flex min-h-9 shrink-0 items-center gap-1.5 px-2 py-1 text-[10px] font-bold leading-tight tracking-wider">{GALAXY_COPY.downed} <span className="notranslate text-primary" translate="no">{kills}</span></p>;
        const powerKeys = touch && <div data-testid="power-buttons" className="flex shrink-0 items-center gap-1">
          <p className="hud-label mr-0.5 text-[8px]">{GALAXY_COPY.powerTo}</p>
          {POWER_CODES.map((code, index) => <button key={code} type="button" translate="no" aria-pressed={power === index} onPointerDown={() => { game.controls.powerQ = index as Power; }}
            className="hud-panel notranslate pointer-events-auto h-9 w-10 touch-none font-display text-[9px] font-bold">{code}</button>)}
        </div>;
        const card = (guided ? gauges.armed : true) && gauges.target && <TargetCard target={gauges.target} color={lockColor} cpu={GALAXY_COPY.cpu} />;
        return <div data-testid="flight-top" className="pointer-events-none absolute inset-x-0 top-3 z-10 flex flex-col gap-1.5 px-[max(0.75rem,env(safe-area-inset-left))]">
          {tall ? <><div className="flex">{keys}</div><div className="flex items-center justify-between gap-2">{score}{powerKeys}</div></> : <div className="flex items-stretch gap-2">{score}{keys}{powerKeys}</div>}
          <div className="rear-row relative flex items-start gap-2">
            <div className="rear-aside flex shrink-0 items-start gap-2">
              {view === "aerial" && <dl data-testid="aerial-gauges" translate="no" className="notranslate hud-panel grid w-28 grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1 px-2 py-1.5 text-[10px] font-bold tracking-widest">
                {([["SHD", gauges.shield, "#7df3ff"], ["HULL", gauges.hull, "hsl(var(--primary))"], ["HEAT", gauges.heat, "#ff5a3d"]] as const).map(([label, value, color]) => <div key={label} className="contents">
                  <dt>{label}</dt><dd className="h-1.5 overflow-hidden rounded-full bg-foreground/20"><span className="block h-full rounded-full" style={{ width: `${Math.round(value * 100)}%`, background: color }} /></dd>
                </div>)}
                <dt>{craft.heavy.code}</dt><dd className="text-primary">{gauges.heavy}</dd>
              </dl>}
              {touch && perkBar}
              {!tall && card}
            </div>
            {/* Rear view frame: the scene draws the look back into it and decides when it shows. By itself it is a small mirror; held, it is large. */}
            <div className="flex min-w-0 flex-1 justify-center">
              <div ref={node => { game.rearFrame = node; }} data-testid="rear-view" data-held="0" style={{ visibility: "hidden" }} className="rear-frame">
                <span className="absolute left-1 top-0.5 rounded bg-background/60 px-1 text-[8px] font-bold tracking-widest text-primary">{GALAXY_COPY.rear}</span>
              </div>
            </div>
            {/* Radar: one scope for every craft and both views. */}
            <div className="flex shrink-0 flex-col items-center">
              <RadarScope rig={game} tall={tall} glow={game.state.ship.plasma} label={GALAXY_COPY.radar} />
              <p aria-hidden="true" className="hud-label -mt-0.5 text-[8px]">{GALAXY_COPY.radar}</p>
            </div>
          </div>
          <div className="flex flex-col items-center gap-1">
            <p role="status" className={`galaxy-neon flex flex-wrap items-center justify-center gap-x-3 text-center font-display text-base font-bold transition-opacity duration-300 ${banner ? "opacity-100" : "opacity-0"}`}><span>{banner}</span>{bannerPilot && <PilotTag pilot={bannerPilot} />}</p>
            {gauges.hazard && <p data-testid="asteroid-warning" role="status" className="asteroid-warning flex max-w-[min(92vw,28rem)] flex-wrap items-center justify-center gap-x-3 gap-y-0.5 px-3 py-1.5 text-center font-display text-[11px] font-bold tracking-wider">
              <span>{GALAXY_COPY.asteroidWarning}</span>
              <span className="notranslate" translate="no">{Math.round(gauges.hazard.distance)} M · {gauges.hazard.eta.toFixed(1)} S</span>
            </p>}
            {/* Running low on what only a pad gives back: what is short, and an arrow and distance to the nearest recharge pad. */}
            {gauges.low.length > 0 && !docked && !comms && <p data-testid="low-supplies" role="status" className="hud-panel low-supply flex max-w-[min(92vw,26rem)] flex-wrap items-center justify-center gap-x-2 gap-y-0.5 px-2.5 py-1 text-center text-[10px] font-bold leading-tight tracking-wider text-foreground">
              <span aria-hidden="true" data-testid="pad-arrow" className="pad-arrow" style={{ transform: `rotate(${gauges.padTurn}rad)` }} />
              <span>{GALAXY_COPY.lowSupplies}</span>
              <span translate="no" className="notranslate font-display" style={{ color: "#ffb020" }}>{[gauges.low.includes("hull") ? `HULL ${Math.round(gauges.hull * 100)}%` : "", gauges.low.includes("torpedoes") ? `${craft.heavy.code} ${gauges.heavy}` : "", `${Math.round(gauges.padDist)} M`].filter(Boolean).join(" · ")}</span>
            </p>}
            {/* Torpedo timer: the marker runs to the red zone; inside it is the moment to spin. */}
            <div ref={meter} data-testid="torpedo-meter" data-state="clear" role="status" className="torpedo-meter w-[min(78vw,320px)]">
              <p className="flex items-center justify-between gap-2 text-[11px] font-bold tracking-widest">
                <span className="torpedo-wait">{GALAXY_COPY.torpedo}</span>
                <span className="torpedo-now">{GALAXY_COPY.spinNow}{!touch && <span className="notranslate" translate="no"> [X]</span>}</span>
                <span ref={clock} className="notranslate font-display text-base" translate="no">0.0</span>
              </p>
              <div aria-hidden="true" className="torpedo-track"><span className="torpedo-zone" style={{ width: `${(DF.spinCue / TIMER_SPAN) * 100}%` }} /><span ref={needle} className="torpedo-needle" /></div>
            </div>
          </div>
        </div>;
      })()}
      {gauges.respawn > 0 && <div data-testid="respawn" role="status" className="respawn-panel pointer-events-none absolute inset-x-0 top-[38%] z-30 mx-auto flex w-fit max-w-[92vw] flex-col items-center gap-1 rounded-xl px-5 py-4 text-center">
        <p className="font-display text-sm font-bold tracking-[.18em] text-primary">{GALAXY_COPY.respawning}</p>
        <p className="notranslate font-display text-4xl font-bold text-foreground" translate="no">{Math.ceil(gauges.respawn)}</p>
        <p className="max-w-xs text-xs font-semibold text-foreground">{killer === "solid" ? GALAXY_COPY.solidCrash : GALAXY_COPY.rockCrash}</p>
      </div>}
      {/* Speed scale: upright it sits on the left edge above the stick; sideways on a phone it stands beside the stick. */}
      <div data-testid="speed-scale" className={`pointer-events-none absolute z-10 flex items-center gap-1.5 ${!tall && touch ? "bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-[calc(max(1rem,env(safe-area-inset-left))+8rem)]" : "left-[max(0.6rem,env(safe-area-inset-left))] top-[44%]"}`}>
        <div data-testid="speed-bar" role={touch ? "slider" : undefined} aria-label={touch ? GALAXY_COPY.speed : undefined} aria-valuemin={touch ? 0 : undefined} aria-valuemax={touch ? 100 : undefined} aria-valuenow={touch ? Math.round(gauges.throttle * 100) : undefined}
          onPointerDown={touch ? speedSet : undefined} onPointerMove={touch ? speedSet : undefined}
          className={touch ? "pointer-events-auto -my-2 flex touch-none justify-center px-3 py-2" : undefined}>
        <div className="hud-ladder relative h-24 w-2.5"><span className="absolute -right-2 h-0 w-0 border-y-4 border-r-[7px] border-y-transparent border-r-primary" style={{ bottom: `calc(${Math.round(speedMark * 100)}% - 4px)` }} /></div>
        </div>
        <p className="hud-label text-[8px] leading-tight">{GALAXY_COPY.speed}<br /><span className="notranslate font-display text-sm text-foreground" translate="no">{Math.round(gauges.speed * 10)}</span>
          {touch && <><br /><span data-testid="tilt-light" data-live={tiltLive ? "" : undefined} translate="no" className={`notranslate ${tiltLive ? "text-primary" : "opacity-40 line-through"}`}>TILT</span></>}</p>
      </div>
      {tall && (guided ? gauges.armed : true) && gauges.target && <div className="pointer-events-none absolute left-[max(0.6rem,env(safe-area-inset-left))] top-[calc(44%+6.25rem)]">
        <TargetCard target={gauges.target} color={lockColor} cpu={GALAXY_COPY.cpu} />
      </div>}

      {!touch && perkBar && <div className="pointer-events-none absolute bottom-6 right-6 z-10">{perkBar}</div>}
      {touch && <>
        <div data-testid="thumb-zone" className="absolute bottom-0 left-0 h-[62%] w-1/2 touch-none" onPointerDown={thumbDown} onPointerMove={thumbMove} onPointerUp={thumbUp} onPointerCancel={thumbUp}>
          <div aria-hidden="true" className="hud-key pointer-events-none h-28 w-28 rounded-full"
            style={thumb ? { position: "fixed", left: thumb.x - 56, top: thumb.y - 56 } : { position: "absolute", left: "max(1rem, env(safe-area-inset-left))", bottom: "max(1.75rem, env(safe-area-inset-bottom))" }}>
            <div className="absolute left-1/2 top-1/2 h-12 w-12 rounded-full border border-primary bg-primary/40" style={{ transform: `translate(calc(-50% + ${thumb?.dx ?? 0}px), calc(-50% + ${thumb?.dy ?? 0}px))` }} />
          </div>
        </div>
        <p aria-hidden="true" className="hud-label pointer-events-none absolute bottom-[max(0.4rem,env(safe-area-inset-bottom))] left-[max(1rem,env(safe-area-inset-left))] w-28 text-center text-[9px]">{GALAXY_COPY.steer}</p>
        {/* Thumb buttons, the same in either direction the phone is held: the five moves on top, then what each weapon button needs, then the craft's three weapons. */}
        <div data-testid="thumb-buttons" className="pointer-events-none absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] flex flex-col items-end gap-2">
          <div data-testid="move-buttons" className={`grid gap-2 ${tall ? "grid-cols-3" : "grid-cols-6"}`}>
            <button type="button" data-testid="rear-button" {...hold("rearBtn")} className={`${round} h-12 w-12 px-1 text-[8px] leading-tight`}>{GALAXY_COPY.rear}</button>
            <button type="button" ref={spinKey} data-testid="spin-button" data-state="clear" onPointerDown={() => { game.controls.spinQ = true; }} className={`${round} spin-key h-12 w-12 px-1 text-[9px] leading-tight`}>{GALAXY_COPY.spin}</button>
            {!gauges.linked && <button type="button" data-testid="flip-button" onPointerDown={() => { game.controls.flipQ = true; }} className={`${round} h-12 w-12 px-1 text-[9px] leading-tight`}>{GALAXY_COPY.flip}</button>}
            {!gauges.linked && <button type="button" data-testid="stop-button" data-locked={stopOn ? "" : undefined} aria-pressed={stopOn} onPointerDown={() => setStopOn(tapBrake(game.controls))} className={`${round} h-12 w-12 px-1 text-[9px] leading-tight`}>{GALAXY_COPY.stop}</button>}
            <button type="button" data-testid="zoom-button" data-locked={zoomOn ? "" : undefined} aria-pressed={zoomOn} onPointerDown={zoomTapped} className={`${round} h-12 w-12 px-1 text-[9px] leading-tight`}>{GALAXY_COPY.zoom}</button>
            <button type="button" data-testid="boost-button" data-locked={boostLock ? "" : undefined} aria-pressed={boostLock} {...hold("boostBtn")} onPointerDown={event => { hold("boostBtn").onPointerDown(event); boostTapped(event.timeStamp); }} className={`${round} h-12 w-12 px-1 text-[9px] leading-tight`}>{GALAXY_COPY.boost}</button>
          </div>
          <div className="grid grid-cols-6 gap-x-1.5 gap-y-2 [&>*]:place-self-center">
          <p data-testid="heavy-hint" className="hud-label col-span-2 w-14 text-center text-[8px] leading-tight" style={lockColor ? { color: lockColor } : undefined}>{lockState === "none" ? GALAXY_COPY.tapLaunch : lockState === "off" ? GALAXY_COPY.tapArm : lockState === "locked" ? GALAXY_COPY.locked : GALAXY_COPY.locking}</p>
          <p className="hud-label col-span-4 w-32 text-center text-[8px] leading-tight">{GALAXY_COPY.holdFire}</p>
          <button type="button" data-testid="weapon-heavy" data-lock={lockState} translate="no" aria-label={craft.heavy.name} aria-pressed={guided ? gauges.armed : undefined} onPointerDown={() => { game.controls.missileQ = true; }} style={lockColor ? { borderColor: lockColor, boxShadow: `0 0 16px ${lockColor}, inset 0 0 10px ${lockColor}66` } : undefined} className={`${round} notranslate col-span-2 h-14 w-14 px-1 text-[9px] leading-tight`}>{craft.heavy.code}<span className="text-xs text-primary">{gauges.heavy}</span></button>
          <button type="button" data-testid="weapon-secondary" translate="no" aria-label={craft.secondary.name} data-fire="" {...hold("altBtn")} className={`${round} notranslate col-span-2 h-14 w-14 px-1 text-[9px] leading-tight`}>{craft.secondary.code}</button>
          <button type="button" data-testid="weapon-primary" translate="no" aria-label={craft.primary.name} data-fire="" {...hold("fireBtn")} className={`${round} notranslate col-span-2 h-16 w-16 px-1 text-[10px] leading-tight`}>{craft.primary.code}</button>
          </div>
        </div>
      </>}
    </>}

    {phase === "ready" && <div className="galaxy-ready absolute inset-0 overflow-y-auto">
      <div className="galaxy-command-shell min-h-full px-4 pb-12 pt-5 sm:px-6">
        <div className="galaxy-command-grid">
        <div className="galaxy-hangar-showcase relative overflow-hidden text-left" data-testid="match-hangar-showcase">
          <div className="galaxy-bay-header relative z-10">
            <p className="text-[10px] font-bold tracking-[.22em] text-muted-foreground">{GALAXY_COPY.heroKicker}</p>
            <h1 data-testid="galaxy-title" translate="no" aria-label={GALAXY_COPY.title} className="notranslate mt-2 font-display text-2xl font-bold tracking-wider sm:text-3xl">
              <span className="text-foreground">DTT </span><span className="text-primary">SPACE GALAXY</span>
            </h1>
          </div>
          <div className="galaxy-bay-stage">
            <div className="galaxy-bay-door" aria-hidden="true" />
            <div className="galaxy-bay-floor" aria-hidden="true" />
            <div className="galaxy-bay-platform" aria-hidden="true" />
            <span className="galaxy-bay-rail galaxy-bay-rail-left" aria-hidden="true" />
            <span className="galaxy-bay-rail galaxy-bay-rail-right" aria-hidden="true" />
            <img src={SHIP_SHOWCASE[build.craft].small} srcSet={SHIP_SHOWCASE[build.craft].srcSet} sizes="(min-width: 900px) 620px, (min-width: 600px) 850px, 100vw" width={1280} height={720} decoding="async" alt={craft.name} data-testid="galaxy-hero-craft" className="galaxy-bay-craft" />
            <img src={SHIP_LIGHTS[build.craft]} alt="" aria-hidden="true" decoding="async" className="galaxy-bay-craft craft-lights craft-lights-fill" />
          </div>
          <div className="galaxy-bay-manifest relative z-10">
            <p className="text-[10px] font-bold tracking-[.2em] text-primary">{GALAXY_COPY.hangar}</p>
            <p className="notranslate mt-2 font-display text-lg font-bold tracking-wide text-foreground" translate="no">{craft.name}</p>
            <p className="notranslate mt-1 text-[11px] leading-relaxed text-muted-foreground" translate="no">{craft.role}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" className="galaxy-guide-button min-h-11 rounded-lg border px-3 text-xs font-bold tracking-wider text-primary" onClick={() => document.querySelector('[data-testid="ship-hangar"]')?.scrollIntoView({ block: "start", behavior: game.calm ? "auto" : "smooth" })}>{GALAXY_COPY.hangar}</button>
              <GameGuide className="galaxy-guide-button w-full" />
            </div>
            <button type="button" data-testid="explore-start" onClick={() => startExplore()} className="galaxy-guide-button mt-2 min-h-12 w-full rounded-lg border px-3 text-xs font-bold tracking-wider text-primary">{GALAXY_COPY.explore}</button>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">{GALAXY_COPY.exploreHelp}</p>
          </div>
        </div>
        {/* Keep the existing matchmaking rules, roster and countdown; this is a visual command deck. */}
        <MatchLobby home={home} craft={build.craft} rank={standing(career.xp).bars} onPrime={primeAudio} onPulse={last => game.audio?.lockIn(last)}
          stats={<CareerCard career={career} />}
          onDeploy={(station, mode, roster, live) => { setSector(station); game.view = "cockpit"; setView("cockpit"); start(roster, mode, live); }} />
        </div>
        <div className="galaxy-command-support">
        <div className="mt-4 grid w-full max-w-sm gap-3">
          <CareerCard career={career} />
          {pilot.id && <p data-testid="pilot-thanks" className="rounded-lg border border-primary/50 bg-background/50 px-3 py-2 text-center text-xs font-semibold leading-snug text-foreground">{GALAXY_COPY.thanksPilot}</p>}
          {pilot.known && !pilot.id && <div data-testid="guest-play" className="rounded-lg border border-primary/50 bg-background/50 px-3 py-3 text-center">
            <p className="text-xs font-semibold leading-snug text-foreground">{GALAXY_COPY.recordsGuest}</p>
            <Button variant="outline" asChild className="mt-2 h-auto min-h-11 w-full whitespace-normal"><Link to="/?nointro=1">{GALAXY_COPY.demoJoin}</Link></Button>
          </div>}
          <FlightLog career={career} show={3} />
          <StationGrowthNote home={home} />
        </div>
        <div className="galaxy-plate mt-4 w-full max-w-sm rounded-2xl px-5 py-5">
          <p className="text-base font-semibold text-foreground">{GALAXY_COPY.cockpitIntro}</p>
          {home && <p className="mt-2 text-sm font-bold text-primary">{GALAXY_COPY.home}: <span className="notranslate text-foreground" translate="no">{place}</span></p>}
          <p className="mt-3 text-sm text-foreground">{touch ? GALAXY_COPY.howTouch : GALAXY_COPY.howKeys}</p>
          {!touch && <div data-testid="desktop-control-guide" className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px] font-bold text-foreground">
            {([
              ["V", `${GALAXY_COPY.cockpitView} / ${GALAXY_COPY.aerialView}`],
              ["C", GALAXY_COPY.rear],
              ["X", GALAXY_COPY.spin],
              ["G", GALAXY_COPY.flip],
              ["J", GALAXY_COPY.linkJets],
              ["B", GALAXY_COPY.stop],
              ["Z", GALAXY_COPY.zoom],
              ["H", GALAXY_COPY.hangar],
            ] as const).map(([key, label]) => <div key={key} className="hud-panel flex min-w-0 flex-col items-center gap-1 rounded-lg px-2 py-2">
              <kbd className="notranslate rounded border border-primary/60 px-2 py-0.5 font-display text-sm text-primary" translate="no">{key}</kbd>
              <span className="leading-tight">{label}</span>
            </div>)}
          </div>}
          {touch && <p className="mt-2 text-sm text-foreground">{GALAXY_COPY.tilt} {GALAXY_COPY.speedBar}</p>}
          {guided && <p className="mt-2 text-sm text-foreground">{!touch && <span className="notranslate font-bold text-primary" translate="no">RIGHT CLICK / F · </span>}{GALAXY_COPY.lockHelp}</p>}
          <p className="mt-2 text-sm text-foreground">{GALAXY_COPY.chase}</p>
          <p className="mt-2 text-sm text-foreground">{GALAXY_COPY.spinHelp}{!touch && <span className="notranslate font-bold text-primary" translate="no"> [X]</span>}</p>
          <p className="mt-2 text-sm text-foreground">{GALAXY_COPY.crystal}</p>
          <p data-testid="perk-help" className="mt-2 text-sm text-foreground">{GALAXY_COPY.perkHelp}</p>
          <p data-testid="zoom-help" className="mt-2 text-sm text-foreground">{GALAXY_COPY.zoomHelp}{!touch && <span className="notranslate font-bold text-primary" translate="no"> [Z]</span>}</p>
          <p data-testid="hit-help" className="mt-2 text-sm text-foreground">{GALAXY_COPY.hitHelp}</p>
          <p data-testid="halo-help" className="mt-2 text-sm text-foreground">{GALAXY_COPY.haloHelp}</p>
          <p data-testid="link-help" className="mt-2 text-sm text-foreground">{GALAXY_COPY.linkHelp}</p>
          <p data-testid="hub-catch-help" className="mt-2 text-sm text-foreground">{GALAXY_COPY.hubCatch}</p>
          <p data-testid="dock-help" className="mt-2 text-sm text-foreground">{GALAXY_COPY.dockHelp}</p>
          <p data-testid="comms-help" className="mt-2 text-sm text-foreground">{GALAXY_COPY.commsHelp}</p>
          {touch && tall && <p className="mt-2 text-xs font-semibold text-primary">{GALAXY_COPY.sideways}</p>}
          <ShipHangar build={build} home={home} career={career} onChange={changeBuild} />
          <Button type="button" data-testid="hangar-launch" variant="neon" size="lg" className="mt-5 min-h-12 w-full whitespace-normal" onClick={() => exploreEntry ? startExplore() : start()}>{exploreEntry ? GALAXY_COPY.explore : GALAXY_COPY.start}</Button>
        </div>
        {/* Ideas from creators and fans go to the same staff inbox as the rest of DTT, marked as game ideas. */}
        <div data-testid="game-suggestions" className="mt-4 w-full max-w-sm text-left">
          {pilot.id ? <SuggestionBox role={pilot.creator ? "creator" : "customer"} topic="DTT Space Galaxy" /> : <div className="galaxy-plate rounded-2xl px-5 py-4 text-center">
            <h2 className="text-sm font-bold tracking-widest text-primary">{GALAXY_COPY.suggest}</h2>
            <Button variant="outline" asChild className="mt-3 h-auto min-h-11 w-full whitespace-normal"><Link to="/?nointro=1">{GALAXY_COPY.demoJoin}</Link></Button>
          </div>}
        </div>
        </div>
        <p data-testid="galaxy-evolving" className="mt-4 max-w-xs text-xs font-semibold leading-snug tracking-wider text-primary">{GALAXY_COPY.evolving}</p>
        <p className="mt-2 max-w-xs text-xs text-foreground">{GALAXY_COPY.note}</p>
      </div>
    </div>}

    {(phase === "won" || phase === "down") && !watching && <div className="absolute inset-0 overflow-y-auto">
      <div className="flex min-h-full flex-col items-center justify-center px-6 pb-10 pt-16 text-center">
        <div className="galaxy-plate w-full max-w-xs rounded-2xl px-5 py-5" data-testid="galaxy-arrived">
          <p className="text-xs font-bold tracking-widest text-primary">{phase === "won" ? GALAXY_COPY.arrived : GALAXY_COPY.lost}</p>
          <p className="galaxy-neon notranslate mt-1 font-display text-xl font-bold leading-tight" translate="no"><PilotFace glow={buildGlow(build)} className="mr-2 h-9 w-9 align-middle" />{place}</p>
          {home && phase === "won" && <div className="mt-2 flex justify-center"><NeonCountryFlag code={home} label={place} /></div>}
          {phase === "down" && killer && <div className="mt-3 rounded-xl border border-primary/50 bg-background/40 px-3 py-3" data-testid="shot-down-by">
            {killer === "rock" || killer === "solid" ? <p className="text-sm font-bold text-foreground">{killer === "solid" ? GALAXY_COPY.solidCrash : GALAXY_COPY.rockCrash}</p> : <>
              <p className="text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.shotBy}</p>
              <div className="mt-2 text-foreground"><PilotTag pilot={killer} large /></div>
              <p className="mt-1 text-xs text-foreground">{GALAXY_COPY.cpu}</p>
            </>}
          </div>}
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center" data-testid="kill-tally">
            {([[GALAXY_COPY.downed, kills], [GALAXY_COPY.total, tally.total], [GALAXY_COPY.best, tally.best]] as const).map(([label, value]) => <div key={label} className="rounded-lg border border-foreground/30 px-1 py-2">
              <dt className="text-[10px] font-bold leading-tight tracking-wider text-foreground">{label}</dt>
              <dd className="notranslate font-display text-xl font-bold text-primary" translate="no">{value}</dd>
            </div>)}
          </dl>
          <div className="mt-3 grid gap-3">
            <CareerCard career={career} gained={gain?.xp} leveled={gain?.leveled} />
            {board.length > 0 && <ScoreTable rows={board} cpu={GALAXY_COPY.cpu} />}
            <FlightLog career={career} />
            {pilot.id && <p data-testid="pilot-thanks" className="rounded-lg border border-primary/50 bg-background/50 px-3 py-2 text-center text-xs font-semibold leading-snug text-foreground">{GALAXY_COPY.thanksPilot}</p>}
          </div>
          {(records.length > 0 || guest) && <section className="mt-3 rounded-xl border border-primary/50 bg-background/40 px-3 py-3 text-left" data-testid="country-records">
            <h2 className="text-center text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.records}</h2>
            {records.length > 0 && <ol className="notranslate mt-2 grid gap-1" translate="no">
              {standingsFor(records, home).map(row => <li key={row.country} className={`flex items-center gap-2 rounded-md px-2 py-1 text-sm font-semibold text-foreground ${row.home ? "bg-primary/25" : ""}`}>
                <span className="w-5 text-right text-xs text-primary">{row.rank}</span>
                <span aria-hidden="true">{String.fromCodePoint(...[...row.country].map(letter => 0x1f1a5 + letter.charCodeAt(0)))}</span>
                <span className="min-w-0 flex-1 truncate">{countryName(row.country, row.country)}</span>
                <span className="font-display text-primary">{row.kills}</span>
              </li>)}
            </ol>}
            {guest && <p className="mt-2 text-center text-xs text-foreground">{GALAXY_COPY.recordsGuest}</p>}
          </section>}
          <p className="mt-3 text-sm text-foreground">{GALAXY_COPY.planets}</p>
          <p className="mt-1 text-sm text-foreground">{GALAXY_COPY.creators}</p>
          <div className="mt-4 flex flex-col gap-2">
            <Button type="button" variant="outline" className="h-auto min-h-12 whitespace-normal" onClick={returnToHangar}>{GALAXY_COPY.hangar}</Button>
            {pilot.known && !pilot.id && <Button data-testid="guest-join" variant="outline" asChild className="h-auto min-h-11 whitespace-normal"><Link to="/?nointro=1">{GALAXY_COPY.demoJoin}</Link></Button>}
            {phase === "down" && <Button type="button" variant="neon" className="h-auto min-h-12 whitespace-normal" onClick={() => start()}>{GALAXY_COPY.again}</Button>}
            <Button variant={phase === "won" ? "neon" : "outline"} asChild className="h-auto min-h-12 whitespace-normal"><Link to="/founding-creators">{GALAXY_COPY.claim}</Link></Button>
            <Button variant="outline" asChild className="h-auto min-h-11 whitespace-normal"><Link to={CUSTOMER_WAITLIST_URL}>{GALAXY_COPY.fans}</Link></Button>
            <div className={phase === "won" ? "grid grid-cols-2 gap-2" : "grid"}>
              {phase === "won" && <Button type="button" variant="outline" className="h-auto min-h-11 whitespace-normal" onClick={() => start()}>{GALAXY_COPY.again}</Button>}
              <Button type="button" variant="outline" className="h-auto min-h-11 whitespace-normal" onClick={() => void share()}>{GALAXY_COPY.share}</Button>
            </div>
          </div>
          {shareNote && <p role="status" className="mt-2 break-all text-xs text-foreground">{shareNote}</p>}
        </div>
        <p className="mt-4 max-w-xs text-xs font-semibold leading-snug tracking-wider text-primary">{GALAXY_COPY.evolving}</p>
        <p className="mt-2 max-w-xs text-xs text-foreground">{GALAXY_COPY.note}</p>
      </div>
    </div>}
  </div>;
}
