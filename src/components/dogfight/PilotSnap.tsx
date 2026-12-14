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
const LOOK_COPY: Record<PilotLook, readonly [string, string]> = {
  lookalike: [GALAXY_COPY.pilotLookalike, GALAXY_COPY.pilotLookalikeNote],
  discreet: [GALAXY_COPY.pilotDiscreet, GALAXY_COPY.pilotDiscreetNote],
  real: [GALAXY_COPY.pilotReal, GALAXY_COPY.pilotRealNote],
};
const asDataUrl = (file: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error("unreadable"));
  reader.readAsDataURL(file);
});

/**
 * The pilot picks a look, then snaps or uploads a photo of themselves: a look-alike, a discreet cartoon, or the real photo.
 * The drawn looks are for signed-in pilots; the portrait is kept on this device only.
 */
export default function PilotSnap({ glow }: { glow: string }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [look, setLook] = useState<PilotLook>("lookalike");
  const [has, setHas] = useState(false);
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const owner = userId ?? GUEST_PILOT;

  useEffect(() => {
    let current = true;
    void supabase.auth.getSession().then(({ data }) => { if (current) setUserId(data.session?.user.id ?? null); });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => { if (current) setUserId(session?.user.id ?? null); });
    return () => { current = false; data.subscription.unsubscribe(); };
  }, []);
  useEffect(() => { setHas(!!openPilotPortrait(owner)); }, [owner]);

  const make = async (photo: File) => {
    setBusy(true); setFailed(false); setPreview(null);
    try {
      const file = await normalizeSelfie(photo);
      let finished: string | null = null, keeper = owner;
      if (look === "real") finished = await asDataUrl(file);
      else {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error("signed out");
        if (file.size > 8 * 1024 * 1024) throw new Error("too large");
        keeper = session.user.id;
        const form = new FormData();
        form.set("image", file, file.name || "selfie.jpg");
        form.set("purpose", "pilot");
        form.set("look", look);
        await streamPortrait(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-avatar-portrait`, form, {
          Authorization: `Bearer ${session.access_token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        }, (dataUrl, isFinal) => { if (isFinal) finished = dataUrl; else setPreview(dataUrl); });
      }
      if (!finished || !savePilotPortrait(keeper, await shrinkPortrait(finished))) throw new Error("no portrait");
      setHas(true);
    } catch { setFailed(true); } finally { setBusy(false); setPreview(null); }
  };

  const locked = lookNeedsAccount(look) && !userId;
  return <div className="mt-2 flex flex-col items-center gap-2 text-center" data-testid="pilot-snap">
    {busy && preview ? <span className="inline-flex h-24 w-24 overflow-hidden rounded-full border-2 opacity-80" style={{ borderColor: glow, boxShadow: `0 0 14px ${glow}` }}><img src={preview} alt="" className="h-full w-full object-cover blur-[1px]" /></span> : <PilotFace glow={glow} className="h-24 w-24" />}
    <p className="text-xs font-bold tracking-widest text-foreground">{GALAXY_COPY.pilotStyle}</p>
    <div className="grid w-full grid-cols-3 gap-2" role="group" aria-label={GALAXY_COPY.pilotStyle}>
      {PILOT_LOOKS.map(item => <button key={item} type="button" data-testid="pilot-look" data-look={item} aria-pressed={look === item} disabled={busy}
        className={`${action} px-1 ${look === item ? lit : "border-foreground/30 text-foreground"}`} onClick={() => { setLook(item); setFailed(false); }}>{LOOK_COPY[item][0]}</button>)}
    </div>
    <p className="text-xs leading-relaxed text-foreground" data-testid="pilot-look-note">{LOOK_COPY[look][1]}</p>
    {busy && <p role="status" className="animate-pulse text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.pilotMaking}</p>}
    {failed && <p role="alert" className="text-xs font-semibold text-destructive">{GALAXY_COPY.pilotFailed}</p>}
    <div className="flex flex-wrap justify-center gap-2">
      {locked ? <Link to="/?nointro=1" data-testid="pilot-sign-in" className={`${action} ${lit} inline-flex items-center`}>{GALAXY_COPY.pilotSignIn}</Link>
        : <button type="button" data-testid="pilot-snap-button" disabled={busy} className={`${action} ${lit} disabled:opacity-50`} onClick={() => setCamera(true)}>{has ? GALAXY_COPY.pilotRetake : GALAXY_COPY.pilotSnap}</button>}
      {has && <button type="button" data-testid="pilot-remove" disabled={busy} className={`${action} border-foreground/30 text-foreground disabled:opacity-50`} onClick={() => { clearPilotPortrait(owner); setHas(false); }}>{GALAXY_COPY.pilotRemove}</button>}
    </div>
    <p className="text-xs leading-relaxed text-foreground">{GALAXY_COPY.pilotPrivate}</p>
    <SelfieCamera open={camera} onOpenChange={setCamera} onPhoto={photo => void make(photo)} title={GALAXY_COPY.pilotSnap} description={GALAXY_COPY.pilotPrivate} />
  </div>;
}
