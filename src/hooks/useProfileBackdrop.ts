import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isBackdropVideoPath, profileBackdropImage } from "@/lib/profileBackdrops";
import { creatorBackdropImage, parseCreatorBackdrop } from "@/lib/creatorBackdrop";

export type ProfileBackdrop = { src: string; video: boolean };
/** Until a member adds their own photo or video, the backdrop is the default pink galaxy. */
export const defaultProfileBackdrop = (): ProfileBackdrop => ({ src: creatorBackdropImage("cluster"), video: false });

export function useProfileBackdrop(userId?: string | null): ProfileBackdrop {
  const [backdrop, setBackdrop] = useState(defaultProfileBackdrop);
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let clip: string | undefined;
    const dropClip = () => { if (clip) URL.revokeObjectURL(clip); clip = undefined; };
    setBackdrop(defaultProfileBackdrop());
    async function load() {
      if (userId === null) return;
      const owner = userId ?? (await supabase.auth.getUser()).data.user?.id;
      if (!owner) return;
      const { data, error } = await supabase.from("profile_backdrop_settings").select("design_id,upload_path").eq("user_id", owner).maybeSingle();
      if (cancelled || error) return;
      if (timer) clearTimeout(timer);
      let next: ProfileBackdrop | undefined;
      if (isBackdropVideoPath(data?.upload_path)) {
        // A short clip is fetched once through the same private access rules, so playback never depends on an expiring link.
        const file = await supabase.storage.from("profile-backdrops").download(data.upload_path);
        if (file.error || cancelled) return;
        dropClip();
        clip = URL.createObjectURL(file.data);
        next = { src: clip, video: true };
      } else if (data?.upload_path) {
        const signed = await supabase.storage.from("profile-backdrops").createSignedUrl(data.upload_path, 60);
        if (signed.error) return;
        next = { src: signed.data.signedUrl, video: false };
        timer = setTimeout(() => void load(), 50000);
      } else {
        const saved = profileBackdropImage(data?.design_id) ?? (parseCreatorBackdrop(data?.design_id) ? creatorBackdropImage(data?.design_id) : undefined);
        if (saved) next = { src: saved, video: false };
      }
      if (cancelled) return;
      if (!next?.video) dropClip();
      setBackdrop(next ?? defaultProfileBackdrop());
    }
    void load();
    const reload = () => void load();
    window.addEventListener("dtt-profile-backdrop", reload);
    return () => { cancelled = true; if (timer) clearTimeout(timer); dropClip(); window.removeEventListener("dtt-profile-backdrop", reload); };
  }, [userId]);
  return backdrop;
}
