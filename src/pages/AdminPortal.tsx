import { selectedPrivateMediaUrl } from "@/lib/selectedPrivateMedia";
import AdminCountries from "@/components/AdminCountries";
import AdminCommandHub from "@/components/AdminCommandHub";
import "./admin-command.css";
import AdminCustomerWaitlist from "@/components/AdminCustomerWaitlist";
import AdminVipLaunchList from '@/components/AdminVipLaunchList';
import LockScreenWallpaper from "@/components/LockScreenWallpaper";
import AdminFoundingCreators from "@/components/AdminFoundingCreators";
import AdminYearEndAwards from "@/components/AdminYearEndAwards";
import AdminFinanceBreakdown, { type FinanceCategory } from "@/components/AdminFinanceBreakdown";
import { useEffect, useState } from "react";
import { ADMIN_TABS, adminTabFrom, type AdminTab } from "@/lib/adminTabs";
import TopCreatorsBoard from "@/components/TopCreatorsBoard";
import AdminSpaceReports from "@/components/AdminSpaceReports";
import AdminSpaceGamers from "@/components/AdminSpaceGamers";
import { Helmet } from "react-helmet-async";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Users, DollarSign, Wallet, RefreshCw, Copy, Trash2, Check, LogOut, FileVideo, ShieldCheck, Search, Home, Activity, Eye } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import AdminVerifications from "@/components/AdminVerifications";
import AdminCreatorDetail from "@/components/AdminCreatorDetail";

import { getAdminPasscode, startAdminDashboardPreview, ensureAdminDashboardAccess } from "@/lib/adminSession";

const ADMIN_ENTRY_PATH = "/admin-access";

interface WalletRow {
  user_id: string;
  ltc_address: string | null;
  pending_balance: number;
  display_name: string | null;
  email: string | null;
}

interface MediaItem {
  bucket: "vault" | "teasers";
  name: string;
  size: number;
  created_at: string;
  publicUrl?: string;
}

interface LegalConsent {
  id: string;
  email: string | null;
  username: string | null;
  user_id: string | null;
  ip_address: string | null;
  user_agent: string | null;
  consent_type: string;
  consent_text: string;
  terms_version: string;
  created_at: string;
}

interface ActivityRow {
  id: string;
  user_id: string;
  user_role: string;
  action_type: string;
  action_detail: string | null;
  metadata: any;
  activity_date: string;
  created_at: string;
  email?: string | null;
  display_name?: string | null;
}

interface Stats {
  totalCreators: number;
  totalRevenue: number;
  wallets: WalletRow[];
  media: MediaItem[];
}

const AdminPortal = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = adminTabFrom(searchParams.get("tab"));
  const setTab = (id: AdminTab) => { setSearchParams((prev) => { const next = new URLSearchParams(prev); next.set("tab", id); return next; }, { replace: true }); window.scrollTo({ top: 0 }); };
  const [countrySection, setCountrySection] = useState<"countries" | "founding" | "yearend" | "waitlist" | null>(null);
  const [authed, setAuthed] = useState(false);
  const [accessReady, setAccessReady] = useState(false);
  const [accessError, setAccessError] = useState(false);
  const [accessAttempt, setAccessAttempt] = useState(0);
  const [waitlistAudience, setWaitlistAudience] = useState<'customers' | 'creators'>('customers');
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [consents, setConsents] = useState<LegalConsent[]>([]);
  const [consentsLoading, setConsentsLoading] = useState(false);
  const [consentSearch, setConsentSearch] = useState("");
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityRoleFilter, setActivityRoleFilter] = useState<"all" | "creator" | "customer">("all");
  const [activityDateFilter, setActivityDateFilter] = useState<string>(""); // YYYY-MM-DD
  const [finance, setFinance] = useState<any | null>(null);
  const [financeCategory, setFinanceCategory] = useState<FinanceCategory | null>(null);
  const [financeLoading, setFinanceLoading] = useState(false);
  const [requests, setRequests] = useState<any[]>([]);
  const [payingAll, setPayingAll] = useState(false);
  const [selectedCreator, setSelectedCreator] = useState<{ user_id: string; display_name: string | null; email: string | null } | null>(null);

  const callFinance = async (action: string, extra: Record<string, unknown> = {}) => {
    const { data, error } = await supabase.functions.invoke("admin-finance", {
      body: { action, ...extra },
      headers: { "x-admin-passcode": getAdminPasscode() },
    });
    if (error) throw error;
    if ((data as any)?.error) throw new Error((data as any).error);
    return data as any;
  };

  const loadFinance = async () => {
    setFinanceLoading(true);
    try {
      const [ov, rq] = await Promise.all([callFinance("overview"), callFinance("list_requests")]);
      setFinance(ov);
      setRequests(rq?.requests ?? []);
    } catch (err) {
      toast({ title: "Failed to load finances", description: String(err), variant: "destructive" });
    } finally {
      setFinanceLoading(false);
    }
  };

  const payAllCreators = async () => {
    if (!confirm("Record a payout batch for every creator with a balance and an LTC address? Their balances will be cleared.")) return;
    setPayingAll(true);
    try {
      const res = await callFinance("pay_all");
      if (res?.ok) {
        toast({ title: "Payout batch recorded", description: `$${Number(res.total).toFixed(2)} across ${res.details.length} creator(s). Send the LTC from your wallet using the list below.` });
      } else {
        toast({ title: "Nothing to pay", description: res?.message ?? "No payable creators." });
      }
      await Promise.all([loadFinance(), loadStats()]);
    } catch (err) {
      toast({ title: "Payout failed", description: String(err), variant: "destructive" });
    } finally {
      setPayingAll(false);
    }
  };

  const deleteConsent = async (id: string) => {
    if (!confirm("Delete this consent record? This cannot be undone and removes legal proof.")) return;
    try {
      await callFinance("delete_consent", { id });
      setConsents((prev) => prev.filter((c) => c.id !== id));
      toast({ title: "Consent record deleted" });
    } catch (err) {
      toast({ title: "Delete failed", description: String(err), variant: "destructive" });
    }
  };

  const clearAllConsents = async () => {
    if (!confirm("Delete EVERY consent record and start fresh? This cannot be undone and removes legal proof.")) return;
    try {
      const res = await callFinance("clear_consents");
      setConsents([]);
      toast({ title: "Consent log cleared", description: `${res?.deleted ?? 0} record(s) removed.` });
    } catch (err) {
      toast({ title: "Clear failed", description: String(err), variant: "destructive" });
    }
  };



  useEffect(() => {
    let active = true;
    setAccessReady(false); setAccessError(false);
    void ensureAdminDashboardAccess().then(ok => {
      if (active && !ok) { navigate(ADMIN_ENTRY_PATH, { replace: true }); return; }
      if (active) { setAuthed(ok); setAccessError(!ok); setAccessReady(true); }
    }).catch(() => { if (active) { setAccessError(true); setAccessReady(true); } });
    return () => { active = false; };
  }, [navigate, accessAttempt]);

  const loadStats = async () => {
    setLoading(true);
    try {
      const [summary, vaultList, teaserList] = await Promise.all([
        callFinance("dashboard_stats"),
        supabase.storage.from("vault").list("", { limit: 100, sortBy: { column: "created_at", order: "desc" } }),
        callFinance("teaser_files").then(res => ({ data: (res?.files ?? []) as { name: string; created_at: string; size: number }[] })),
      ]);
      const totalCreators: number = summary?.totalCreators ?? 0;
      const totalRevenue: number = Number(summary?.totalRevenue) || 0;
      const walletRows: { user_id: string; ltc_address: string | null; pending_balance: number }[] = summary?.wallets ?? [];
      const profileMap: Record<string, { display_name: string | null; email: string | null }> = summary?.profiles ?? {};

      const teaserNames = (teaserList.data ?? []).filter((f) => f.name && !f.name.startsWith(".")).map((f) => f.name);
      const teaserUrl: Record<string, string> = {};
      await Promise.all(teaserNames.map(async path => {
        const url = await selectedPrivateMediaUrl("teasers", path);
        if (url) teaserUrl[path] = url;
      }));
      const media: MediaItem[] = [
        ...(vaultList.data ?? []).filter((f) => f.name && !f.name.startsWith(".")).map((f) => ({
          bucket: "vault" as const,
          name: f.name,
          size: (f.metadata as { size?: number })?.size ?? 0,
          created_at: f.created_at ?? "",
        })),
        ...(teaserList.data ?? []).filter((f) => f.name && !f.name.startsWith(".")).map((f) => {
          return {
            bucket: "teasers" as const,
            name: f.name,
            size: f.size ?? 0,
            created_at: f.created_at ?? "",
            publicUrl: teaserUrl[f.name],
          };
        }),
      ].sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));

      setStats({
        totalCreators: totalCreators ?? 0,
        totalRevenue,
        wallets: (walletRows ?? []).map((w) => ({
          user_id: w.user_id,
          ltc_address: w.ltc_address,
          pending_balance: Number(w.pending_balance) || 0,
          display_name: profileMap[w.user_id]?.display_name ?? null,
          email: profileMap[w.user_id]?.email ?? null,
        })),
        media,
      });
    } catch (err) {
      toast({ title: "Failed to load overview", description: err instanceof Error ? err.message : "Please retry.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authed) return;
    loadStats();
    loadConsents("");
    loadActivity();
    loadFinance();
    const channel = supabase
      .channel("admin-portal-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, loadStats)
      .on("postgres_changes", { event: "*", schema: "public", table: "creator_wallets" }, loadStats)
      .on("postgres_changes", { event: "*", schema: "public", table: "transactions" }, loadStats)
      .on("postgres_changes", { event: "*", schema: "public", table: "legal_consents" }, () => loadConsents(consentSearch))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "activity_logs" }, () => loadActivity())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed]);

  const loadActivity = async () => {
    setActivityLoading(true);
    try {
      // Activity is private: read it through the passcode-checked admin function.
      const data = await callFinance("activity", { role: activityRoleFilter, date: activityDateFilter });
      setActivity((data?.rows ?? []) as any);
    } catch (err) {
      toast({ title: "Failed to load activity", description: err instanceof Error ? err.message : "Please try again.", variant: "destructive" });
    } finally {
      setActivityLoading(false);
    }
  };

  // Reload when filters change
  useEffect(() => {
    if (authed) loadActivity();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activityRoleFilter, activityDateFilter, authed]);

  const exportActivityCsv = () => {
    const csvCell = (value: unknown) => {
      let text = String(value ?? "");
      // Spreadsheet applications execute cells beginning with these characters.
      // Prefixing an apostrophe preserves the visible value while forcing text.
      if (/^[\t\r\n ]*[=+\-@]/.test(text)) text = `'${text}`;
      return `"${text.replace(/"/g, '""')}"`;
    };
    const header = ["date", "time", "role", "user", "email", "action", "detail"];
    const rows = activity.map((r) => {
      const dt = new Date(r.created_at);
      return [
        r.activity_date,
        dt.toLocaleTimeString(),
        r.user_role,
        r.display_name ?? "",
        r.email ?? "",
        r.action_type,
        r.action_detail ?? "",
      ];
    });
    const csv = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dtt-activity-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const loadConsents = async (search: string) => {
    setConsentsLoading(true);
    try {
      const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
      const url = `https://${projectId}.supabase.co/functions/v1/legal-logs`;
      // Send the administrator account token when one exists so access does not
      // depend on a saved passcode alone.
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session?.access_token ?? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          "x-admin-passcode": getAdminPasscode(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ search }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setConsents(Array.isArray(data) ? data : []);
    } catch (err) {
      toast({ title: "Failed to load consents", description: String(err), variant: "destructive" });
    } finally {
      setConsentsLoading(false);
    }
  };

  const copyToClipboard = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      toast({ title: "Copy failed", description: "Please copy manually.", variant: "destructive" });
    }
  };

  const deleteMedia = async (bucket: "vault" | "teasers", name: string) => {
    if (!confirm(`Delete ${name} from ${bucket}? This cannot be undone.`)) return;
    const { error } = await supabase.storage.from(bucket).remove([name]);
    if (error) {
      toast({ title: "Delete failed", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Deleted", description: `${name} removed from ${bucket}.` });
      loadStats();
    }
  };

  const logout = () => {
    try {
      sessionStorage.removeItem("dtt_secret_admin_ok");
      sessionStorage.removeItem("dtt_admin_passcode");
      localStorage.removeItem("dtt_admin_override");
    } catch {}
    navigate(ADMIN_ENTRY_PATH, { replace: true });
  };

  if (!accessReady) return <main className="min-h-screen grid place-items-center bg-background text-foreground"><p role="status">Opening your administrator dashboard…</p></main>;
  if (accessError || !authed) return <main className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background px-6 text-foreground"><p role="alert">Your administrator session could not be restored. Please retry.</p><Button onClick={() => setAccessAttempt(n => n + 1)}>RETRY ADMIN ACCESS</Button><Button variant="outline" onClick={() => navigate(ADMIN_ENTRY_PATH)}>RETURN TO ADMIN ACCESS</Button></main>;

  if (selectedCreator) {
    return <AdminCreatorDetail creator={selectedCreator} onBack={() => { setSelectedCreator(null); loadFinance(); }} />;
  }

  return (
    <>
      <AdminFinanceBreakdown category={financeCategory} onClose={() => setFinanceCategory(null)} earnings={finance?.platform_earnings ?? {}} />
      <Helmet>
        <title>Admin Portal</title>
        <meta name="robots" content="noindex, nofollow, noarchive, nosnippet" />
        <meta name="googlebot" content="noindex, nofollow" />
      </Helmet>

      <div className="admin-command-page min-h-screen text-foreground">
        <div className="admin-command-shell">
          <header className="admin-command-header">
            <div><p className="admin-eyebrow">DTT™ · OWNER WORKSPACE</p><h1>ADMIN <span>COMMAND CENTER</span></h1></div>
            <div className="admin-command-tools">
              <Button
                size="sm"
                variant="outline"
                title="Preview the creator dashboard"
                onClick={() => {
                  startAdminDashboardPreview("creator");
                  navigate("/");
                }}
              >
                CREATOR VIEW
              </Button>
              <Button
                size="sm"
                variant="outline"
                title="Preview the customer experience"
                onClick={() => {
                  startAdminDashboardPreview("customer");
                  navigate("/");
                }}
              >
                CUSTOMER VIEW
              </Button>
              <Button size="sm" variant="outline" onClick={() => navigate("/")}>
                HOME
              </Button>
              <Button size="sm" variant="outline" onClick={loadStats} disabled={loading}>
                {loading ? "REFRESHING…" : "REFRESH OVERVIEW"}
              </Button>
              <Button size="sm" variant="outline" onClick={logout}>
                SIGN OUT
              </Button>
            </div>
          </header>

          <AdminCommandHub tab={tab} onSelect={setTab} creators={stats?.totalCreators ?? null} revenue={stats?.totalRevenue ?? null} requests={finance ? requests.length : null} activity={activity} onCountries={() => { setTab("overview"); setCountrySection("countries"); }} onWaitlist={() => { setTab("overview"); setCountrySection("waitlist"); }} />
          <div className="admin-workspace-heading"><div><p className="admin-eyebrow">YOUR ACTIVE WORKSPACE</p><h2>{ADMIN_TABS[tab]}</h2></div><p className="admin-eyebrow">EXISTING TOOLS · PROTECTED ACCESS</p></div>

          <nav role="tablist" aria-label="Admin sections" className="admin-workspace-tabs">
            {(Object.keys(ADMIN_TABS) as AdminTab[]).map((id) => (
              <Button key={id} role="tab" aria-selected={tab === id} variant={tab === id ? "default" : "outline"} className="h-auto min-h-11 whitespace-normal px-2 text-xs font-bold" onClick={() => setTab(id)}>{ADMIN_TABS[id]}</Button>
            ))}
          </nav>
          <div className="admin-workspace-panels">
          <div role="tabpanel" aria-label={ADMIN_TABS.overview} className={tab === "overview" ? "space-y-4" : "hidden"}>
          <nav aria-label="Country administration" className="flex flex-wrap gap-2">
            <Button variant={countrySection === null ? "default" : "outline"} onClick={() => setCountrySection(null)}>OVERVIEW</Button>
            <Button variant={countrySection === "countries" ? "default" : "outline"} onClick={() => setCountrySection("countries")}>COUNTRIES</Button>
            <Button variant={countrySection === "waitlist" ? "default" : "outline"} onClick={() => setCountrySection("waitlist")}>WAITLIST</Button>
            <Button variant={countrySection === "founding" ? "gold" : "outline"} onClick={() => setCountrySection("founding")}>FOUNDING 5</Button>
            <Button variant={countrySection === "yearend" ? "gold" : "outline"} onClick={() => setCountrySection("yearend")}>YEAR-END AWARDS</Button>
          </nav>
          <LockScreenWallpaper />
          {countrySection === "countries" && <section className="py-4 border-y border-border"><AdminCountries onOpenCreator={setSelectedCreator} /></section>}
          {countrySection === "waitlist" && <div className="border-y border-border py-4 space-y-5"><nav aria-label="Waiting lists" className="flex flex-wrap gap-2"><Button variant={waitlistAudience === 'customers' ? 'default' : 'outline'} onClick={() => setWaitlistAudience('customers')}>CUSTOMERS BY COUNTRY</Button><Button variant={waitlistAudience === 'creators' ? 'gold' : 'outline'} onClick={() => setWaitlistAudience('creators')}>CREATOR VIP WAITING LIST</Button></nav>{waitlistAudience === 'customers' ? <AdminCustomerWaitlist /> : <AdminVipLaunchList />}</div>}
          {countrySection === "founding" && <section className="py-4 border-y border-border"><AdminFoundingCreators /></section>}
          {countrySection === "yearend" && <section className="py-4 border-y border-border"><AdminYearEndAwards /></section>}
          {/* Platform Overview */}
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" className="h-auto min-h-28 p-4 flex-col items-start text-left whitespace-normal bg-card" onClick={() => { setCountrySection("countries"); document.querySelector('nav[aria-label="Country administration"]')?.scrollIntoView({ block: "start" }); }} aria-label={`View all ${stats?.totalCreators ?? ""} creators by country`}>
              <div className="flex items-center gap-2 text-muted-foreground text-xs uppercase tracking-wider">
                <Users className="w-4 h-4 shrink-0" /> Creator Accounts
              </div>
              <div className="text-3xl font-bold mt-2">{stats?.totalCreators ?? "—"}</div>
            </Button>
            <Card className="p-4">
              <div className="flex items-center gap-2 text-muted-foreground text-xs uppercase tracking-wider">
                <DollarSign className="w-4 h-4" /> Total Revenue
              </div>
              <div className="text-3xl font-bold mt-2 text-primary">
                ${stats ? stats.totalRevenue.toFixed(2) : "—"}
              </div>
            </Card>
          </div>

          </div>
          <div role="tabpanel" aria-label={ADMIN_TABS.queue} className={tab === "queue" ? "space-y-4" : "hidden"}>
          {/* Creator ID Verifications */}
          <Card className="p-4">
            <Button variant="outline" className="mb-4" onClick={() => navigate("/admin/verifications")}>OPEN VERIFICATION RECORDS</Button>
            <AdminVerifications />
          </Card>

          </div>
          <div role="tabpanel" aria-label={ADMIN_TABS.overview} className={tab === "overview" ? "space-y-4" : "hidden"}>
          {/* Revenue split */}
          <Card className="p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-muted-foreground text-xs uppercase tracking-wider">
                <DollarSign className="w-4 h-4" /> Revenue Split
              </div>
              <Button size="sm" variant="outline" className="h-7 px-2" onClick={loadFinance} disabled={financeLoading}>
                {financeLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <Button variant="outline" aria-label="View gross breakdown" onClick={() => setFinanceCategory("gross")} className="h-auto min-w-0 items-start flex-col whitespace-normal text-left border border-border rounded-md p-3">
                <div className="text-muted-foreground uppercase text-[10px]">Gross paid in</div>
                <div className="text-xl font-bold mt-1">${Number(finance?.totals?.gross_volume ?? 0).toFixed(2)}</div>
              </Button>
              <Button variant="outline" aria-label="View payments breakdown" onClick={() => setFinanceCategory("payments")} className="h-auto min-w-0 items-start flex-col whitespace-normal text-left border border-border rounded-md p-3">
                <div className="text-muted-foreground uppercase text-[10px]">Completed payments</div>
                <div className="text-xl font-bold mt-1">{finance?.totals?.transactions ?? 0}</div>
              </Button>
              <Button variant="outline" aria-label="View creator breakdown" onClick={() => setFinanceCategory("creator")} className="h-auto min-w-0 items-start flex-col whitespace-normal text-left border border-border rounded-md p-3">
                <div className="text-muted-foreground uppercase text-[10px]">Recorded creator share</div>
                <div className="text-xl font-bold mt-1 text-primary">${Number(finance?.totals?.creator_share ?? 0).toFixed(2)}</div>
              </Button>
              <Button variant="outline" aria-label="View platform breakdown" onClick={() => setFinanceCategory("platform")} className="h-auto min-w-0 items-start flex-col whitespace-normal text-left border border-border rounded-md p-3">
                <div className="text-muted-foreground uppercase text-[10px]">Recorded platform share</div>
                <div className="text-xl font-bold mt-1 text-green-400">${Number(finance?.totals?.platform_share ?? 0).toFixed(2)}</div>
              </Button>
            </div>
          </Card>

          {/* Platform earnings breakdown — your money, separate from what creators are owed */}
          <Card className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs uppercase tracking-wider mb-3">
              <DollarSign className="w-4 h-4" /> Your Platform Earnings
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <Button variant="outline" aria-label="View purchase breakdown" onClick={() => setFinanceCategory("purchase")} className="h-auto min-w-0 items-start flex-col whitespace-normal text-left border border-border rounded-md p-3">
                <div className="text-muted-foreground uppercase text-[10px]">$1 service fees</div>
                <div className="text-xl font-bold mt-1 text-green-400">${Number(finance?.platform_earnings?.purchase_fees ?? 0).toFixed(2)}</div>
              </Button>
              <Button variant="outline" aria-label="View tokens breakdown" onClick={() => setFinanceCategory("tokens")} className="h-auto min-w-0 items-start flex-col whitespace-normal text-left border border-border rounded-md p-3">
                <div className="text-muted-foreground uppercase text-[10px]">Vault platform shares</div>
                <div className="text-xl font-bold mt-1 text-green-400">${Number(finance?.platform_earnings?.token_cuts ?? 0).toFixed(2)}</div>
              </Button>
              <Button variant="outline" aria-label="View passes breakdown" onClick={() => setFinanceCategory("passes")} className="h-auto min-w-0 items-start flex-col whitespace-normal text-left border border-border rounded-md p-3">
                <div className="text-muted-foreground uppercase text-[10px]">Entry passes ($20/yr)</div>
                <div className="text-xl font-bold mt-1 text-green-400">${Number(finance?.platform_earnings?.entry_passes ?? 0).toFixed(2)}</div>
              </Button>
              <Button variant="outline" aria-label="View custom breakdown" onClick={() => setFinanceCategory("custom")} className="h-auto min-w-0 items-start flex-col whitespace-normal text-left border border-border rounded-md p-3">
                <div className="text-muted-foreground uppercase text-[10px]">Custom request fees</div>
                <div className="text-xl font-bold mt-1 text-green-400">${Number(finance?.platform_earnings?.custom_request_fees ?? 0).toFixed(2)}</div>
              </Button>
              <Button variant="outline" aria-label="View VIP passes breakdown" onClick={() => setFinanceCategory("vip")} className="col-span-2 h-auto min-w-0 items-start flex-col whitespace-normal text-left border border-gold/40 rounded-md p-3">
                <div className="text-gold uppercase text-[10px]">VIP passes · 100% yours, no creator share</div>
                <div className="text-xl font-bold mt-1 text-green-400">${Number(finance?.platform_earnings?.vip_passes ?? 0).toFixed(2)}</div>
                <div className="text-[10px] text-muted-foreground mt-1">Pro sold: {Number(finance?.platform_earnings?.vip_pro_count ?? 0)} · Elite sold: {Number(finance?.platform_earnings?.vip_elite_count ?? 0)}</div>
              </Button>
            </div>
            <Button variant="outline" aria-label="View total breakdown" onClick={() => setFinanceCategory("total")} className="w-full h-auto whitespace-normal gap-3 text-left border border-primary/40 rounded-md p-3 mt-3 flex items-center justify-between">
              <span className="text-muted-foreground uppercase text-[10px] tracking-wider">Your total (before processor fees)</span>
              <span className="text-2xl font-bold text-green-400">${Number(finance?.platform_earnings?.total ?? 0).toFixed(2)}</span>
            </Button>
            <p className="text-[10px] text-muted-foreground mt-2">
              CCBill's processing fee comes out of these amounts before the money reaches your bank. Creator allocations use the applicable vault or request split; processor fees do not reduce the spending-value base.
            </p>
          </Card>

          </div>
          <div role="tabpanel" aria-label={ADMIN_TABS.payouts} className={tab === "payouts" ? "space-y-4" : "hidden"}>
          {/* Payout Management */}
          <Card className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs uppercase tracking-wider mb-3">
              <Wallet className="w-4 h-4" /> Payout Management (LTC)
            </div>
            <Button
              className="w-full mb-3 font-bold tracking-wider"
              onClick={payAllCreators}
              disabled={payingAll || financeLoading}
            >
              {payingAll ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Wallet className="w-4 h-4 mr-2" />}
              PAY ALL CREATORS
            </Button>
            <p className="text-[10px] text-muted-foreground mb-3 leading-relaxed">
              This records the payout batch and clears creator balances. Send the LTC from your own wallet to each address listed below — the app cannot move coins out of your wallet for you.
            </p>
            {!finance || (finance.wallets ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No creator wallets registered yet.</p>
            ) : (
              <div className="space-y-2">
                {(finance.wallets as any[]).map((w) => (
                  <div key={w.user_id} className="border border-border rounded-md p-3 text-xs space-y-2">
                    <div className="flex justify-between gap-2">
                      <button
                        className="font-semibold truncate underline text-left"
                        onClick={() => setSelectedCreator({ user_id: w.user_id, display_name: w.display_name, email: w.email })}
                      >
                        {w.display_name || w.email || w.user_id.slice(0, 8)}
                      </button>
                      <span className="text-primary font-mono">${Number(w.pending_balance).toFixed(2)}</span>
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      Earned ${Number(w.total_earned).toFixed(2)} · Paid ${Number(w.total_paid).toFixed(2)}
                    </div>
                    <div className="flex items-center gap-2">
                      <code className="font-mono break-all flex-1 text-muted-foreground bg-muted/40 px-2 py-1 rounded">
                        {w.ltc_address || <span className="italic">No LTC address set</span>}
                      </code>
                      {w.ltc_address && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="shrink-0 h-8 px-2"
                          onClick={() => copyToClipboard(w.ltc_address!, `ltc-${w.user_id}`)}
                        >
                          {copiedKey === `ltc-${w.user_id}` ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Customer dollar requests */}
          <Card className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs uppercase tracking-wider mb-3">
              <DollarSign className="w-4 h-4" /> Custom Requests ($ from customers)
            </div>
            {requests.length === 0 ? (
              <p className="text-sm text-muted-foreground">No custom requests yet.</p>
            ) : (
              <div className="space-y-2 max-h-[360px] overflow-y-auto">
                {requests.map((r) => (
                  <div key={r.id} className="border border-border rounded-md p-3 text-xs space-y-1">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold truncate">{r.customer_email || r.customer_name || "Customer"}</span>
                      <span className="font-mono text-primary">${Number(r.amount_usd ?? 0).toFixed(2)}</span>
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      To: {r.creator_email || r.creator_name || "creator"} · {new Date(r.created_at).toLocaleString()}
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      Creator recorded: ${Number(r.creator_share_usd ?? 0).toFixed(2)} · Platform recorded: ${Number(r.platform_share_usd ?? 0).toFixed(2)} · {r.status}
                    </div>
                    {r.description && <div className="text-[10px]">{r.description}</div>}
                  </div>
                ))}
              </div>
            )}
          </Card>


          </div>
          <div role="tabpanel" aria-label={ADMIN_TABS.queue} className={tab === "queue" ? "space-y-4" : "hidden"}>
          {/* Content Moderation */}
          <Card className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs uppercase tracking-wider mb-3">
              <FileVideo className="w-4 h-4" /> Content Moderation
            </div>
            {!stats || stats.media.length === 0 ? (
              <p className="text-sm text-muted-foreground">No uploaded media yet.</p>
            ) : (
              <div className="space-y-2">
                {stats.media.map((m) => (
                  <div
                    key={`${m.bucket}-${m.name}`}
                    className="border border-border rounded-md p-3 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          m.bucket === "vault"
                            ? "bg-primary/20 text-primary"
                            : "bg-secondary text-secondary-foreground"
                        }`}
                      >
                        {m.bucket}
                      </span>
                      <span className="text-muted-foreground">
                        {m.size ? `${(m.size / 1024 / 1024).toFixed(2)} MB` : ""}
                      </span>
                    </div>
                    <div className="font-mono break-all">{m.name}</div>
                    <div className="flex gap-2">
                      {m.publicUrl && (
                        <Button asChild size="sm" variant="outline" className="h-8 flex-1">
                          <a href={m.publicUrl} target="_blank" rel="noreferrer">
                            Preview
                          </a>
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="destructive"
                        className="h-8 flex-1"
                        onClick={() => deleteMedia(m.bucket, m.name)}
                      >
                        <Trash2 className="w-3 h-3 mr-1" /> Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          </div>
          <div role="tabpanel" aria-label={ADMIN_TABS.overview} className={tab === "overview" ? "space-y-4" : "hidden"}>
          <TopCreatorsBoard callFinance={callFinance} />

          </div>
          <div role="tabpanel" aria-label={ADMIN_TABS.space} className={tab === "space" ? "space-y-4" : "hidden"}>
          <AdminSpaceGamers callFinance={callFinance} />
          <AdminSpaceReports callFinance={callFinance} />
          </div>
          <div role="tabpanel" aria-label={ADMIN_TABS.logs} className={tab === "logs" ? "space-y-4" : "hidden"}>
          {/* Legal Consent Audit Trail */}
          <Card className="p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-muted-foreground text-xs uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" /> Legal Consent Log
              </div>
              <Button size="sm" variant="destructive" className="h-7 px-2 text-[10px]" onClick={clearAllConsents}>
                CLEAR ALL
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2"
                onClick={() => loadConsents(consentSearch)}
                disabled={consentsLoading}
              >
                {consentsLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground mb-3 leading-relaxed">
              Immutable audit trail. Every record proves the user checked all required boxes (18+, ToS, Contractor) at the listed timestamp, with their IP &amp; device. Use this for legal defense.
            </p>

            <div className="relative mb-3">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
              <Input
                placeholder="Search by email or username..."
                value={consentSearch}
                onChange={(e) => setConsentSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && loadConsents(consentSearch)}
                className="h-8 pl-7 text-xs"
              />
            </div>

            {consentsLoading ? (
              <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
            ) : consents.length === 0 ? (
              <p className="text-sm text-muted-foreground">No consent records yet.</p>
            ) : (
              <div className="space-y-2">
                {consents.map((c) => {
                  const dt = new Date(c.created_at);
                  const checkedAge = c.consent_text.includes("[AGE]");
                  const checkedTos = c.consent_text.includes("[TOS]");
                  const checkedContractor = c.consent_text.includes("[CONTRACTOR]");
                  return (
                    <div key={c.id} className="border border-border rounded-md p-3 text-xs space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold truncate">
                            {c.email || c.username || (c.user_id ? c.user_id.slice(0, 8) : "Anonymous visitor")}
                          </div>
                          <div className="text-muted-foreground text-[10px] mt-0.5">
                            {dt.toLocaleDateString()} · {dt.toLocaleTimeString()}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-primary/20 text-primary">
                            v{c.terms_version}
                          </span>
                          <Button
                            size="sm"
                            variant="destructive"
                            className="h-7 px-2"
                            onClick={() => deleteConsent(c.id)}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${checkedAge ? "bg-green-500/20 text-green-400" : "bg-muted text-muted-foreground"}`}>
                          {checkedAge ? "✓" : "✗"} 18+
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${checkedTos ? "bg-green-500/20 text-green-400" : "bg-muted text-muted-foreground"}`}>
                          {checkedTos ? "✓" : "✗"} ToS
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${checkedContractor ? "bg-green-500/20 text-green-400" : "bg-muted text-muted-foreground"}`}>
                          {checkedContractor ? "✓" : "✗"} Contractor
                        </span>
                      </div>
                      <div className="text-[10px] text-muted-foreground space-y-1 pt-1 border-t border-border/50">
                        <div><span className="font-semibold">IP:</span> <span className="font-mono">{c.ip_address || "unknown"}</span></div>
                        <div className="truncate"><span className="font-semibold">Device:</span> <span className="font-mono">{c.user_agent || "unknown"}</span></div>
                        <div><span className="font-semibold">Type:</span> {c.consent_type}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Daily Activity Log */}
          <Card className="p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-muted-foreground text-xs uppercase tracking-wider">
                <Activity className="w-4 h-4" /> Daily Activity Log
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="outline" className="h-7 px-2 text-[10px]" onClick={exportActivityCsv} disabled={activity.length === 0}>
                  Export CSV
                </Button>
                <Button size="sm" variant="outline" className="h-7 px-2" onClick={loadActivity} disabled={activityLoading}>
                  {activityLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                </Button>
              </div>
            </div>
            <p className="text-[10px] text-muted-foreground mb-3 leading-relaxed">
              Append-only record of every creator and customer action — logins, uploads, token purchases, custom requests, password changes, payouts, and more. Filter by role or date.
            </p>

            <div className="grid grid-cols-2 gap-2 mb-3">
              <select
                value={activityRoleFilter}
                onChange={(e) => setActivityRoleFilter(e.target.value as any)}
                className="h-8 text-xs bg-secondary text-foreground border border-border rounded-md px-2"
              >
                <option value="all">All roles</option>
                <option value="creator">Creators only</option>
                <option value="customer">Customers only</option>
              </select>
              <Input
                type="date"
                value={activityDateFilter}
                onChange={(e) => setActivityDateFilter(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            {activityLoading ? (
              <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
            ) : activity.length === 0 ? (
              <p className="text-sm text-muted-foreground">No activity recorded for this filter.</p>
            ) : (
              <div className="space-y-2 max-h-[480px] overflow-y-auto">
                {activity.map((r) => {
                  const dt = new Date(r.created_at);
                  return (
                    <div key={r.id} className="border border-border rounded-md p-2.5 text-xs space-y-1">
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold truncate">
                            {r.display_name || r.email || r.user_id.slice(0, 8)}
                          </div>
                          <div className="text-muted-foreground text-[10px]">
                            {r.activity_date} · {dt.toLocaleTimeString()}
                          </div>
                        </div>
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${
                          r.user_role === "creator" ? "bg-primary/20 text-primary" : "bg-secondary text-secondary-foreground"
                        }`}>
                          {r.user_role}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-foreground/10 text-foreground">
                          {r.action_type.replace(/_/g, " ")}
                        </span>
                        {r.action_detail && (
                          <span className="text-muted-foreground text-[10px] truncate">{r.action_detail}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          </div>
          </div>
          <p className="text-[10px] text-muted-foreground/50 text-center mt-8">
            Real-time. Auto-refreshes on database changes.
          </p>
        </div>
      </div>
    </>
  );
};

export default AdminPortal;
