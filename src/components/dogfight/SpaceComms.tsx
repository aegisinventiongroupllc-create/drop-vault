import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { MEET_EMOJIS, MEET_TEXT_MAX, leaveMeet, meetText, readLook, saveLook, sendMeet, syncMeet, type MeetLook, type MeetMessage, type MeetPilot, type MeetState } from "@/lib/spaceMeet";

/** A small fighter seen from above, tinted by the pilot's look. */
function Plane({ look }: { look: MeetLook | null }) {
  return <svg viewBox="0 0 48 48" aria-hidden="true" className="comms-plane h-10 w-10" data-look={look ?? "none"}>
    <path d="M24 3c2.2 3.6 3.2 8.2 3.4 13.4L44 27v4l-16.4-3.4-.8 9.2 5.2 4V44l-8-2-8 2v-3.2l5.2-4-.8-9.2L4 31v-4l16.6-10.6C20.8 11.2 21.8 6.6 24 3z" fill="currentColor" />
  </svg>;
}

function PilotCard({ pilot }: { pilot: MeetPilot }) {
  return <li data-testid="comms-pilot" data-me={pilot.me || undefined} data-look={pilot.look ?? "none"} className="comms-pilot flex w-24 shrink-0 flex-col items-center gap-1 px-1.5 py-2 text-center">
    <span translate="no" className="notranslate w-full truncate font-display text-[9px] font-bold text-foreground">{pilot.handle}</span>
    <Plane look={pilot.look} />
    <span className="text-[9px] font-bold tracking-widest text-primary">{pilot.me ? GALAXY_COPY.you : pilot.creator ? GALAXY_COPY.creatorBadge : GALAXY_COPY.fanBadge}</span>
  </li>;
}

function Bubble({ message }: { message: MeetMessage }) {
  return <li data-testid="comms-message" data-kind={message.kind} className={`flex flex-col ${message.mine ? "items-end" : "items-start"}`}>
    <span translate="no" className="notranslate px-1 font-display text-[9px] font-bold tracking-wider text-muted-foreground">{message.handle}</span>
    {message.kind === "emoji" ? <span translate="no" className="notranslate comms-emoji text-4xl leading-none">{message.body}</span>
      : message.kind === "link" ? <Link to={`/creator/${encodeURIComponent(message.body)}`} className="comms-bubble comms-link min-h-11 px-3 py-2 text-xs font-bold tracking-wider" data-mine={message.mine || undefined}>
        {GALAXY_COPY.viewLibrary} <span translate="no" className="notranslate">@{message.body}</span></Link>
      : <p translate="no" className="notranslate comms-bubble max-w-[85%] whitespace-pre-wrap break-words px-3 py-2 text-sm" data-mine={message.mine || undefined}>{message.body}</p>}
  </li>;
}

/**
 * Open while the pilot holds a full stop: the fight stands still. Lists the other stopped pilots whose picks match
 * (handle above each plane) and lets them write, send a quick emoji, and, for creators, share their own library link.
 */
export default function SpaceComms({ room, place, handle, craft, onClose }: { room: string; place: ReactNode; handle: string; craft: string; onClose: () => void }) {
  const [look, setLook] = useState<MeetLook | null>(() => readLook());
  const [state, setState] = useState<MeetState | "loading">("loading");
  const [creator, setCreator] = useState(false);
  const [pilots, setPilots] = useState<MeetPilot[]>([]);
  const [messages, setMessages] = useState<MeetMessage[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const last = useRef(0), end = useRef<HTMLLIElement>(null), lookRef = useRef(look); lookRef.current = look;
  const refresh = useRef<() => Promise<void>>(async () => undefined);

  useEffect(() => {
    let open = true, running = false;
    const pull = async () => {
      if (running) return; running = true;
      const reply = await syncMeet(room, handle, craft, lookRef.current, last.current);
      running = false;
      if (!open) return;
      setState(reply.state); setCreator(reply.creator); setPilots(reply.pilots);
      if (reply.messages.length) {
        last.current = Math.max(last.current, ...reply.messages.map(message => message.id));
        setMessages(was => [...was, ...reply.messages.filter(message => !was.some(old => old.id === message.id))].slice(-80));
      }
    };
    refresh.current = pull;
    void pull();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void pull(); }, 3000);
    return () => { open = false; window.clearInterval(timer); void leaveMeet(); };
  }, [room, handle, craft]);
  useEffect(() => { end.current?.scrollIntoView?.({ block: "nearest" }); }, [messages.length]);

  const send = async (kind: MeetMessage["kind"], body: string) => {
    if (busy) return;
    setBusy(true);
    const sent = await sendMeet(room, kind, body);
    setBusy(false);
    if (sent) { if (kind === "text") setText(""); await refresh.current(); }
  };
  const pickLook = (next: MeetLook) => { setLook(next); saveLook(next); lookRef.current = next; void refresh.current(); };
  const ready = meetText(text);
  const others = pilots.filter(pilot => !pilot.me);

  return <div data-testid="space-comms" data-state={state} role="dialog" aria-modal="true" aria-label={GALAXY_COPY.commsTitle}
    className="pointer-events-auto absolute inset-0 z-40 flex items-stretch justify-center bg-background/70 p-2"
    onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}>
    <section className="comms-panel comms-grid min-h-0 w-full max-w-md px-3 py-3 text-left">
      {/* Upright: one column. Phone held sideways: who is here on the left, the conversation on the right. */}
      <div className="comms-side flex min-h-0 min-w-0 flex-col gap-2">
        <header className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="comms-title font-display text-[11px] font-bold tracking-[.22em]">{GALAXY_COPY.commsTitle}</p>
            <p className="truncate text-xs font-bold tracking-wider text-foreground">{place}</p>
          </div>
          <div role="radiogroup" aria-label={`${GALAXY_COPY.girl} / ${GALAXY_COPY.boy}`} className="flex shrink-0 gap-1">
            {(["girl", "boy"] as const).map(option => <button key={option} type="button" role="radio" aria-checked={look === option} data-testid={`look-${option}`} data-look={option} onClick={() => pickLook(option)}
              className="comms-look min-h-11 px-2.5 text-[10px] font-bold tracking-widest">{option === "girl" ? GALAXY_COPY.girl : GALAXY_COPY.boy}</button>)}
          </div>
        </header>
        {state === "ok" && <ul data-testid="comms-pilots" className="flex shrink-0 gap-2 overflow-x-auto pb-1">{pilots.map(pilot => <PilotCard key={pilot.handle + (pilot.me ? "-me" : "")} pilot={pilot} />)}</ul>}
      </div>

      <div className="comms-main flex min-h-0 min-w-0 flex-1 flex-col gap-2">
        {state === "ok" ? <>
          <ul data-testid="comms-thread" aria-live="polite" className="comms-thread flex min-h-[4rem] flex-1 flex-col gap-2 overflow-y-auto px-2 py-2">
            {messages.length === 0 && others.length === 0 && <li className="m-auto text-center text-xs text-foreground">{GALAXY_COPY.commsEmpty}</li>}
            {messages.map(message => <Bubble key={message.id} message={message} />)}
            <li ref={end} aria-hidden="true" />
          </ul>
          <div className="flex shrink-0 items-center justify-between gap-1" data-testid="comms-emojis">
            {MEET_EMOJIS.map(emoji => <button key={emoji} type="button" translate="no" disabled={busy} aria-label={emoji} onClick={() => void send("emoji", emoji)}
              className="notranslate comms-emoji-key h-11 w-11 text-2xl leading-none">{emoji}</button>)}
          </div>
          <form className="flex shrink-0 gap-2" onSubmit={event => { event.preventDefault(); if (ready) void send("text", ready); }}>
            <input data-testid="comms-input" value={text} maxLength={MEET_TEXT_MAX} onChange={event => setText(event.target.value)} onKeyDown={event => event.stopPropagation()} onKeyUp={event => event.stopPropagation()}
              placeholder={GALAXY_COPY.write} aria-label={GALAXY_COPY.write} className="comms-input min-h-11 min-w-0 flex-1 px-3 text-sm text-foreground" />
            <Button type="submit" variant="neon" disabled={!ready || busy} data-testid="comms-send" className="min-h-11 px-4">{GALAXY_COPY.send}</Button>
          </form>
        </> : <div className="flex flex-1 flex-col items-center justify-center gap-3 px-2 text-center">
          {state === "loading" ? <span className="lobby-scan block h-1 w-24" aria-hidden="true" />
            : <p data-testid="comms-note" className="text-sm text-foreground">{state === "picks" ? GALAXY_COPY.commsPicks : GALAXY_COPY.commsHelp}</p>}
          {state === "signin" && <Button variant="neon" asChild className="h-auto min-h-12 w-full max-w-xs whitespace-normal"><Link to="/?nointro=1">{GALAXY_COPY.demoJoin}</Link></Button>}
        </div>}
      </div>

      <div className="comms-foot flex shrink-0 flex-col gap-2">
        {state === "ok" && creator && <Button variant="outline" disabled={busy} data-testid="comms-share" className="h-auto min-h-11 w-full whitespace-normal" onClick={() => void send("link", "")}>{GALAXY_COPY.shareLink}</Button>}
        <Button variant="outline" data-testid="comms-close" className="h-auto min-h-11 w-full whitespace-normal" onClick={onClose}>{GALAXY_COPY.backToFlight}</Button>
      </div>
    </section>
  </div>;
}
