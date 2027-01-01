import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CRAFT, buildGlow, craftOf, neonOf, shipGauges, shipStats, type ShipBuild } from "@/lib/shipBuild";
import { SHIP_LIGHTS, SHIP_SHOWCASE } from "@/lib/shipPictures";
import { DogfightAudio, LASER_SOUNDS, saveLaserSound, savedLaserSound, type LaserSoundStyle } from "@/lib/dogfightAudio";
import NeonPicker from "@/components/dogfight/NeonPicker";
import MyPilotProfile from "@/components/dogfight/MyPilotProfile";
import GameProfileAvatar from "@/components/dogfight/GameProfileAvatar";
import type { Career } from "@/lib/galaxyCareer";
import type { GameIdentity } from "@/lib/gameIdentity";
import { myCallsign } from "@/lib/matchLobby";
import { countryFlag, selectableCountries } from "@/lib/countryOptions";
import { loadFlagArt } from "@/lib/flagArt";
import { countryName } from "@/lib/siteTranslate";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { dashboardLink } from "@/lib/globeMenu";

/** The chosen craft, lit from behind by the pilot's neon colour. */
function ShipPicture({ build }: { build: ShipBuild }) {
  const craft = craftOf(build.craft), glow = buildGlow(build);
  return <div className="relative mx-auto mt-2 w-full max-w-[30rem]" data-testid="ship-picture" data-craft={craft.id} data-glow={glow}>
    <span aria-hidden="true" className="absolute inset-x-6 inset-y-4 rounded-full blur-2xl" style={{ background: glow, opacity: 0.16 }} />
    <span aria-hidden="true" className="craft-hover-shadow" style={{ background: glow }} />
    <div className="craft-hover relative aspect-video w-full">
      <img src={SHIP_SHOWCASE[craft.id].small} srcSet={SHIP_SHOWCASE[craft.id].srcSet} sizes="(min-width: 900px) 520px, 90vw" width={1280} height={720} loading="lazy" decoding="async" alt={craft.name} className="absolute inset-0 h-full w-full rounded-lg object-contain" />
      <img src={SHIP_LIGHTS[craft.id]} alt="" aria-hidden="true" loading="lazy" decoding="async" data-testid="craft-lights" className="craft-lights absolute inset-0 h-full w-full rounded-lg object-contain" />
    </div>
  </div>;
}

const pick = "tap-target relative min-h-11 rounded-lg border px-2 py-2 text-sm font-bold leading-snug tracking-normal transition-colors";
const chosen = (on: boolean) => `${pick} ${on ? "border-primary bg-primary/25 text-foreground shadow-[0_0_12px_hsl(var(--primary)/.6)]" : "border-foreground/30 text-foreground"}`;

/** Four craft and one shared DTT identity. Members edit name, picture, country and color in Profile & Look. */
export default function ShipHangar({ identity, build, home, career, onChange }: { identity?: GameIdentity | null; build: ShipBuild; home?: string; /** The pilot's career, shown on their own profile. */ career?: Career; onChange: (next: ShipBuild) => void }) {
  const [profile, setProfile] = useState(false);
  const countries = useMemo(() => selectableCountries(), []);
  const guestName = useMemo(myCallsign, []);
  const name = identity?.name ?? guestName;
  const [flag, setFlag] = useState<string | null>(null);
  useEffect(() => { let current = true; setFlag(null); if (home) void loadFlagArt(home).then(url => { if (current) setFlag(url); }); return () => { current = false; }; }, [home]);
  const gauges = shipGauges(shipStats(build)), craft = craftOf(build.craft), glow = buildGlow(build);
  const light = (hex: string) => onChange({ ...build, plasma: -1, glow: neonOf(hex) });
  const SOUND_LABEL: Record<LaserSoundStyle, string> = { blaster: GALAXY_COPY.laserBlaster, cannon: GALAXY_COPY.laserCannon, plasma: GALAXY_COPY.laserPulse, railgun: GALAXY_COPY.laserIon };
  const [laserSound, setLaserSound] = useState<LaserSoundStyle>(savedLaserSound);
  const preview = useRef<DogfightAudio | null>(null);
  useEffect(() => () => { preview.current?.dispose(); preview.current = null; }, []);
  const pickLaserSound = (style: LaserSoundStyle) => {
    setLaserSound(style);
    saveLaserSound(style);
    try {
      if (!preview.current) preview.current = new DogfightAudio();
      preview.current.previewLaser(style);
    } catch { /* audio unavailable */ }
  };
  const bars = [[GALAXY_COPY.speed, gauges.speed], [GALAXY_COPY.turning, gauges.turning], [GALAXY_COPY.armor, gauges.armor], [GALAXY_COPY.firepower, gauges.firepower], [GALAXY_COPY.missiles, gauges.missiles], [GALAXY_COPY.bullets, gauges.bullets]] as const;
  return <section className="mt-4 rounded-xl border border-primary/50 bg-background/40 px-3 py-3 text-left" data-testid="ship-hangar">
    <h2 className="text-center text-sm font-bold tracking-widest text-primary">{GALAXY_COPY.hangar}</h2>
    <ShipPicture build={build} />
    <p className="notranslate text-center text-xs font-bold leading-relaxed tracking-wider text-foreground" translate="no">{craft.role}</p>
    <div className="notranslate mt-1 flex items-center justify-center gap-2 text-sm font-bold text-foreground" translate="no" data-testid="pilot-card">
      <button type="button" data-testid="my-profile-open" aria-haspopup="dialog" aria-label={GALAXY_COPY.myProfile} onClick={() => setProfile(true)} className="inline-flex shrink-0 rounded-full"><GameProfileAvatar identity={identity} name={name} glow={glow} className="h-12 w-12" /></button>
      <span data-testid="hangar-profile-name" className="max-w-32 truncate">{name}</span>
      {home && (flag ? <img src={flag} alt="" className="h-5 w-7 rounded-sm border border-foreground/40 object-cover" /> : <span aria-hidden="true">{countryFlag(home)}</span>)}
      {home && <span>{countryName(home, home)}</span>}
    </div>
    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1.5">
      {bars.map(([label, value]) => <div key={label} className="contents">
        <dt className="text-xs font-bold tracking-wider text-foreground">{label}{value >= 1 && <span aria-hidden="true" className="ml-1 text-primary">∞</span>}</dt>
        <dd className="h-2 overflow-hidden rounded-full bg-foreground/20" data-testid="ship-gauge" data-value={value.toFixed(2)}><span className="block h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${Math.round(value * 100)}%` }} /></dd>
      </div>)}
    </dl>
    <div className="notranslate mt-3 grid grid-cols-2 gap-2 sm:gap-3" translate="no" role="group" aria-label={GALAXY_COPY.hangar}>
      {CRAFT.map((item, place) => <button key={item.id} type="button" data-testid="craft-choice" aria-pressed={build.craft === item.id} className={chosen(build.craft === item.id)} onClick={() => onChange({ ...build, craft: item.id })}>
        <img src={SHIP_SHOWCASE[item.id].small} alt="" width={640} height={360} loading="lazy" decoding="async" className="craft-hover-sm mx-auto mb-2 h-14 w-full rounded-md object-cover sm:h-16" style={{ animationDelay: `${place * -1.1}s` }} />
        <span className="block">{item.name}</span>
      </button>)}
    </div>
    <p className="mt-3 text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.weapons}</p>
    <ol className="notranslate mt-1 grid gap-1.5 text-xs font-bold leading-snug tracking-normal text-foreground sm:text-sm" translate="no" data-testid="craft-weapons">
      {[craft.primary, craft.secondary, craft.heavy].map((weapon, index) => <li key={weapon.name} className="flex items-center gap-2 rounded-lg border border-foreground/25 px-2 py-2"><span className="text-primary">{index + 1}</span>{weapon.name}</li>)}
    </ol>
    <p className="mt-3 text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.laserSound}</p>
    <div className="mt-1 grid grid-cols-2 gap-1.5" role="group" aria-label={GALAXY_COPY.laserSound} data-testid="laser-sound-picker">
      {LASER_SOUNDS.map(item => <button key={item.id} type="button" data-testid={`laser-sound-${item.id}`} aria-pressed={laserSound === item.id} className={chosen(laserSound === item.id)} onClick={() => pickLaserSound(item.id)}>
        {SOUND_LABEL[item.id]}
      </button>)}
    </div>
    <p className="mt-3 text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.plasma}</p>
    {identity ? <div data-testid="profile-jet-color" className="mt-2 flex items-center gap-3 rounded-lg border border-primary/40 bg-background/50 p-3">
      <span aria-hidden="true" className="h-8 w-8 shrink-0 rounded-full border border-foreground/50" style={{ background: glow, boxShadow: `0 0 14px ${glow}` }} />
      <div className="min-w-0 flex-1"><p className="text-xs font-bold text-foreground">{GALAXY_COPY.profileGlow}</p><Link to={dashboardLink("profile")} className="text-[11px] font-bold text-primary underline">{GALAXY_COPY.myProfile}</Link></div>
    </div> : <NeonPicker jet={glow} onJet={light} />}
    <p className="mt-3 text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.representing}</p>
    {identity ? <p data-testid="profile-country" className="mt-1 rounded-lg border border-foreground/30 bg-background px-2 py-3 text-sm font-semibold text-foreground">{home ? countryName(home, home) : "SET IN PROFILE"}</p> : <><label className="sr-only" htmlFor="hangar-country">{GALAXY_COPY.representing}</label><select id="hangar-country" value={home ?? ""} onChange={event => onChange({ ...build, country: event.target.value || null })}
      className="notranslate mt-1 min-h-11 w-full rounded-lg border border-foreground/30 bg-background px-2 text-sm font-semibold text-foreground" translate="no">
      {!home && <option value="">—</option>}
      {countries.map(country => <option key={country.code} value={country.code}>{country.flag} {countryName(country.code, country.name)}</option>)}
    </select></>}
    <p className="mt-3 text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.pilot}</p>
    <button type="button" data-testid="my-profile-button" aria-haspopup="dialog" className={`${chosen(false)} mt-2 w-full`} onClick={() => setProfile(true)}>{GALAXY_COPY.myProfile}</button>
    <p className="mt-3 text-center text-xs leading-relaxed text-foreground">{GALAXY_COPY.saved}</p>
    {profile && <MyPilotProfile identity={identity} build={build} home={home} career={career} onClose={() => setProfile(false)} />}
  </section>;
}
