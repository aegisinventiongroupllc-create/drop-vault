import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Factual badge: DTT reviewed this creator's government ID and approved the account.
 * The public projection only lists approved creators, so presence there is the check.
 */
export default function IdVerifiedCreatorBadge({ creatorId, assumeVerified = false }: { creatorId?: string | null; assumeVerified?: boolean }) {
  const [verified, setVerified] = useState(assumeVerified);
  useEffect(() => {
    if (assumeVerified) { setVerified(true); return; }
    let active = true;
    setVerified(false);
    if (!creatorId) return;
    void supabase.from("public_profiles").select("user_id").eq("user_id", creatorId).eq("role", "creator").maybeSingle().then(({ data }) => { if (active) setVerified(Boolean(data)); });
    return () => { active = false; };
  }, [creatorId, assumeVerified]);
  if (!verified) return null;
  return <span className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full border border-primary bg-primary/15 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-foreground shadow-[0_0_14px_hsl(var(--primary)/0.45)]" title="DTT privately reviewed this creator's government ID and confirmed they are an adult.">
    <span aria-hidden="true" className="text-primary">✓</span>ID-Verified Creator
  </span>;
}
