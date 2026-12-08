import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isBackdropVideoPath, profileBackdropImage } from "@/lib/profileBackdrops";
import { selectedPrivateMediaUrl } from "@/lib/selectedPrivateMedia";
import { creatorBackdropImage, parseCreatorBackdrop } from "@/lib/creatorBackdrop";

export type ProfileBackdrop = { src: string; video: boolean };
/** Until a member adds their own photo or video, the backdrop is the default pink galaxy. */
export const defaultProfileBackdrop = (): ProfileBackdrop => ({ src: creatorBackdropImage("cluster"), video: false });

export function useProfileBackdrop(userId?: string | null): ProfileBackdrop {
  const [backdrop, setBackdrop] = useState(defaultProfileBackdrop);
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setBackdrop(defaultProfileBackdrop());
    async function load() {
      if (userId === null) return;
      const owner = userId ?? (await supabase.auth.getUser()).data.user?.id;
      if (!owner) return;
      const { data, error } = await supabase.from("profile_backdrop_settings").select("design_id,upload_path").eq("user_id", owner).maybeSingle();
      if (cancelled) return;
      if (error) { setBackdrop(defaultProfileBackdrop()); return; }
      if (timer) clearTimeout(timer);
      let next: ProfileBackdrop | undefined;
      if (data?.upload_path) {
        const url = await selectedPrivateMediaUrl("profile-backdrops", data.upload_path);
        if (cancelled) return;
        next = url ? { src: url, video: isBackdropVideoPath(data.upload_path) } : undefined;
        timer = setTimeout(() => void load(), 50000);
      } else {
        const saved = profileBackdropImage(data?.design_id) ?? (parseCreatorBackdrop(data?.design_id) ? creatorBackdropImage(data?.design_id) : undefined);
        if (saved) next = { src: saved, video: false };
      }
      if (cancelled) return;
      setBackdrop(next ?? defaultProfileBackdrop());
    }
    void load();
    const reload = () => void load();
    window.addEventListener("dtt-profile-backdrop", reload);
    return () => { cancelled = true; if (timer) clearTimeout(timer); window.removeEventListener("dtt-profile-backdrop", reload); };
  }, [userId]);
  return backdrop;
}
