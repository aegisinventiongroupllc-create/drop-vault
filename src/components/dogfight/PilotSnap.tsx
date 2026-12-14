import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import SelfieCamera from "@/components/SelfieCamera";
import PilotFace from "@/components/dogfight/PilotFace";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { normalizeSelfie } from "@/lib/normalizeSelfie";
import { GUEST_PILOT, PILOT_LOOKS, clearPilotPortrait, lookNeedsAccount, openPilotPortrait, savePilotPortrait, shrinkPortrait, type PilotLook } from "@/lib/pilotPortrait";
import { streamPortrait } from "@/lib/streamPortrait";

const action = "tap-target relative min-h-11 rounded-lg border px-3 py-2 text-xs font-bold leading-snug tracking-widest transition-colors";
const lit = "border-primary bg-primary/25 text-foreground shadow-[0_0_12px_hsl(var(--primary)/.6)]";
const LOOK_NAME: Record<PilotLook, string> = { lookalike: GALAXY_COPY.pilotLookalike, discreet: GALAXY_COPY.pilotDiscreet, real: GALAXY_COPY.pilotReal };
const asDataUrl = (file: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error("unreadable"));
  reader.readAsDataURL(file);
});

/**
 * The pilot takes or chooses a photo and tries the three looks on it, one after another, until they like one; SAVE keeps that one.
 * Nothing is kept until SAVE. The drawn looks are for signed-in pilots; the saved portrait stays on this device under their account.
 */
export default function PilotSnap({ glow }: { glow: string }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [look, setLook] = useState<PilotLook>("lookalike");
  const [photo, setPhoto] = useState<File | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [has, setHas] = useState(false);
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [kept, setKept] = useState(false);
  const owner = userId ?? GUEST_PILOT;

  useEffect(() => {
    let current = true;
    void supabase.auth.getSession().then(({ data }) => { if (current) setUserId(data.session?.user.id ?? null); });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => { if (current) setUserId(session?.user.id ?? null); });
    return () => { current = false; data.subscription.unsubscribe(); };
  }, []);
  useEffect(() => { setHas(!!openPilotPortrait(owner)); setDraft(null); setKept(false); }, [owner]);

  /** Makes the chosen look from the photo and shows it; nothing is kept until SAVE. */
  const make = async (source: File, style: PilotLook) => {
    setBusy(true); setFailed(false); setKept(false); setPreview(null); setDraft(null);
    try {
      let finished: string | null = null;
      if (style === "real") finished = await asDataUrl(source);
      else {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error("signed out");
        if (source.size > 8 * 1024 * 1024) throw new Error("too large");
        const form = new FormData();
        form.set("image", source, source.name || "selfie.jpg");
        form.set("purpose", "pilot");
        form.set("look", style);
        await streamPortrait(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-avatar-portrait`, form, {
          Authorization: `Bearer ${session.access_token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        }, (dataUrl, isFinal) => { if (isFinal) finished = dataUrl; else setPreview(dataUrl); });
      }
      if (!finished) throw new Error("no portrait");
      setDraft(await shrinkPortrait(finished));
    } catch { setFailed(true); } finally { setBusy(false); setPreview(null); }
  };
  const snapped = async (file: File) => { const ready = await normalizeSelfie(file); setPhoto(ready); void make(ready, look); };
  const choose = (style: PilotLook) => {
    setLook(style); setFailed(false);
    // A photo already taken is tried in the new look straight away, so the pilot can compare without taking it again.
    if (photo && style !== look && !(lookNeedsAccount(style) && !userId)) void make(photo, style);
  };
  const save = () => { if (draft && savePilotPortrait(owner, draft)) { setHas(true); setDraft(null); setKept(true); } else setFailed(true); };

  const locked = lookNeedsAccount(look) && !userId, shown = busy && preview ? preview : draft;
  return <div className="mt-2 flex flex-col items-center gap-2 text-center" data-testid="pilot-snap">
    {shown ? <span data-testid="pilot-draft" className={`inline-flex h-24 w-24 overflow-hidden rounded-full border-2 ${busy ? "opacity-80" : ""}`} style={{ borderColor: glow, boxShadow: `0 0 14px ${glow}` }}><img src={shown} alt="" className={`h-full w-full object-cover ${busy ? "blur-[1px]" : ""}`} /></span> : <PilotFace glow={glow} className="h-24 w-24" />}
    <div className="grid w-full grid-cols-3 gap-2" role="group" aria-label={GALAXY_COPY.pilotStyle}>
      {PILOT_LOOKS.map(item => <button key={item} type="button" data-testid="pilot-look" data-look={item} aria-pressed={look === item} disabled={busy}
        className={`${action} px-1 ${look === item ? lit : "border-foreground/30 text-foreground"} disabled:opacity-60`} onClick={() => choose(item)}>{LOOK_NAME[item]}</button>)}
    </div>
    {busy && <p role="status" className="animate-pulse text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.pilotMaking}</p>}
    {failed && <p role="alert" className="text-xs font-semibold text-destructive">{GALAXY_COPY.pilotFailed}</p>}
    {kept && <p role="status" data-testid="pilot-saved" className="text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.pilotSaved}</p>}
    <div className="flex flex-wrap justify-center gap-2">
      {draft && !busy && <button type="button" data-testid="pilot-save" className={`${action} ${lit}`} onClick={save}>{GALAXY_COPY.pilotSave}</button>}
      {locked ? <Link to="/?nointro=1" data-testid="pilot-sign-in" className={`${action} ${draft ? "border-foreground/30 text-foreground" : lit} inline-flex items-center`}>{GALAXY_COPY.pilotSignIn}</Link>
        : <button type="button" data-testid="pilot-snap-button" disabled={busy} className={`${action} ${draft ? "border-foreground/30 text-foreground" : lit} disabled:opacity-50`} onClick={() => setCamera(true)}>{photo || has ? GALAXY_COPY.pilotRetake : GALAXY_COPY.pilotSnap}</button>}
      {has && !draft && <button type="button" data-testid="pilot-remove" disabled={busy} className={`${action} border-foreground/30 text-foreground disabled:opacity-50`} onClick={() => { clearPilotPortrait(owner); setHas(false); setKept(false); }}>{GALAXY_COPY.pilotRemove}</button>}
    </div>
    <SelfieCamera open={camera} onOpenChange={setCamera} onPhoto={file => void snapped(file)} title={GALAXY_COPY.pilotSnap} description={GALAXY_COPY.pilotPrivate} />
  </div>;
}
