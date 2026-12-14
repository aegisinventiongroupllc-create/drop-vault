import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type Person = { email: string | null; display_name: string | null } | null;
type Said = { kind?: string; body?: string; at?: string };
type Report = { id: number; room: string; handle: string; created_at: string; messages: Said[]; reporter: Person; reported: Person; times_reported: number };

const who = (person: Person) => person ? [person.display_name, person.email].filter(Boolean).join(" · ") || "Unnamed account" : "Account removed";

/** Owner list of block reports from space meetings, newest first. Read-only: it never bans or changes an account. */
export default function AdminSpaceReports({ callFinance }: { callFinance: (action: string, extra?: Record<string, unknown>) => Promise<any> }) {
  const [reports, setReports] = useState<Report[]>([]);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const load = useCallback(async () => {
    setState("loading");
    try {
      const data = await callFinance("space_reports");
      setReports(Array.isArray(data?.reports) ? data.reports : []); setTotal(Number(data?.total) || 0); setState("ready");
    } catch { setState("error"); }
  // callFinance is recreated on every render of the portal; the list loads once and on Refresh.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { void load(); }, [load]);

  return <Card data-testid="space-reports" className="notranslate space-y-3 p-4" translate="no">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="text-sm font-bold text-foreground">Space Galaxy block reports</p>
        <p className="text-xs text-muted-foreground">When a pilot blocks someone in space comms, it is saved here with what that person had written. Showing the newest {reports.length} of {total}.</p>
      </div>
      <Button size="sm" variant="outline" className="min-h-11 shrink-0" disabled={state === "loading"} onClick={() => void load()}>{state === "loading" ? "Loading" : "Refresh"}</Button>
    </div>
    {state === "error" && <p role="alert" className="text-xs font-semibold text-destructive">The reports could not be loaded. Press Refresh to try again.</p>}
    {state === "ready" && reports.length === 0 && <p className="text-xs text-muted-foreground">No reports yet.</p>}
    <ul className="space-y-2">
      {reports.map(report => <li key={report.id} data-testid="space-report" className="space-y-1.5 rounded-xl border border-border bg-card p-3">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{new Date(report.created_at).toLocaleString()} · {report.room} station space</p>
        <p className="break-words text-sm text-foreground"><span className="font-bold">Reported:</span> {who(report.reported)} <span className="text-muted-foreground">(flying as {report.handle})</span></p>
        {report.times_reported > 1 && <p className="text-xs font-bold text-destructive">Reported {report.times_reported} times in total</p>}
        <p className="break-words text-xs text-muted-foreground"><span className="font-bold">Reported by:</span> {who(report.reporter)}</p>
        {report.messages.length === 0 ? <p className="text-xs text-muted-foreground">They had not written anything the reporter could see.</p>
          : <ul className="space-y-1 border-l-2 border-primary/50 pl-2">
            {report.messages.map((said, index) => <li key={index} className="break-words text-xs text-foreground">{said.kind === "link" ? `Shared library link: @${said.body ?? ""}` : said.body ?? ""}</li>)}
          </ul>}
      </li>)}
    </ul>
  </Card>;
}
