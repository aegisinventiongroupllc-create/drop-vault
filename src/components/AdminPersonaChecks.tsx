import { useCallback, useEffect, useState } from "react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

interface Check { user_id: string; status: string; checked_at: string; dtt_decision: string | null; dtt_reviewed_at: string | null; dtt_notes: string | null; email?: string; display_name?: string; country?: string }
const FILTERS = ["waiting", "approved", "rejected", "all"] as const;

/**
 * DTT's final say on customers Persona has checked. Persona keeps the documents; this list shows only the account and Persona's result.
 * Approving is possible only after Persona passed the person, and the server checks that again.
 */
export default function AdminPersonaChecks() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("waiting");
  const [rows, setRows] = useState<Check[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState("");
  const [declining, setDeclining] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const call = async (body: Record<string, unknown>) => {
    const { data, error: failure } = await supabase.functions.invoke("admin-verifications", { body });
    if (failure) { const details = failure instanceof FunctionsHttpError ? await failure.context.json().catch(() => null) : null; throw new Error(details?.error ?? failure.message); }
    return data;
  };
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const data = await call({ action: "persona_list", filter, offset }); setRows(data.rows ?? []); setTotal(data.total ?? 0); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Could not load Persona checks."); }
    finally { setLoading(false); }
  }, [filter, offset]);
  useEffect(() => { void load(); }, [load]);
  const decide = async (row: Check, status: "approved" | "rejected") => {
    setSaving(row.user_id);
    try { await call({ action: "persona_decide", user_id: row.user_id, status, notes: status === "rejected" ? notes : "" }); toast.success(status === "approved" ? "Approved." : "Declined."); setDeclining(null); setNotes(""); await load(); }
    catch (failure) { toast.error(failure instanceof Error ? failure.message : "Could not save the decision."); }
    finally { setSaving(""); }
  };
  return <section data-testid="persona-checks" aria-label="Persona checks" className="space-y-3 border-y border-border py-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Persona checks · your final approval</h3><Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>REFRESH</Button></div>
    <p className="text-sm text-muted-foreground">Customers Persona has checked appear here once Persona is live. Persona keeps their documents; open the person in your Persona dashboard to look, then approve or decline here. Nobody is approved until you approve them.</p>
    <div className="flex flex-wrap gap-2">{FILTERS.map(value => <Button key={value} size="sm" variant={filter === value ? "neon" : "outline"} onClick={() => { setFilter(value); setOffset(0); }}>{value === "rejected" ? "DECLINED" : value.toUpperCase()}</Button>)}</div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {loading ? <p className="text-sm text-muted-foreground">Loading Persona checks…</p> : rows.length === 0 ? <p className="text-sm text-muted-foreground">No Persona checks here.</p> : <ul className="divide-y divide-border">{rows.map(row => <li key={row.user_id} className="space-y-2 py-3">
      <p className="break-words text-sm text-foreground"><span className="font-semibold">{row.display_name ?? "Member"}</span> · {row.email ?? "no email"}{row.country ? ` · ${row.country}` : ""}</p>
      <p className="text-xs text-muted-foreground">Persona: {row.status === "approved" ? "passed" : row.status.replace(/_/g, " ")} · {new Date(row.checked_at).toLocaleString()}{row.dtt_decision ? ` · DTT: ${row.dtt_decision === "approved" ? "approved" : "declined"}${row.dtt_notes ? ` (${row.dtt_notes})` : ""}` : ""}</p>
      {declining === row.user_id
        ? <div className="flex flex-wrap gap-2"><Input aria-label="Reason for declining" placeholder="Reason for declining" value={notes} maxLength={1000} onChange={event => setNotes(event.target.value)} className="min-w-0 flex-1" /><Button variant="destructive" disabled={!notes.trim() || saving === row.user_id} onClick={() => void decide(row, "rejected")}>CONFIRM DECLINE</Button><Button variant="outline" onClick={() => { setDeclining(null); setNotes(""); }}>CANCEL</Button></div>
        : <div className="flex flex-wrap gap-2">
          {row.dtt_decision !== "approved" && <Button variant="neon" disabled={row.status !== "approved" || saving === row.user_id} onClick={() => void decide(row, "approved")}>APPROVE</Button>}
          {row.dtt_decision !== "rejected" && <Button variant="outline" disabled={saving === row.user_id} onClick={() => { setDeclining(row.user_id); setNotes(""); }}>DECLINE</Button>}
          {row.status !== "approved" && row.dtt_decision !== "approved" && <span className="self-center text-xs text-muted-foreground">Approval opens only after Persona passes this person.</span>}
        </div>}
    </li>)}</ul>}
    {total > 25 && <div className="flex items-center gap-2"><Button variant="outline" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 25))}>PREVIOUS</Button><span className="text-xs text-muted-foreground">{offset + 1}–{Math.min(offset + 25, total)} of {total}</span><Button variant="outline" size="sm" disabled={offset + 25 >= total} onClick={() => setOffset(offset + 25)}>NEXT</Button></div>}
  </section>;
}
