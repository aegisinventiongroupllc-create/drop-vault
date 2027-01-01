import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type AdultAccessStatus = "loading" | "active" | "none";

/**
 * Whether the signed-in member may see adult content and post: the server's own feed check
 * (verified adult customer, approved creator or administrator; never a banned account).
 * The browser only reads the answer; it fails closed.
 */
export function useAdultAccess(enabled: boolean): { status: AdultAccessStatus; refresh: () => Promise<void> } {
  const [status, setStatus] = useState<AdultAccessStatus>("loading");
  const refresh = useCallback(async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData?.user?.id;
      if (!uid) { setStatus("none"); return; }
      const { data, error } = await supabase.rpc("can_view_feed", { _uid: uid });
      setStatus(!error && data === true ? "active" : "none");
    } catch { setStatus("none"); }
  }, []);
  useEffect(() => { if (enabled) void refresh(); }, [enabled, refresh]);
  return { status, refresh };
}
