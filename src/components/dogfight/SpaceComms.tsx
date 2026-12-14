import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { CREATOR_CATEGORIES, type CreatorCategory } from "@/lib/creatorCategories";

const SEEK_LABEL: Record<CreatorCategory, string> = { women: GALAXY_COPY.seekWomen, men: GALAXY_COPY.seekMen, trans_women: GALAXY_COPY.seekTransWomen, trans_men: GALAXY_COPY.seekTransMen };
import { MEET_EMOJIS, MEET_TEXT_MAX, askMeet, endMeet, leaveMeet, meetText, adoptSeek, readHidden, readSeek, saveHidden, saveMyPicks, saveSeek, sendMeet, toggleBoth, syncMeet, type MeetLook, type MeetMessage, type MeetPilot, type MeetState } from "@/lib/spaceMeet";

/** A small fighter seen from above, tinted by the pilot's look. */
function Plane({ look }: { look: MeetLook | null }) {
  return <svg viewBox="0 0 48 48" aria-hidden="true" className="comms-plane h-10 w-10" data-look={look ?? "none"}>
    <path d="M24 3c2.2 3.6 3.2 8.2 3.4 13.4L44 27v4l-16.4-3.4-.8 9.2 5.2 4V44l-8-2-8 2v-3.2l5.2-4-.8-9.2L4 31v-4l16.6-10.6C20.8 11.2 21.8 6.6 24 3z" fill="currentColor" />
  </svg>;
}

function PilotCard({ pilot, canAsk, busy, onAsk }: { pilot: MeetPilot; canAsk: boolean; busy: boolean; onAsk: (handle: string) => void }) {
  const other = !pilot.me && pilot.creator;
  return <li data-testid="comms-pilot" data-me={pilot.me || undefined} data-busy={pilot.busy || undefined} data-partner={pilot.partner || undefined} data-look={pilot.look ?? "none"} className="comms-pilot flex w-28 shrink-0 flex-col items-center gap-1 px-1.5 py-2 text-center">
    {/* The creator's own library link sits above their plane, so a fan can go straight there instead of waiting. */}
    {other && pilot.link && <Link data-testid="comms-library" to={`/creator/${encodeURIComponent(pilot.link)}`} className="tap-target relative w-full truncate text-[9px] font-bold tracking-wider text-primary underline underline-offset-2">{GALAXY_COPY.viewLibrary}</Link>}
    <span translate="no" className="notranslate w-full truncate font-display text-[9px] font-bold text-foreground">{pilot.handle}</span>
    <Plane look={pilot.creator ? "girl" : null} />
    <span className="text-[9px] font-bold tracking-widest text-primary">{pilot.me ? GALAXY_COPY.you : pilot.busy ? GALAXY_COPY.talking : pilot.creator ? GALAXY_COPY.creatorBadge : GALAXY_COPY.fanBadge}</span>
    {other && !pilot.partner && (pilot.waiting
      ? <span data-testid="comms-place" className="text-[9px] font-bold leading-tight tracking-wider text-foreground">{GALAXY_COPY.waitTurn}{pilot.place ? <span translate="no" className="notranslate text-primary"> #{pilot.place}</span> : null}</span>
      : canAsk && <button type="button" data-testid="comms-ask" disabled={busy} onClick={() => onAsk(pilot.handle)} className="comms-look min-h-9 w-full px-2 text-[10px] font-bold tracking-widest" data-look="girl" aria-checked="true">{GALAXY_COPY.talk}</button>)}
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
  /** Who this pilot is looking for: their saved account picks when signed in, a device note for a visitor. */
  const [seek, setSeek] = useState<CreatorCategory[]>(() => readSeek());
  useEffect(() => { let open = true; void adoptSeek().then(saved => { if (open && saved) setSeek(saved); }); return () => { open = false; }; }, []);
  const [state, setState] = useState<MeetState | "loading">("loading");
  const [creator, setCreator] = useState(false);
  /** Incognito (creators only), the pilot I am talking with, and how many fans are waiting for me. */
  const [hidden, setHidden] = useState(() => readHidden());
  const [talk, setTalk] = useState<string | null>(null);
  const hiddenRef = useRef(hidden), talkRef = useRef<string | null>(null); hiddenRef.current = hidden;
  const [pilots, setPilots] = useState<MeetPilot[]>([]);
  const [messages, setMessages] = useState<MeetMessage[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const last = useRef(0), end = useRef<HTMLLIElement>(null);
  const refresh = useRef<() => Promise<void>>(async () => undefined);

  useEffect(() => {
    let open = true, running = false;
    const pull = async () => {
      if (running) return; running = true;
      const reply = await syncMeet(room, handle, craft, null, last.current, hiddenRef.current);
      running = false;
      if (!open) return;
      setState(reply.state); setCreator(reply.creator); setPilots(reply.pilots);
      // A new talk starts with an empty page: the earlier thread is cleared and this talk's messages are read from its start.
      if (reply.talk !== talkRef.current) { talkRef.current = reply.talk; setTalk(reply.talk); last.current = 0; setMessages([]); void pull(); return; }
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
  useEffect(() => { end.current?.scrollIntoView?.({ block: "nearest" }); }, [messages.length, talk]);

  const send = async (kind: MeetMessage["kind"], body: string) => {
    if (busy) return;
    setBusy(true);
    const sent = await sendMeet(room, kind, body);
    setBusy(false);
    if (sent) { if (kind === "text") setText(""); await refresh.current(); }
  };
  const ask = async (target: string) => { if (busy) return; setBusy(true); await askMeet(target); setBusy(false); await refresh.current(); };
  const endTalk = async () => { if (busy) return; setBusy(true); await endMeet(); setBusy(false); await refresh.current(); };
  const toggleHidden = () => { const next = !hidden; setHidden(next); saveHidden(next); hiddenRef.current = next; void refresh.current(); };
  const toggleSeek = async (category: CreatorCategory | "both") => {
    if (busy) return;
    const next = category === "both" ? toggleBoth(seek) : CREATOR_CATEGORIES.filter(item => item === category ? !seek.includes(item) : seek.includes(item));
    setSeek(next); saveSeek(next);
    if (state === "signin" || state === "loading") return;
    setBusy(true); const saved = await saveMyPicks(next); setBusy(false);
    if (!saved) setSeek(seek);
    await refresh.current();
  };
  const ready = meetText(text);
  const others = pilots.filter(pilot => !pilot.me);
  const waitingFor = pilots.find(pilot => pilot.waiting);
  // Inside a talk only its own messages show; outside, the open thread between fans. A creator writes only inside a talk.
  const shown = messages.filter(message => message.private === !!talk), canWrite = !creator || !!talk;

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
        </header>
        {/* Creators are matched by their own category; everyone else says who they are looking for, and only meets pilots who match. */}
        {!creator && !talk && <div data-testid="comms-seek" role="group" aria-label={GALAXY_COPY.seek} className="shrink-0">
          <p className="lobby-holo text-[10px] font-bold tracking-widest">{GALAXY_COPY.seek}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {(["women", "men", "both", "trans_women", "trans_men"] as const).map(category => <button key={category} type="button" role="checkbox" data-testid={`seek-${category}`} data-look="girl" disabled={busy} onClick={() => void toggleSeek(category)}
              aria-checked={category === "both" ? seek.includes("women") && seek.includes("men") : seek.includes(category)}
              className="comms-look min-h-9 px-2 text-[9px] font-bold tracking-wider">{category === "both" ? GALAXY_COPY.seekBoth : SEEK_LABEL[category]}</button>)}
          </div>
        </div>}
        {state === "ok" && <ul data-testid="comms-pilots" className="flex shrink-0 gap-2 overflow-x-auto pb-1">{pilots.map(pilot => <PilotCard key={pilot.handle + (pilot.me ? "-me" : "")} pilot={pilot} canAsk={!creator && !talk} busy={busy} onAsk={target => void ask(target)} />)}</ul>}
        {state === "ok" && (talk || waitingFor) && <p data-testid="comms-status" role="status" className="flex shrink-0 items-center justify-between gap-2 text-[10px] font-bold tracking-wider text-foreground">
          <span className="min-w-0">{talk ? GALAXY_COPY.talking : GALAXY_COPY.waitTurn} <span translate="no" className="notranslate text-primary">{talk ?? `${waitingFor?.handle ?? ""}${waitingFor?.place ? ` #${waitingFor.place}` : ""}`}</span></span>
          <button type="button" data-testid="comms-end" disabled={busy} onClick={() => void endTalk()} className="comms-look min-h-9 shrink-0 px-2.5 text-[10px] font-bold tracking-widest">{talk ? GALAXY_COPY.endTalk : GALAXY_COPY.cancel}</button>
        </p>}
      </div>

      <div className="comms-main flex min-h-0 min-w-0 flex-1 flex-col gap-2">
        {state === "ok" ? <>
          <ul data-testid="comms-thread" aria-live="polite" className="comms-thread flex min-h-[4rem] flex-1 flex-col gap-2 overflow-y-auto px-2 py-2">
            {shown.length === 0 && (!canWrite || others.length === 0) && <li data-testid="comms-idle" className="m-auto text-center text-xs text-foreground">{!canWrite ? GALAXY_COPY.creatorIdle : GALAXY_COPY.commsEmpty}</li>}
            {shown.map(message => <Bubble key={message.id} message={message} />)}
            <li ref={end} aria-hidden="true" />
          </ul>
          <div className="flex shrink-0 items-center justify-between gap-1" data-testid="comms-emojis">
            {MEET_EMOJIS.map(emoji => <button key={emoji} type="button" translate="no" disabled={busy || !canWrite} aria-label={emoji} onClick={() => void send("emoji", emoji)}
              className="notranslate comms-emoji-key h-11 w-11 text-2xl leading-none disabled:opacity-40">{emoji}</button>)}
          </div>
          <form className="flex shrink-0 gap-2" onSubmit={event => { event.preventDefault(); if (ready) void send("text", ready); }}>
            <input data-testid="comms-input" disabled={!canWrite} value={text} maxLength={MEET_TEXT_MAX} onChange={event => setText(event.target.value)} onKeyDown={event => event.stopPropagation()} onKeyUp={event => event.stopPropagation()}
              placeholder={GALAXY_COPY.write} aria-label={GALAXY_COPY.write} className="comms-input min-h-11 min-w-0 flex-1 px-3 text-sm text-foreground" />
            <Button type="submit" variant="neon" disabled={!ready || busy || !canWrite} data-testid="comms-send" className="min-h-11 px-4">{GALAXY_COPY.send}</Button>
          </form>
        </> : <div className="flex flex-1 flex-col items-center justify-center gap-3 px-2 text-center">
          {state === "loading" ? <span className="lobby-scan block h-1 w-24" aria-hidden="true" />
            : <p data-testid="comms-note" className="text-sm text-foreground">{state === "picks" ? GALAXY_COPY.commsPicks : GALAXY_COPY.commsHelp}</p>}
          {state === "signin" && <Button variant="neon" asChild className="h-auto min-h-12 w-full max-w-xs whitespace-normal"><Link to="/?nointro=1">{GALAXY_COPY.demoJoin}</Link></Button>}
        </div>}
      </div>

      <div className="comms-foot flex shrink-0 flex-col gap-2">
        {state === "ok" && creator && talk && <Button variant="outline" disabled={busy} data-testid="comms-share" className="h-auto min-h-11 w-full whitespace-normal" onClick={() => void send("link", "")}>{GALAXY_COPY.shareLink}</Button>}
        <div className="flex gap-2">
          {state === "ok" && creator && <button type="button" data-testid="comms-incognito" aria-pressed={hidden} onClick={toggleHidden} className="comms-look min-h-11 min-w-0 flex-1 px-2 text-[10px] font-bold tracking-widest" data-look="boy" aria-checked={hidden}>{GALAXY_COPY.incognito}</button>}
          <Button variant="outline" data-testid="comms-close" className="h-auto min-h-11 min-w-0 flex-1 whitespace-normal px-2" onClick={onClose}>{GALAXY_COPY.backToFlight}</Button>
        </div>
      </div>
    </section>
  </div>;
}
