import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Crosshair, Gamepad2, MapPinned, MessageCircle, Rocket, ShieldCheck, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { getAutoLang } from "@/lib/siteTranslate";
import { uiTranslation } from "@/lib/uiTranslation";
import { MODES } from "@/lib/matchLobby";
import { MEET_EMOJIS } from "@/lib/spaceMeet";
import DttFutureAnnouncement from "@/components/DttFutureAnnouncement";

function GuideSection({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return <section className="min-w-0 rounded-2xl border border-primary/25 bg-background/45 p-4 sm:p-5">
    <h3 className="flex items-center gap-2 font-display text-xs font-bold tracking-[.12em] text-primary">{icon}{title}</h3>
    <div className="mt-3 space-y-3 text-sm leading-relaxed text-foreground">{children}</div>
  </section>;
}

/** The single game guide used by the footer shortcut and the game's own start screen. */
export function GameGuideContent({ onPlay, showPlay = false }: { onPlay?: () => void; showPlay?: boolean }) {
  const touch = typeof window !== "undefined" && (window.matchMedia?.("(pointer: coarse)").matches ?? false);
  return <div data-testid="game-guide" className="grid gap-4 text-left">
    <div className="rounded-2xl border border-primary/35 bg-primary/10 p-4 sm:p-5">
      <p className="notranslate font-display text-lg font-bold tracking-wider text-primary" translate="no">{GALAXY_COPY.title}</p>
      <p className="mt-2 text-sm leading-relaxed text-foreground">{GALAXY_COPY.evolving}</p>
      <p className="mt-3 text-xs font-semibold leading-relaxed text-muted-foreground">{GALAXY_COPY.note}</p>
    </div>

    <div className="grid items-start gap-4 md:grid-cols-2">
    <GuideSection title={GALAXY_COPY.hangar} icon={<Rocket className="h-4 w-4" aria-hidden="true" />}>
      <p>{touch ? GALAXY_COPY.howTouch : GALAXY_COPY.howKeys}</p>
      {touch && <p>{GALAXY_COPY.tilt} {GALAXY_COPY.speedBar}</p>}
    </GuideSection>

    <GuideSection title={GALAXY_COPY.mode} icon={<Trophy className="h-4 w-4" aria-hidden="true" />}>
      <div className="grid gap-2">
        {MODES.map(mode => <div key={mode.id} data-testid={`guide-mode-${mode.id}`} className="rounded-lg border border-foreground/15 px-3 py-2">
          <p className="notranslate font-display text-xs font-bold tracking-wider text-primary" translate="no">{mode.name} · {mode.tag}</p>
          <p className="mt-1">{GALAXY_COPY[mode.help]}</p>
        </div>)}
      </div>
      <p>{GALAXY_COPY.waitNote}</p>
    </GuideSection>

    <GuideSection title={GALAXY_COPY.weapons} icon={<Crosshair className="h-4 w-4" aria-hidden="true" />}>
      <p>{GALAXY_COPY.lockHelp}</p>
      <p>{GALAXY_COPY.spinHelp}</p>
      <p>{GALAXY_COPY.crystal}</p>
      <p>{GALAXY_COPY.perkHelp}</p>
    </GuideSection>

    <GuideSection title={GALAXY_COPY.halo} icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}>
      <p>{GALAXY_COPY.haloHelp}</p>
      <p>{GALAXY_COPY.linkHelp}</p>
      <p>{GALAXY_COPY.hubCatch}</p>
    </GuideSection>

    <GuideSection title={GALAXY_COPY.dock} icon={<MapPinned className="h-4 w-4" aria-hidden="true" />}>
      <p>{GALAXY_COPY.dockHelp}</p>
      <p>{GALAXY_COPY.stationNote}</p>
    </GuideSection>

    <GuideSection title={GALAXY_COPY.commsTitle} icon={<MessageCircle className="h-4 w-4" aria-hidden="true" />}>
      <p>{GALAXY_COPY.commsHelp}</p>
      <p>{GALAXY_COPY.commsVerify}</p>
      <p>{GALAXY_COPY.creatorIdle}</p>
      <p>{GALAXY_COPY.aboutNote}</p>
      <div className="flex flex-wrap gap-1.5 text-[10px] font-bold tracking-wider">
        {[GALAXY_COPY.shareLink, GALAXY_COPY.viewLibrary, GALAXY_COPY.incognito, GALAXY_COPY.waitTurn, GALAXY_COPY.block].map(label => <span key={label} className="rounded-full border border-primary/35 px-2.5 py-1 text-primary">{label}</span>)}
      </div>
      <div className="notranslate flex gap-2 text-2xl" translate="no" data-testid="guide-emojis">{MEET_EMOJIS.map(emoji => <span key={emoji}>{emoji}</span>)}</div>
    </GuideSection>

    <GuideSection title={GALAXY_COPY.scoreboard} icon={<Trophy className="h-4 w-4" aria-hidden="true" />}>
      <p>{GALAXY_COPY.recordsGuest}</p>
      <div className="flex flex-wrap gap-1.5 text-[10px] font-bold tracking-wider">
        {[GALAXY_COPY.flights, GALAXY_COPY.level, GALAXY_COPY.mostKills, GALAXY_COPY.mostDeaths].map(label => <span key={label} className="rounded-full border border-foreground/20 px-2.5 py-1">{label}</span>)}
      </div>
    </GuideSection>

    </div>
    <DttFutureAnnouncement showPlay={false} />
    {showPlay && <Button variant="neon" asChild className="h-auto min-h-12 w-full whitespace-normal" onClick={onPlay}><Link to="/galaxy">{GALAXY_COPY.open}</Link></Button>}
  </div>;
}

/** In-game entry point. The body portal keeps the guide above the hangar and lobby. */
export default function GameGuide({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" data-testid="game-guide-open" onClick={() => setOpen(true)}
      className={`lobby-chip flex min-h-12 items-center justify-center gap-2 px-4 font-display text-xs font-bold tracking-[.14em] text-primary ${className}`}>
      <Gamepad2 className="h-5 w-5" aria-hidden="true" />{GALAXY_COPY.guide}
    </button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent data-testid="game-guide-dialog" className="flex max-h-[88dvh] w-[calc(100%-2rem)] max-w-3xl flex-col gap-0 overflow-hidden rounded-2xl border-primary/35 bg-card p-0">
        <DialogHeader className="shrink-0 border-b border-primary/20 px-5 py-4 text-left">
          <DialogTitle className="flex items-center gap-2 pr-8 font-display text-base tracking-widest text-primary"><Gamepad2 className="h-5 w-5" aria-hidden="true" />{GALAXY_COPY.guide}</DialogTitle>
          <DialogDescription className="notranslate text-foreground" translate="no">{GALAXY_COPY.title}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5"><GameGuideContent /></div>
        <div className="shrink-0 border-t border-primary/20 bg-card p-3">
          <DialogClose asChild><Button variant="outline" className="min-h-11 w-full font-bold tracking-widest">{uiTranslation("CLOSE", getAutoLang() || "en")}</Button></DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  </>;
}
