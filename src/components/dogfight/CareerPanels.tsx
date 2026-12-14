import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { killRatio, standing, type Career } from "@/lib/galaxyCareer";
import type { ScoreRow } from "@/lib/dogfight";
import FlagArt from "@/components/dogfight/FlagArt";

/** Rank bars: one to five gold chevrons, the same marking the lobby shows beside every pilot. */
export function RankBars({ bars }: { bars: number }) {
  return <span className="lobby-rank" role="img" aria-label={`Rank ${bars}`}>{Array.from({ length: bars }, (_, bar) => <i key={bar} />)}</span>;
}

/** The pilot's level, rank and progress to the next level, with kills, deaths and kills-per-death. `gained` shows what the last flight added. */
export function CareerCard({ career, gained, leveled }: { career: Career; gained?: number; leveled?: boolean }) {
  const now = standing(career.xp);
  return <section data-testid="career-card" data-level={now.level} className="rounded-xl border border-primary/50 bg-background/40 px-3 py-3 text-left">
    {leveled && <p data-testid="level-up" role="status" className="galaxy-neon mb-2 text-center font-display text-base font-bold tracking-widest">{GALAXY_COPY.levelUp}</p>}
    <div className="flex items-center gap-2">
      <RankBars bars={now.bars} />
      <p className="min-w-0 flex-1 text-xs font-bold tracking-widest text-foreground">{GALAXY_COPY.level} <span translate="no" className="notranslate font-display text-lg text-primary">{now.level}</span> <span translate="no" className="notranslate text-gold">{now.rank}</span></p>
      {gained !== undefined && <p translate="no" data-testid="xp-gained" className="notranslate shrink-0 font-display text-sm font-bold text-primary">+{gained} XP</p>}
    </div>
    <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-foreground/20"><span className="block h-full rounded-full bg-primary" style={{ width: `${Math.round(now.share * 100)}%` }} /></div>
    <p translate="no" className="notranslate mt-1 text-right text-[10px] font-bold tracking-wider text-foreground">{now.need ? `${now.into} / ${now.need} XP` : `${career.xp} XP`}</p>
    <dl translate="no" className="notranslate mt-2 grid grid-cols-4 gap-1 text-center">
      {([["K", career.kills], ["D", career.deaths], ["K/D", killRatio(career).toFixed(2)], ["W", career.wins]] as const).map(([label, value]) => <div key={label} className="rounded-md border border-foreground/25 px-1 py-1">
        <dt className="text-[9px] font-bold tracking-widest text-foreground">{label}</dt><dd className="font-display text-sm font-bold text-primary">{value}</dd>
      </div>)}
    </dl>
  </section>;
}

/** Everyone in the round, most kills first, with the top scorer and the pilot shot down most marked. */
export function ScoreTable({ rows, cpu }: { rows: ScoreRow[]; cpu: string }) {
  const topKills = Math.max(0, ...rows.map(row => row.kills)), topDeaths = Math.max(0, ...rows.map(row => row.deaths));
  return <section data-testid="scoreboard" className="rounded-xl border border-primary/50 bg-background/40 px-3 py-3 text-left">
    <h2 className="text-center text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.scoreboard}</h2>
    <p translate="no" className="notranslate mt-2 grid grid-cols-[1.25rem_1fr_1.75rem_1.75rem] gap-x-1.5 px-1.5 text-[9px] font-bold tracking-widest text-foreground"><span>#</span><span /><span className="text-right">K</span><span className="text-right">D</span></p>
    <ol className="mt-1 grid gap-1">
      {rows.map((row, place) => <li key={row.pilot.name} data-testid="score-row" data-you={row.you || undefined} className={`grid grid-cols-[1.25rem_1fr_1.75rem_1.75rem] items-center gap-x-1.5 rounded-md px-1.5 py-1 text-xs font-semibold text-foreground ${row.you ? "bg-primary/25" : ""}`}>
        <span translate="no" className="notranslate text-right text-[10px] text-primary">{place + 1}</span>
        <span className="min-w-0">
          <span className="flex min-w-0 items-center gap-1.5"><FlagArt code={row.pilot.country} className="h-3.5 w-5" /><span translate="no" className="notranslate min-w-0 truncate font-display text-[11px] font-bold">{row.pilot.name}</span></span>
          <span className="flex flex-wrap gap-x-2 text-[9px] font-bold leading-tight tracking-wider">
            <span className={row.you ? "text-primary" : "text-foreground/70"}>{row.you ? GALAXY_COPY.you : cpu}</span>
            {topKills > 0 && row.kills === topKills && <span data-testid="most-kills" className="text-gold">{GALAXY_COPY.mostKills}</span>}
            {topDeaths > 0 && row.deaths === topDeaths && <span data-testid="most-deaths" className="text-foreground">{GALAXY_COPY.mostDeaths}</span>}
          </span>
        </span>
        <span translate="no" className="notranslate text-right font-display text-sm text-primary">{row.kills}</span>
        <span translate="no" className="notranslate text-right font-display text-sm">{row.deaths}</span>
      </li>)}
    </ol>
  </section>;
}

/** The pilot's last flights, newest first: kills, deaths and the experience each one earned. */
export function FlightLog({ career, show = 5 }: { career: Career; show?: number }) {
  if (!career.log.length) return null;
  return <section data-testid="flight-log" className="rounded-xl border border-foreground/30 bg-background/40 px-3 py-3 text-left">
    <h2 className="text-center text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.flights}</h2>
    <ol translate="no" className="notranslate mt-2 grid gap-1">
      {career.log.slice(0, show).map((flight, index) => <li key={`${flight.at}-${index}`} className="grid grid-cols-[1.5rem_1fr_1fr_auto] items-center gap-x-2 rounded-md px-1.5 py-1 text-xs font-semibold text-foreground">
        <span className="text-[10px] text-primary">{career.flights - index}</span>
        <span><span className="font-display text-sm text-primary">{flight.kills}</span> K</span>
        <span><span className="font-display text-sm">{flight.deaths}</span> D</span>
        <span className={`font-display text-[11px] font-bold ${flight.won ? "text-gold" : "text-foreground"}`}>+{flight.xp} XP</span>
      </li>)}
    </ol>
  </section>;
}
