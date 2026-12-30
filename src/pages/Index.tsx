import AdminPinkBackdrop from "@/components/AdminPinkBackdrop";
import { ENTRY_GLOBE } from "@/components/EntryPassGlobe";
import { GlobeOverrideContext } from "@/lib/userTheme";
import { allowedVaults, primaryVault } from "@/lib/customerPreference";
import { stationVisit } from "@/lib/stationVisit";
import { parseAdaptiveTags, type AdaptiveTag } from "@/lib/adaptiveTags";
import ContentFilterMenu from "@/components/ContentFilterMenu";
import { CATEGORY_LABELS, isCreatorCategory, type CreatorCategory, isBrowsingCategory, type BrowsingCategory } from "@/lib/creatorCategories";
import { previewNeedsSignIn } from "@/lib/adminSession";
import CustomerExperience from "@/components/CustomerExperience";
import { verifyEntryConsent } from "@/lib/ageConsent";
import { Button } from "@/components/ui/button";
import { useState, useEffect, useRef } from "react";
import AgeVerification from "@/components/AgeVerification";
import EntryFork from "@/components/EntryFork";
import LanguageToggle from "@/components/LanguageToggle";
import GlobePicker from "@/components/GlobePicker";
import PWAInstallPrompt from "@/components/PWAInstallPrompt";
import PersonalGalaxyPrompt from "@/components/PersonalGalaxyPrompt";
import AuthScreen from "@/components/AuthScreen";
import { type UserRole } from "@/components/RoleSelection";
import PostAuthRolePicker from "@/components/PostAuthRolePicker";
import CustomerPreference, { type GenderPreference } from "@/components/CustomerPreference";
import KnowYourCoinsModal from "@/components/KnowYourCoinsModal";
import BottomNav, { type Tab } from "@/components/BottomNav";
import DiscoveryFeed from "@/components/DiscoveryFeed";
import CreatorProfile from "@/components/CreatorProfile";
import TrendingPage from "@/components/TrendingPage";
import MemberDashboard from "@/components/MemberDashboard";
import CreatorAnalyticsDashboard from "@/components/CreatorAnalyticsDashboard";
import MasterAdminPanel from "@/components/MasterAdminPanel";
import GlobalSearch from "@/components/GlobalSearch";
import LegalPages from "@/components/LegalPages";
import { useI18n } from "@/i18n/I18nContext";
import type { VaultType } from "@/lib/tokenEconomy";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate, useParams } from "react-router-dom";
import { rememberCreator, savedCreator } from "@/lib/creatorSharing";
import { logActivity } from "@/lib/activityLog";
import LegalFooter from "@/components/LegalFooter";
import ProfileIdentityEditor from "@/components/ProfileIdentityEditor";
import { useTokenBalance } from "@/hooks/useTokenBalance";
import { useEntryPass } from "@/hooks/useEntryPass";
import EntryPassGate from "@/components/EntryPassGate";
import CustomerLaunchWaitlist from "@/components/CustomerLaunchWaitlist";
import { reportSignupProgress } from '@/lib/signupProgress';
import { customerPrelaunch } from "@/lib/customerLaunch";
import { consumeAccountSelection } from "@/lib/accountSelection";
import { isCreatorSignup, isCustomerSignup } from "@/lib/foundingInvitation";
import { clearSignupIntent } from "@/lib/signupIntent";
import { Loader2 } from "lucide-react";

const STORAGE_KEY = "dtt_user_prefs";
const ACTIVE_TAB_KEY = "dtt_active_tab";
const VALID_TABS: Tab[] = ["home", "trending", "vaults", "profile"];

const loadActiveTab = (): Tab => {
  try {
    const stored = sessionStorage.getItem(ACTIVE_TAB_KEY) as Tab | null;
    return stored && VALID_TABS.includes(stored) ? stored : "home";
  } catch {
    return "home";
  }
};

interface UserPrefs {
  email: string;
  role: UserRole;
  vault?: VaultType;
  preference?: GenderPreference;
}

interface AccountPreference {
  account_type: UserRole | null;
  customer_preference: GenderPreference | null;
  content_categories: BrowsingCategory[] | null;
  adaptive_preferences: string[];
}

const loadPrefs = (): UserPrefs | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as UserPrefs;
  } catch {
    return null;
  }
};

const savePrefs = (prefs: UserPrefs) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
};

const Index = () => {
  const { t } = useI18n();
  const navigate = useNavigate();
  const savedPrefs = loadPrefs();

  const isAdminOverride = typeof window !== "undefined" && localStorage.getItem("dtt_admin_override") === "1";
  const [verified, setVerified] = useState(false);
  // New visitors pick the feed or the game once after the 18+ confirmation; kept for the visit so the game's BACK returns here.
  const [entryFork, setEntryFork] = useState(() => { try { return sessionStorage.getItem("dtt_entry_fork") === "1"; } catch { return false; } });
  useEffect(()=>{let active=true;void verifyEntryConsent().then(valid=>{if(active)setVerified(valid);});return()=>{active=false;};},[]);
  const [role, setRole] = useState<UserRole | null>(savedPrefs?.role ?? null);
  const [prelaunch, setPrelaunch] = useState(() => customerPrelaunch());
  useEffect(() => { const timer = window.setInterval(() => setPrelaunch(customerPrelaunch()), 1000); return () => window.clearInterval(timer); }, []);
  const [email, setEmail] = useState(savedPrefs?.email ?? "");
  const [preference, setPreference] = useState<GenderPreference | null>(savedPrefs?.preference ?? savedPrefs?.vault ?? null);
  const [vault, setVault] = useState<VaultType | null>(savedPrefs?.vault ?? null);
  const [showKnowYourCoins, setShowKnowYourCoins] = useState(false);
  const [hasSeenCoins, setHasSeenCoins] = useState(!!savedPrefs);
  const [activeTab, setActiveTab] = useState<Tab>(loadActiveTab);
  const [creatorFeed, setCreatorFeed] = useState(false);
  const [selectedCreator, setSelectedCreator] = useState<string | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showLegal, setShowLegal] = useState(false);
  const { balance: tokenBalance, bitCents, refresh: refreshTokenBalance } = useTokenBalance();
  const [countryFilter, setCountryFilterState] = useState(() => {
    // Arriving from a country station in the game opens that country for the day.
    const visit = stationVisit(window.location.search);
    if (visit) { try { localStorage.setItem("dtt_country_day", JSON.stringify({ code: visit, day: new Date().toDateString() })); } catch { /* ignore */ } return visit; }
    // The globe pick lasts for the day, then resets to GLOBAL.
    try {
      const saved = JSON.parse(localStorage.getItem("dtt_country_day") || "null");
      if (saved?.day === new Date().toDateString() && typeof saved.code === "string") return saved.code as string;
    } catch { /* ignore */ }
    return "GLOBAL";
  });
  const setCountryFilter = (code: string) => {
    setCountryFilterState(code);
    try { localStorage.setItem("dtt_country_day", JSON.stringify({ code, day: new Date().toDateString() })); } catch { /* ignore */ }
  };
  const [showGlobe, setShowGlobe] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [roleHydrated, setRoleHydrated] = useState(false);
  const [authedUserId, setAuthedUserId] = useState<string | null>(null);
  const [roleChosen, setRoleChosen] = useState<boolean>(false);
  const [needsAccountSelection, setNeedsAccountSelection] = useState(false);
  const [creatorSetup, setCreatorSetup] = useState<{ category: CreatorCategory; labels: string[] } | undefined>();
  const [editingPreference, setEditingPreference] = useState(false);
  const [adaptivePreferences, setAdaptivePreferences] = useState<AdaptiveTag[]>([]);
  // Owner shortcut: triple-tap the DTT logo to preview the sign-in page while signed in
  const [authPreview, setAuthPreview] = useState(false);
  const entryPass = useEntryPass(roleChosen && role === "customer" && Boolean(authedUserId));
  const { creatorHandle: sharedHandle } = useParams();
  const openedSharedCreator = useRef(false);
  // A newly opened creator link (shared link or caught shooting star) may open once more.
  useEffect(() => { if (sharedHandle) { rememberCreator(sharedHandle); openedSharedCreator.current = false; } }, [sharedHandle]);
  useEffect(() => {
    if (openedSharedCreator.current || !verified || !authedUserId || !roleChosen || role !== "customer" || prelaunch || !preference || entryPass.status !== "active") return;
    const handle = savedCreator();
    if (handle) { openedSharedCreator.current = true; setSelectedCreator(handle); }
  }, [verified, authedUserId, roleChosen, role, prelaunch, preference, entryPass.status, sharedHandle]);

  const updateContentPreferences = async (categories: BrowsingCategory[]) => {
    const previous = preference;
    setPreference(categories);
    setSelectedCreator(null);
    const { data, error } = await supabase.rpc("save_my_content_preferences", { _categories: categories });
    if (error) { setPreference(previous); throw error; }
    const selected = allowedVaults((data ?? categories).filter(isBrowsingCategory));
    setPreference(selected); setVault(primaryVault(selected));
    savePrefs({ email, role: role ?? "customer", vault: primaryVault(selected), preference: selected });
  };

  const updateBrowsingPreferences = async (categories: BrowsingCategory[], tags: AdaptiveTag[]) => {
    const { error } = await supabase.rpc("save_my_browsing_preferences", { _categories: categories, _adaptive_tags: tags });
    if (error) throw error;
    const selected = allowedVaults(categories);
    setPreference(selected);
    setAdaptivePreferences(parseAdaptiveTags(tags));
    setVault(primaryVault(selected));
    setSelectedCreator(null);
    savePrefs({ email, role: role ?? "customer", vault: primaryVault(selected), preference: selected });
  };

  // Listen for auth changes and restore the account's saved dashboard choice.
  useEffect(() => {
    const hydrateRole = async (userId: string, userEmail: string | null) => {
      void reportSignupProgress('confirmed');
      const chooseAfterLogin = consumeAccountSelection();
      setNeedsAccountSelection(chooseAfterLogin);
      const { data, error } = await supabase
        .from("account_preferences")
        .select("account_type, customer_preference, content_categories, adaptive_preferences")
        .eq("user_id", userId)
        .maybeSingle();
      if (hydratedUserId !== userId) return;
      if (error) console.error("Failed to restore account preference", error);
      const preferenceRow = data as AccountPreference | null;
      setAdaptivePreferences(parseAdaptiveTags(preferenceRow?.adaptive_preferences));
      const dbRole = preferenceRow?.account_type ?? null;
      if (dbRole === "creator") {
        void supabase.functions.invoke("creator-signup-notification", { body: {} }).then(({ error }) => {
          if (error) console.warn("Creator signup notice could not be sent");
        });
      }
      const chosen = dbRole === "creator" || dbRole === "customer";
      const explicitSignupSwitch = (isCreatorSignup(window.location.search) && dbRole !== "creator") ||
        (isCustomerSignup(window.location.search) && dbRole !== "customer");
      setRoleChosen(chosen && !chooseAfterLogin && !explicitSignupSwitch);
      if (userEmail) setEmail(userEmail);
      if (chosen) {
        setRole(dbRole);
        if (dbRole === "creator") {
          const { data: prof } = await supabase
            .from("profiles")
            .select("vault_side, content_labels, adaptive_tags")
            .eq("user_id", userId)
            .maybeSingle();
          if (hydratedUserId !== userId) return;
          setAdaptivePreferences(parseAdaptiveTags(prof?.adaptive_tags));
          const side: VaultType = isCreatorCategory(prof?.vault_side) ? prof.vault_side : "women";
          if (isCreatorCategory(prof?.vault_side) && prof.content_labels?.length) {
            setCreatorSetup({ category: prof.vault_side, labels: prof.content_labels });
          }
          if (!isCreatorCategory(prof?.vault_side) || !prof.content_labels?.length) setRoleChosen(false);
          setVault(side);
          setPreference(side);
          const prefs: UserPrefs = { email: userEmail ?? "", role: "creator", vault: side, preference: side };
          savePrefs(prefs);
        } else if (preferenceRow?.content_categories != null || preferenceRow?.customer_preference) {
          const customerPreference = preferenceRow.content_categories ?? preferenceRow.customer_preference ?? [];
          const activeVault: VaultType = primaryVault(customerPreference);
          setPreference(customerPreference);
          setVault(activeVault);
          savePrefs({ email: userEmail ?? "", role: "customer", vault: activeVault, preference: customerPreference });
        } else {
          setPreference(null);
          setVault(null);
        }
      } else {
        // User hasn't picked yet — clear any stale role so the picker shows.
        setRole(null);
      }
      setRoleHydrated(true);
    };

    // Track which user we've already hydrated so token refreshes / tab refocus
    // (e.g. returning from the phone camera) never unmount the current screen.
    let hydratedUserId: string | null = null;
    const handleSession = (userId: string | null, userEmail: string | null, defer: boolean) => {
      if (userId) {
        setAuthedUserId(userId);
        if (hydratedUserId !== userId) {
          hydratedUserId = userId;
          setCreatorFeed(false);
          setActiveTab("home");
          sessionStorage.removeItem(ACTIVE_TAB_KEY);
          setCreatorSetup(undefined);
          setAdaptivePreferences([]);
          setEditingPreference(false);
          setSelectedCreator(null);
          setShowSearch(false);
          setAuthPreview(false);
          setRoleHydrated(false);
          if (defer) setTimeout(() => hydrateRole(userId, userEmail), 0);
          else hydrateRole(userId, userEmail);
        }
      } else {
        hydratedUserId = null;
        setAuthedUserId(null);
        setAdaptivePreferences([]);
        setRoleChosen(false);
        setRoleHydrated(true);
      }
      setAuthReady(true);
    };

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const signedInId = session?.user?.id;
      if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && signedInId) {
        const flag = `dtt_admin_routed_${signedInId}`;
        const previewing = localStorage.getItem("dtt_admin_view_as_creator") === "1" || localStorage.getItem("dtt_admin_view_as_customer") === "1";
        if (!previewing && sessionStorage.getItem(flag) !== "1") {
          setTimeout(() => {
            void supabase.rpc("has_role", { _user_id: signedInId, _role: "admin" }).then(({ data }) => {
              if (data !== true) return;
              try { sessionStorage.setItem(flag, "1"); } catch { /* ignore */ }
              navigate("/admin-access");
            });
          }, 0);
        }
      }
      // Defer Supabase calls to avoid deadlocks inside the callback
      handleSession(session?.user?.id ?? null, session?.user?.email ?? null, true);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      handleSession(session?.user?.id ?? null, session?.user?.email ?? null, false);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const onboardingComplete = !!(role && vault);

  const navigateToTab = (tab: Tab) => {
    sessionStorage.setItem(ACTIVE_TAB_KEY, tab);
    setActiveTab(tab);
  };

  const exitCreatorPreview = () => {
    try { localStorage.removeItem("dtt_admin_view_as_creator"); } catch {}
    navigate("/admin-portal");
  };
  const adminCreatorPreview =
    typeof window !== "undefined" && localStorage.getItem("dtt_admin_view_as_creator") === "1";

  // --- Admin "View as Creator" preview ---
  // A passcode opens admin tools, but private customer/creator media still needs
  // an account session. Never send protected discovery requests as a visitor.
  if (previewNeedsSignIn(adminCreatorPreview, verified, authReady, authedUserId)) {
    return <AuthScreen onAdmin={() => navigate("/admin-portal")} />;
  }
  if (adminCreatorPreview && verified && authReady) {
    return (
      <div className="dtt-admin-theme relative isolate min-h-[100dvh]">
        <AdminPinkBackdrop />
        <div className="fixed top-0 left-0 right-0 z-[70] bg-primary text-primary-foreground flex items-center justify-between px-4 py-2">
          <span className="text-[10px] font-bold tracking-widest">ADMIN PREVIEW — CREATOR VIEW</span>
          <button onClick={exitCreatorPreview} className="tap-target relative text-[10px] font-bold tracking-widest underline">
            EXIT TO ADMIN
          </button>
        </div>
        <div className="pt-9">
          <GlobeOverrideContext.Provider value={ENTRY_GLOBE}><CreatorAnalyticsDashboard onBack={exitCreatorPreview} adminPreview /></GlobeOverrideContext.Provider>
        </div>
      </div>
    );
  }

  const exitCustomerPreview = () => {
    try { localStorage.removeItem("dtt_admin_view_as_customer"); } catch {}
    navigate("/admin-portal");
  };
  const adminCustomerPreview =
    typeof window !== "undefined" && localStorage.getItem("dtt_admin_view_as_customer") === "1";

  // --- Admin "View as Customer" preview ---
  if (previewNeedsSignIn(adminCustomerPreview, verified, authReady, authedUserId)) {
    return <AuthScreen onAdmin={() => navigate("/admin-portal")} />;
  }
  if (adminCustomerPreview && verified && authReady) {
    const previewVault = vault ?? "women";
    return (
      <div className="dtt-admin-theme relative isolate min-h-[100dvh] overflow-x-hidden">
        <AdminPinkBackdrop />
        <div className="fixed top-0 left-0 right-0 z-[70] bg-primary text-primary-foreground flex items-center justify-between px-4 py-2">
          <span className="text-[10px] font-bold tracking-widest">ADMIN PREVIEW — CUSTOMER VIEW</span>
          <button onClick={exitCustomerPreview} className="tap-target relative text-[10px] font-bold tracking-widest underline">
            EXIT TO ADMIN
          </button>
        </div>
        <div className="pt-9"><GlobeOverrideContext.Provider value={ENTRY_GLOBE}>
          <CustomerExperience key="customer-preview" preview balance={tokenBalance} bitCents={bitCents}
            preference={preference ?? [previewVault]} vault={previewVault} adaptiveTags={adaptivePreferences}
            country={countryFilter} onCountry={setCountryFilter} onBuyTokens={() => { void refreshTokenBalance(); }}
            onPreferences={() => setEditingPreference(true)} onSignOut={exitCustomerPreview}
            settingsContent={editingPreference ? <CustomerPreference initial={preference} initialAdaptiveTags={adaptivePreferences}
              onCancel={() => setEditingPreference(false)} onSelect={async (pref, tags) => { await updateBrowsingPreferences(pref, tags); setEditingPreference(false); }} /> : undefined} />
        </GlobeOverrideContext.Provider>
        </div>
      </div>
    );
  }

  // --- Onboarding screens ---
  if (!verified) {
    return <AgeVerification onVerified={(intent) => {
      sessionStorage.setItem("dtt_verified", "1");
      // Shared links and invitations already name a destination, and LOG IN goes straight to sign-in.
      const hasDestination = Boolean(sharedHandle) || /[?&](signup|station|page)=/.test(window.location.search);
      if (intent === "enter" && !hasDestination) { try { sessionStorage.setItem("dtt_entry_fork", "1"); } catch { /* ignore */ } setEntryFork(true); }
      setVerified(true);
    }} />;
  }

  // Wait for session check before deciding what to render
  if (!authReady || (authedUserId && !roleHydrated)) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background">
        <div className="text-xs tracking-widest text-muted-foreground">LOADING…</div>
      </div>
    );
  }

  // Not signed in → a new visitor first picks the feed or the game, then sign-in.
  if (!authedUserId && entryFork) {
    const leaveFork = () => { try { sessionStorage.removeItem("dtt_entry_fork"); } catch { /* ignore */ } setEntryFork(false); };
    return <EntryFork onFeed={leaveFork} onGalaxy={() => navigate("/galaxy")} />;
  }
  if (!authedUserId) {
    return <AuthScreen onAdmin={() => navigate("/admin-portal")} />;
  }

  // Owner shortcut: sign-in page preview (triple-tapped DTT logo)
  if (authPreview) {
    return <AuthScreen onAdmin={() => navigate("/admin-portal")} onExitPreview={() => setAuthPreview(false)} />;
  }

  // Signed in but profile not yet hydrated
  if (!authedUserId) return null;
  // Signed in but user hasn't picked a role yet → ask creator vs customer
  if (!roleChosen) {
    return (
      <PostAuthRolePicker
        email={email}
        existingCreator={creatorSetup}
        initialAdaptiveTags={adaptivePreferences}
        initialRole={needsAccountSelection || isCustomerSignup(window.location.search) ? null : role}
        onSelect={async (chosenRole, creatorSide, labels, adaptiveTags) => {
          // Persist choice
          const { error } = await supabase.rpc("set_my_account_type", { _account_type: chosenRole });
          if (error) {
            void reportSignupProgress('issue', 'account_selection');
            throw error;
          }
          if (chosenRole === "creator") {
            void supabase.functions.invoke("creator-signup-notification", { body: {} }).then(({ error }) => {
              if (error) console.warn("Creator signup notice could not be sent");
            });
          }
          if (chosenRole === "creator") {
            const side: VaultType = isCreatorCategory(creatorSide) ? creatorSide : "women";
            const { error: sideError } = await supabase.rpc("save_my_creator_discovery", { _category: side, _labels: labels ?? [] });
            if (sideError) { void reportSignupProgress('issue', 'creator_details'); throw sideError; }
            const { error: adaptiveError } = await supabase.rpc("save_my_adaptive_tags", { _tags: adaptiveTags ?? [] });
            if (adaptiveError) { void reportSignupProgress('issue', 'creator_details'); throw adaptiveError; }
            void reportSignupProgress('setup_saved');
            setVault(side);
            setPreference(side);
            savePrefs({ email, role: "creator", vault: side, preference: side });
          } else {
            // Reset any stale customer preference so the "what are you looking for" screen shows
            setPreference(null);
            setVault(null);
            savePrefs({ email, role: "customer" });
          }
          clearSignupIntent();
          setRole(chosenRole);
          setRoleChosen(true);
        }}
      />
    );
  }

  if (!role) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background">
        <div className="text-xs tracking-widest text-muted-foreground">PREPARING YOUR DASHBOARD…</div>
      </div>
    );
  }

  // Customers always enter on the globe; destinations retain the existing launch and entry checks.
  if (role === "customer") {
    const lockedContent = prelaunch ? <CustomerLaunchWaitlist />
      : (!preference || editingPreference) ? <CustomerPreference initial={preference} initialAdaptiveTags={adaptivePreferences}
          onCancel={editingPreference ? () => setEditingPreference(false) : undefined}
          onSelect={async (pref, tags) => { await updateBrowsingPreferences(pref, tags); setEditingPreference(false); }} />
      : entryPass.status === "loading" ? <div className="flex min-h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      : entryPass.status !== "active" && !isAdminOverride ? <EntryPassGate onPurchased={() => void entryPass.refresh()} /> : undefined;
    return <CustomerExperience key={authedUserId} balance={tokenBalance} bitCents={bitCents}
      preference={preference ?? []} vault={vault ?? "women"} adaptiveTags={adaptivePreferences}
      country={countryFilter} onCountry={setCountryFilter} onBuyTokens={() => { void refreshTokenBalance(); }}
      onPreferences={() => setEditingPreference(true)} lockedContent={lockedContent} sharedCreator={savedCreator()} prelaunch={prelaunch}
      settingsContent={editingPreference && !prelaunch ? <CustomerPreference initial={preference} initialAdaptiveTags={adaptivePreferences}
        onCancel={() => setEditingPreference(false)} onSelect={async (pref, tags) => { await updateBrowsingPreferences(pref, tags); setEditingPreference(false); }} /> : undefined}
      onSignOut={() => {
        void supabase.auth.signOut(); localStorage.removeItem(STORAGE_KEY);
        setRole(null); setVault(null); setPreference(null); setEmail(""); setAuthedUserId(null); setRoleChosen(false);
      }} />;
  }

  if (showKnowYourCoins) {
    return (
      <KnowYourCoinsModal onClose={() => {
        setShowKnowYourCoins(false);
        setHasSeenCoins(true);
      }} />
    );
  }

  // --- Creator flow ---
  if (role === "creator" && !creatorFeed) {
    if (showLegal) return <LegalPages onBack={() => setShowLegal(false)} />;
    if (showAdmin) return <MasterAdminPanel onBack={() => setShowAdmin(false)} />;
    return (
      <CreatorAnalyticsDashboard onFeed={() => setCreatorFeed(true)} onSignInPreview={() => setAuthPreview(true)} onBack={async () => {
        await supabase.auth.signOut();
        localStorage.removeItem(STORAGE_KEY);
        setRole(null);
        setVault(null);
        setPreference(null);
        setEmail("");
        setAuthedUserId(null);
        setRoleChosen(false);
        setVerified(true);
      }} />
    );
  }

  // Legacy creator browsing remains role-scoped; customers use the shared globe experience above.
  if (showSearch) {
    return (
      <GlobalSearch
              categories={allowedVaults(preference)}
        adaptiveTags={adaptivePreferences}
        onCreatorClick={(name) => { setSelectedCreator(name); setShowSearch(false); }}
        onClose={() => setShowSearch(false)}
      />
    );
  }

  if (showLegal) return <LegalPages onBack={() => setShowLegal(false)} />;

  if (selectedCreator) {
    return (
      <>
        <CreatorProfile creatorName={selectedCreator} onBack={() => setSelectedCreator(null)} />
        <BottomNav active={activeTab} vault={vault ?? undefined} onNavigate={(tab) => { setSelectedCreator(null); navigateToTab(tab); }} />
      </>
    );
  }

  const handleCreatorClick = (name: string) => setSelectedCreator(name);
  const handleBuyTokens = () => { void refreshTokenBalance(); };


  return (
    <div className="min-h-[100dvh] overflow-x-hidden">
      {/* "Both" toggle header + Global Passport */}
      {(activeTab === "home" || activeTab === "trending") && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-background border-b border-border">
          <div className="flex items-center justify-between gap-1 py-2 max-w-lg mx-auto px-4">
            <div className="flex items-center gap-1">
              {role === "creator" && (
                <button
                  onClick={() => setCreatorFeed(false)}
                  className="px-3 py-1.5 rounded-full text-xs font-bold tracking-widest bg-secondary text-muted-foreground hover:text-foreground transition-all"
                >
                  DASHBOARD
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <LanguageToggle />
            </div>
          </div>
        </div>
      )}

      {activeTab === "home" && (
        <DiscoveryFeed
          onCreatorClick={handleCreatorClick}
          vault={vault ?? "women"}
          categories={allowedVaults(preference)}
          adaptiveTags={adaptivePreferences}
          onSearch={() => setShowSearch(true)}
          hasVaultToggle={true}
          countryFilter={countryFilter}
          onLogoTripleTap={() => setAuthPreview(true)}
        />
      )}
      {activeTab === "trending" && (
        <TrendingPage
          onCreatorClick={handleCreatorClick}
          vault={primaryVault(preference)}
          viewer={authedUserId}
          hasVaultToggle={true}
          countryFilter={countryFilter}
        />
      )}
      {activeTab === "vaults" && (
        <MemberDashboard
          balance={tokenBalance}
          bitCents={bitCents}
          onBuyTokens={handleBuyTokens}
          vault={vault ?? undefined}
          preference={preference ?? undefined}
          onNavigateHome={() => navigateToTab("home")}
          onCreatorClick={handleCreatorClick}
          onCountryFilter={() => setShowGlobe(true)}
          countryFilter={countryFilter}
          categoryFilters={role === "creator" ? <ContentFilterMenu value={allowedVaults(preference)} onChange={updateContentPreferences} /> : undefined}
        />
      )}
      {activeTab === "profile" && (
        <div className="mobile-scroll-shell flex flex-col">
          <div className="relative flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16">
            <div className="absolute top-4 right-4">
              <LanguageToggle />
            </div>
            <h2 className="text-xl font-bold text-foreground tracking-wider font-display">{t.profile}</h2>
            <ProfileIdentityEditor />
            <Button variant="outline" onClick={() => setEditingPreference(true)}>BROWSING PREFERENCES</Button>
            <Button variant="outline" onClick={() => setShowGlobe(true)}>COUNTRY · {countryFilter}</Button>
            <button
              onClick={() => {
                logActivity("logout", "Customer profile tab").finally(() => {
                  supabase.auth.signOut();
                });
                localStorage.removeItem(STORAGE_KEY);
                setRole(null);
                setVault(null);
                setPreference(null);
                setEmail("");
                setAuthedUserId(null);
                setRoleChosen(false);
                setVerified(true);
              }}
              className="px-6 py-2.5 bg-destructive/20 border border-destructive/30 rounded-full text-sm font-bold tracking-wider text-destructive hover:bg-destructive/30 transition-all"
            >
              {t.log_out}
            </button>
          </div>
          <LegalFooter />
        </div>
      )}
      <BottomNav active={activeTab} vault={vault ?? undefined} onNavigate={navigateToTab} />
      <PWAInstallPrompt />
      <PersonalGalaxyPrompt />
      {showGlobe && (
        <GlobePicker
          selected={countryFilter}
          onSelect={setCountryFilter}
          onClose={() => setShowGlobe(false)}
        />
      )}
    </div>
  );
};

export default Index;
