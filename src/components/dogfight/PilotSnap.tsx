import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import SelfieCamera from "@/components/SelfieCamera";
import PilotFace, { useHalo } from "@/components/dogfight/PilotFace";
import CyberPilotSuit from "@/components/dogfight/CyberPilotSuit";
import VTuberPilot from "@/components/dogfight/VTuberPilot";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { normalizeSelfie } from "@/lib/normalizeSelfie";
import { clearPilotClip, openPilotClip } from "@/lib/pilotClip";
import { GUEST_PILOT, clearPilotPortrait, openPilotPortrait, savePilotPortrait, shrinkPortrait } from "@/lib/pilotPortrait";

const action = "tap-target relative min-h-11 rounded-lg border px-3 py-2 text-xs font-bold leading-snug tracking-widest transition-colors";
const lit = "border-primary bg-primary/25 text-foreground shadow-[0_0_12px_hsl(var(--primary)/.6)]";
const asDataUrl = (file: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error("unreadable"));
  reader.readAsDataURL(file);
});

/**
 * The pilot's badge: their own photo, optional locally composed Cyber Pilot Suit, or DTT logo.
 * Nobody has to sign in. The photo is made and kept on this device only, and nothing is kept until SAVE.
 */
export default function PilotSnap({ glow, onFace }: { glow: string; /** Tapping the picture opens the pilot's own profile. */ onFace?: () => void }) {
  const halo = useHalo(glow);
  const [userId, setUserId] = useState<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [has, setHas] = useState(false);
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [kept, setKept] = useState(false);
  const [suit, setSuit] = useState(false);
  const [vtuber, setVtuber] = useState(false);
  const owner = userId ?? GUEST_PILOT;

  useEffect(() => {
    let current = true;
    void supabase.auth.getSession().then(({ data }) => { if (current) setUserId(data.session?.user.id ?? null); });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => { if (current) setUserId(session?.user.id ?? null); });
    return () => { current = false; data.subscription.unsubscribe(); };
  }, []);
  useEffect(() => { void openPilotClip(owner); setHas(!!openPilotPortrait(owner)); setDraft(null); setKept(false); setSuit(false); setVtuber(false); }, [owner]);

  const snapped = async (file: File) => {
    setBusy(true); setFailed(false); setKept(false);
    try { setDraft(await shrinkPortrait(await asDataUrl(await normalizeSelfie(file)))); } catch { setFailed(true); } finally { setBusy(false); }
  };
  const logo = () => { void clearPilotClip(owner); clearPilotPortrait(owner); setHas(false); setDraft(null); setKept(false); setFailed(false); setSuit(false); };
  const save = () => { if (draft && savePilotPortrait(owner, draft)) { void clearPilotClip(owner); setHas(true); setDraft(null); setKept(true); } else setFailed(true); };
  const real = !vtuber && (has || !!draft);

  return <div className="mt-2 flex flex-col items-center gap-2 text-center" data-testid="pilot-snap">
    {draft ? <span data-testid="pilot-draft" className="inline-flex h-24 w-24 overflow-hidden rounded-full border-2" style={{ borderColor: halo, boxShadow: `0 0 14px ${halo}` }}><img src={draft} alt="" className="h-full w-full object-cover" /></span>
      : onFace ? <button type="button" data-testid="pilot-face-open" aria-haspopup="dialog" aria-label={GALAXY_COPY.myProfile} onClick={onFace} className="inline-flex rounded-full"><PilotFace glow={glow} className="h-24 w-24" /></button> : <PilotFace glow={glow} className="h-24 w-24" />}
    <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2" role="group" aria-label={GALAXY_COPY.pilotStyle} onClickCapture={() => setVtuber(false)}>
      <button type="button" data-testid="pilot-look" data-look="real" aria-pressed={real && !suit} disabled={busy} className={`${action} ${real && !suit ? lit : "border-foreground/30 text-foreground"} disabled:opacity-60`} onClick={() => { setSuit(false); setCamera(true); }}>{GALAXY_COPY.pilotReal}</button>
      <button type="button" data-testid="pilot-look" data-look="logo" aria-pressed={!real && !suit && !vtuber} disabled={busy} translate="no" className={`${action} notranslate ${!real && !suit && !vtuber ? lit : "border-foreground/30 text-foreground"} disabled:opacity-60`} onClick={logo}>{GALAXY_COPY.pilotLogo}</button>
      <button type="button" data-testid="pilot-look" data-look="suit" aria-pressed={suit} className={`${action} ${suit ? lit : "border-foreground/30 text-foreground"}`} onClick={() => { setSuit(true); setDraft(null); setKept(false); }}>CYBER PILOT SUIT</button>
      <button type="button" aria-pressed={vtuber} className={`${action} ${vtuber ? lit : "border-foreground/30 text-foreground"}`} onClick={() => { setVtuber(true); setSuit(false); setDraft(null); setKept(false); }}>VTUBER AVATAR</button>
    </div>
    {suit && <CyberPilotSuit key={owner} owner={owner} glow={glow} onSaved={() => { setHas(true); setSuit(false); setKept(true); }} />}
    {vtuber && <VTuberPilot key={owner} owner={owner} glow={glow} onSaved={() => { setHas(true); setVtuber(false); setKept(true); }} />}
    {failed && <p role="alert" className="text-xs font-semibold text-destructive">{GALAXY_COPY.pilotFailed}</p>}
    {kept && <p role="status" data-testid="pilot-saved" className="text-xs font-bold tracking-widest text-primary">{GALAXY_COPY.pilotSaved}</p>}
    {draft && !busy && <button type="button" data-testid="pilot-save" className={`${action} ${lit}`} onClick={save}>{GALAXY_COPY.pilotSave}</button>}
    <SelfieCamera open={camera} onOpenChange={setCamera} onPhoto={file => void snapped(file)} title={GALAXY_COPY.pilotSnap} description={GALAXY_COPY.pilotPrivate} />
  </div>;
}
