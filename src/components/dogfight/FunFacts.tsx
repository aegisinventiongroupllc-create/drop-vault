import { useEffect, useState } from "react";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { PILOT_FACTS, PILOT_FACT_MAX, loadMyFacts, pilotFact, saveMyFacts, type PilotFact, type PilotFacts } from "@/lib/spaceMeet";

export const FACT_LABEL: Record<PilotFact, string> = { game: GALAXY_COPY.factGame, since: GALAXY_COPY.factSince, snack: GALAXY_COPY.factSnack, song: GALAXY_COPY.factSong, talent: GALAXY_COPY.factTalent };

/** A pilot's fun facts as a titled list of question and answer. An empty set shows the "none yet" line, or nothing when `quiet`. */
export function FactList({ facts, quiet = false }: { facts: PilotFacts; quiet?: boolean }) {
  const shown = PILOT_FACTS.filter(key => facts[key]);
  if (!shown.length && quiet) return null;
  return <section data-testid="pilot-facts" className="fun-facts w-full text-left">
    <h4 className="fun-facts-title">{GALAXY_COPY.funFacts}</h4>
    {shown.length ? <dl>{shown.map(key => <div key={key} className="fun-fact"><dt>{FACT_LABEL[key]}</dt><dd translate="no" className="notranslate">{facts[key]}</dd></div>)}</dl>
      : <p className="mt-1 text-[11px] text-foreground/70">{GALAXY_COPY.funNone}</p>}
  </section>;
}

/**
 * The signed-in member's own fun facts with a way to change them. Saved to their account;
 * the server shows them to fans and creators they meet in the game. Nothing is drawn for a visitor.
 */
export default function MyFunFacts() {
  const [facts, setFacts] = useState<PilotFacts | null>(null);
  const [draft, setDraft] = useState<PilotFacts | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");
  useEffect(() => { let live = true; void loadMyFacts().then(saved => { if (live) setFacts(saved); }); return () => { live = false; }; }, []);
  if (!facts) return null;
  if (!draft) return <div data-testid="my-fun-facts" className="w-full">
    <FactList facts={facts} />
    <button type="button" data-testid="facts-edit" onClick={() => { setDraft(facts); setState("idle"); }} className="comms-look mt-2 min-h-11 w-full px-3 text-[10px] font-bold tracking-widest">{GALAXY_COPY.funEdit}</button>
  </div>;
  const valid = PILOT_FACTS.every(key => pilotFact(draft[key] ?? "") !== null);
  const save = async () => {
    if (!valid || state === "saving") return;
    setState("saving");
    const clean: PilotFacts = {};
    for (const key of PILOT_FACTS) { const text = pilotFact(draft[key] ?? ""); if (text) clean[key] = text; }
    if (await saveMyFacts(clean)) { setFacts(clean); setDraft(null); setState("idle"); } else setState("error");
  };
  return <div data-testid="facts-form" role="group" aria-label={GALAXY_COPY.funFacts} className="fun-facts w-full text-left">
    <h4 className="fun-facts-title">{GALAXY_COPY.funFacts}</h4>
    <p className="mt-1 text-[11px] leading-snug text-foreground/75">{GALAXY_COPY.funNote}</p>
    <div className="mt-2 grid gap-2">
      {PILOT_FACTS.map(key => <label key={key} className="block">
        <span className="text-[9px] font-bold tracking-[.18em] text-primary">{FACT_LABEL[key]}</span>
        <input data-testid={`fact-${key}`} value={draft[key] ?? ""} maxLength={PILOT_FACT_MAX} aria-invalid={pilotFact(draft[key] ?? "") === null}
          onChange={event => { setDraft({ ...draft, [key]: event.target.value }); setState("idle"); }}
          onKeyDown={event => event.stopPropagation()} onKeyUp={event => event.stopPropagation()}
          className="comms-input mt-0.5 min-h-11 w-full !rounded-xl px-3 text-sm text-foreground" />
      </label>)}
    </div>
    <div className="mt-3 grid grid-cols-2 gap-2">
      <button type="button" data-testid="facts-cancel" onClick={() => setDraft(null)} className="comms-look min-h-11 px-2 text-[10px] font-bold tracking-widest">{GALAXY_COPY.cancel}</button>
      <button type="button" data-testid="facts-save" disabled={!valid || state === "saving"} aria-invalid={state === "error"} onClick={() => void save()}
        className="comms-look min-h-11 px-2 text-[10px] font-bold tracking-widest disabled:opacity-50" data-look="girl" aria-checked="true">{GALAXY_COPY.aboutSave}</button>
    </div>
  </div>;
}
