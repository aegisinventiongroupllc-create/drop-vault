import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import ProfileAvatar from "@/components/ProfileAvatar";
import { BACKDROP_ACCEPT, isBackdropVideoPath, prepareBackdrop, profileBackdropImage, saveProfileBackdrop } from "@/lib/profileBackdrops";
import { creatorBackdropImage, parseCreatorBackdrop } from "@/lib/creatorBackdrop";
import { defaultProfileBackdrop, type ProfileBackdrop } from "@/hooks/useProfileBackdrop";
import LivingProfileBackdrop from "@/components/LivingProfileBackdrop";

/** One step: pick a photo or a video from the device. No example gallery. */
export default function ProfileBackdropPicker({ creator = false }: { creator?: boolean }) {
  const [current, setCurrent] = useState<ProfileBackdrop>(defaultProfileBackdrop);
  const [hasSaved, setHasSaved] = useState(false);
  const [file, setFile] = useState<File>();
  const [previousPath, setPreviousPath] = useState<string | null>(null);
  const [avatar, setAvatar] = useState<unknown>();
  const [photo, setPhoto] = useState<string | null>();
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(true);
  const [stage, setStage] = useState("");
  const [open, setOpen] = useState(true);
  const [eligible, setEligible] = useState(!creator);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Please sign in again.");
        const [setting, identity] = await Promise.all([
          supabase.from("profile_backdrop_settings").select("design_id,upload_path").eq("user_id", user.id).maybeSingle(),
          supabase.from("profiles").select("avatar_config").eq("user_id", user.id).single(),
        ]);
        if (setting.error) throw setting.error;
        if (!active) return;
        setAvatar(identity.data?.avatar_config);
        const design = setting.data?.design_id;
        const path = setting.data?.upload_path ?? null;
        setPreviousPath(path); setHasSaved(Boolean(design || path));
        const bundled = profileBackdropImage(design) ?? (parseCreatorBackdrop(design) ? creatorBackdropImage(design) : undefined);
        if (bundled) setCurrent({ src: bundled, video: false });
        if (path) {
          const saved = await supabase.storage.from("profile-backdrops").download(path);
          if (saved.error) throw saved.error;
          if (active) setCurrent({ src: URL.createObjectURL(saved.data), video: isBackdropVideoPath(path) });
        }
        if (creator) {
          const [permission, photos] = await Promise.all([supabase.rpc("can_upload_creator_media", { _creator_id: user.id }), supabase.from("public_profiles").select("profile_photo_path").eq("user_id", user.id).maybeSingle()]);
          if (active) { setEligible(permission.data === true); setPhoto(photos.data?.profile_photo_path); }
        }
      } catch (error) { if (active) toast({ title: "Couldn't load backdrop", description: error instanceof Error ? error.message : "Please try again.", variant: "destructive" }); }
      finally { if (active) setBusy(false); }
    })();
    return () => { active = false; };
  }, [creator]);
  useEffect(() => () => { if (current.src.startsWith("blob:")) URL.revokeObjectURL(current.src); }, [current.src]);
  const chooseFile = async (value?: File) => {
    if (!value) return;
    setBusy(true);
    try {
      const safe = await prepareBackdrop(value, creator, message => setStage(message));
      setFile(safe); setCurrent({ src: URL.createObjectURL(safe), video: safe.type === "video/mp4" }); setRights(false);
    } catch (error) { toast({ title: "Not accepted", description: error instanceof Error ? error.message : "Try a different photo or video.", variant: "destructive" }); }
    finally { setBusy(false); setStage(""); if (input.current) input.current.value = ""; }
  };
  const removeOld = async (keep?: string) => {
    if (!previousPath || previousPath === keep) return;
    const cleanup = await supabase.storage.from("profile-backdrops").remove([previousPath]);
    if (cleanup.error) toast({ title: "Backdrop saved", description: "The previous file could not be removed. Please try again later." });
  };
  const save = async () => {
    if (!file) return;
    setBusy(true);
    let uploaded: string | undefined;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Please sign in again.");
      if (!rights) throw new Error("Confirm your permission first.");
      const video = file.type === "video/mp4";
      uploaded = `${user.id}/backdrop-${crypto.randomUUID()}.${video ? "mp4" : "jpg"}`;
      const result = await supabase.storage.from("profile-backdrops").upload(uploaded, file, { contentType: video ? "video/mp4" : "image/jpeg", upsert: false });
      if (result.error) throw result.error;
      await saveProfileBackdrop(null, uploaded);
      await removeOld(uploaded);
      setPreviousPath(uploaded); setHasSaved(true); setFile(undefined);
      toast({ title: "Profile backdrop saved" });
      setOpen(false);
    } catch (error) {
      let cleanupFailed = false;
      if (uploaded) cleanupFailed = Boolean((await supabase.storage.from("profile-backdrops").remove([uploaded])).error);
      toast({ title: "Backdrop not saved", description: cleanupFailed ? "Upload cleanup failed. Please try again later." : (error as { message?: string }).message ?? "Please try again.", variant: "destructive" });
    } finally { setBusy(false); }
  };
  const reset = async () => {
    setBusy(true);
    try {
      await saveProfileBackdrop(null, null);
      await removeOld();
      setPreviousPath(null); setHasSaved(false); setFile(undefined); setCurrent(defaultProfileBackdrop());
      toast({ title: "Pink galaxy backdrop restored" });
    } catch (error) { toast({ title: "Backdrop not changed", description: (error as { message?: string }).message ?? "Please try again.", variant: "destructive" }); }
    finally { setBusy(false); }
  };
  return <section className="space-y-4 border-t border-border py-5" aria-label={creator ? "Public creator backdrop" : "Private profile backdrop"}>
    <div className="flex items-center justify-between gap-3"><div><h3 className="font-semibold text-foreground">{creator ? "Public page backdrop" : "Private profile backdrop"}</h3><p className="text-xs text-muted-foreground">{creator ? "Visible on your creator page." : "Only you can see your customer backdrop."}</p></div><Button type="button" size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? "HIDE" : "SHOW"}</Button></div>
    {open && <>
    <div className="relative isolate flex h-40 items-end justify-center overflow-hidden rounded-md bg-card pb-3">
      <LivingProfileBackdrop image={current.src} video={current.video} alt="Selected profile backdrop" />
      <ProfileAvatar config={avatar} creatorPhotoPath={creator ? photo : undefined} label="Your profile" className="relative z-10 h-24 w-24 border-4 border-background" />
    </div>
    <input ref={input} type="file" className="hidden" aria-label="Add backdrop from camera roll" accept={BACKDROP_ACCEPT} onChange={event => void chooseFile(event.target.files?.[0])} />
    <p className="text-center text-xs font-black uppercase tracking-widest text-primary">Open with Drop That Thing™</p>
    <Button className="min-h-11 w-full" disabled={busy || !eligible} onClick={() => input.current?.click()}>ADD PHOTO OR VIDEO FROM CAMERA ROLL</Button>
    {stage && <p role="status" className="text-center text-xs text-muted-foreground">{stage}</p>}
    <p className="text-xs text-muted-foreground">A photo stays still. A video becomes a live backdrop: the first 15 seconds, looping without sound. Non-explicit only. {creator && !eligible ? "Identity approval is required before creators can add a backdrop." : ""}</p>
    {file && <label className="flex items-start gap-2 text-xs text-muted-foreground"><Checkbox checked={rights} onCheckedChange={value => setRights(value === true)} aria-label="Backdrop permission confirmation" /><span>I own this non-explicit photo or video or have permission to use it, and it contains no private identity documents.</span></label>}
    {file && <Button className="min-h-11 w-full" disabled={busy || !rights} onClick={() => void save()}>{busy ? "Please wait…" : "Save backdrop"}</Button>}
    {hasSaved && !file && <Button variant="ghost" size="sm" className="w-full" disabled={busy} onClick={() => void reset()}>Remove and use the pink galaxy</Button>}
    </>}
  </section>;
}
