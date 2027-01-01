import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { loadGameIdentity, type GameIdentity } from "@/lib/gameIdentity";

/** The one DTT identity used by the profile, hangar, match lobby and stop-and-talk. */
export default function useGameIdentity(): GameIdentity | null {
  const [identity, setIdentity] = useState<GameIdentity | null>(null);
  useEffect(() => {
    let live = true, request = 0;
    const reload = async () => {
      const own = ++request;
      try {
        const next = await loadGameIdentity();
        if (live && own === request) setIdentity(next);
      } catch {
        if (live && own === request) setIdentity(null);
      }
    };
    void reload();
    // Creator gate links last five minutes; renew them with a minute to spare during long flights.
    const refresh = window.setInterval(() => { void reload(); }, 4 * 60 * 1000);
    const { data } = supabase.auth.onAuthStateChange(() => { void reload(); });
    const changed = () => { void reload(); };
    window.addEventListener("dtt-profile-changed", changed);
    window.addEventListener("dtt-theme", changed);
    return () => {
      live = false;
      window.clearInterval(refresh);
      data.subscription.unsubscribe();
      window.removeEventListener("dtt-profile-changed", changed);
      window.removeEventListener("dtt-theme", changed);
    };
  }, []);
  return identity;
}
