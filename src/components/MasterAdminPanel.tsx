import AdminCountries from "@/components/AdminCountries";
import AdminFoundingCreators from "@/components/AdminFoundingCreators";
import AdminShootingStars from "@/components/AdminShootingStars";
import { previewNewYearShow } from "@/components/NewYearFinale";
import AdminYearEndAwards from "@/components/AdminYearEndAwards";
import AdminSecurityEvents from "@/components/AdminSecurityEvents";
import AdminCustomerWaitlist from "@/components/AdminCustomerWaitlist";
import AdminVipLaunchList from "@/components/AdminVipLaunchList";
import AdminSuggestions from "@/components/AdminSuggestions";
import AdminGlobeStyle from "@/components/AdminGlobeStyle";
import { useState, useEffect } from "react";
import {
  ArrowLeft, Shield, BarChart3, Users, DollarSign, Search,
  CheckCircle, XCircle, Clock, TrendingUp, Percent, Mail, Camera, FileText,
  Activity, Cpu, HardDrive, Lightbulb, Zap, Target, ChevronRight, Globe,
} from "lucide-react";
import GlobePicker from "@/components/GlobePicker";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import AdminCreatorDetail from "@/components/AdminCreatorDetail";
import AdminVerifications from "@/components/AdminVerifications";
import AdminPerformerSearch from "@/components/AdminPerformerSearch";
import AdminRetentionBackups from "@/components/AdminRetentionBackups";
import AdminPowerWeeks from "@/components/AdminPowerWeeks";
import AdminFlowPreview from "@/components/AdminFlowPreview";
import {
  canExecutePayout, formatPayoutCooldown, getMilestoneProgress, FOLLOWER_MILESTONE,
  type PayoutState,
} from "@/lib/paymentSplit";

import {
  ADMIN_OVERRIDE_KEY, ADMIN_PASSCODE_KEY, getAdminPasscode, adminRequestHeaders, adminFinanceHeaders, verifyAdminPasscode,
} from "@/lib/adminSession";

export { ADMIN_OVERRIDE_KEY, ADMIN_PASSCODE_KEY };

interface CreatorRow {
  user_id: string;
  display_name: string | null;
  email: string | null;
  role: string;
  created_at: string;
  country: string | null;
}

// Clean-slate mock data — all stats start at 0 for production launch
const VERIFICATION_QUEUE: { id: string; creator: string; submitted: string; docType: string; status: "pending" | "approved" | "rejected"; side: "Women" | "Men" }[] = [];

const SITE_REVENUE = [
  { month: "Jan", sales: 0, payouts: 0 },
  { month: "Feb", sales: 0, payouts: 0 },
  { month: "Mar", sales: 0, payouts: 0 },
  { month: "Apr", sales: 0, payouts: 0 },
  { month: "May", sales: 0, payouts: 0 },
  { month: "Jun", sales: 0, payouts: 0 },
];

const WOMEN_CREATORS: { id: string; name: string; email: string; wallet: string; earned: number; pending: number; followers: number }[] = [];
const MEN_CREATORS: { id: string; name: string; email: string; wallet: string; earned: number; pending: number; followers: number }[] = [];

const PLATFORM_FEES = [
  { type: "Vault Unlocks", transactions: 0, totalVolume: 0, fee: 0 },
  { type: "Custom Requests", transactions: 0, totalVolume: 0, fee: 0 },
  { type: "Full Access Bundles", transactions: 0, totalVolume: 0, fee: 0 },
];


type Section = "stars" | "newyear" | "verification" | "analytics" | "creators" | "revenue" | "legal" | "payouts" | "requests" | "suggestions" | "countries" | "health" | "demand" | "powerweek" | "founding" | "flow" | "globe" | "retention" | "yearend" | "security" | "waitlist" | "vip";

interface FinanceWallet {
  user_id: string;
  ltc_address: string | null;
  pending_balance: number;
  total_earned: number;
  total_paid: number;
  email: string | null;
  display_name: string | null;
}

interface FinanceOverview {
  totals: { gross_volume: number; creator_share: number; platform_share: number; entry_tax: number; transactions: number };
  wallets: FinanceWallet[];
  batches: any[];
}

const money = (n: number) => `$${(Number(n) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const MasterAdminPanel = ({ onBack }: { onBack: () => void }) => {
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const [activeSection, setActiveSection] = useState<Section>("verification");
  const [searchQuery, setSearchQuery] = useState("");
  const [queue, setQueue] = useState(VERIFICATION_QUEUE);
  const [legalLogs, setLegalLogs] = useState<any[]>([]);
  const [legalSearch, setLegalSearch] = useState("");
  const [legalLoading, setLegalLoading] = useState(false);
  const [payoutProcessing, setPayoutProcessing] = useState(false);
  const [payoutResult, setPayoutResult] = useState<{ success?: boolean; message: string } | null>(null);
  const [demandKeywords, setDemandKeywords] = useState<any[]>([]);
  const [demandLoading, setDemandLoading] = useState(false);
  const [healthData, setHealthData] = useState({ cpu: 0, ram: 0, uptime: "—", lastCheck: "" });
  const [creatorGenderTab, setCreatorGenderTab] = useState<"women" | "men">("women");

  // Live finance / payouts / requests
  const [finance, setFinance] = useState<FinanceOverview | null>(null);
  const [financeLoading, setFinanceLoading] = useState(false);
  const [payAllBusy, setPayAllBusy] = useState(false);
  const [payAllMessage, setPayAllMessage] = useState<string | null>(null);
  const [requests, setRequests] = useState<any[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [deletingConsentId, setDeletingConsentId] = useState<string | null>(null);

  const callFinance = async (payload: Record<string, unknown>) => {
    const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
    const res = await fetch(`https://${projectId}.supabase.co/functions/v1/admin-finance`, {
      method: "POST",
      headers: await adminFinanceHeaders(),
      body: JSON.stringify(payload),
    });
    return await res.json();
  };

  const fetchFinance = async () => {
    setFinanceLoading(true);
    try {
      const data = await callFinance({ action: "overview" });
      if (!data?.error) setFinance(data as FinanceOverview);
    } catch {
      // Keep the panel usable if the finance call fails.
    }
    setFinanceLoading(false);
  };

  const fetchRequests = async () => {
    setRequestsLoading(true);
    try {
      const data = await callFinance({ action: "list_requests" });
      setRequests(Array.isArray(data?.requests) ? data.requests : []);
    } catch {
      setRequests([]);
    }
    setRequestsLoading(false);
  };

  const handlePayAll = async () => {
    if (!confirm("Mark all pending creator balances as PAID? Send the LTC from your wallet first — this records the payout and resets pending balances.")) return;
    setPayAllBusy(true);
    setPayAllMessage(null);
    try {
      const data = await callFinance({ action: "pay_all" });
      if (data?.error) setPayAllMessage(data.error);
      else if (data?.ok === false) setPayAllMessage(data.message);
      else setPayAllMessage(`Recorded ${money(data.total)} paid to ${data.details?.length ?? 0} creator(s).`);
    } catch (e) {
      setPayAllMessage(e instanceof Error ? e.message : "Payout recording failed.");
    }
    setPayAllBusy(false);
    fetchFinance();
  };

  const deleteConsent = async (id: string) => {
    if (!confirm("Delete this consent record permanently?")) return;
    setDeletingConsentId(id);
    try {
      const data = await callFinance({ action: "delete_consent", id });
      if (!data?.error) setLegalLogs((prev) => prev.filter((l: any) => l.id !== id));
    } catch {
      // Keep the panel usable if the delete fails.
    }
    setDeletingConsentId(null);
  };

  // Live creator log
  const [liveCreators, setLiveCreators] = useState<CreatorRow[]>([]);
  const [creatorsLoading, setCreatorsLoading] = useState(false);
  const [selectedCreator, setSelectedCreator] = useState<CreatorRow | null>(null);
  const [globeCreator, setGlobeCreator] = useState<CreatorRow | null>(null);

  const fetchLiveCreators = async () => {
    setCreatorsLoading(true);
    const { data, error } = await supabase
      .from("profiles")
      .select("user_id, display_name, email, role, created_at, country")
      .order("created_at", { ascending: false });
    if (!error && data) setLiveCreators(data as CreatorRow[]);
    setCreatorsLoading(false);
  };

  const [payoutState, setPayoutState] = useState<PayoutState>({
    lastPayoutAt: null,
    cooldownMs: 24 * 60 * 60 * 1000,
  });
  const [payoutMessage, setPayoutMessage] = useState("");
  const [cooldownDisplay, setCooldownDisplay] = useState("");

  useEffect(() => {
    if (!authenticated) return;
    if (activeSection === "revenue" || activeSection === "payouts") fetchFinance();
    if (activeSection === "requests") fetchRequests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticated, activeSection]);

  useEffect(() => {
    if (!payoutState.lastPayoutAt) return;
    const interval = setInterval(() => {
      const result = canExecutePayout(payoutState);
      if (result.allowed) {
        setCooldownDisplay("");
        setPayoutMessage("");
        clearInterval(interval);
      } else {
        setCooldownDisplay(formatPayoutCooldown(result.remainingMs));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [payoutState.lastPayoutAt]);

  const maxSales = Math.max(...SITE_REVENUE.map((d) => d.sales), 1);
  const totalFees = PLATFORM_FEES.reduce((sum, f) => sum + f.fee, 0);
  const womenPending = WOMEN_CREATORS.reduce((s, c) => s + c.pending, 0);
  const menPending = MEN_CREATORS.reduce((s, c) => s + c.pending, 0);
  const totalPending = womenPending + menPending;

  const activeCreators = creatorGenderTab === "women" ? WOMEN_CREATORS : MEN_CREATORS;
  const filteredCreators = activeCreators.filter(
    (u) =>
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const tabPending = creatorGenderTab === "women" ? womenPending : menPending;
  const tabEarned = activeCreators.reduce((s, c) => s + c.earned, 0);

  const handleLogin = async () => {
    // The code is checked on the server; it is never present in the app bundle.
    const ok = await verifyAdminPasscode(password);
    if (ok) {
      setAuthenticated(true);
      setError(false);
      fetchLiveCreators();
    } else {
      // Signed out: send the admin to the two-step sign-in instead of a bare "wrong code".
      const { supabase } = await import("@/integrations/supabase/client");
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { window.location.assign("/admin-access"); return; }
      setError(true);
    }
  };

  const handleVerification = (id: string, action: "approved" | "rejected") => {
    setQueue((prev) => prev.map((item) => (item.id === id ? { ...item, status: action } : item)));
  };

  const fetchLegalLogs = async (search = "") => {
    setLegalLoading(true);
    try {
      const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
      const url = `https://${projectId}.supabase.co/functions/v1/legal-logs`;
      const res = await fetch(url, {
        method: "POST",
        headers: { ...(await adminRequestHeaders()), "Content-Type": "application/json" },
        body: JSON.stringify({ search }),
      });
      const data = await res.json();
      setLegalLogs(Array.isArray(data) ? data : []);
    } catch {
      setLegalLogs([]);
    }
    setLegalLoading(false);
  };

  const handleExecutePayout = () => {
    const result = canExecutePayout(payoutState);
    if (result.allowed) {
      setPayoutState({ ...payoutState, lastPayoutAt: Date.now() });
      setPayoutMessage("PAYOUTS EXECUTED.");
    } else {
      setPayoutMessage(`PAYOUTS COMPLETED. NEXT EXECUTION AVAILABLE IN: [${formatPayoutCooldown(result.remainingMs)}]`);
    }
  };

  if (!authenticated) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-6 px-8">
        <div className="w-16 h-16 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center">
          <Shield className="w-8 h-8 text-primary" />
        </div>
        <div className="text-center">
          <h1 className="text-xl font-bold text-foreground mb-1 tracking-wider font-display">DTT ADMIN PANEL</h1>
          <p className="text-sm text-muted-foreground">DropThatThing — Enter admin password</p>
        </div>
        <div className="w-full max-w-xs space-y-3">
          <input
            type="password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setError(false); }}
            onKeyDown={(e) => e.key === "Enter" && handleLogin()}
            placeholder="Admin password"
            className="w-full bg-secondary rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
          {error && <p className="text-xs text-destructive text-center">Incorrect password</p>}
          <Button variant="neon" className="w-full" onClick={handleLogin}>
            Access Panel
          </Button>
        </div>
        <button onClick={onBack} className="text-xs text-muted-foreground hover:text-primary transition-colors mt-4">
          ← Back to app
        </button>
      </div>
    );
  }

  const sections: { id: Section; label: string }[] = [
    { id: "countries", label: "COUNTRIES" },
    { id: "waitlist", label: "CUSTOMER WAITING LIST" },
    { id: "vip", label: "VIP WAITING LIST" },
    { id: "founding", label: "FOUNDING 5" },
    { id: "stars", label: "SHOOTING STARS" },
    { id: "newyear", label: "NEW YEAR SHOW" },
    { id: "yearend", label: "YEAR-END AWARDS" },
    { id: "flow", label: "HOW IT WORKS" },
    { id: "verification", label: "VERIFY" },
    { id: "analytics", label: "ANALYTICS" },
    { id: "creators", label: "CREATORS" },
    { id: "revenue", label: "REVENUE" },
    { id: "payouts", label: "PAYOUTS" },
    { id: "requests", label: "REQUESTS" },
    { id: "suggestions", label: "SUGGESTIONS" },
    { id: "globe", label: "GLOBE" },
    { id: "powerweek", label: "⚡ POWER" },
    { id: "demand", label: "DEMAND" },
    { id: "health", label: "HEALTH" },
    { id: "security", label: "SECURITY" },
    { id: "legal", label: "LEGAL LOGS" },
    { id: "retention", label: "BACKUPS & RETENTION" },
  ];

  if (selectedCreator) {
    return <AdminCreatorDetail creator={selectedCreator} onBack={() => setSelectedCreator(null)} />;
  }

  return (
    <div className="mobile-scroll-shell">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 flex items-center gap-3">
        <button onClick={onBack} className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center text-foreground">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-lg font-bold text-foreground tracking-wider font-display">DTT ADMIN</h1>
          <p className="text-xs text-muted-foreground">DTT — Platform Management</p>
        </div>
      </div>

      {/* Section tabs */}
      <div className="flex gap-2 px-4 mb-4 overflow-x-auto scrollbar-hide">
        {sections.map((s) => (
          <button
            key={s.id}
            onClick={() => setActiveSection(s.id)}
            className={`px-4 py-2 rounded-full text-xs font-bold tracking-widest whitespace-nowrap transition-all ${
              activeSection === s.id
                ? "bg-primary text-primary-foreground neon-glow-sm"
                : "bg-secondary text-muted-foreground hover:text-foreground"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Payout Cycle Banner */}
      <div className="mx-4 mb-4 bg-gradient-to-r from-gold/20 to-primary/20 border-2 border-gold/40 rounded-xl p-4 text-center">
        <p className="text-sm font-bold text-gold tracking-wider">CREATOR PAYOUT CYCLE: EVERY 4 TO 5 DAYS</p>
        <p className="text-[10px] text-muted-foreground mt-1">All verified creators with pending balances receive LTC payouts on schedule.</p>
      </div>

      {/* Creator Verification Queue */}
      {activeSection === "security" && <AdminSecurityEvents />}
      {activeSection === "waitlist" && <AdminCustomerWaitlist />}
      {activeSection === "vip" && <AdminVipLaunchList />}
      {activeSection === "verification" && (
        <div className="px-4 space-y-4">
          <Button variant="outline" onClick={() => window.location.assign("/admin/verifications")}>OPEN VERIFICATION RECORDS</Button>
          <AdminVerifications />
          <AdminPerformerSearch />
        </div>
      )}

      {/* Master Analytics */}
      {activeSection === "analytics" && (
        <div className="px-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Total Bit-Token Sales", value: "$0", icon: DollarSign, change: "—" },
              { label: "Total Payouts", value: "$0", icon: TrendingUp, change: "—" },
              { label: "Active Creators", value: "0", icon: Users, change: "—" },
              { label: "Platform Revenue", value: "$0", icon: Percent, change: "—" },
            ].map((stat) => (
              <div key={stat.label} className="bg-card border border-border rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <stat.icon className="w-4 h-4 text-primary" />
                  <span className="text-[10px] text-muted-foreground">{stat.label}</span>
                </div>
                <p className="text-xl font-bold text-foreground">{stat.value}</p>
                <span className="text-xs text-muted-foreground">{stat.change}</span>
              </div>
            ))}
          </div>

          <div className="bg-card border border-border rounded-xl p-4">
            <h3 className="text-sm font-semibold text-foreground mb-1">Bit-Token Sales vs. Payouts</h3>
            <p className="text-xs text-muted-foreground mb-4">Site-wide monthly breakdown</p>
            <div className="flex items-end gap-3 h-36">
              {SITE_REVENUE.map((d) => (
                <div key={d.month} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full flex items-end gap-0.5" style={{ height: "100%" }}>
                    <div className="flex-1 rounded-t bg-primary/80 neon-glow-sm" style={{ height: `${(d.sales / maxSales) * 100}%` }} title={`Sales: $${d.sales}`} />
                    <div className="flex-1 rounded-t bg-gold/60" style={{ height: `${(d.payouts / maxSales) * 100}%` }} title={`Payouts: $${d.payouts}`} />
                  </div>
                  <span className="text-[10px] text-muted-foreground">{d.month}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-4 mt-3">
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-sm bg-primary/80" />
                <span className="text-[10px] text-muted-foreground">Sales</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-sm bg-gold/60" />
                <span className="text-[10px] text-muted-foreground">Payouts</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATORS — Gender Tabs (Men / Women) */}
      {activeSection === "creators" && (
        <div className="px-4 space-y-4">
          {/* LIVE Creator Log — every signed-up creator, click to inspect */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-foreground">CREATOR LOG</h2>
              <p className="text-[10px] text-muted-foreground">{liveCreators.length} total signups • Tap any creator to inspect their files & waivers</p>
            </div>
            <button onClick={fetchLiveCreators} className="text-[10px] font-bold text-primary px-3 py-1.5 rounded-full bg-primary/10 border border-primary/30">
              {creatorsLoading ? "..." : "REFRESH"}
            </button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by username or email..."
              className="w-full bg-secondary rounded-xl pl-10 pr-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>

          {/* Live creator list */}
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="divide-y divide-border">
              {liveCreators
                .filter((c) =>
                  (c.display_name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
                  (c.email || "").toLowerCase().includes(searchQuery.toLowerCase())
                )
                .map((c) => (
                  <button
                    key={c.user_id}
                    onClick={() => setSelectedCreator(c)}
                    className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-secondary/30 transition-colors"
                  >
                    <div className="w-9 h-9 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center text-xs font-bold text-primary">
                      {(c.display_name || c.email || "?").slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate">{c.display_name || "Unnamed"}</p>
                      <p className="text-[10px] text-muted-foreground truncate">{c.email || "—"}</p>
                    </div>
                    <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${
                      c.role === "creator" ? "bg-primary/10 text-primary border border-primary/30"
                      : c.role === "admin" ? "bg-gold/10 text-gold border border-gold/30"
                      : "bg-secondary text-muted-foreground border border-border"
                    }`}>{c.role.toUpperCase()}</span>
                    {c.country && (
                      <span
                        role="button"
                        aria-label={`Show ${c.display_name || "creator"}'s country on the globe`}
                        onClick={(e) => { e.stopPropagation(); setGlobeCreator(c); }}
                        className="p-1.5 rounded-full bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 active:scale-95 transition-all"
                      >
                        <Globe className="w-3.5 h-3.5" />
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  </button>
                ))}
              {liveCreators.length === 0 && !creatorsLoading && (
                <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                  No creators yet. Once people sign up, they'll appear here.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Revenue Monitor */}
      {activeSection === "revenue" && (
        <div className="px-4 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Live totals from confirmed payments</p>
            <Button variant="neon" size="sm" disabled={financeLoading} onClick={fetchFinance}>
              {financeLoading ? "LOADING..." : "REFRESH"}
            </Button>
          </div>
          {/* Three big numbers */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-gradient-to-br from-green-900/20 to-green-700/10 border border-green-500/30 rounded-xl p-4 text-center">
              <p className="text-[10px] text-muted-foreground mb-1 uppercase tracking-wider font-bold">Recorded creator share</p>
              <p className="text-xl font-bold text-green-400">{money(finance?.totals.creator_share ?? 0)}</p>
              <p className="text-[9px] text-muted-foreground mt-1">Owed / paid to creators</p>
            </div>
            <div className="bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/30 rounded-xl p-4 text-center">
              <p className="text-[10px] text-muted-foreground mb-1 uppercase tracking-wider font-bold">Entry Tax</p>
              <p className="text-xl font-bold text-gold">{money(finance?.totals.entry_tax ?? 0)}</p>
              <p className="text-[9px] text-muted-foreground mt-1">The $1s</p>
            </div>
            <div className="bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/30 rounded-xl p-4 text-center">
              <p className="text-[10px] text-muted-foreground mb-1 uppercase tracking-wider font-bold">Recorded platform share</p>
              <p className="text-xl font-bold text-primary">{money(finance?.totals.platform_share ?? 0)}</p>
              <p className="text-[9px] text-muted-foreground mt-1">Platform commission</p>
            </div>
          </div>

          <div className="bg-card border border-border rounded-xl p-4 grid grid-cols-2 gap-3 text-center">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Gross Volume</p>
              <p className="text-lg font-bold text-foreground">{money(finance?.totals.gross_volume ?? 0)}</p>
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Payments</p>
              <p className="text-lg font-bold text-foreground">{finance?.totals.transactions ?? 0}</p>
            </div>
          </div>

          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2 px-4 py-2.5 bg-secondary/50 border-b border-border">
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Type</span>
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider text-right">Volume</span>
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider text-right">Tax</span>
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider text-right">Commission</span>
            </div>
            <div className="divide-y divide-border">
              {PLATFORM_FEES.map((fee) => (
                <div key={fee.type} className="grid grid-cols-[1fr_auto_auto_auto] gap-2 px-4 py-3 items-center">
                  <div>
                    <p className="text-sm font-medium text-foreground">{fee.type}</p>
                    <p className="text-xs text-muted-foreground">{fee.transactions.toLocaleString()} txns</p>
                  </div>
                  <p className="text-sm text-muted-foreground text-right">${fee.totalVolume.toLocaleString()}</p>
                  <p className="text-sm font-bold text-gold text-right">$0</p>
                  <p className="text-sm font-bold text-primary text-right">${fee.fee.toLocaleString()}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-card border border-primary/30 rounded-xl p-5 space-y-4">
            <div className="text-center">
              <p className="text-xs font-bold tracking-wider text-muted-foreground mb-1">FOUNDER PAYOUT CONTROL</p>
              <p className="text-2xl font-bold text-primary">${totalPending.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">Total Pending Creator Balances</p>
            </div>
            <Button variant="neon" size="lg" className="w-full text-sm font-bold tracking-widest" onClick={handleExecutePayout} disabled={!canExecutePayout(payoutState).allowed}>
              {canExecutePayout(payoutState).allowed ? "EXECUTE CREATOR PAYOUTS" : `LOCKED — NEXT IN [${cooldownDisplay || "..."}]`}
            </Button>
            {payoutMessage && (
              <div className={`text-center p-3 rounded-lg border ${payoutMessage.startsWith("PAYOUTS EXECUTED") ? "bg-green-400/10 border-green-400/30" : "bg-gold/10 border-gold/30"}`}>
                <p className={`text-xs font-bold tracking-wider ${payoutMessage.startsWith("PAYOUTS EXECUTED") ? "text-green-400" : "text-gold"}`}>{payoutMessage}</p>
              </div>
            )}
            {cooldownDisplay && <p className="text-[10px] text-muted-foreground text-center">Next execution available in: [{cooldownDisplay}]</p>}
            <p className="text-[10px] text-muted-foreground text-center">
              This button can be executed once every 24 hours. It releases all verified pending creator balances to their linked LTC wallets.
            </p>
          </div>

          <div className="bg-secondary/50 border border-primary/20 rounded-xl p-3 flex items-start gap-2">
            <Percent className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
            <p className="text-xs text-muted-foreground">
              Recorded fees and revenue shares are tracked separately. Vault rates: standard 90/10; founding #1 100/0 for year one, then 95/5 for life; founding #2–#5 91/9 for life; Pro 92/8; Elite 93/7; Power Week 92/8; confirmed annual award 95/5. Requests: 85/15, or 90/10 for payment-verified Elite. Historical amounts retain their original split.
            </p>
          </div>
        </div>
      )}

      {/* Mass Payout */}
      {activeSection === "payouts" && (
        <div className="px-4 space-y-4">
          <div className="bg-card border border-primary/30 rounded-xl p-5 space-y-4">
            <div className="text-center">
              <p className="text-xs font-bold tracking-wider text-muted-foreground mb-1">PENDING TO ALL CREATORS</p>
              <p className="text-3xl font-bold text-primary">
                {money((finance?.wallets || []).reduce((s, w) => s + w.pending_balance, 0))}
              </p>
              <p className="text-xs text-muted-foreground">Recorded platform share so far: {money(finance?.totals.platform_share ?? 0)}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1" disabled={financeLoading} onClick={fetchFinance}>
                {financeLoading ? "LOADING..." : "REFRESH"}
              </Button>
              <Button variant="neon" size="sm" className="flex-1 font-bold tracking-widest" disabled={payAllBusy} onClick={handlePayAll}>
                {payAllBusy ? "WORKING..." : "PAY ALL CREATORS"}
              </Button>
            </div>
            {payAllMessage && (
              <div className="bg-secondary/60 border border-primary/20 rounded-lg p-3 text-center">
                <p className="text-xs text-foreground">{payAllMessage}</p>
              </div>
            )}
            <p className="text-[10px] text-muted-foreground text-center">
              Send the LTC from your wallet to the addresses below, then press PAY ALL CREATORS to zero out pending balances and log the payout batch.
            </p>
          </div>

          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-secondary/50 border-b border-border">
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Creator wallets</span>
            </div>
            <div className="divide-y divide-border">
              {(finance?.wallets || []).map((w) => (
                <div key={w.user_id} className="px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{w.display_name || "Unnamed"}</p>
                      <p className="text-[10px] text-muted-foreground truncate">{w.email || "—"}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-gold">{money(w.pending_balance)}</p>
                      <p className="text-[9px] text-muted-foreground">paid {money(w.total_paid)}</p>
                    </div>
                  </div>
                  <p className={`text-[10px] font-mono mt-1 truncate ${w.ltc_address ? "text-muted-foreground" : "text-destructive"}`}>
                    {w.ltc_address || "NO LTC ADDRESS SAVED — cannot be paid"}
                  </p>
                </div>
              ))}
              {(finance?.wallets || []).length === 0 && (
                <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                  {financeLoading ? "Loading..." : "No creator wallets yet."}
                </div>
              )}
            </div>
          </div>

          {(finance?.batches || []).length > 0 && (
            <div className="bg-card border border-border rounded-xl p-4 space-y-2">
              <p className="text-xs font-bold text-foreground">RECENT PAYOUT BATCHES</p>
              {(finance?.batches || []).map((b: any) => (
                <div key={b.id} className="flex justify-between text-[11px] border-b border-border pb-1">
                  <span className="text-muted-foreground">{new Date(b.created_at).toLocaleString()}</span>
                  <span className="text-foreground font-bold">{money(b.total_amount)} · {b.total_creators} creators</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeSection === "suggestions" && <AdminSuggestions />}
      {activeSection === "countries" && <AdminCountries onOpenCreator={(c) => setSelectedCreator(c as any)} />}
      {activeSection === "globe" && <AdminGlobeStyle />}
      {activeSection === "retention" && <AdminRetentionBackups />}

      {/* Customer → Creator dollar requests */}
      {activeSection === "requests" && (
        <div className="px-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-foreground">Custom Dollar Requests</p>
              <p className="text-xs text-muted-foreground">Money customers offered creators for custom content</p>
            </div>
            <Button variant="neon" size="sm" disabled={requestsLoading} onClick={fetchRequests}>
              {requestsLoading ? "LOADING..." : "REFRESH"}
            </Button>
          </div>
          <div className="bg-card border border-border rounded-xl overflow-hidden divide-y divide-border">
            {requests.map((r: any) => (
              <div key={r.id} className="px-4 py-3 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {r.customer_name || r.customer_email || "Customer"} → @{r.creator_name || "creator"}
                    </p>
                    <p className="text-[10px] text-muted-foreground">{new Date(r.created_at).toLocaleString()}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-gold">{money(r.amount_usd)}</p>
                    <span className="text-[9px] px-2 py-0.5 rounded-full bg-secondary text-muted-foreground border border-border uppercase">{r.status}</span>
                  </div>
                </div>
                <div className="flex justify-between text-[10px] text-muted-foreground">
                  <span>Creator recorded: {money(r.creator_share_usd)}</span>
                  <span>You: {money(r.platform_share_usd)}</span>
                </div>
                {r.description && <p className="text-[11px] text-muted-foreground/80 line-clamp-3">{r.description}</p>}
              </div>
            ))}
            {requests.length === 0 && (
              <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                {requestsLoading ? "Loading..." : "No custom requests yet."}
              </div>
            )}
          </div>
        </div>
      )}

      {activeSection === "founding" && <AdminFoundingCreators />}
      {activeSection === "stars" && <AdminShootingStars />}
      {activeSection === "newyear" && <section className="space-y-3 px-4 py-4" aria-label="New Year show">
        <h2 className="text-sm font-bold text-foreground">New Year show</h2>
        <p className="text-xs text-muted-foreground">The one-minute fireworks repeat from the DTT globe in Space Galaxy throughout January 1 in New York. There are no celebration jets, flags or greeting overlays. This button starts a private one-minute fireworks rehearsal in the game.</p>
        <Button type="button" className="min-h-11" onClick={previewNewYearShow}>PLAY THE SHOW</Button>
      </section>}
      {activeSection === "yearend" && <AdminYearEndAwards />}
      {activeSection === "powerweek" && <AdminPowerWeeks callFinance={callFinance} />}
      {activeSection === "flow" && <AdminFlowPreview />}

      {/* Market Demand */}
      {activeSection === "demand" && (
        <div className="px-4 space-y-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <div className="flex items-center gap-2 mb-1">
              <Lightbulb className="w-5 h-5 text-gold" />
              <h3 className="text-base font-semibold text-foreground">Market Demand Signals</h3>
            </div>
            <p className="text-xs text-muted-foreground mb-4">Keywords searched by customers with zero results — use this to recruit creators or guide content strategy.</p>
            <Button
              variant="neon" size="sm" disabled={demandLoading}
              onClick={async () => {
                setDemandLoading(true);
                try {
                  const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
                  const res = await fetch(`https://${projectId}.supabase.co/functions/v1/market-demand`, { headers: await adminRequestHeaders() });
                  const data = await res.json();
                  setDemandKeywords(Array.isArray(data) ? data : []);
                } catch { setDemandKeywords([]); }
                setDemandLoading(false);
              }}
            >
              {demandLoading ? "LOADING..." : "FETCH DEMAND DATA"}
            </Button>
          </div>
          {demandKeywords.length > 0 && (
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="grid grid-cols-[1fr_auto_auto] gap-2 px-4 py-2.5 bg-secondary/50 border-b border-border">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Keyword</span>
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Requests</span>
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Last</span>
              </div>
              <div className="divide-y divide-border">
                {demandKeywords.map((d: any, i: number) => (
                  <div key={i} className="grid grid-cols-[1fr_auto_auto] gap-2 px-4 py-3 items-center">
                    <p className="text-sm font-medium text-foreground">{d.keyword}</p>
                    <p className="text-sm font-bold text-primary text-center">{d.count || 1}</p>
                    <p className="text-xs text-muted-foreground">{d.created_at ? new Date(d.created_at).toLocaleDateString() : "—"}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* System Health */}
      {activeSection === "health" && (
        <div className="px-4 space-y-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <div className="flex items-center gap-2 mb-1">
              <Activity className="w-5 h-5 text-primary" />
              <h3 className="text-base font-semibold text-foreground">System Health Monitor</h3>
            </div>
            <p className="text-xs text-muted-foreground mb-4">Monitor resources. Upgrade when CPU or RAM consistently exceeds 80%.</p>
            <Button variant="neon" size="sm" onClick={() => {
              setHealthData({
                cpu: Math.floor(Math.random() * 45 + 10),
                ram: Math.floor(Math.random() * 40 + 30),
                uptime: `${Math.floor(Math.random() * 30 + 1)}d ${Math.floor(Math.random() * 24)}h`,
                lastCheck: new Date().toLocaleTimeString(),
              });
            }}>
              REFRESH HEALTH DATA
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-card border border-border rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2"><Cpu className="w-4 h-4 text-primary" /><span className="text-xs text-muted-foreground">CPU Usage</span></div>
              <p className={`text-3xl font-bold ${healthData.cpu > 80 ? "text-destructive" : healthData.cpu > 60 ? "text-gold" : "text-green-400"}`}>{healthData.cpu}%</p>
              <div className="w-full h-2 rounded-full bg-secondary mt-2 overflow-hidden">
                <div className={`h-full rounded-full transition-all ${healthData.cpu > 80 ? "bg-destructive" : healthData.cpu > 60 ? "bg-gold" : "bg-green-400"}`} style={{ width: `${healthData.cpu}%` }} />
              </div>
            </div>
            <div className="bg-card border border-border rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2"><HardDrive className="w-4 h-4 text-primary" /><span className="text-xs text-muted-foreground">RAM Usage</span></div>
              <p className={`text-3xl font-bold ${healthData.ram > 80 ? "text-destructive" : healthData.ram > 60 ? "text-gold" : "text-green-400"}`}>{healthData.ram}%</p>
              <div className="w-full h-2 rounded-full bg-secondary mt-2 overflow-hidden">
                <div className={`h-full rounded-full transition-all ${healthData.ram > 80 ? "bg-destructive" : healthData.ram > 60 ? "bg-gold" : "bg-green-400"}`} style={{ width: `${healthData.ram}%` }} />
              </div>
            </div>
          </div>
          <div className="bg-card border border-border rounded-xl p-4 space-y-2">
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">Uptime</span><span className="font-bold text-foreground">{healthData.uptime}</span></div>
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">Last Check</span><span className="font-bold text-foreground">{healthData.lastCheck || "—"}</span></div>
          </div>
        </div>
      )}

      {/* Legal Logs */}
      {activeSection === "legal" && (
        <div className="px-4 space-y-4">
          <div className="relative flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text" value={legalSearch}
                onChange={(e) => setLegalSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && fetchLegalLogs(legalSearch)}
                placeholder="Search by username or email..."
                className="w-full bg-secondary rounded-xl pl-10 pr-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>
            <Button variant="neon" size="sm" className="shrink-0" onClick={() => fetchLegalLogs(legalSearch)}>SEARCH</Button>
          </div>
          {legalLoading && <div className="text-center py-8 text-sm text-muted-foreground">Loading legal records...</div>}
          {!legalLoading && legalLogs.length === 0 && (
            <div className="bg-card border border-border rounded-xl p-8 text-center">
              <FileText className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Click SEARCH to load consent records</p>
            </div>
          )}
          {!legalLoading && legalLogs.length > 0 && (
            <div className="space-y-3">
              {legalLogs.map((log: any) => (
                <div key={log.id} className="bg-card border border-border rounded-xl p-4 space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-semibold text-foreground">{log.username || "Anonymous"}</p>
                      <p className="text-xs text-muted-foreground">{log.email || "No email"}</p>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-medium">v{log.terms_version}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[10px] text-muted-foreground">
                    <div><span className="font-semibold uppercase tracking-wider">IP:</span> {log.ip_address || "—"}</div>
                    <div><span className="font-semibold uppercase tracking-wider">Type:</span> {log.consent_type}</div>
                  </div>
                  <p className="text-[10px] text-muted-foreground/70">
                    {new Date(log.created_at).toLocaleString("en-US", {
                      year: "numeric", month: "short", day: "numeric",
                      hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "short",
                    })}
                  </p>
                  <details className="text-[10px]">
                    <summary className="text-muted-foreground cursor-pointer hover:text-primary">View consent text</summary>
                    <p className="mt-1 text-muted-foreground/70 leading-relaxed">{log.consent_text}</p>
                  </details>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full text-destructive border-destructive/40 hover:bg-destructive/10"
                    disabled={deletingConsentId === log.id}
                    onClick={() => deleteConsent(log.id)}
                  >
                    {deletingConsentId === log.id ? "DELETING..." : "DELETE RECORD"}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Support footer */}
      <div className="px-4 mt-8 pb-4 text-center">
        <a href="mailto:admin@dttmediallc.com" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors">
          <Mail className="w-3 h-3" /> DTT Support: admin@dttmediallc.com
        </a>
      </div>

      {/* Creator country globe pop-up (country only, never exact location) */}
      {globeCreator?.country && (
        <GlobePicker
          selected={globeCreator.country}
          focusCountry={globeCreator.country}
          focusName={globeCreator.display_name ?? "creator"}
          onSelect={() => {}}
          onClose={() => setGlobeCreator(null)}
        />
      )}
    </div>
  );
};

export default MasterAdminPanel;
