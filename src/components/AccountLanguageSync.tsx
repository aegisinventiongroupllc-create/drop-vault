import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { LANGUAGE_PENDING_KEY, localLanguageChoice, resolveLanguageSync, storeLanguageChoice } from "@/lib/accountLanguage";
import { beginLanguageTransition } from "@/lib/languageTransition";

/** Keeps the chosen language with the account, so it follows the person to any phone or browser they sign in on. */
export default function AccountLanguageSync() {
  useEffect(() => {
    let active = true;
    let checked: string | null = null;
    const sync = async (userId: string) => {
      if (checked === userId) return;
      checked = userId;
      try {
        const { data, error } = await supabase.from("profiles").select("preferred_language").eq("user_id", userId).maybeSingle();
        if (error || !active) { checked = null; return; }
        const pending = localStorage.getItem(LANGUAGE_PENDING_KEY) === "1";
        const next = resolveLanguageSync(localLanguageChoice(), pending, data?.preferred_language);
        if (next.action === "save" && next.lang) {
          const { data: saved, error: saveError } = await supabase.from("profiles").update({ preferred_language: next.lang }).eq("user_id", userId).select("user_id");
          if (!saveError && saved?.length) localStorage.removeItem(LANGUAGE_PENDING_KEY);
          else checked = null; // retry on the next sign-in event
        } else if (next.action === "apply" && next.lang) {
          storeLanguageChoice(next.lang);
          beginLanguageTransition();
          window.setTimeout(() => window.location.reload(), 100);
        } else if (data) localStorage.removeItem(LANGUAGE_PENDING_KEY);
      } catch { checked = null; }
    };
    void supabase.auth.getSession().then(({ data }) => { if (active && data.session) void sync(data.session.user.id); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) { checked = null; return; }
      const id = session.user.id;
      // Never query inside the auth callback itself.
      window.setTimeout(() => { if (active) void sync(id); }, 0);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);
  return null;
}
