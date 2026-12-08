import { useEffect, useMemo, useState } from "react";
import { BODIES, PILOT_EMOJI, PLASMA, WEAPONS, shipGauges, shipStats, type ShipBuild } from "@/lib/shipBuild";
import { countryFlag, selectableCountries } from "@/lib/countryOptions";
import { loadFlagArt } from "@/lib/flagArt";
import { countryName } from "@/lib/siteTranslate";
import { GALAXY_COPY } from "@/lib/galaxyFlight";

/** Top-down outline per body: half-width of the hull, wing reach, wing sweep and engine count. */
const SHAPES = { scout: { hull: 9, wing: 34, sweep: 30, engines: 1 }, striker: { hull: 12, wing: 42, sweep: 22, engines: 2 }, bulwark: { hull: 17, wing: 48, sweep: 12, engines: 3 } } as const;

/** Original DTT fighter drawn from above, nose up. It changes with the body, the weapons and the plasma colour. */
function ShipPicture({ build }: { build: ShipBuild }) {
  const shape = SHAPES[build.body], glow = PLASMA[build.plasma] ?? PLASMA[0], { hull, wing, sweep } = shape;
  const side = (k: 1 | -1) => `M${60 + k * hull * 0.7},62 L${60 + k * wing},${78 + sweep * 0.4} L${60 + k * wing},${90 + sweep * 0.2} L${60 + k * hull * 0.8},96 Z`;
  const engines = Array.from({ length: shape.engines }, (_, i) => 60 + (i - (shape.engines - 1) / 2) * (hull * 0.95));
  return <svg viewBox="0 0 120 124" className="mx-auto h-36 w-36" role="img" aria-label={BODIES.find(item => item.id === build.body)?.name} data-testid="ship-picture" data-body={build.body} data-weapon={build.weapon}>
    <defs>
      <linearGradient id="hangar-metal" x1="0" x2="1"><stop offset="0" stopColor="#3b3550" /><stop offset=".5" stopColor="#d9d3ea" /><stop offset="1" stopColor="#3b3550" /></linearGradient>
      <radialGradient id="hangar-glow"><stop offset="0" stopColor="#fff" /><stop offset=".35" stopColor={glow} /><stop offset="1" stopColor={glow} stopOpacity="0" /></radialGradient>
    </defs>
    {engines.map(x => <ellipse key={x} cx={x} cy="110" rx="7" ry="13" fill="url(#hangar-glow)" className="motion-safe:animate-pulse" />)}
    {([1, -1] as const).map(k => <path key={k} d={side(k)} fill="url(#hangar-metal)" stroke={glow} strokeWidth="1" strokeLinejoin="round" />)}
    <path d={`M60,8 L${60 + hull},56 L${60 + hull * 0.85},100 L${60 - hull * 0.85},100 L${60 - hull},56 Z`} fill="url(#hangar-metal)" stroke={glow} strokeWidth="1.2" strokeLinejoin="round" />
    <path d={`M60,26 L${60 + hull * 0.45},50 L60,60 L${60 - hull * 0.45},50 Z`} fill="#150a22" stroke={glow} strokeWidth="1" />
    {([1, -1] as const).map(k => build.weapon === "lance"
      ? <rect key={k} x={60 + k * (hull + 3) - 1.6} y="30" width="3.2" height="44" rx="1.2" fill="#eee" stroke={glow} strokeWidth=".8" />
      : build.weapon === "hunter"
        ? <g key={k}>{[0, 1].map(i => <rect key={i} x={60 + k * (wing - 6 - i * 7) - 2} y={70 + sweep * 0.35} width="4" height="15" rx="2" fill={glow} stroke="#fff" strokeWidth=".6" />)}</g>
        : <rect key={k} x={60 + k * (hull + 5) - 1.2} y="48" width="2.4" height="24" rx="1" fill="#eee" stroke={glow} strokeWidth=".8" />)}
  </svg>;
}

const pick = "tap-target relative min-h-11 rounded-lg border px-1 py-2 text-[11px] font-bold leading-tight tracking-wider transition-colors";
const chosen = (on: boolean) => `${pick} ${on ? "border-primary bg-primary/25 text-foreground shadow-[0_0_12px_hsl(var(--primary)/.6)]" : "border-foreground/30 text-foreground"}`;

/** Hangar shown before take-off. Free to change at any time; every choice is a trade-off, none is bought or unlocked. */
export default function ShipHangar({ build, home, onChange }: { build: ShipBuild; home?: string; onChange: (next: ShipBuild) => void }) {
  const countries = useMemo(() => selectableCountries(), []);
  const [flag, setFlag] = useState<string | null>(null);
  useEffect(() => { let current = true; setFlag(null); if (home) void loadFlagArt(home).then(url => { if (current) setFlag(url); }); return () => { current = false; }; }, [home]);
  const gauges = shipGauges(shipStats(build));
  const bars = [[GALAXY_COPY.speed, gauges.speed], [GALAXY_COPY.turning, gauges.turning], [GALAXY_COPY.armor, gauges.armor], [GALAXY_COPY.firepower, gauges.firepower], [GALAXY_COPY.missiles, gauges.missiles]] as const;
  return <section className="mt-4 rounded-xl border border-primary/50 bg-background/40 px-3 py-3 text-left" data-testid="ship-hangar">
    <h2 className="text-center text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.hangar}</h2>
    <ShipPicture build={build} />
    <p className="notranslate flex items-center justify-center gap-2 text-sm font-bold text-foreground" translate="no" data-testid="pilot-card">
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
    <p className="mt-3 text-[10px] font-bold tracking-widest text-primary">{GALAXY_COPY.body}</p>
    <div className="notranslate mt-1 grid grid-cols-3 gap-2" translate="no" role="group" aria-label={GALAXY_COPY.body}>
      {BODIES.map(item => <button key={item.id} type="button" aria-pressed={build.body === item.id} className={chosen(build.body === item.id)} onClick={() => onChange({ ...build, body: item.id })}>{item.name}</button>)}
    </div>
    <p className="mt-3 text-[10px] font-bold tracking-widest text-primary">{GALAXY_COPY.weapons}</p>
    <div className="notranslate mt-1 grid grid-cols-3 gap-2" translate="no" role="group" aria-label={GALAXY_COPY.weapons}>
      {WEAPONS.map(item => <button key={item.id} type="button" aria-pressed={build.weapon === item.id} className={chosen(build.weapon === item.id)} onClick={() => onChange({ ...build, weapon: item.id })}>{item.name}</button>)}
    </div>
    <p className="mt-3 text-[10px] font-bold tracking-widest text-primary">{GALAXY_COPY.plasma}</p>
    <div className="mt-1 grid grid-cols-6 justify-items-center gap-2" role="group" data-testid="neon-chart" aria-label={GALAXY_COPY.plasma}>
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
