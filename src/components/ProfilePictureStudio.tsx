import { useRef, useState } from "react";
import { Camera, Gamepad2, ImagePlus, Sparkles, Upload, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import SelfieCamera from "@/components/SelfieCamera";
import CyberPilotSuit from "@/components/dogfight/CyberPilotSuit";
import VTuberPilot from "@/components/dogfight/VTuberPilot";
import { openPilotPortrait } from "@/lib/pilotPortrait";

const optionButton = "min-h-11 justify-start gap-2 border-primary/40 bg-background/60 px-3 text-left text-xs font-bold";

type Props = {
  owner: string;
  glow?: string;
  busy?: boolean;
  status?: string;
  error?: string;
  onPhoto: (file: File) => void;
  onDtt: () => void;
  onFinished: (dataUrl: string) => void;
};

/** The game's picture choices, with the finished picture handed to the account profile save. */
export default function ProfilePictureStudio({ owner, glow = "#ff2e93", busy = false, status, error, onPhoto, onDtt, onFinished }: Props) {
  const [cameraOpen, setCameraOpen] = useState(false);
  const [mode, setMode] = useState<"suit" | "avatar" | null>(null);
  const upload = useRef<HTMLInputElement>(null);
  const finished = () => {
    const picture = openPilotPortrait(owner);
    if (picture) onFinished(picture);
    setMode(null);
  };
  return <section data-testid="profile-picture-studio" className="space-y-3 text-left">
    <div>
      <h4 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Profile picture</h4>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Choose one picture for DTT and Space Galaxy. Your finished picture is saved to your private profile; original selfies and live clips stay on this device.</p>
    </div>
    <div className="grid gap-2 sm:grid-cols-2">
      <Button type="button" variant="outline" className={optionButton} disabled={busy} onClick={() => setCameraOpen(true)}><Camera className="h-4 w-4" />PHOTO PORTRAIT</Button>
      <Button type="button" variant="outline" className={optionButton} disabled={busy} onClick={() => upload.current?.click()}><Upload className="h-4 w-4" />UPLOAD EXISTING PHOTO</Button>
      <Button type="button" variant="outline" className={optionButton} disabled={busy} onClick={onDtt}><Sparkles className="h-4 w-4" />USE DTT LOGO</Button>
      <Button type="button" variant="outline" className={optionButton} disabled={busy} onClick={() => { setMode("suit"); }}><Gamepad2 className="h-4 w-4" />CYBER PILOT SUIT</Button>
      <Button type="button" variant="outline" className={`${optionButton} sm:col-span-2`} disabled={busy} onClick={() => { setMode("avatar"); }}><WandSparkles className="h-4 w-4" />VTUBER AVATAR / EXISTING PICTURE</Button>
    </div>
    <input ref={upload} type="file" accept="image/*" aria-label="Upload an existing profile photo" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) onPhoto(file); event.target.value = ""; }} />
    {status && <p role="status" className="flex items-center gap-2 text-xs text-primary"><ImagePlus className="h-4 w-4" />{status}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {mode === "suit" && <div className="rounded-xl border border-primary/30 bg-background/50 p-2"><Button type="button" variant="ghost" size="sm" onClick={() => setMode(null)}>BACK TO PICTURE OPTIONS</Button><CyberPilotSuit owner={owner} glow={glow} account onSaved={finished} /></div>}
    {mode === "avatar" && <div className="rounded-xl border border-primary/30 bg-background/50 p-2"><Button type="button" variant="ghost" size="sm" onClick={() => setMode(null)}>BACK TO PICTURE OPTIONS</Button><VTuberPilot owner={owner} glow={glow} account onSaved={finished} /></div>}
    <SelfieCamera open={cameraOpen} onOpenChange={setCameraOpen} onPhoto={(file) => { setCameraOpen(false); onPhoto(file); }} />
  </section>;
}
