import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { PILOT_AGES, PILOT_BIO_MAX, PILOT_INTERESTS, loadMyCard, pilotBio, saveMyCard, type PilotCard, type PilotInterest } from "@/lib/spaceMeet";

export const INTEREST_LABEL: Record<PilotInterest, string> = { gaming: GALAXY_COPY.intoGaming, music: GALAXY_COPY.intoMusic, fitness: GALAXY_COPY.intoFitness, travel: GALAXY_COPY.intoTravel,
  movies: GALAXY_COPY.intoMovies, sports: GALAXY_COPY.intoSports, cars: GALAXY_COPY.intoCars, food: GALAXY_COPY.intoFood };

/** What a creator sees about a fan: age range, interests and their own words. Nothing is drawn for an empty card. */
export function AboutLine({ about, full = false }: { about: PilotCard | null; full?: boolean }) {
  if (!about) return null;
  return <div data-testid="pilot-about" className="w-full min-w-0 text-[9px] leading-tight text-foreground">
    <p className="break-words font-bold tracking-wider text-muted-foreground">{about.age && <span translate="no" className="notranslate text-primary">{about.age} </span>}{about.interests.map(item => INTEREST_LABEL[item]).join(" · ")}</p>
    {full && about.bio && <p translate="no" className="notranslate mt-0.5 break-words text-xs text-foreground">{about.bio}</p>}
  </div>;
}

/**
 * A fan's optional "about me": a short bio, interests from a fixed list and an age range (never the birthday).
 * Saved to the fan's own account; the server shows it only to creators they meet in space.
 */
export default function AboutMe({ onSaved, inline = false }: { onSaved?: () => void; /** Shown open inside a card instead of over the comms panel. */ inline?: boolean }) {
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState<PilotCard | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  useEffect(() => { let live = true; void loadMyCard().then(saved => { if (live) setCard(saved); }); return () => { live = false; }; }, []);
  if (!card) return null;
  const change = (next: Partial<PilotCard>) => { setCard({ ...card, ...next }); setState("idle"); };
  const valid = pilotBio(card.bio) !== null;
  const save = async () => {
    if (!valid || state === "saving") return;
    setState("saving"); const done = await saveMyCard(card); setState(done ? "saved" : "error");
    if (done) { onSaved?.(); if (!inline) setOpen(false); }
  };
  if (!open && !inline) return <button type="button" data-testid="about-open" onClick={() => setOpen(true)} className="comms-look min-h-9 shrink-0 self-start px-3 text-[10px] font-bold tracking-widest">{GALAXY_COPY.aboutMe}</button>;

  return <div data-testid="about-me" role="group" aria-label={GALAXY_COPY.aboutMe} className={inline ? "fun-facts flex w-full flex-col gap-2 text-left" : "comms-panel absolute inset-0 z-10 flex flex-col gap-2 overflow-y-auto px-3 py-3"}>
    <div>
      <p className="comms-title font-display text-[11px] font-bold tracking-[.22em]">{GALAXY_COPY.aboutMe}</p>
      <p className="text-xs text-foreground">{GALAXY_COPY.aboutNote}</p>
    </div>
    <textarea data-testid="about-bio" value={card.bio} maxLength={PILOT_BIO_MAX} rows={3} aria-invalid={!valid} onChange={event => change({ bio: event.target.value })}
      onKeyDown={event => event.stopPropagation()} onKeyUp={event => event.stopPropagation()} placeholder={GALAXY_COPY.aboutBio} aria-label={GALAXY_COPY.aboutBio}
      className="comms-input w-full shrink-0 resize-none !rounded-xl px-3 py-2 text-sm text-foreground" />
    <div role="group" aria-label={GALAXY_COPY.aboutInto}>
      <p className="lobby-holo text-[10px] font-bold tracking-widest">{GALAXY_COPY.aboutInto}</p>
      <div className="mt-1 flex flex-wrap gap-1">
        {PILOT_INTERESTS.map(item => <button key={item} type="button" role="checkbox" data-testid={`about-${item}`} data-look="girl" aria-checked={card.interests.includes(item)}
          onClick={() => change({ interests: PILOT_INTERESTS.filter(each => each === item ? !card.interests.includes(each) : card.interests.includes(each)) })}
          className="comms-look min-h-9 px-2.5 text-[10px] font-bold tracking-wider">{INTEREST_LABEL[item]}</button>)}
      </div>
    </div>
    <div role="radiogroup" aria-label={GALAXY_COPY.aboutAge}>
      <p className="lobby-holo text-[10px] font-bold tracking-widest">{GALAXY_COPY.aboutAge}</p>
      <div className="mt-1 flex flex-wrap gap-1">
        {PILOT_AGES.map(age => <button key={age} type="button" role="radio" translate="no" data-testid={`about-age-${age}`} data-look="girl" aria-checked={card.age === age}
          onClick={() => change({ age: card.age === age ? null : age })} className="notranslate comms-look min-h-9 px-2.5 text-[10px] font-bold tracking-wider">{age}</button>)}
      </div>
    </div>
    <div className="mt-auto flex shrink-0 gap-2 pt-1">
      {!inline && <Button variant="outline" data-testid="about-close" className="h-auto min-h-11 min-w-0 flex-1 whitespace-normal px-2" onClick={() => setOpen(false)}>{GALAXY_COPY.cancel}</Button>}
      <Button variant="neon" data-testid="about-save" disabled={!valid || state === "saving"} aria-invalid={state === "error"} className="h-auto min-h-11 min-w-0 flex-1 whitespace-normal px-2" onClick={() => void save()}>{state === "saved" ? GALAXY_COPY.aboutSaved : GALAXY_COPY.aboutSave}</Button>
    </div>
  </div>;
}
