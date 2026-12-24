import { useCallback, useEffect, useRef, useState } from "react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type Result = { status: string; environment?: string; dttDecision?: string | null; verificationUrl?: string };

/** What a member reads about their real Persona check. A Persona pass is never shown as approval: DTT decides. */
export function livePersonaMessage(status: string, decision: string | null) {
  if (decision === "approved" && status === "approved") return "Approved by DTT. You are verified as an adult.";
  if (decision === "rejected") return "DTT could not approve this check. Contact admin@dttmediallc.com for help.";
  if (status === "approved" || status === "completed") return "Persona check finished. Waiting for DTT’s final approval.";
  if (status === "needs_review") return "Your check is being reviewed.";
  if (status === "declined") return "Persona could not confirm your age. Contact admin@dttmediallc.com for help.";
  if (status === "expired" || status === "failed") return "Your check did not finish. You can start again.";
  if (status === "pending" || status === "created") return "Your check is started but not finished.";
  return "Ready when you are.";
}

/**
 * Persona check. With `liveOnly` it shows nothing until DTT's live Persona account is switched on, so the adult side
 * can carry it today; without it, the creator/administrator sandbox trial is shown as before.
 */
export default function PersonaVerification({ liveOnly = false, onApproved }: { liveOnly?: boolean; onApproved?: () => void }) {
  const [status, setStatus] = useState("loading");
  const [environment, setEnvironment] = useState("sandbox");
  const [decision, setDecision] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const approved = useRef(onApproved); approved.current = onApproved;
  const told = useRef(false);
  const request = useCallback(async (action: "start" | "status") => {
    const { data, error: failure } = await supabase.functions.invoke("persona-verification", { body: { action } });
    if (failure) {
      const details = failure instanceof FunctionsHttpError ? await failure.context.json().catch(() => null) : null;
      throw new Error(details?.error ?? "Could not reach Persona. Please try again.");
    }
    if (!data || typeof data.status !== "string") throw new Error("Could not load Persona status.");
    const result = data as Result;
    setStatus(result.status); setEnvironment(result.environment === "live" ? "live" : "sandbox"); setDecision(result.dttDecision ?? null);
    if (result.environment === "live" && result.status === "approved" && result.dttDecision === "approved" && !told.current) { told.current = true; approved.current?.(); }
    return result;
  }, []);
  const refresh = useCallback(async () => {
    setBusy(true); setError("");
    try { await request("status"); } catch (failure) { setStatus("unavailable"); setError(failure instanceof Error ? failure.message : "Could not check verification."); }
    finally { setBusy(false); }
  }, [request]);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    const onFocus = () => { void refresh(); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh]);
  const start = async () => {
    const popup = window.open("about:blank", "dtt-persona", "width=600,height=800");
    if (!popup) { setError("Allow pop-ups to open Persona verification."); return; }
    popup.opener = null;
    setBusy(true); setError("");
    try {
      const result = await request("start");
      if (result.verificationUrl) popup.location.replace(result.verificationUrl);
      else popup.close();
    } catch (failure) { popup.close(); setError(failure instanceof Error ? failure.message : "Could not open Persona."); }
    finally { setBusy(false); }
  };
  const live = environment === "live";
  if (liveOnly && !live) return null;
  const restartable = live && (status === "expired" || status === "failed");
  const complete = !restartable && ["completed", "approved", "declined", "failed", "expired", "needs_review"].includes(status);
  if (live) return <section data-testid="persona-live" className="mb-4 space-y-3 border-y border-border py-4" aria-label="Age verification with Persona">
    <h3 className="font-semibold text-foreground">DTT Age Verification · Persona</h3>
    <p className="text-sm text-muted-foreground">Persona, DTT’s verification partner, checks your ID and face in its own secure window. DTT does not receive your ID photos. After Persona finishes, DTT gives the final approval.</p>
    <p className="text-sm text-foreground" role="status">{status === "loading" ? "Checking…" : status === "unavailable" ? "Verification unavailable" : livePersonaMessage(status, decision)}</p>
    {error && <p role="alert" className="break-words text-sm text-destructive">{error}</p>}
    <div className="flex flex-wrap gap-3">
      {!complete && <Button variant="neon" disabled={busy || status === "loading" || status === "unavailable"} onClick={start}>{busy ? "PLEASE WAIT…" : status === "pending" || status === "created" ? "CONTINUE WITH PERSONA" : restartable ? "START AGAIN" : "VERIFY WITH PERSONA"}</Button>}
      <Button variant="outline" disabled={busy} onClick={refresh}>CHECK STATUS</Button>
    </div>
  </section>;
  return <section className="space-y-3 border-y border-border py-4" aria-label="Persona identity test">
    <h3 className="font-semibold text-foreground">Persona · Sandbox test</h3>
    <p className="text-sm text-muted-foreground">Persona collects the documents and selfie for this test. Sandbox results do not approve your DTT account or unlock publishing. DTT’s private review remains required.</p>
    <p className="text-sm text-foreground" role="status">{status === "loading" ? "Checking connection…" : status === "unavailable" ? "Verification unavailable" : status === "not_started" ? "Ready to test" : `Test status: ${status.replace(/_/g, " ")}`}</p>
    {error && <p role="alert" className="text-sm text-destructive break-words">{error}</p>}
    <div className="flex flex-wrap gap-3">
      {!complete && <Button variant="neon" disabled={busy || status === "loading" || status === "unavailable"} onClick={start}>{busy ? "PLEASE WAIT…" : status === "pending" || status === "created" ? "CONTINUE PERSONA TEST" : "TRY PERSONA VERIFICATION"}</Button>}
      <Button variant="outline" disabled={busy} onClick={refresh}>CHECK TEST STATUS</Button>
    </div>
  </section>;
}
