import NewsFeed from "@/components/NewsFeed";
import PageTitleCard, { usePageTone } from "@/components/PageTitleCard";
import { stationVisit } from "@/lib/stationVisit";
import FoundingCongrats from "@/components/FoundingCongrats";
import DttFutureAnnouncement from "@/components/DttFutureAnnouncement";
import ContentEmojiReactions from "@/components/ContentEmojiReactions";
import CreatorReactionSetting from "@/components/CreatorReactionSetting";
import CreatorAgreementModal, { CREATOR_AGREEMENT_TEXT, CREATOR_AGREEMENT_VERSION } from "@/components/CreatorAgreementModal";
import { useState, useEffect, useRef, type CSSProperties } from "react";
import TopFansSection from "@/components/TopFansSection";
import PersonalSkyBackdrop from "@/components/PersonalSkyBackdrop";
import CreatorFanInsights from "@/components/CreatorFanInsights";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft, BarChart3, Users, Eye, TrendingUp, Upload, Shield, CreditCard,
  CheckCircle, AlertCircle, Clock, FileText, DollarSign, Image, Video, Trash2, Mail,
  Lightbulb, Lock, Globe, Camera, Download, Crown, Loader2, Search, Gift, LogOut, Play,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import WalletIndicator from "@/components/WalletIndicator";
import SuggestionBox from "@/components/SuggestionBox";
import LegalFooter from "@/components/LegalFooter";
import CreatorSafetyModal from "@/components/CreatorSafetyModal";
import { Switch } from "@/components/ui/switch";
import { uploadMedia, deleteMedia as cleanupMedia, type MediaBucket } from "@/lib/storageUpload";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { logActivity } from "@/lib/activityLog";
import CreatorIdVerification from "@/components/CreatorIdVerification";
import CreatorDrafts from "@/components/CreatorDrafts";
import CreatorParticipants from "@/components/CreatorParticipants";
import ProfileIdentityEditor from "@/components/ProfileIdentityEditor";
import GalaxyPilotCard from "@/components/dogfight/GalaxyPilotCard";
import IdentityTabs from "@/components/IdentityTabs";
import ProfileAvatar, { DEFAULT_AVATAR, parseAvatarConfig, type AvatarConfig } from "@/components/ProfileAvatar";
import CreatorProfilePhotoGallery from "@/components/CreatorProfilePhotoGallery";
import CreatorBackdropPicker from "@/components/CreatorBackdropPicker";
import CreatorPayoutMethod from "@/components/CreatorPayoutMethod";
import CreatorConsentWithdrawal from "@/components/CreatorConsentWithdrawal";
import CreatorWelcomeBack from "@/components/CreatorWelcomeBack";
import CreatorEarningsBreakdown from "@/components/CreatorEarningsBreakdown";
import LifetimeUpgradeStore from "@/components/LifetimeUpgradeStore";
import CreatorLaunchCountdown from "@/components/CreatorLaunchCountdown";
import CreatorVipInterest from "@/components/CreatorVipInterest";
import WelcomePopupSwitch from "@/components/WelcomePopupSwitch";
import LockScreenWallpaper from "@/components/LockScreenWallpaper";
import LanguageToggle from "@/components/LanguageToggle";
import { GLOBE_NAV_EVENT, GLOBE_OPEN_EVENT, dashboardStart, isGlobeDestination } from "@/lib/globeMenu";
import { useRevenueTerms } from "@/hooks/useRevenueTerms";
import CreatorRequestsPanel from "@/components/CreatorRequestsPanel";
import CreatorCalendar from "@/components/CreatorCalendar";
import CreatorProfile from "@/components/CreatorProfile";
import { useCreatorWelcomeBack } from "@/hooks/useCreatorWelcomeBack";

import {
  getCreatorSplitState, formatCountdown, getMilestoneProgress, FOLLOWER_MILESTONE,
  DEFAULT_SPLIT, INCENTIVE_SPLIT,
  type CreatorSplitState,
} from "@/lib/paymentSplit";
import { useCreatorStats } from "@/hooks/useCreatorStats";
import TeaserCarousel from "@/components/TeaserCarousel";
import { useCreatorMedia } from "@/hooks/useCreatorMedia";
import ShareQrCode from "@/components/ShareQrCode";
import CreatorShareActions from "@/components/CreatorShareActions";
import { useCreatorText } from "@/i18n/creator";


const PUBLIC_TEASERS: { id: string; type: "video"; title: string; views: number; date: string; visibility: "public" }[] = [];

const VAULT_CONTENT: { id: string; type: "video" | "photo"; title: string; views: number; date: string; visibility: "locked" }[] = [];

// Real follower list — empty at launch
const FOLLOWERS_LIST: string[] = [];

type Section = "feed" | "overview" | "verification" | "requests" | "media" | "messages" | "calendar" | "drafts" | "profile" | "galaxy" | "settings" | "mypage";
const SECTION_TITLES: Record<Section, string> = { feed: "TEASER FEED", overview: "EARNINGS", verification: "VERIFY ID", requests: "CUSTOM REQUESTS", media: "MEDIA", messages: "MESSAGES", calendar: "CALENDAR", drafts: "PRIVATE DRAFTS", profile: "PROFILE & LOOK", galaxy: "SPACE GALAXY", settings: "SETTINGS", mypage: "MY PAGE" };

const CreatorAnalyticsDashboard = ({ onBack, adminPreview = false, onFeed, onSignInPreview }: { onBack: () => void; adminPreview?: boolean; onFeed?: () => void; onSignInPreview?: () => void }) => {
  const [showMyPage, setShowMyPage] = useState(false);
  const pageTone = usePageTone();
  const ct = useCreatorText();
  const navigate = useNavigate();
  const [rewardPreview, setRewardPreview] = useState<{ usd: number; tokens: number } | null>(null);
  const logoTaps = useRef({ count: 0, lastAt: 0 });
  // Triple-tap the dashboard logo opens the sign-in page preview (pink globe).
  const signInTaps = useRef({ count: 0, lastAt: 0 });
  const handleSignInTap = () => {
    const now = Date.now();
    const count = now - signInTaps.current.lastAt < 1200 ? signInTaps.current.count + 1 : 1;
    signInTaps.current = { count, lastAt: now };
    if (count >= 3) {
      signInTaps.current.count = 0;
      onSignInPreview?.();
    }
  };
  const previewCoinRain = () => {
    const now = Date.now();
    const count = now - logoTaps.current.lastAt < 1500 ? logoTaps.current.count + 1 : 1;
    logoTaps.current = { count, lastAt: now };
    if (count === 3) {
      logoTaps.current.count = 0;
      setRewardPreview({ usd: 180, tokens: 10 });
    }
  };
  const dismissReward = () => { setRewardPreview(null); welcomeBack.dismiss(); };
  const handleLogout = async () => {
    await logActivity("logout", "Creator dashboard");
    onBack();
  };

  const [activeSection, setActiveSection] = useState<Section>(stationVisit(window.location.search) ? "feed" : (dashboardStart(window.location.search, "creator") as Section | null) ?? "verification");
  const [sectionHistory, setSectionHistory] = useState<Section[]>([]);
  const [reactionRevision, setReactionRevision] = useState(0);
  // A picked destination opens at its own start, not at the countdown and setup notice above it.
  const showSectionStart = (id: string) => {
    const start = document.querySelector<HTMLElement>(id === "feed" ? "[data-creator-feed]" : "[data-creator-section-bar]");
    if (start) start.scrollIntoView({ block: "start" }); else window.scrollTo({ top: 0 });
  };
  // Globe menu: the Be Right Back globe picks the section; sign-in starts on the globe.
  useEffect(() => {
    const go = (e: Event) => { const id = (e as CustomEvent<string>).detail; if (isGlobeDestination("creator", id)) { setActiveSection((prev) => { if (prev !== id) setSectionHistory((h) => [...h.slice(-19), prev]); return id as Section; }); requestAnimationFrame(() => showSectionStart(id)); } };
    window.addEventListener(GLOBE_NAV_EVENT, go);
    return () => window.removeEventListener(GLOBE_NAV_EVENT, go);
  }, [adminPreview]);
  const [profileUsername, setProfileUsername] = useState("");
  const [verificationStatus, setVerificationStatus] = useState<"none" | "pending" | "verified" | "failed">("none");
  const [idUploaded, setIdUploaded] = useState(false);
  const [ltcAddress, setLtcAddress] = useState("");
  const [ltcError, setLtcError] = useState("");
  const [ltcSaved, setLtcSaved] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const cameraVideoRef = useRef<HTMLVideoElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [profileAvatar, setProfileAvatar] = useState<AvatarConfig>(DEFAULT_AVATAR);
  const [profilePhotoPath, setProfilePhotoPath] = useState<string | undefined>();
  const [showSafetyModal, setShowSafetyModal] = useState(true);
  const [safetyAgreed, setSafetyAgreed] = useState(false);
  const [safetyChecked, setSafetyChecked] = useState(false);
  const [creatorAgreed, setCreatorAgreed] = useState(false);
  useEffect(() => {
    let off = false;
    supabase.auth.getUser().then(async ({ data }) => {
      const uid = data.user?.id;
      if (!uid) { if (!off) setSafetyChecked(true); return; }
      const { data: rows } = await supabase.from("legal_consents")
        .select("consent_type").eq("user_id", uid).in("consent_type", ["creator_safety", "creator_agreement"]).limit(10);
      if (off) return;
      if (rows?.some((r) => r.consent_type === "creator_safety")) { setSafetyAgreed(true); setShowSafetyModal(false); }
      if (rows?.some((r) => r.consent_type === "creator_agreement")) setCreatorAgreed(true);
      setSafetyChecked(true);
    });
    return () => { off = true; };
  }, []);
  // Sign-in starts on the globe, but only once the required safety and creator agreements are accepted: the globe must never cover them.
  // A link that names a page (from the game back to the profile) opens that page instead of the globe.
  const openedGlobe = useRef(!!dashboardStart(window.location.search, "creator"));
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadMsg, setUploadMsg] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const teaserInputRef = useRef<HTMLInputElement>(null);
  const mediaTargetRef = useRef<MediaBucket>("teasers");
  const [librarySlot, setLibrarySlot] = useState<"regular" | "early_access">("regular");

  // Loyalty gift state
  const [showLoyaltyModal, setShowLoyaltyModal] = useState(false);
  const [loyaltySearch, setLoyaltySearch] = useState("");
  const [loyaltyTarget, setLoyaltyTarget] = useState<string | null>(null);
  const [loyaltySent, setLoyaltySent] = useState(false);
  const [remainingLoyalty, setRemainingLoyalty] = useState(25);

  const [authUserId, setAuthUserId] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setAuthUserId(data.user?.id ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setAuthUserId(session?.user?.id ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Live KYC status (controls upload gate)
  const [kycStatus, setKycStatus] = useState<"unsubmitted" | "pending" | "flagged" | "approved" | "rejected">("unsubmitted");
  const [uploadEligible, setUploadEligible] = useState(false);
  // A creator who has not sent their ID yet opens on Verify ID every visit; the idle globe is for creators already in review or approved.
  const [kycLoaded, setKycLoaded] = useState(false);
  useEffect(() => {
    if (adminPreview || openedGlobe.current || !safetyChecked || showSafetyModal || !creatorAgreed || !kycLoaded) return;
    openedGlobe.current = true;
    if (kycStatus === "unsubmitted") return;
    window.dispatchEvent(new Event(GLOBE_OPEN_EVENT));
  }, [adminPreview, safetyChecked, showSafetyModal, creatorAgreed, kycLoaded, kycStatus]);
  useEffect(() => {
    if (!authUserId) return;
    let cancelled = false;
    const load = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("verification_status, avatar_config, display_name")
        .eq("user_id", authUserId)
        .maybeSingle();
      if (!cancelled && data?.verification_status) {
        setKycStatus(data.verification_status as any);
      }
      if (!cancelled) setKycLoaded(true);
      const eligibility = await supabase.rpc("can_upload_creator_media", { _creator_id: authUserId });
      if (!cancelled) setUploadEligible(!eligibility.error && eligibility.data === true);
      if (!cancelled && data?.avatar_config) setProfileAvatar(parseAvatarConfig(data.avatar_config));
      if (!cancelled) setProfileUsername(data?.display_name ?? "");
      const { data: publicProfile } = await supabase
        .from("public_profiles")
        .select("profile_photo_path")
        .eq("user_id", authUserId)
        .maybeSingle();
      if (!cancelled) setProfilePhotoPath(publicProfile?.profile_photo_path ?? undefined);
    };
    load();
    const identityRefresh = window.setInterval(load, 15000);
    const channel = supabase
      .channel(`profile_kyc_${authUserId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: `user_id=eq.${authUserId}` },
        (payload: any) => {
          if (payload.new?.verification_status) { setKycStatus(payload.new.verification_status); void load(); }
        })
      .subscribe();
    return () => { cancelled = true; clearInterval(identityRefresh); supabase.removeChannel(channel); };
  }, [authUserId]);

  const liveStats = useCreatorStats();
  const revenueTerms = useRevenueTerms(authUserId);
  const welcomeBack = useCreatorWelcomeBack(authUserId, safetyAgreed);
  const { items: mediaItems, loading: mediaLoading, hasMore: moreMedia, loadMore: loadMoreMedia, error: mediaError, refresh: refreshMedia, insertMedia, renameMedia, setPermanentBuyout, deleteMedia } = useCreatorMedia(authUserId);
  const [editingMediaId, setEditingMediaId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const STATS = [
    { label: "Hearts", value: liveStats.heartCount.toLocaleString(), change: "+0%", icon: Users },
    { label: "Paid Followers", value: liveStats.followerCount.toLocaleString(), change: "All-time unique customers", icon: Users },
    { label: "Total Views", value: liveStats.totalViews.toLocaleString(), change: "+0%", icon: Eye },
    { label: "Bit-Token Revenue", value: `${liveStats.bitTokenRevenue.toFixed(1)} BT`, change: `$${liveStats.totalEarnedUsd.toFixed(0)}`, icon: BarChart3 },
    { label: "Access Escrow", value: `$${(Number(liveStats.escrowHeldUsd)||0).toFixed(2)}`, change: liveStats.nextReleaseAt ? `Next release: ${new Date(liveStats.nextReleaseAt).toLocaleDateString()}` : "Releases after each 14-day period", icon: BarChart3 },
    { label: "Available for LTC Payout", value: `$${(Number(liveStats.pendingBalanceUsd)||0).toFixed(2)}`, change: "Earned balance · excludes held escrow", icon: BarChart3 },
    { label: "Growth Rate", value: `${liveStats.growthRate >= 0 ? "+" : ""}${liveStats.growthRate}%`, change: "vs last month", icon: TrendingUp },
  ];

  const REVENUE_DATA = liveStats.revenueByMonth;
  const TOP_FANS = liveStats.topFans;

  // Request response state

  // Upload page state
  const [uploadTitle, setUploadTitle] = useState("");
  const [allowBuyout, setAllowBuyout] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // LTC help guide modal
  const [showLtcHelp, setShowLtcHelp] = useState(false);

  const [splitState, setSplitState] = useState<CreatorSplitState>(() =>
    getCreatorSplitState("creator-1", 0)
  );
  const [countdown, setCountdown] = useState("");

  // Earnings and countdown come from server-authorized terms, not a local milestone simulation.
  useEffect(() => {
    const active = revenueTerms.expires !== null && revenueTerms.expires > Date.now();
    setSplitState({ creatorId: authUserId ?? "", followerCount: liveStats.followerCount,
      currentSplit: { creator: revenueTerms.vault, platform: 100 - revenueTerms.vault },
      incentiveActive: active, incentiveStartedAt: active && revenueTerms.expires ? revenueTerms.expires - 604800000 : null,
      incentiveEndsAt: revenueTerms.expires, milestoneReached: liveStats.followerCount >= 100000,
      lastMilestone: Math.floor(liveStats.followerCount / 100000) * 100000,
      nextMilestone: (Math.floor(liveStats.followerCount / 100000) + 1) * 100000 });
  }, [liveStats.followerCount, authUserId, revenueTerms]);

  const milestoneProgress = getMilestoneProgress(splitState.followerCount);

  useEffect(() => {
    if (!splitState.incentiveActive || !splitState.incentiveEndsAt) return;
    const endsAt = splitState.incentiveEndsAt;
    const interval = setInterval(() => {
      const remaining = endsAt - Date.now();
      if (remaining <= 0) {
        setSplitState((prev) => ({ ...prev, incentiveActive: false }));
        setCountdown("");
        clearInterval(interval);
      } else {
        setCountdown(formatCountdown(remaining));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [splitState.incentiveActive, splitState.incentiveEndsAt]);

  // Load existing creator profile so the Verify form is pre-filled
  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data) {
        setProfileUsername(data.display_name ?? "");
      }
    })();
  }, []);

  // Camera helpers for ID verification
  const startCamera = async () => {
    setShowCamera(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      cameraStreamRef.current = stream;
      if (cameraVideoRef.current) cameraVideoRef.current.srcObject = stream;
    } catch {
      setShowCamera(false);
      alert("Camera access denied. Please allow camera access to verify your ID.");
    }
  };
  const capturePhoto = () => {
    if (!cameraVideoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = cameraVideoRef.current.videoWidth;
    canvas.height = cameraVideoRef.current.videoHeight;
    canvas.getContext("2d")?.drawImage(cameraVideoRef.current, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    setCapturedImage(dataUrl);
    stopCamera();
    setIdUploaded(true);
    setVerificationStatus("pending");
  };
  const stopCamera = () => {
    cameraStreamRef.current?.getTracks().forEach(t => t.stop());
    cameraStreamRef.current = null;
    setShowCamera(false);
  };

  // KYC launcher — directs creators to the Yoti check in the Creator Studio.
  const launchOndato = () => {
    setVerificationStatus("pending");
    toast("Verification in progress", {
      description: "Use Identity Verification in the Creator Studio to submit your ID and holding photo for review.",
      duration: 4000,
    });
  };



  // LTC address validation
  const validateLtcAddress = (val: string) => {
    if (!val) return "";
    if (/^(ltc1|[LM3])[a-zA-HJ-NP-Z0-9]{25,62}$/.test(val)) return "";
    return "Invalid LTC address. Must start with L, M, or ltc1.";
  };

  const maxEarned = Math.max(1, ...REVENUE_DATA.map((d) => d.earned));

  const sections: { id: Section; label: string }[] = [
    { id: "overview", label: "ANALYTICS" },
    { id: "verification", label: "VERIFY" },
    { id: "requests", label: "REQUESTS" },
    { id: "calendar", label: "CALENDAR" },
    { id: "media", label: "MEDIA" },
    { id: "drafts", label: "DRAFTS" },
  ];

  const handleProfileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setProfileImage(url);
    }
  };


  const runProgress = () => {
    setUploadProgress(0);
    const interval = setInterval(() => {
      setUploadProgress((p) => {
        if (p >= 90) { clearInterval(interval); return p; }
        return p + 10;
      });
    }, 150);
    return interval;
  };

  const requireTitle = (): string | null => {
    const t = uploadTitle.trim();
    if (!t) {
      const msg = "Please add a title before uploading.";
      setUploadMsg(`Upload failed: ${msg}`);
      toast.error(msg);
      return null;
    }
    return t;
  };

  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const bucket = mediaTargetRef.current;
    if (bucket === "vault" && librarySlot === "early_access" && !file.type.startsWith("video/")) {
      toast.error("The fifth slot is for a video only."); e.target.value = ""; return;
    }
    const title = requireTitle();
    if (!title) { e.target.value = ""; return; }
    if (!authUserId) {
      const msg = "You must be signed in to upload.";
      setUploadMsg(`Upload failed: ${msg}`);
      toast.error(msg);
      e.target.value = "";
      return;
    }
    setUploading(bucket);
    setUploadMsg("");
    const interval = runProgress();
    const uploadToastId = toast.loading(`Uploading "${title}"…`, {
      description: "Please wait — don't close this tab.",
      duration: Infinity,
    });
    const result = await uploadMedia(file, bucket, authUserId, undefined, (message, percent) => {
      clearInterval(interval);
      setUploadProgress(percent);
      setUploadMsg(message);
      toast.loading(message, { id: uploadToastId });
    });
    clearInterval(interval);
    setUploadProgress(100);
    if ("error" in result) {
      setUploadMsg(`Upload failed: ${result.error}`);
      toast.error(`Upload failed: ${result.error}`, { id: uploadToastId, description: undefined, duration: 4000 });
    } else {
      const dbResult = await insertMedia({
        bucket,
        storage_path: result.path,
        title,
        media_type: file.type.startsWith("image/") ? "photo" : "video",
        allow_permanent_buyout: librarySlot === "regular" && allowBuyout,
        library_slot: bucket === "vault" ? librarySlot : "regular",
      });
      if ("error" in dbResult) {
        const cleanup = await cleanupMedia(bucket, result.path);
        setUploadMsg(`Upload failed: ${dbResult.error}`);
        toast.error(cleanup.error ? "File saved but listing failed. Contact support before uploading again." : "Upload not completed. Please retry.", { id: uploadToastId, duration: 4000 });
      } else {
        setUploadMsg(`✓ "${title}" uploaded to ${bucket === "vault" ? "Private Vault" : "teaser feed Media"}`);
        toast.success(`"${title}" uploaded`, { id: uploadToastId, description: undefined, duration: 4000 });
      }
      setUploadTitle("");
    }
    setTimeout(() => { setUploading(null); setUploadProgress(0); }, 800);
    e.target.value = "";
  };

  const handleTeaserUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const title = requireTitle();
    if (!title) { e.target.value = ""; return; }
    if (!authUserId) {
      const msg = "You must be signed in to upload.";
      setUploadMsg(`Upload failed: ${msg}`);
      toast.error(msg);
      e.target.value = "";
      return;
    }
    setUploading("teasers");
    setUploadMsg("");
    const interval = runProgress();
    const uploadToastId = toast.loading(`Uploading feed post "${title}"…`, {
      description: "Please wait — don't close this tab.",
      duration: Infinity,
    });
    const result = await uploadMedia(file, "teasers", authUserId, undefined, (message, percent) => {
      clearInterval(interval);
      setUploadProgress(percent);
      setUploadMsg(message);
      toast.loading(message, { id: uploadToastId });
    });
    clearInterval(interval);
    setUploadProgress(100);
    if ("error" in result) {
      setUploadMsg(`Upload failed: ${result.error}`);
      toast.error(`Feed post upload failed: ${result.error}`, { id: uploadToastId, description: undefined, duration: 4000 });
    } else {
      const dbResult = await insertMedia({
        bucket: "teasers",
        storage_path: result.path,
        title,
        media_type: file.type.startsWith("image/") ? "photo" : "video",
      });
      if ("error" in dbResult) {
        const cleanup = await cleanupMedia("teasers", result.path);
        setUploadMsg(`Upload failed: ${dbResult.error}`);
        toast.error(cleanup.error ? "File saved but listing failed. Contact support before uploading again." : "Upload not completed. Please retry.", { id: uploadToastId, duration: 4000 });
      } else {
        setUploadMsg(`✓ "${title}" feed post uploaded.`);
        toast.success("Feed post uploaded", { id: uploadToastId, description: undefined, duration: 4000 });
      }
      setUploadTitle("");
    }
    setTimeout(() => { setUploading(null); setUploadProgress(0); }, 800);
    e.target.value = "";
  };

  const startRename = (id: string, current: string) => {
    setEditingMediaId(id);
    setEditingTitle(current);
  };

  const saveRename = async () => {
    if (!editingMediaId) return;
    const r = await renameMedia(editingMediaId, editingTitle.trim());
    if ("error" in r) toast.error(r.error);
    else toast.success("Title updated");
    setEditingMediaId(null);
    setEditingTitle("");
  };

  const removeMediaItem = async (id: string, bucket: "teasers" | "vault", path: string) => {
    const r = await deleteMedia(id, bucket, path);
    if ("error" in r) toast.error(r.error);
    else toast.success("Video removed");
  };

  const triggerMediaUpload = (bucket: MediaBucket) => {
    mediaTargetRef.current = bucket;
    mediaInputRef.current?.click();
  };

  const filteredFollowers = FOLLOWERS_LIST.filter(f =>
    f.toLowerCase().includes(loyaltySearch.toLowerCase())
  );

  if (!adminPreview && showSafetyModal && !safetyAgreed) {
    if (!safetyChecked) return null;
    return <CreatorSafetyModal onAgree={() => {
      setSafetyAgreed(true); setShowSafetyModal(false);
      if (authUserId) {
        supabase.from("legal_consents").insert({
          user_id: authUserId,
          consent_type: "creator_safety",
          consent_text: "Agreed to the Safety & Integrity Protocol and Terms of Service.",
          terms_version: "2.0",
          user_agent: navigator.userAgent,
        }).then(() => {});
      }
    }} />;
  }

  if (!adminPreview && safetyChecked && authUserId && !creatorAgreed) {
    return <CreatorAgreementModal onAgree={async () => {
      const { error } = await supabase.from("legal_consents").insert({
        user_id: authUserId,
        consent_type: "creator_agreement",
        consent_text: CREATOR_AGREEMENT_TEXT,
        terms_version: CREATOR_AGREEMENT_VERSION,
        user_agent: navigator.userAgent,
      });
      if (error) throw error;
      // A creator who just agreed starts on ID verification; the idle-looking globe would read as the site being down.
      openedGlobe.current = true;
      setCreatorAgreed(true);
    }} />;
  }

  const mediaUploadInput = (
    <>
      <input ref={mediaInputRef} type="file" accept="image/*,video/*" className="hidden" onChange={handleMediaUpload} />
      <input ref={teaserInputRef} type="file" accept="image/*,video/mp4,video/webm,video/quicktime" className="hidden" onChange={handleTeaserUpload} />
    </>
  );

  return (
    <div className="dtt-dashboard dtt-page mobile-scroll-shell relative isolate" style={{ "--page-tone": pageTone } as CSSProperties}>
      {!adminPreview && <PersonalSkyBackdrop />}
      {/* Same opening as every member page: Back to Globe, then the title card. */}
      <div data-creator-section-bar className={`sticky ${adminPreview ? "top-9 scroll-mt-9" : "top-0"} z-30 mb-4 flex flex-wrap items-center justify-start gap-4 border-b border-border bg-background/95 px-4 py-2 backdrop-blur-md`}>
        <Button variant="ghost" className="h-10 gap-2 px-0 text-sm font-bold" onClick={() => window.dispatchEvent(new Event(GLOBE_OPEN_EVENT))}><ArrowLeft className="h-4 w-4" />Back to Globe</Button>
        {sectionHistory.length > 0 && <Button variant="outline" size="sm" aria-label="Go back" onClick={() => { const prev = sectionHistory[sectionHistory.length - 1]; setSectionHistory((h) => h.slice(0, -1)); setActiveSection(prev); window.scrollTo({ top: 0 }); }}>PREVIOUS</Button>}
        <div className="ml-auto"><LanguageToggle /></div>
      </div>
      {/* The same title card as the teaser feed, which carries its own. */}
      {activeSection !== "feed" && <div className="mx-auto mb-4 w-full max-w-xl px-3 sm:px-4"><PageTitleCard title={SECTION_TITLES[activeSection]} /></div>}
      {activeSection === "feed" && <div data-creator-feed className={adminPreview ? "scroll-mt-9" : undefined}><NewsFeed role="creator" countryFilter={stationVisit(window.location.search) ?? undefined} />
        {/* Passive announcement: billboards are planned, nothing is booked or sold here. */}
        <div className="mx-auto mt-4 w-full max-w-xl px-3 sm:px-4"><div className="rounded-2xl border border-primary/40 bg-card p-4" data-testid="creator-billboard-note">
          <h3 className="text-xs font-bold tracking-widest text-primary">GAME BILLBOARDS</h3>
          <p className="mt-2 text-sm text-foreground">Gamers in DTT Space Galaxy will be able to see you on the billboards around your country's space station.</p>
          <p className="mt-2 text-xs text-muted-foreground">Every country has its own billboards, where creators and companies can advertise to bring in more fans.</p>
        </div></div>
      </div>}
      {activeSection === "drafts" && authUserId && <div className="px-4"><CreatorDrafts userId={authUserId} approved={uploadEligible} /></div>}
      {authUserId && <FoundingCongrats userId={authUserId} />}
      <CreatorWelcomeBack summary={rewardPreview ?? welcomeBack.summary} preview={rewardPreview !== null} onDismiss={dismissReward} onAnalytics={() => {
        dismissReward();
        setActiveSection("overview");
        window.scrollTo({ top: 0, behavior: "auto" });
      }} />
      {mediaUploadInput}
      {showMyPage && profileUsername && (
        <div className={`fixed inset-x-0 bottom-0 ${adminPreview ? "top-9" : "top-0"} z-[80] overflow-y-auto bg-background`}>
          <CreatorProfile creatorName={profileUsername} onBack={() => setShowMyPage(false)} />
        </div>
      )}
      <CreatorLaunchCountdown compact hideGlobe />
      {!uploadEligible && <div className="mx-4 mt-4 rounded-md border border-primary/40 bg-background/80 p-3 backdrop-blur-sm"><p className="text-sm font-semibold text-primary">{kycStatus === "rejected" ? "Account Verification Declined — Publishing and draft uploads are unavailable." : "Private creator setup — Complete identity review first. Eligible accounts can prepare private drafts; publishing also requires age-at-recording evidence and content-specific consent for everyone appearing."}</p><div className="mt-1 flex flex-wrap gap-x-4"><Button variant="link" className="h-auto min-h-11 whitespace-normal px-0 py-2 text-left" onClick={() => setActiveSection("verification")}>OPEN IDENTITY VERIFICATION</Button><Button variant="link" className="h-auto min-h-11 whitespace-normal px-0 py-2 text-left" onClick={() => setActiveSection("drafts")}>PRIVATE DRAFTS</Button><Button variant="link" className="h-auto min-h-11 whitespace-normal px-0 py-2 text-left" onClick={() => setActiveSection("overview")}>VIP WAITING LIST</Button></div></div>}
      {/* Account row: portrait, feed, my page, wallet, log out */}
      <div className="px-4 pt-4 pb-3 flex flex-wrap items-center gap-2">
        <div className="contents">
          {adminPreview ? (
            <Button variant="ghost" size="icon" className="h-10 w-10 rounded-full p-0" aria-label="DTT celebration preview" title="Triple-tap to preview coin rain" onClick={previewCoinRain}>
              <ProfileAvatar config={DEFAULT_AVATAR} label="DTT" className="h-10 w-10 border-primary/50" />
            </Button>
          ) : (
            <button onClick={handleSignInTap} className="cursor-pointer select-none rounded-full" aria-label="DTT">
              <ProfileAvatar config={profileAvatar} creatorPhotoPath={profilePhotoPath} label={profileUsername || "Creator"} className="h-10 w-10 border-primary/50" />
            </button>
          )}
        </div>
        <div className="contents">
          <button
            onClick={() => { setActiveSection("feed"); window.scrollTo({ top: 0 }); }}
            className="flex items-center gap-1.5 min-h-10 h-auto px-3 py-1.5 rounded-full bg-primary/15 border border-primary/40 text-primary text-[10px] font-bold tracking-widest hover:bg-primary/25 transition-colors"
            aria-label="Browse the teaser feed"
          >
            <Play className="w-3.5 h-3.5" />
            TEASER FEED
          </button>
            <Button
              variant="ghost"
              onClick={() => {
                if (!profileUsername) {
                  toast.error("Set your display name in Profile first, then you can preview your page.");
                  return;
                }
                // Before approval there is no public page: the same "not live yet" note as the My Page destination, never an empty library.
                if (kycStatus !== "approved" && !adminPreview) { setActiveSection("mypage"); return; }
                setShowMyPage(true);
              }}
              className="flex items-center gap-1.5 min-h-10 h-auto px-3 py-1.5 rounded-full bg-primary/15 border border-primary/40 text-primary text-[10px] font-bold tracking-widest hover:bg-primary/25 transition-colors"
              aria-label="Preview how customers see my page"
            >
              <Eye className="w-3.5 h-3.5" />
              MY PAGE
            </Button>
          <WalletIndicator />
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 min-h-10 h-auto px-3 py-1.5 rounded-full bg-destructive/15 border border-destructive/30 text-destructive text-[10px] font-bold tracking-widest hover:bg-destructive/25 transition-colors"
            aria-label="Log out of creator dashboard"
          >
            <LogOut className="w-3.5 h-3.5" />
            LOG OUT
          </button>
        </div>
      </div>


      {!adminPreview && activeSection === "overview" && <CreatorVipInterest creatorId={authUserId} />}
      {/* Payment Split Banner */}
      {activeSection === "overview" && <div className="mx-4 mb-4 bg-card border border-primary/30 rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold tracking-wider text-foreground">REVENUE SPLIT</span>
          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
            splitState.incentiveActive
              ? "bg-primary/20 text-primary border border-primary/30"
              : "bg-secondary text-muted-foreground"
          }`}>
            {splitState.currentSplit.creator}/{splitState.currentSplit.platform}
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-secondary overflow-hidden mb-2">
          <div
            className="h-full bg-primary rounded-full neon-glow-sm transition-all duration-500"
            style={{ width: `${splitState.currentSplit.creator}%` }}
          />
        </div>
        <div className="flex justify-between text-[10px] text-muted-foreground">
          <span>Creator: {splitState.currentSplit.creator}%</span>
          <span>Platform: {splitState.currentSplit.platform}%</span>
        </div>
        {splitState.incentiveActive && countdown && (
          <div className="mt-3 bg-primary/10 border border-primary/20 rounded-lg p-3 text-center space-y-1">
            <p className="text-xs font-bold text-primary tracking-wider">⚡ 92/8 POWER WEEK ACTIVE</p>
            <p className="text-2xl font-bold text-primary font-mono">{countdown}</p>
            <p className="text-[10px] text-muted-foreground">Power Week uses 92/8 of the $20 token value ($18.40 to you). After seven days your applicable lifetime baseline resumes; founding and annual awards are preserved.</p>
          </div>
        )}
        {revenueTerms.pass !== "NONE" && revenueTerms.vault < 95 && (
          <p className="mt-3 text-xs font-bold text-primary text-center tracking-wider">{revenueTerms.pass === "ELITE_PASS" ? "ELITE PASS · 93/7 FOR LIFE" : "PRO PASS · 92/8 FOREVER"}</p>
        )}
        {revenueTerms.vault === 100 && <p className="mt-3 text-xs font-bold text-primary text-center">FOUNDING PLACE #1 · 100/0 FOR YEAR ONE</p>}
        {revenueTerms.vault === 95 && <p className="mt-3 text-xs font-bold text-gold text-center">95/5 FOR LIFE · FOUNDING #1 AFTER YEAR ONE OR ANNUAL COUNTRY AWARD</p>}
        {revenueTerms.vault === 91 && <p className="mt-3 text-xs font-bold text-primary text-center">FOUNDING PLACES #2–#10 · 91/9 FOR LIFE</p>}
        {!splitState.incentiveActive && revenueTerms.pass === "NONE" && revenueTerms.vault < 95 && (
          <div className="mt-3 space-y-2">
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>Paid followers toward next 100K milestone</span>
              <span>{splitState.followerCount.toLocaleString()} / {splitState.nextMilestone.toLocaleString()}</span>
            </div>
            <div className="w-full h-3 rounded-full bg-secondary overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary to-primary/60 rounded-full transition-all duration-500"
                style={{ width: `${milestoneProgress}%` }}
              />
            </div>
            <p className="text-[10px] text-muted-foreground text-center">
              Each paying library customer counts once. Renewals, likes, hearts, tips and entry passes do not count toward this milestone.
            </p>
          </div>
        )}
      </div>}

      <DttFutureAnnouncement />

      {/* Strategy Tip */}
      {activeSection === "media" && <div className="mx-4 mb-4">
        <div className="bg-gradient-to-r from-primary/10 to-gold/10 border border-primary/30 rounded-xl p-3">
          <div className="flex items-center gap-2 mb-1">
            <Lightbulb className="w-4 h-4 text-gold" />
            <h4 className="text-xs font-bold text-foreground">Strategy Tip</h4>
          </div>
          <p className="text-[10px] text-muted-foreground">Post full videos, photos, and updates to your country’s teaser feed. Fans can watch the complete post, then unlock your private vault with 1 Bit-Token for 14 days.</p>
        </div>
      </div>}

      {activeSection === "messages" && authUserId && <TopFansSection creatorId={authUserId} creatorName={profileUsername || "Creator"} initiallyOpen />}
      {activeSection === "calendar" && authUserId && <CreatorCalendar userId={authUserId} onRequests={() => setActiveSection("requests")} onMedia={() => setActiveSection("media")} />}
      {/* Analytics Overview */}
      {activeSection === "overview" && (
        <div className="px-4 space-y-4">
          <CreatorFanInsights creatorId={authUserId} />
          <CreatorEarningsBreakdown creatorId={authUserId} />
          <LifetimeUpgradeStore creatorId={authUserId} />
          <div className="grid grid-cols-2 gap-3">
            {STATS.map((stat) => (
              <div key={stat.label} className="bg-card border border-border rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <stat.icon className="w-4 h-4 text-primary" />
                  <span className="text-xs text-muted-foreground">{stat.label}</span>
                </div>
                <p className="text-xl font-bold text-foreground">{stat.value}</p>
                <span className="text-xs text-green-400">{stat.change} this week</span>
              </div>
            ))}
          </div>

          {/* Revenue Chart */}
          <div className="bg-card border border-border rounded-xl p-4">
            <h3 className="text-sm font-semibold text-foreground mb-1">Bit-Token Revenue</h3>
            <p className="text-xs text-muted-foreground mb-4">Earned vs. Withdrawn</p>
            <div className="flex items-end gap-3 h-36">
              {REVENUE_DATA.map((d) => (
                <div key={d.month} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full flex items-end gap-0.5" style={{ height: "100%" }}>
                    <div className="flex-1 rounded-t bg-primary/80 neon-glow-sm" style={{ height: `${(d.earned / maxEarned) * 100}%` }} />
                    <div className="flex-1 rounded-t bg-gold/60" style={{ height: `${(d.withdrawn / maxEarned) * 100}%` }} />
                  </div>
                  <span className="text-[10px] text-muted-foreground">{d.month}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-4 mt-3">
              <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-sm bg-primary/80" /><span className="text-[10px] text-muted-foreground">Earned</span></div>
              <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-sm bg-gold/60" /><span className="text-[10px] text-muted-foreground">Withdrawn</span></div>
            </div>
          </div>

          {/* Top Fan List */}
          <div className="bg-card border border-gold/30 rounded-xl p-4 gold-glow">
            <div className="flex items-center gap-2 mb-3">
              <Crown className="w-5 h-5 text-gold" />
              <h3 className="text-sm font-bold text-foreground">Top 5 Spenders</h3>
            </div>
            <div className="space-y-2">
              {TOP_FANS.map(fan => (
                <Button key={fan.rank} variant="ghost" aria-label={`View messages with ${fan.name}`} onClick={() => setActiveSection("messages")} className="flex w-full items-center gap-3 px-0">
                  <span className={`text-sm font-bold w-5 text-right ${fan.rank <= 3 ? "text-gold" : "text-muted-foreground"}`}>{fan.rank}</span>
                  <ProfileAvatar label={fan.name} className="h-7 w-7" />
                  <span className="text-xs text-foreground flex-1">@{fan.name}</span>
                  <span className="text-xs font-bold text-gold">${fan.spent}</span>
                </Button>
              ))}
            </div>
          </div>

          {/* QR Code Section */}
          {(() => {
            const handle = (profileUsername || "").trim().replace(/^@/, "").toLowerCase();
            const vaultUrl = handle
              ? `https://dropthatthing.com/creator/${encodeURIComponent(handle)}`
              : "https://dropthatthing.com";
            return (
              <div className="bg-card border border-border rounded-xl p-4 text-center">
                <h3 className="text-sm font-bold text-foreground mb-2">SHARE MY VAULT</h3>
                <CreatorShareActions creatorName={profileUsername || ""} />
                <ShareQrCode value={vaultUrl} filename={`dtt-vault-${handle || "qr"}.png`} label="Creator vault QR code" />
                <p className="text-[10px] text-muted-foreground mb-2 break-all">
                  {handle ? `dropthatthing.com/creator/${handle}` : "Set your username to personalize this link"}
                </p>
              </div>
            );
          })()}

          {/* Recent Activity */}
          {adminPreview && <div className="bg-card border border-border rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-semibold text-foreground">Recent Activity</h3>
            <p className="text-xs text-muted-foreground">Sample activity — not recorded earnings or customer purchases.</p>
            {[
              { text: "New vault unlock — Cosplay Vault", time: "2m ago", icon: CheckCircle },
              { text: "Custom request received — $500", time: "15m ago", icon: CreditCard },
              { text: "+124 new followers today", time: "1h ago", icon: Users },
            ].map((a, i) => (
              <div key={i} className="flex items-center gap-3">
                <a.icon className="w-4 h-4 text-primary flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-sm text-foreground">{a.text}</p>
                  <p className="text-xs text-muted-foreground">{a.time}</p>
                </div>
              </div>
            ))}
          </div>}

          <SuggestionBox />
        </div>
      )}

      {/* Profile & Look */}
      {(activeSection === "profile" || activeSection === "galaxy") && (
        <div className="px-4 space-y-4">
          <IdentityTabs tab={activeSection === "galaxy" ? "pilot" : "feed"} onTab={(tab) => setActiveSection(tab === "pilot" ? "galaxy" : "profile")} />
          {activeSection === "profile" && <>
            {/* Profile Info — required before going live */}
            <div className="bg-card border border-border rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <Users className="w-5 h-5 text-primary" />
                <h3 className="text-base font-semibold text-foreground">Teaser feed profile</h3>
              </div>
              <p className="text-xs text-muted-foreground mb-3">Build the private identity fans see throughout DTT. Your email and legal name are never shown.</p>
              <ProfileIdentityEditor compact creator onSaved={(handle, avatar) => { setProfileUsername(handle); setProfileAvatar(avatar); }} />
            </div>
            {authUserId && (
              <div className="bg-card border border-border rounded-xl p-4">
                <CreatorProfilePhotoGallery creatorId={authUserId} uploadAllowed={uploadEligible} onPrepareDrafts={() => setActiveSection("drafts")} onActiveChange={setProfilePhotoPath} />
                <CreatorBackdropPicker />
              </div>
            )}
          </>}
          {activeSection === "galaxy" && <GalaxyPilotCard />}
        </div>
      )}

      {/* Verification Center */}
      {activeSection === "verification" && (
        <div className="px-4 space-y-4">
          {/* ID Verification — manual KYC */}
          <div className="bg-card border border-border rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <Shield className="w-5 h-5 text-primary" />
              <h3 className="text-base font-semibold text-foreground">Identity Verification</h3>
            </div>
            <p className="text-xs text-muted-foreground mb-4">
              Plan about 5–10 minutes with your government ID, a handwritten note and your phone camera ready. Complete four required steps, then DTT manually reviews everything before publishing. Private drafts remain separate from your public library.
            </p>
            {authUserId && (
              <CreatorIdVerification userId={authUserId} onApproved={() => setKycStatus("approved")} />
            )}
          </div>

          {authUserId && <CreatorParticipants userId={authUserId} />}
          <CreatorConsentWithdrawal />
        </div>
      )}

      {/* Payout setup lives with earnings */}
      {activeSection === "overview" && (
        <div className="mt-4 px-4 space-y-4">
          {/* Payout Wallet Address (LTC) */}
          <div className="bg-card border border-border rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <CreditCard className="w-5 h-5 text-primary" />
              <h3 className="text-base font-bold text-foreground uppercase tracking-wider">Payout Wallet Address (LTC)</h3>
            </div>
            <div className="bg-secondary/50 rounded-xl p-4 mb-4 text-center">
              <p className="text-xs text-muted-foreground mb-1">Min. payout: $50.00 · Settlements take 4–5 business days</p>
            </div>
          </div>
          <CreatorPayoutMethod />
        </div>
      )}

      {/* Settings */}
      {activeSection === "settings" && (
        <div className="px-4 space-y-4">
          <div className="bg-card border border-border rounded-xl p-4"><WelcomePopupSwitch label="Show Welcome Back popup on login" /></div>
          <div className="bg-card border border-border rounded-xl p-4 space-y-3">
            <h3 className="text-base font-semibold text-foreground">Add to Lock/Home Screen</h3>
            <LockScreenWallpaper />
          </div>
          <div className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-foreground">Language Preferences</h3>
            <LanguageToggle />
          </div>
          <Button variant="outline" className="w-full h-auto min-h-11 whitespace-normal" onClick={() => { setActiveSection("profile"); window.scrollTo({ top: 0 }); }}>THEME & GALAXY CUSTOMIZATION</Button>
          <Button variant="outline" className="w-full" onClick={handleLogout}>LOG OUT</Button>
        </div>
      )}

      {/* My Page — how customers see this creator */}
      {activeSection === "mypage" && (kycStatus !== "approved" && !adminPreview ? (
        <div className="px-4">
          <div className="space-y-3 rounded-xl border border-border bg-card p-4">
            <h3 className="text-base font-semibold text-foreground">Your public page is not live yet</h3>
            <p className="text-sm text-muted-foreground">Customers can see your page once your ID is approved. Until then you can set up your name, picture and private drafts.</p>
            <Button variant="neon" className="w-full" onClick={() => setActiveSection("verification")}>GO TO VERIFY ID</Button>
          </div>
        </div>
      ) : profileUsername ? (
        <div className="fixed inset-0 z-[80] overflow-y-auto bg-background">
          <CreatorProfile creatorName={profileUsername} onBack={() => { setActiveSection("profile"); window.dispatchEvent(new Event(GLOBE_OPEN_EVENT)); }} />
        </div>
      ) : (
        <div className="px-4">
          <div className="bg-card border border-border rounded-xl p-4 space-y-3">
            <p className="text-sm text-foreground">Set your display name in Profile & Look first, then you can preview your page.</p>
            <Button className="w-full" onClick={() => setActiveSection("profile")}>OPEN PROFILE & LOOK</Button>
          </div>
        </div>
      ))}


      {/* Request Vault — Creator Response */}
      {activeSection === "requests" && (
        <div className="px-4 space-y-4">
          <CreatorRequestsPanel />
          {authUserId && <CreatorCalendar userId={authUserId} onRequests={() => setActiveSection("requests")} onMedia={() => setActiveSection("media")} />}
          <Button variant="outline" className="w-full h-auto min-h-10 whitespace-normal" onClick={() => setActiveSection("messages")}>MESSAGES — TOP 10 FANS</Button>
        </div>
      )}

      {/* Media Manager — Simplified 3-step Upload */}
      {activeSection === "media" && (
        <div className="px-4 space-y-6">
          <Button variant="outline" className="w-full" onClick={() => { setActiveSection("drafts"); window.scrollTo({ top: 0 }); }}>PRIVATE DRAFTS</Button>
          <div className="border-b border-primary/40 pb-4">
            <p className="text-sm text-primary font-bold leading-relaxed">{ct.teaser_tip}</p>
          </div>
          {!uploadEligible && (
            <>
              <div className="border-b border-border pb-4 space-y-3">
                <h3 className="text-base font-bold text-foreground">{kycStatus === "rejected" ? "PUBLISHING AND UPLOADS LOCKED" : "PRIVATE PREPARATION"}</h3>
                <p className="text-sm text-muted-foreground">
                  {kycStatus === "rejected"
                    ? "Your last submission was declined. Return to verification to correct your submission; new uploads remain unavailable."
                    : "Prepare your profile photos, feed posts and private vault videos privately. Customers cannot see your page or drafts before DTT approves your identity. Each video also needs participant and content approval before it can go live."}
                </p>
                <Button variant="outline" onClick={() => setActiveSection("verification")}>
                  EDIT PAGE / VERIFY ID
                </Button>
              </div>
              {authUserId && <CreatorDrafts userId={authUserId} approved={false} />}
            </>
          )}
          {uploadEligible && <>
          <CreatorReactionSetting onSaved={() => setReactionRevision(value => value + 1)} />
          {/* Step 1: Title */}
          <div className="bg-card border border-primary/30 rounded-2xl p-5 space-y-4">
            <h3 className="text-base font-bold text-foreground tracking-wider">{ct.upload_video}</h3>
            <p className="text-xs text-muted-foreground -mt-2">{ct.upload_steps}</p>

            <div className="space-y-2">
              <label htmlFor="upload-title" className="text-xs font-bold text-muted-foreground tracking-wider">{ct.step_title}</label>
              <input
                id="upload-title"
                type="text"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder={ct.title_ph}
                className="w-full bg-secondary rounded-xl px-4 py-3 text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>

            {/* Step 2: Public feed media; the storage bucket keeps its existing teasers name. */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-muted-foreground tracking-wider">{ct.step_teaser}</label>
              <Button
                variant="neon"
                size="lg"
                className="w-full text-base font-bold h-14"
                onClick={() => teaserInputRef.current?.click()}
                disabled={!!uploading}
              >
                <Upload className="w-5 h-5 mr-1" />
                {uploading === "teasers" ? ct.uploading_teaser : ct.upload_teaser}
              </Button>
              <p className="text-[10px] text-muted-foreground">{ct.teaser_hint}</p>
            </div>

            {/* Step 3: Full Video */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-muted-foreground tracking-wider">{ct.step_full}</label>
              <div className="flex items-start gap-2 bg-gold/10 border border-gold/40 rounded-xl px-3 py-2.5">
                <Lightbulb className="w-4 h-4 text-gold shrink-0 mt-0.5" />
                <p className="text-xs text-gold font-bold leading-snug">Your library includes up to four long videos. The separate fifth video stays behind its own paywall: one Bit-Token unlocks it early and adds another 14 days.</p>
              </div>
              <label className="block text-xs text-muted-foreground">Video placement
                <select aria-label="Video placement" value={librarySlot} onChange={e => setLibrarySlot(e.target.value === "early_access" ? "early_access" : "regular")} className="mt-2 w-full rounded-md border border-input bg-background text-foreground p-3">
                  <option value="regular">Regular library — up to 4 videos</option>
                  <option value="early_access">Fifth video — Coming next week</option>
                </select>
              </label>
              <Button
                variant="gold"
                size="lg"
                className="w-full text-base font-bold h-14"
                onClick={() => triggerMediaUpload("vault")}
                disabled={!!uploading}
              >
                <Lock className="w-5 h-5 mr-1" />
                {uploading === "vault" ? ct.uploading_full : ct.upload_full}
              </Button>
              <p className="text-[10px] text-muted-foreground">{ct.full_hint}</p>
              {librarySlot === "regular" && <label className="flex items-start gap-3 bg-secondary rounded-xl px-3 py-3 cursor-pointer">
                <Switch checked={allowBuyout} onCheckedChange={setAllowBuyout} aria-label="Allow Permanent Buyouts (1 Bit-Token)" className="mt-0.5" />
                <span>
                  <span className="block text-xs font-bold text-foreground">Allow Permanent Buyouts (1 Bit-Token)</span>
                  <span className="block text-[10px] text-muted-foreground leading-snug">Allow customers to pay 1 Bit-Token to permanently save this video to their personal vault after the 14-day rotation.</span>
                </span>
              </label>}
            </div>

            {/* Progress bar */}
            {uploading && (
              <div className="space-y-2">
                <div className="flex justify-between text-[10px] text-muted-foreground tracking-wider">
                  <span className="font-bold text-primary">{ct.uploading} — {uploading === "vault" ? ct.full_video : ct.teaser}</span>
                  <span className="font-bold text-primary">{uploadProgress}%</span>
                </div>
                <div className="w-full h-3 rounded-full bg-secondary overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-150 neon-glow-sm"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Status message */}
            {!uploading && uploadMsg && (
              <div className={`rounded-xl p-3 text-center text-xs font-bold tracking-wider ${
                uploadMsg.startsWith("Upload failed")
                  ? "bg-destructive/10 border border-destructive/30 text-destructive"
                  : "bg-green-400/10 border border-green-400/30 text-green-400"
              }`}>
                {uploadMsg}
              </div>
            )}
          </div>

          {/* Live media library — per-video editable titles */}
          {(() => {
            const teasers = mediaItems.filter((m) => m.bucket === "teasers");
            const vaults = mediaItems.filter((m) => m.bucket === "vault");

            const renderRow = (item: typeof mediaItems[number], accent: string) => {
              const isEditing = editingMediaId === item.id;
              return (
                <div key={item.id} className={`bg-card border rounded-lg p-3 flex items-center gap-3 ${item.library_slot === "early_access" ? "fifth-video-frame" : "border-border"}`}>
                  <div className={`w-12 h-12 rounded-lg bg-secondary flex items-center justify-center flex-shrink-0 ${accent}`}>
                    {item.media_type === "video" ? <Video className="w-5 h-5" /> : <Image className="w-5 h-5" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    {isEditing ? (
                      <div className="flex gap-1.5">
                        <input
                          autoFocus
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter") saveRename(); if (e.key === "Escape") { setEditingMediaId(null); setEditingTitle(""); } }}
                          className="flex-1 bg-secondary rounded-md px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                        <button onClick={saveRename} className="text-[10px] font-bold text-primary px-2">SAVE</button>
                      </div>
                    ) : (
                      <>
                        <p className="text-sm font-medium text-foreground truncate">{item.title}</p>
                        {item.library_slot === "early_access" && <p className="text-xs text-primary">Fifth video · Coming next week · Separately paid</p>}
                        <span className="text-[10px] text-muted-foreground">{new Date(item.created_at).toLocaleDateString()} • {item.views} views</span>
                        {item.bucket === "vault" && <ContentEmojiReactions mediaId={item.id} revision={reactionRevision} />}
                        {item.bucket === "vault" && item.library_slot !== "early_access" && (
                          <label className="flex items-center gap-2 mt-1 cursor-pointer">
                            <Switch checked={item.allow_permanent_buyout} onCheckedChange={async (v) => { const r = await setPermanentBuyout(item.id, v); if ("error" in r) toast.error(r.error); }} aria-label="Allow Permanent Buyouts (1 Bit-Token)" className="scale-75 origin-left" />
                            <span className="text-[10px] font-bold text-muted-foreground">Allow Permanent Buyouts (1 Bit-Token)</span>
                          </label>
                        )}
                      </>
                    )}
                  </div>
                  {!isEditing && (
                    <>
                      <button
                        onClick={() => startRename(item.id, item.title)}
                        className="text-[10px] font-bold text-primary hover:text-primary/80 px-2"
                      >EDIT</button>
                      <button
                        onClick={() => removeMediaItem(item.id, item.bucket, item.storage_path)}
                        className="text-muted-foreground hover:text-destructive transition-colors"
                      ><Trash2 className="w-4 h-4" /></button>
                    </>
                  )}
                </div>
              );
            };

            return (
              <>
                {mediaError && <p className="text-sm text-destructive">Couldn’t load your media. <Button variant="outline" onClick={()=>void refreshMedia()}>Try again</Button></p>}
                <TeaserCarousel items={teasers} onRefresh={refreshMedia} onDelete={removeMediaItem} />

                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Lock className="w-4 h-4 text-gold" />
                    <h3 className="text-base font-semibold text-foreground">Your Full Videos</h3>
                  </div>
                  <div className="space-y-2">
                    {vaults.length === 0
                      ? <p className="text-xs text-muted-foreground text-center py-4">No vault videos yet. Upload locked content above — fans pay Bit-Tokens to unlock.</p>
                      : vaults.map((m) => renderRow(m, "text-gold"))}
                  </div>
                  {moreMedia && <Button variant="outline" disabled={mediaLoading} onClick={loadMoreMedia}>{mediaLoading ? "Loading…" : "More media"}</Button>}
                </div>
              </>
            );
          })()}
          </>}
        </div>
      )}

      {/* LTC Help Guide Modal */}
      {showLtcHelp && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md flex items-center justify-center p-4" onClick={() => setShowLtcHelp(false)}>
          <div className="w-full max-w-md bg-card border border-primary/30 rounded-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h2 className="text-sm font-bold text-foreground tracking-wider">HOW TO GET YOUR LITECOIN (LTC) ADDRESS</h2>
              <button onClick={() => setShowLtcHelp(false)} className="text-muted-foreground hover:text-foreground text-sm">✕</button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <ol className="space-y-3 text-foreground/90">
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/20 text-primary font-bold text-xs flex items-center justify-center">1</span>
                  <span>Open your crypto wallet (like <span className="font-bold text-foreground">Exodus</span>, <span className="font-bold text-foreground">Coinbase</span>, or <span className="font-bold text-foreground">Trust Wallet</span>).</span>
                </li>
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/20 text-primary font-bold text-xs flex items-center justify-center">2</span>
                  <span>Search for <span className="font-bold text-foreground">Litecoin (LTC)</span> and tap <span className="font-bold text-foreground">'Receive'</span>.</span>
                </li>
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/20 text-primary font-bold text-xs flex items-center justify-center">3</span>
                  <span>Copy the long string of letters and numbers (usually starts with <span className="font-mono font-bold text-primary">L</span> or <span className="font-mono font-bold text-primary">M</span>).</span>
                </li>
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/20 text-primary font-bold text-xs flex items-center justify-center">4</span>
                  <span>Paste it into the wallet address box above.</span>
                </li>
              </ol>
              <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-3">
                <p className="text-xs font-bold text-destructive">⚠ Never type this by hand.</p>
                <p className="text-xs text-muted-foreground mt-1">If you make a typo, your payment will be lost forever. Always copy and paste.</p>
              </div>
              <Button variant="neon" className="w-full" onClick={() => setShowLtcHelp(false)}>GOT IT</Button>
            </div>
          </div>
        </div>
      )}

      {/* Support footer */}
      <div className="px-4 mt-8 pb-2 text-center">
        <a href="mailto:admin@dttmediallc.com" className="inline-flex min-h-11 items-center gap-1.5 px-2 text-xs text-muted-foreground hover:text-primary transition-colors">
          <Mail className="w-3 h-3" />
          DTT Support: admin@dttmediallc.com
        </a>
      </div>
      <LegalFooter />
    </div>
  );
};

export default CreatorAnalyticsDashboard;
