import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import SeekPicker from "@/components/dogfight/SeekPicker";
import AboutMe, { AboutLine } from "@/components/dogfight/AboutMe";
import MyFunFacts, { FactList } from "@/components/dogfight/FunFacts";
import { OwnLook } from "@/components/dogfight/PilotCard";
import { MEET_EMOJIS, MEET_TEXT_MAX, askMeet, endMeet, leaveMeet, meetText, readHidden, reportMeet, saveHidden, sendMeet, syncMeet, type MeetLook, type MeetMessage, type MeetPilot, type MeetState } from "@/lib/spaceMeet";

/** A small fighter seen from above, tinted by the pilot's look. */
function Plane({ look }: { look: MeetLook | null }) {
  return <svg viewBox="0 0 48 48" aria-hidden="true" className="comms-plane h-10 w-10" data-look={look ?? "none"}>
    <path d="M24 3c2.2 3.6 3.2 8.2 3.4 13.4L44 27v4l-16.4-3.4-.8 9.2 5.2 4V44l-8-2-8 2v-3.2l5.2-4-.8-9.2L4 31v-4l16.6-10.6C20.8 11.2 21.8 6.6 24 3z" fill="currentColor" />
  </svg>;
}

function PilotCard({ pilot, canAsk, busy, onAsk, onBlock, onOpen }: { pilot: MeetPilot; canAsk: boolean; busy: boolean; onAsk: (handle: string) => void; onBlock: (handle: string) => void; onOpen: () => void }) {
  const other = !pilot.me && pilot.creator;
  /** Blocking takes two taps, so a slip of the thumb never removes someone. */
  const [sure, setSure] = useState(false);
  return <li data-testid="comms-pilot" data-me={pilot.me || undefined} data-busy={pilot.busy || undefined} data-partner={pilot.partner || undefined} data-look={pilot.look ?? "none"} className="comms-pilot flex w-28 shrink-0 flex-col items-center gap-1 px-1.5 py-2 text-center">
    {/* The creator's own library link sits above their plane, so a fan can go straight there instead of waiting. */}
    {other && pilot.link && <Link data-testid="comms-library" to={`/creator/${encodeURIComponent(pilot.link)}`} className="tap-target relative w-full truncate text-[9px] font-bold tracking-wider text-primary underline underline-offset-2">{GALAXY_COPY.viewLibrary}</Link>}
    {/* The name and plane open this pilot's profile: who they are and the fun facts they chose to share. */}
    <button type="button" data-testid="comms-profile-open" aria-label={`${GALAXY_COPY.viewProfile} ${pilot.handle}`} onClick={onOpen} className="flex min-h-11 w-full flex-col items-center gap-1">
      <span translate="no" className="notranslate w-full truncate font-display text-[9px] font-bold text-foreground underline decoration-primary/60 underline-offset-2">{pilot.handle}</span>
      {pilot.me ? <OwnLook glow="hsl(var(--primary))" /> : <Plane look={pilot.creator ? "girl" : null} />}
    </button>
    <span className="text-[9px] font-bold tracking-widest text-primary">{pilot.me ? GALAXY_COPY.you : pilot.busy ? GALAXY_COPY.talking : pilot.creator ? GALAXY_COPY.creatorBadge : GALAXY_COPY.fanBadge}</span>
    {/* Only a creator receives this, and only for fans: what the fan chose to say about themselves. */}
    {!pilot.me && <AboutLine about={pilot.about} />}
    {other && !pilot.partner && (pilot.waiting
      ? <span data-testid="comms-place" className="text-[9px] font-bold leading-tight tracking-wider text-foreground">{GALAXY_COPY.waitTurn}{pilot.place ? <span translate="no" className="notranslate text-primary"> #{pilot.place}</span> : null}</span>
      : canAsk && <button type="button" data-testid="comms-ask" disabled={busy} onClick={() => onAsk(pilot.handle)} className="comms-look min-h-9 w-full px-2 text-[10px] font-bold tracking-widest" data-look="girl" aria-checked="true">{GALAXY_COPY.talk}</button>)}
    {!pilot.me && <button type="button" data-testid="comms-block" data-sure={sure || undefined} disabled={busy} onClick={() => sure ? onBlock(pilot.handle) : setSure(true)} onBlur={() => setSure(false)}
      className="tap-target relative mt-auto w-full text-[9px] font-bold leading-tight tracking-wider text-muted-foreground underline underline-offset-2">{sure ? GALAXY_COPY.blockConfirm : GALAXY_COPY.block}</button>}
  </li>;
}

/** Marks my own profile, since another pilot may fly under the same handle. */
const ME = "me";

/**
 * Who a pilot is: handle, fan or creator, the fun facts they chose to share and, for a creator, the way to their library.
 * My own profile lets me change my fun facts. A fan's bio, interests and age range reach creators only, so `about` is empty for fans.
 */
function Profile({ pilot, onClose }: { pilot: MeetPilot; onClose: () => void }) {
  return <div data-testid="comms-profile" data-me={pilot.me || undefined} role="group" aria-label={`${GALAXY_COPY.viewProfile} ${pilot.handle}`} className="comms-panel absolute inset-0 z-10 flex flex-col gap-2 overflow-y-auto px-3 py-3">
    <div className="flex flex-col items-center gap-1 text-center">
      {pilot.me ? <OwnLook glow="hsl(var(--primary))" /> : <Plane look={pilot.creator ? "girl" : null} />}
      <p translate="no" className="notranslate font-display text-base font-bold tracking-wider text-foreground">{pilot.handle}</p>
      <p className="text-[10px] font-bold tracking-widest text-primary">{pilot.me ? GALAXY_COPY.you : pilot.creator ? GALAXY_COPY.creatorBadge : GALAXY_COPY.fanBadge}</p>
    </div>
    {pilot.me ? <MyFunFacts /> : <FactList facts={pilot.facts} />}
    {!pilot.me && <AboutLine full about={pilot.about} />}
    <div className="mt-auto flex shrink-0 gap-2 pt-1">
      {!pilot.me && pilot.creator && pilot.link && <Button variant="neon" asChild className="h-auto min-h-11 min-w-0 flex-1 whitespace-normal px-2"><Link data-testid="profile-library" to={`/creator/${encodeURIComponent(pilot.link)}`}>{GALAXY_COPY.viewLibrary}</Link></Button>}
      <Button variant="outline" data-testid="profile-close" className="h-auto min-h-11 min-w-0 flex-1 whitespace-normal px-2" onClick={onClose}>{GALAXY_COPY.cancel}</Button>
    </div>
  </div>;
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
  /** Whose profile is open: another pilot's handle, or ME for my own (which can be edited). */
  const [profile, setProfile] = useState<string | null>(null);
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
  /** Blocks and reports that pilot: they disappear from each other's view at once, with what they wrote. */
  const block = async (target: string) => {
    if (busy) return; setBusy(true); const done = await reportMeet(target); setBusy(false);
    if (done) { last.current = 0; setMessages([]); }
    await refresh.current();
  };
  const ready = meetText(text);
  const others = pilots.filter(pilot => !pilot.me);
  const waitingFor = pilots.find(pilot => pilot.waiting);
  const opened = profile === null ? null : pilots.find(pilot => profile === ME ? pilot.me : !pilot.me && pilot.handle === profile) ?? null;
  // Inside a talk only its own messages show; outside, the open thread between fans. A creator writes only inside a talk.
  const shown = messages.filter(message => message.private === !!talk), canWrite = !creator || !!talk;

  return <div data-testid="space-comms" data-state={state} role="dialog" aria-modal="true" aria-label={GALAXY_COPY.commsTitle}
    className="pointer-events-auto absolute inset-0 z-40 flex items-stretch justify-center bg-background/70 p-2"
    onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}>
    <section className="comms-panel comms-grid relative min-h-0 w-full max-w-md px-3 py-3 text-left">
      {/* Upright: one column. Phone held sideways: who is here on the left, the conversation on the right. */}
      <div className="comms-side flex min-h-0 min-w-0 flex-col gap-2">
        <header className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="comms-title font-display text-[11px] font-bold tracking-[.22em]">{GALAXY_COPY.commsTitle}</p>
            <p className="truncate text-xs font-bold tracking-wider text-foreground">{place}</p>
          </div>
        </header>
        {/* Creators are matched by their own category; everyone else says who they are looking for, and only meets pilots who match. */}
        {!creator && !talk && state !== "verify" && <SeekPicker onChange={() => void refresh.current()} />}
        {/* A fan can say a little about themselves; creators they meet see it beside their plane. */}
        {!creator && !talk && state === "ok" && <AboutMe />}
        {/* Fans and creators alike can share fun facts; everyone they meet here sees them on their profile. */}
        {!talk && state === "ok" && <button type="button" data-testid="facts-open" onClick={() => setProfile(ME)} className="comms-look min-h-9 shrink-0 self-start px-3 text-[10px] font-bold tracking-widest">{GALAXY_COPY.funFacts}</button>}
        {state === "ok" && <ul data-testid="comms-pilots" className="flex shrink-0 gap-2 overflow-x-auto pb-1">{pilots.map(pilot => <PilotCard key={pilot.handle + (pilot.me ? "-me" : "")} pilot={pilot} canAsk={!creator && !talk} busy={busy} onAsk={target => void ask(target)} onBlock={target => void block(target)} onOpen={() => setProfile(pilot.me ? ME : pilot.handle)} />)}</ul>}
        {state === "ok" && (talk || waitingFor) && <p data-testid="comms-status" role="status" className="flex shrink-0 items-center justify-between gap-2 text-[10px] font-bold tracking-wider text-foreground">
          <span className="min-w-0">{talk ? GALAXY_COPY.talking : GALAXY_COPY.waitTurn} <span translate="no" className="notranslate text-primary">{talk ?? `${waitingFor?.handle ?? ""}${waitingFor?.place ? ` #${waitingFor.place}` : ""}`}</span></span>
          <button type="button" data-testid="comms-end" disabled={busy} onClick={() => void endTalk()} className="comms-look min-h-9 shrink-0 px-2.5 text-[10px] font-bold tracking-widest">{talk ? GALAXY_COPY.endTalk : GALAXY_COPY.cancel}</button>
        </p>}
      </div>

      <div className="comms-main flex min-h-0 min-w-0 flex-1 flex-col gap-2">
        {state === "ok" ? <>
          {creator && talk && <AboutLine full about={pilots.find(pilot => pilot.partner)?.about ?? null} />}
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
            : <p data-testid="comms-note" className="text-sm text-foreground">{state === "picks" ? GALAXY_COPY.commsPicks : state === "verify" ? GALAXY_COPY.commsVerify : GALAXY_COPY.commsHelp}</p>}
          {(state === "signin" || state === "verify") && <Button variant="neon" asChild className="h-auto min-h-12 w-full max-w-xs whitespace-normal"><Link data-testid="comms-join" to="/?nointro=1">{state === "verify" ? GALAXY_COPY.verifyCta : GALAXY_COPY.demoJoin}</Link></Button>}
        </div>}
      </div>

      <div className="comms-foot flex shrink-0 flex-col gap-2">
        {state === "ok" && creator && talk && <Button variant="outline" disabled={busy} data-testid="comms-share" className="h-auto min-h-11 w-full whitespace-normal" onClick={() => void send("link", "")}>{GALAXY_COPY.shareLink}</Button>}
        <div className="flex gap-2">
          {state === "ok" && creator && <button type="button" data-testid="comms-incognito" aria-pressed={hidden} onClick={toggleHidden} className="comms-look min-h-11 min-w-0 flex-1 px-2 text-[10px] font-bold tracking-widest" data-look="boy" aria-checked={hidden}>{GALAXY_COPY.incognito}</button>}
          <Button variant="outline" data-testid="comms-close" className="h-auto min-h-11 min-w-0 flex-1 whitespace-normal px-2" onClick={onClose}>{GALAXY_COPY.backToFlight}</Button>
        </div>
      </div>
      {state === "ok" && opened && <Profile key={opened.handle} pilot={opened} onClose={() => setProfile(null)} />}
    </section>
  </div>;
}
