import { useEffect, useRef, useState } from "react";
import { avatarPose, createAvatarTracker } from "@/lib/vtuberPilot";
import { savePilotPortrait } from "@/lib/pilotPortrait";
import { clearPilotClip, savePilotClip, validClip } from "@/lib/pilotClip";
import CyberPilotSuit from "@/components/dogfight/CyberPilotSuit";

const button = "min-h-11 rounded-lg border border-primary/60 bg-primary/15 px-3 py-2 text-xs font-bold tracking-wider text-foreground disabled:opacity-40";
export default function VTuberPilot({ owner, glow, onSaved, account = false, allowSuit = true }: { owner: string; glow: string; onSaved: () => void; account?: boolean; allowSuit?: boolean }) {
  const [suit, setSuit] = useState(false);
  const [url, setUrl] = useState<string | null>(null), [video, setVideo] = useState(false), [blob, setBlob] = useState<Blob | null>(null);
  const [tracking, setTracking] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null), image = useRef<HTMLImageElement>(null), movie = useRef<HTMLVideoElement>(null), avatar = useRef<HTMLDivElement>(null);
  const stop = useRef<(() => void) | null>(null), generation = useRef(0);
  useEffect(() => () => { generation.current++; stop.current?.(); }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const upload = (file: File) => {
    stop.current?.(); setError(""); setSuit(false);
    if (!(file.type.startsWith("image/") && file.size <= 15_000_000) && !validClip(file)) { setError("Choose a picture under 15 MB or a 3–5 second MP4/WebM clip under 4 MB."); return; }
    setVideo(file.type.startsWith("video/")); setBlob(file); setUrl(URL.createObjectURL(file));
  };
  const start = async () => {
    const request = ++generation.current; setBusy(true); setError("");
    let stream: MediaStream | undefined, detector: Awaited<ReturnType<typeof createAvatarTracker>> | undefined, frame = 0, ended = false;
    const end = () => { if (ended) return; ended = true; cancelAnimationFrame(frame); stream?.getTracks().forEach(t => t.stop()); detector?.close(); if (avatar.current) avatar.current.style.transform = ""; setTracking(false); };
    stop.current = end;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: 320, height: 240 } });
      if (ended || request !== generation.current) { stream.getTracks().forEach(t => t.stop()); return; }
      detector = await createAvatarTracker();
      if (ended || request !== generation.current) { detector.close(); return; }
      const camera = document.createElement("video"); camera.muted = true; camera.playsInline = true; camera.srcObject = stream; await camera.play();
      if (ended || request !== generation.current) return;
      const shot = document.createElement("canvas"); shot.width = 320; shot.height = 240; const ctx = shot.getContext("2d"); if (!ctx) throw new Error();
      let last = 0, x = 0, y = 0;
      const tick = (now: number) => {
        if (ended) return;
        frame = requestAnimationFrame(tick); if (now - last < 120) return; last = now;
        try {
          ctx.drawImage(camera, 0, 0, 320, 240);
          const b = detector!.detect(shot).detections[0]?.boundingBox;
          const pose = avatarPose(b ? { x: b.originX, y: b.originY, w: b.width, h: b.height } : null, 320, 240);
          x += (pose.x - x) * 0.35; y += (pose.y - y) * 0.35;
          if (avatar.current) avatar.current.style.transform = `translate(${x}px, ${y}px) rotate(${x * 0.15}deg)`;
        } catch { end(); setError("Face tracking stopped. You can still save your avatar."); }
      };
      setTracking(true); frame = requestAnimationFrame(tick);
    } catch { end(); setError("Camera or face tracking is unavailable. Allow camera access, or use your uploaded avatar without tracking."); }
    finally { if (request === generation.current) setBusy(false); }
  };
  const save = async () => {
    setBusy(true); setError("");
    try {
      const source = video ? movie.current : image.current;
      if (!source || !blob) throw new Error();
      const w = video ? movie.current!.videoWidth : image.current!.naturalWidth, h = video ? movie.current!.videoHeight : image.current!.naturalHeight;
      if (!w || !h || (video && (!Number.isFinite(movie.current!.duration) || movie.current!.duration < 3 || movie.current!.duration > 5))) throw new Error();
      const canvas = document.createElement("canvas"); canvas.width = canvas.height = 320; const ctx = canvas.getContext("2d"); if (!ctx) throw new Error();
      ctx.fillStyle = "#080610"; ctx.fillRect(0, 0, 320, 320); const scale = Math.min(320 / w, 320 / h); ctx.drawImage(source, (320 - w * scale) / 2, (320 - h * scale) / 2, w * scale, h * scale);
      if (!savePilotPortrait(owner, canvas.toDataURL("image/jpeg", 0.86))) throw new Error();
      if (video) { if (!await savePilotClip(owner, blob)) throw new Error(); } else await clearPilotClip(owner);
      stop.current?.(); onSaved();
    } catch { setError("Could not save. Use a readable picture or a 3–5 second clip under 4 MB."); } finally { setBusy(false); }
  };
  if (allowSuit && suit && blob instanceof File) return <div className="w-full"><button type="button" className={`${button} mb-2 w-full`} onClick={() => setSuit(false)}>KEEP MY WHOLE AVATAR</button><CyberPilotSuit owner={owner} glow={glow} initialPhoto={blob} onSaved={onSaved} /></div>;
  return <section data-testid="vtuber-builder" className="w-full rounded-xl border border-primary/40 bg-background/70 p-3">
    <h3 className="text-sm font-bold tracking-widest text-primary">VTUBER AVATAR</h3>
    <p className="my-3 text-xs text-foreground/70">Upload your avatar picture or a 3–5 second clip. Live tracking moves your avatar with your head; eye and mouth animation requires a rigged character and is not available here yet.</p>
    {url && <div className="mx-auto my-3 aspect-square max-w-72 overflow-hidden rounded-xl border border-primary/30 bg-background"><div ref={avatar} className="h-full w-full">{video ? <video ref={movie} src={url} muted autoPlay loop playsInline aria-label="VTuber avatar preview" className="h-full w-full object-contain" /> : <img ref={image} src={url} alt="VTuber avatar preview" className="h-full w-full object-contain" />}</div></div>}
    <input ref={input} type="file" accept="image/*,video/mp4,video/webm" aria-label="Upload VTuber avatar" className="sr-only" onChange={e => { if (e.target.files?.[0]) upload(e.target.files[0]); e.target.value = ""; }} />
    <button type="button" className={`${button} w-full`} disabled={busy} onClick={() => input.current?.click()}>UPLOAD AVATAR</button>
    {url && allowSuit && <div className="mt-2 grid grid-cols-2 gap-2"><button type="button" className={button} aria-pressed={true}>KEEP MY WHOLE AVATAR</button><button type="button" className={button} disabled={busy} onClick={() => { stop.current?.(); if (video) setError("Upload a still picture of your avatar to place its head in the suit. Animated clips can be kept whole."); else setSuit(true); }}>USE CYBER PILOT SUIT</button></div>}
    <p className="mt-2 text-xs text-foreground/70">{allowSuit ? "Avatars from other games are welcome as pictures or short clips. Keep the whole avatar, or use a still picture to put its head in the DTT suit. Game model files are not supported yet." : "Avatars from other games are welcome as pictures or short clips. Keep the whole avatar and save it as your profile picture. Game model files are not supported yet."}</p>
    {url && <button type="button" className={`${button} mt-2 w-full`} disabled={busy} onClick={() => tracking ? stop.current?.() : void start()}>{tracking ? "STOP LIVE HEAD TRACKING" : "START LIVE HEAD TRACKING"}</button>}
    {tracking && <p role="status" className="mt-2 text-xs text-primary">Live head tracking is on. Your camera image is not shown or recorded.</p>}
    <p className="my-3 text-xs text-foreground/70">{account ? "Your source avatar and camera frames stay on this device. Save sends only the finished picture to your DTT profile, not the live camera session." : "Your avatar and camera frames stay on this device. Save keeps your picture or uploaded clip, not the live camera session."}</p>
    {error && <p role="alert" className="my-2 text-xs text-destructive">{error}</p>}
    <button type="button" className={`${button} w-full`} disabled={!url || busy} onClick={() => void save()}>SAVE VTUBER AVATAR</button>
  </section>;
}