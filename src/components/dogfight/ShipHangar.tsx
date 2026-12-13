import { useEffect, useMemo, useState } from "react";
import { CRAFT, PILOT_EMOJI, PLASMA, buildGlow, craftOf, shipGauges, shipStats, type CraftId, type ShipBuild } from "@/lib/shipBuild";
import { hasPersonalGlobe, loadTheme } from "@/lib/userTheme";
import aegisArt from "@/assets/cockpit/aegis-original-panel.webp.asset.json";
import viperArt from "@/assets/cockpit/dtt-craft-viper.webp.asset.json";
import stormArt from "@/assets/cockpit/dtt-craft-storm.webp.asset.json";
import solnovaArt from "@/assets/cockpit/dtt-craft-solnova.webp.asset.json";
import { countryFlag, selectableCountries } from "@/lib/countryOptions";
import { loadFlagArt } from "@/lib/flagArt";
import { countryName } from "@/lib/siteTranslate";
import { GALAXY_COPY } from "@/lib/galaxyFlight";

const PICTURES: Record<CraftId, string> = { aegis: aegisArt.url, viper: viperArt.url, storm: stormArt.url, solnova: solnovaArt.url };

/** The chosen craft, lit from behind by the pilot's neon colour. */
function ShipPicture({ build }: { build: ShipBuild }) {
  const craft = craftOf(build.craft), glow = buildGlow(build);
  return <div className={`relative mx-auto mt-2 flex w-full items-center justify-center ${craft.id === "aegis" ? "h-52 sm:h-64" : "h-36"}`} data-testid="ship-picture" data-craft={craft.id} data-glow={glow}>
    <span aria-hidden="true" className={`absolute inset-x-6 inset-y-4 rounded-full blur-2xl ${craft.id === "aegis" ? "" : "motion-safe:animate-pulse"}`} style={{ background: glow, opacity: craft.id === "aegis" ? 0.16 : 0.55 }} />
    <img src={PICTURES[craft.id]} alt={craft.name} className="relative max-h-full max-w-full object-contain" style={{ filter: craft.id === "aegis" ? `drop-shadow(0 0 2px ${glow})` : `drop-shadow(0 0 3px ${glow}) drop-shadow(0 0 14px ${glow})` }} />
  </div>;
}

const pick = "tap-target relative min-h-11 rounded-lg border px-1 py-2 text-[11px] font-bold leading-tight tracking-wider transition-colors";
const chosen = (on: boolean) => `${pick} ${on ? "border-primary bg-primary/25 text-foreground shadow-[0_0_12px_hsl(var(--primary)/.6)]" : "border-foreground/30 text-foreground"}`;

/** Hangar shown before take-off: four craft with fixed weapons; only the neon glow, flag and pilot face are the pilot's own. Free, nothing bought or unlocked. */
export default function ShipHangar({ build, home, onChange }: { build: ShipBuild; home?: string; onChange: (next: ShipBuild) => void }) {
  const countries = useMemo(() => selectableCountries(), []);
  const [flag, setFlag] = useState<string | null>(null);
  useEffect(() => { let current = true; setFlag(null); if (home) void loadFlagArt(home).then(url => { if (current) setFlag(url); }); return () => { current = false; }; }, [home]);
  const gauges = shipGauges(shipStats(build)), craft = craftOf(build.craft);
  // A member who saved their own globe colour can light the craft with it in one tap.
  const profileGlow = useMemo(() => { const theme = loadTheme(); return hasPersonalGlobe(theme) ? theme.globe ?? theme.globeBorder ?? null : null; }, []);
  const bars = [[GALAXY_COPY.speed, gauges.speed], [GALAXY_COPY.turning, gauges.turning], [GALAXY_COPY.armor, gauges.armor], [GALAXY_COPY.firepower, gauges.firepower], [GALAXY_COPY.missiles, gauges.missiles]] as const;
  return <section className="mt-4 rounded-xl border border-primary/50 bg-background/40 px-3 py-3 text-left" data-testid="ship-hangar">
    <h2 className="text-center text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.hangar}</h2>
    <ShipPicture build={build} />
    <p className="notranslate text-center text-[10px] font-bold tracking-widest text-foreground" translate="no">{craft.role}</p>
    <p className="notranslate mt-1 flex items-center justify-center gap-2 text-sm font-bold text-foreground" translate="no" data-testid="pilot-card">
      <span className="text-2xl" aria-hidden="true">{PILOT_EMOJI[build.emoji]}</span>
      {home && (flag ? <img src={flag} alt="" className="h-5 w-7 rounded-sm border border-foreground/40 object-cover" /> : <span aria-hidden="true">{countryFlag(home)}</span>)}
      {home && <span>{countryName(home, home)}</span>}
    </p>
    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1">
      {bars.map(([label, value]) => <div key={label} className="contents">
        <dt className="text-[10px] font-bold tracking-wider text-foreground">{label}</dt>
        <dd className="h-2 overflow-hidden rounded-full bg-foreground/20" data-testid="ship-gauge" data-value={value.toFixed(2)}><span className="block h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${Math.round(value * 100)}%` }} /></dd>
      </div>)}
    </dl>
    <div className="notranslate mt-3 grid grid-cols-2 gap-2" translate="no" role="group" aria-label={GALAXY_COPY.hangar}>
      {CRAFT.map(item => <button key={item.id} type="button" data-testid="craft-choice" aria-pressed={build.craft === item.id} className={chosen(build.craft === item.id)} onClick={() => onChange({ ...build, craft: item.id })}>
        <img src={PICTURES[item.id]} alt="" className="mx-auto mb-1 h-10 w-full object-contain" />{item.name}
      </button>)}
    </div>
    <p className="mt-3 text-[10px] font-bold tracking-widest text-primary">{GALAXY_COPY.weapons}</p>
    <ol className="notranslate mt-1 grid gap-1 text-[11px] font-bold tracking-wider text-foreground" translate="no" data-testid="craft-weapons">
      {[craft.primary, craft.secondary, craft.heavy].map((weapon, index) => <li key={weapon.name} className="flex items-center gap-2 rounded-lg border border-foreground/25 px-2 py-1.5"><span className="text-primary">{index + 1}</span>{weapon.name}</li>)}
    </ol>
    <p className="mt-3 text-[10px] font-bold tracking-widest text-primary">{GALAXY_COPY.plasma}</p>
    {profileGlow && <button type="button" data-testid="profile-glow" aria-pressed={build.plasma === -1} className={`${chosen(build.plasma === -1)} mt-1 flex w-full items-center justify-center gap-2`} onClick={() => onChange({ ...build, plasma: -1, glow: profileGlow })}>
      <span aria-hidden="true" className="h-5 w-5 rounded-full border border-foreground/60" style={{ background: profileGlow, boxShadow: `0 0 10px ${profileGlow}` }} />{GALAXY_COPY.profileGlow}
    </button>}
    <div className="mt-2 grid grid-cols-6 justify-items-center gap-2" role="group" data-testid="neon-chart" aria-label={GALAXY_COPY.plasma}>
      {PLASMA.map((color, index) => <button key={color} type="button" aria-pressed={build.plasma === index} aria-label={`${GALAXY_COPY.plasma} ${index + 1}`} data-testid="plasma-choice"
        className={`tap-target relative h-9 w-9 rounded-full border-2 ${build.plasma === index ? "border-foreground" : "border-transparent"}`} style={{ background: color, boxShadow: `0 0 12px ${color}` }} onClick={() => onChange({ ...build, plasma: index })} />)}
    </div>
    <label className="mt-3 block text-[10px] font-bold tracking-widest text-primary" htmlFor="hangar-country">{GALAXY_COPY.representing}</label>
    <select id="hangar-country" value={home ?? ""} onChange={event => onChange({ ...build, country: event.target.value || null })}
      className="notranslate mt-1 min-h-11 w-full rounded-lg border border-foreground/30 bg-background px-2 text-sm font-semibold text-foreground" translate="no">
      {!home && <option value="">—</option>}
      {countries.map(country => <option key={country.code} value={country.code}>{country.flag} {countryName(country.code, country.name)}</option>)}
    </select>
    <p className="mt-3 text-[10px] font-bold tracking-widest text-primary">{GALAXY_COPY.pilot}</p>
    <div className="notranslate mt-1 grid grid-cols-6 gap-2" translate="no" role="group" aria-label={GALAXY_COPY.pilot}>
      {PILOT_EMOJI.map((face, index) => <button key={face} type="button" aria-pressed={build.emoji === index} aria-label={`${GALAXY_COPY.pilot} ${index + 1}`} data-testid="pilot-emoji"
        className={`tap-target relative h-10 rounded-lg border text-xl ${build.emoji === index ? "border-primary bg-primary/25 shadow-[0_0_12px_hsl(var(--primary)/.6)]" : "border-foreground/30"}`} onClick={() => onChange({ ...build, emoji: index })}>{face}</button>)}
    </div>
    <p className="mt-3 text-center text-[11px] text-foreground">{GALAXY_COPY.saved}</p>
  </section>;
}
