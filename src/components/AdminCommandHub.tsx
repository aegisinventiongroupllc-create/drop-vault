import EntryPassGlobe from "@/components/EntryPassGlobe";
import { useEffect, useState } from "react";
import { ADMIN_TABS, type AdminTab } from "@/lib/adminTabs";

type Props = {
  tab: AdminTab;
  onSelect: (tab: AdminTab) => void;
  creators: number | null;
  revenue: number | null;
  requests: number | null;
  activity: { id: string; action_type: string; user_role: string }[];
  onCountries: () => void;
  onWaitlist: () => void;
};

const DESCRIPTIONS: Record<AdminTab, string> = {
  overview: "COUNTRIES · EARNINGS · GROWTH",
  queue: "IDENTITY · CREATOR MEDIA",
  payouts: "WALLETS · CUSTOMER REQUESTS",
  logs: "CONSENT · ACCOUNT ACTIVITY",
  space: "PILOTS · SAFETY REPORTS",
};

/** Presentation only: uses the portal's existing reads and tab handler. */
export default function AdminCommandHub({ tab, onSelect, creators, revenue, requests, activity, onCountries, onWaitlist }: Props) {
  const [globeSize, setGlobeSize] = useState(240);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 2600px)");
    const update = () => setGlobeSize(query.matches ? 400 : 240);
    update(); query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return (
    <section className="admin-command-hub" aria-label="DTT command center">
      <aside className="admin-hub-side">
        <p className="admin-eyebrow">PLATFORM SNAPSHOT</p>
        <button className="admin-snapshot" onClick={onCountries}>
          <span>CREATOR ACCOUNTS</span><strong>{creators?.toLocaleString() ?? "—"}</strong><small>VIEW BY COUNTRY ↗</small>
        </button>
        <button className="admin-snapshot" onClick={() => onSelect("overview")}>
          <span>RECORDED REVENUE</span><strong>{revenue === null ? "—" : revenue.toLocaleString(undefined, { style: "currency", currency: "USD" })}</strong><small>EXPLORE EARNINGS ↗</small>
        </button>
        <p className="admin-hub-note">Real records only. A dash means the overview has not loaded.</p>
      </aside>
      <div className="admin-orbit-stage">
        <p className="admin-eyebrow admin-orbit-caption">ONE WORLD. ONE COMMAND CENTER.</p>
        <div className="admin-orbit-rings" aria-hidden="true"><i /><i /><i /></div>
        <div className="admin-hub-globe"><EntryPassGlobe size={globeSize} solid sharp bright lowPower /><span>ADMIN COMMAND</span></div>
        <nav aria-label="Command center destinations" className="admin-orbit-nodes">
          {(Object.keys(ADMIN_TABS) as AdminTab[]).map((id, i) => (
            <button key={id} className={`admin-orbit-node admin-orbit-node-${id}`} aria-current={tab === id ? "page" : undefined} onClick={() => onSelect(id)}>
              <span className="admin-node-number">0{i + 1}</span>
              <strong>{ADMIN_TABS[id].toUpperCase()}</strong>
              <small>{DESCRIPTIONS[id]}</small>
            </button>
          ))}
        </nav>
        <p className="admin-orbit-bottom">SELECT A DESTINATION TO OPEN YOUR TOOLS</p>
      </div>
      <aside className="admin-hub-side">
        <p className="admin-eyebrow">OPERATIONS DESK</p>
        <div className="admin-hub-shortcuts">
          <button onClick={onWaitlist}>WAITING LISTS <span>↗</span></button>
          <button onClick={() => onSelect("queue")}>IDENTITY & CONTENT <span>↗</span></button>
          <button onClick={() => onSelect("payouts")}>REQUESTS LOADED <span>{requests ?? "—"}</span></button>
        </div>
        <div className="admin-hub-activity">
          <p className="admin-eyebrow">RECENT LOADED ACTIVITY</p>
          {activity.length ? activity.slice(0, 3).map(row => <div key={row.id}><span>{row.user_role}</span><p>{row.action_type.replace(/_/g, " ")}</p></div>) : <p className="admin-hub-note">No activity loaded. Open Legal & Activity Logs for records and filters.</p>}
          <button onClick={() => onSelect("logs")}>OPEN ACTIVITY LOGS ↗</button>
        </div>
      </aside>
    </section>
  );
}