import ProtectedVideo from "@/components/ProtectedVideo";
import ContentEmojiReactions from "@/components/ContentEmojiReactions";
import { useState, useEffect, useCallback, useRef, type CSSProperties } from "react";
import { usePageTone } from "@/components/PageTitleCard";
import dttCoin from "@/assets/dtt-reward-coin.png";
import { ArrowLeft, BadgeCheck, Crown, Lock, Sparkles, Palette, Heart, DollarSign, Play, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import WalletIndicator from "@/components/WalletIndicator";
import CreatorMediaGrid from "@/components/CreatorMediaGrid";
import CustomRequestModal from "@/components/CustomRequestModal";
import CreatorRequestMenu from "@/components/CreatorRequestMenu";
import { supabase } from "@/integrations/supabase/client";
import { useTokenBalance } from "@/hooks/useTokenBalance";
import { useSubscriptions } from "@/hooks/useSubscriptions";
import { toast } from "@/hooks/use-toast";
import BuyTokensModal from "@/components/BuyTokensModal";
import { formatUnlockCountdown, calculateTokenTip } from "@/lib/tokenEconomy";
import { useProfileBackdrop } from "@/hooks/useProfileBackdrop";
import LivingProfileBackdrop from "@/components/LivingProfileBackdrop";
import { parseAvatarConfig } from "@/components/ProfileAvatar";
import { createPortal } from "react-dom";
import LegalFooter from "@/components/LegalFooter";
import CreatorTeaserAvatar from "@/components/CreatorTeaserAvatar";
import TopFansSection from "@/components/TopFansSection";
import CreatorHeartButton from "@/components/CreatorHeartButton";
import DttToken from "@/components/DttToken";
import { useHeartTotal } from "@/hooks/useHearts";
import { hasLibraryContent } from "@/lib/teaserPlayback";
import { PurchaseAccessNotice } from "@/components/PurchaseAccessNotice";
import { spendableTokens } from "@/lib/accessEscrow";
import AdaptiveTagBadges from "@/components/AdaptiveTagBadges";
import { parseAdaptiveTags, type AdaptiveTag } from "@/lib/adaptiveTags";
import CreatorDebutBadge from "./CreatorDebutBadge";
import IdVerifiedCreatorBadge from "./IdVerifiedCreatorBadge";
import CreatorShareActions from "./CreatorShareActions";
import { creatorNamePattern } from "@/lib/creatorSharing";

interface Vault {
  name: string;
  videoCount: number;
  price: number;
  emoji: string;
}

const CreatorProfile = ({ creatorName, onBack }: { creatorName: string; onBack: () => void }) => {
  const pageTone = usePageTone();
  const [showRequest, setShowRequest] = useState(false);
  const [avatarConfig, setAvatarConfig] = useState<unknown>(null);
  const [profilePhotoPath, setProfilePhotoPath] = useState<string | null>(null);
  const [showTipModal, setShowTipModal] = useState(false);
  const [selectedTip, setSelectedTip] = useState<number | null>(null);
  const [tipSent, setTipSent] = useState(false);
  const [tipNotification, setTipNotification] = useState<string | null>(null);
  const [toss, setToss] = useState<{id: number; count: number; preview: boolean} | null>(null);
  const libraryRef = useRef<HTMLDivElement>(null);
  const [previewTokens, setPreviewTokens] = useState("0");
  const [sequencePending, setSequencePending] = useState(false);
  const finishSequence = useCallback(() => { setSequencePending(false); requestAnimationFrame(() => libraryRef.current?.scrollIntoView({block: "start", behavior: "smooth"})); }, []);
  const previewToss = (count: number) => {
    if (!Number.isSafeInteger(count) || count < 1) return;
    setShowTipModal(false);
    setToss({id: Date.now(), count, preview: true});
  };

  const [isMen, setIsMen] = useState(false);
  const [adaptiveTags, setAdaptiveTags] = useState<AdaptiveTag[]>([]);
  const [vipBadge, setVipBadge] = useState(false);
  const [creatorId, setCreatorId] = useState<string | null>(null);
  const profileBackdrop = useProfileBackdrop(creatorId);
  const [vaultCount, setVaultCount] = useState<number | null>(null);
  const [countError, setCountError] = useState(false);
  const libraryAvailable = hasLibraryContent(vaultCount);
  const [vaultItems, setVaultItems] = useState<{ id: string; title: string; url: string | null; media_type: string; allow_permanent_buyout?: boolean; owned?: boolean; library_slot?: string }[]>([]);
  const [fifth, setFifth] = useState<{id: string; title: string; purchased: boolean} | null>(null);
  const [fifthBusy, setFifthBusy] = useState(false);
  const [mediaRevision, setMediaRevision] = useState(0);
  useEffect(() => {
    setFifth(null);
    if (!creatorId) return;
    let cancelled = false;
    void supabase.rpc("get_creator_fifth_video", {_creator_id: creatorId}).then(({data}) => {if (!cancelled) setFifth(data?.[0] ?? null);});
    return () => {cancelled = true;};
  }, [creatorId, mediaRevision]);
  const [vaultOffset,setVaultOffset]=useState(0);
  const [moreVault,setMoreVault]=useState(false);
  const [vaultError,setVaultError]=useState("");
  const [vaultLoading,setVaultLoading]=useState(false);
  useEffect(()=>{setVaultItems([]);setVaultOffset(0);},[creatorId]);
  const [unlocking, setUnlocking] = useState(false);
  const [accessAck, setAccessAck] = useState(false);
  const [showBuyModal, setShowBuyModal] = useState(false);
  const { balance, bitCents, refresh: refreshBalance } = useTokenBalance();
  const { subs, refresh: refreshSubs } = useSubscriptions();

  const [profileState, setProfileState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  // Resolve creator by display_name
  useEffect(() => {
    let cancel = false;
    (async () => {
      setProfileState("loading");
      const { data, error } = await supabase
        .from("public_profiles")
        .select("user_id, avatar_config, profile_photo_path, vault_side, adaptive_tags")
        .ilike("display_name", creatorNamePattern(creatorName))
        .limit(1)
        .maybeSingle();
      if (!cancel) {
        setProfileState(error ? "error" : data ? "ready" : "missing");
        setCreatorId(data?.user_id ?? null);
        setAvatarConfig(data?.avatar_config ?? null);
        setProfilePhotoPath(data?.profile_photo_path ?? null);
        setIsMen(data?.vault_side === "men");
        setAdaptiveTags(parseAdaptiveTags(data?.adaptive_tags));
      }
    })();
    return () => { cancel = true; };
  }, [creatorName]);

  // Public vault count (so locked users still see how many videos are inside)
  useEffect(() => {
    setVaultCount(null);
    setCountError(false);
    if (!creatorId) return;
    let cancel = false;
    (async () => {
      const { data, error } = await supabase.rpc("get_creator_library_count", { _creator_id: creatorId });
      if (!cancel) { setVaultCount(error ? null : Number(data)); setCountError(!!error); }
    })();
    return () => { cancel = true; };
  }, [creatorId]);

  const heartCount = useHeartTotal(creatorId);
  useEffect(() => {
    let cancelled = false;
    setVipBadge(false);
    if (creatorId) void supabase.rpc("get_creator_vip_status", { _creator_id: creatorId }).then(({ data, error }) => {
      if (!cancelled && !error && data && typeof data === "object" && !Array.isArray(data)) setVipBadge(data.vip_badge === true);
    });
    return () => { cancelled = true; };
  }, [creatorId]);

  const activeSub = creatorId
    ? subs.find((s) => s.creator_id === creatorId && s.status === "active" && new Date(s.expires_at) > new Date())
    : undefined;
  const isUnlocked = !!activeSub;

  // Fetch unlocked vault items via edge function
  useEffect(() => {
    if (!isUnlocked || !creatorId) { setVaultItems([]); return; }
    let cancel = false;
    let timer:ReturnType<typeof setTimeout>|undefined;
    const load=async()=>{
      setVaultLoading(true);
      const {data,error}=await supabase.functions.invoke("vault-media",{body:{creator_id:creatorId,offset:vaultOffset}});
      if(cancel)return;
      setVaultLoading(false);
      if(error || !data?.items){setVaultError("Vault unavailable. Your access may have expired.");setVaultItems([]);return;}
      setVaultError("");setMoreVault(!!data.has_more);
      setVaultItems(previous=>vaultOffset===0?data.items:[...previous.filter(p=>!data.items.some((item:{id:string})=>item.id===p.id)),...data.items]);
      const expiry=data.access_until?Date.parse(data.access_until)-Date.now():Infinity;
      timer=setTimeout(()=>{if(data.access_until && Date.parse(data.access_until)<=Date.now()){setVaultItems([]);setVaultError("Access expired. Renew to keep watching.");}else if(vaultOffset>0){setVaultItems([]);setVaultOffset(0);}else void load();},Math.max(1000,Math.min(Math.max(30,(Number(data.link_seconds)||300)-30)*1000,expiry)));
    };
    void load();
    return () => {cancel=true;clearTimeout(timer);};
  }, [isUnlocked,creatorId,vaultOffset,mediaRevision]);

  const buyFifth = async () => {
    if (!fifth || fifthBusy) return;
    if (!accessAck) {toast({title: "Please confirm the access notice"}); return;}
    if (spendableTokens(balance, bitCents) < 1) {setShowBuyModal(true); return;}
    setFifthBusy(true);
    const {error} = await supabase.rpc("buy_fifth_video", {_video_id: fifth.id});
    setFifthBusy(false);
    if (error) {toast({title: "Early access unavailable", description: error.message.includes("ALREADY_OWNED") ? "You already purchased this video. No additional token was used." : "No Bit-Token was used. Please check your library access and try again.", variant: "destructive"}); return;}
    await Promise.all([refreshBalance(), refreshSubs()]);
    setMediaRevision(n => n + 1);
    toast({title: "Fifth video unlocked", description: "Another 14 days added to your existing access."});
  };

  const handleUnlock = async (year = false) => {
    const need = year ? 26 : 1;
    if (!creatorId) {
      toast({ title: "Creator not found", description: "We couldn't find this creator's account.", variant: "destructive" });
      return;
    }
    if (!libraryAvailable) {
      toast({ title: vaultCount === 0 ? "Library coming soon" : "Library unavailable", description: "No Bit-Token has been used." });
      return;
    }
    if (!accessAck) {
      toast({ title: "Please confirm the access notice", description: "Tick the notice above the library before using a Bit-Token." });
      libraryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (spendableTokens(balance, bitCents) < need) {
      toast({ title: "Need wallet credit", description: year ? "364 days takes 26 Bit-Tokens or 2,600 Bit-cents." : "14 days takes 1 Bit-Token or 100 Bit-cents." });
      setShowBuyModal(true);
      return;
    }
    setUnlocking(true);
    const { error } = year ? await supabase.rpc("unlock_creator_year", { _creator_id: creatorId }) : await supabase.rpc("unlock_creator", { _creator_id: creatorId });
    setUnlocking(false);
    if (error) {
      if (error.message?.includes("INSUFFICIENT_TOKENS")) {
        toast({ title: "Not enough Bit-Tokens", description: "Top up to unlock 14 days of access." });
        setShowBuyModal(true);
      } else if (error.message?.includes("LIBRARY_EMPTY")) {
        setVaultCount(0);
        toast({ title: "Library coming soon", description: "No Bit-Token has been used." });
      } else {
        toast({ title: "Unlock failed", description: error.message, variant: "destructive" });
      }
      return;
    }
    setSequencePending(true);
    setToss({id: Date.now(), count: need, preview: false});
    await Promise.all([refreshBalance(), refreshSubs()]);
    toast({ title: `Unlocked @${creatorName} ✓`, description: year ? "A full year (364 days) of library access added." : "14 days of full library access added." });
  };

  const [buyingId, setBuyingId] = useState<string | null>(null);
  const rotatingSoon = !!activeSub && new Date(activeSub.expires_at).getTime() - Date.now() <= 72 * 3600 * 1000;
  const handleBuyout = async (videoId: string) => {
    if (!accessAck) {
      toast({ title: "Please confirm the access notice", description: "Tick the notice above the library before using a Bit-Token." });
      libraryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (spendableTokens(balance, bitCents) < 1) { toast({ title: "Need wallet credit", description: "A video buyout takes 1 Bit-Token or 100 Bit-cents." }); setShowBuyModal(true); return; }
    setBuyingId(videoId);
    const { error } = await supabase.rpc("buy_permanent_video", { _video_id: videoId });
    setBuyingId(null);
    if (error) {
      if (error.message?.includes("INSUFFICIENT_TOKENS")) { setShowBuyModal(true); return; }
      const msg = error.message?.includes("ALREADY_OWNED") ? "This video is already in your permanent vault." : error.message?.includes("BUYOUT_UNAVAILABLE") ? "This creator doesn't offer permanent saves for this video." : error.message?.includes("LIBRARY_ACCESS_REQUIRED") ? "Unlock this creator's library first." : error.message;
      toast({ title: "Couldn't save video", description: msg, variant: "destructive" });
      return;
    }
    setVaultItems((prev) => prev.map((v) => (v.id === videoId ? { ...v, owned: true } : v)));
    await refreshBalance();
    toast({ title: "Saved to your Permanent Vault ✓", description: "Find it anytime under MY PERMANENT VAULT in your dashboard." });
  };

  const TIP_AMOUNTS = [1, 2, 3];
  const tipPreview = selectedTip ? calculateTokenTip(selectedTip) : null;

  const handleSendTip = (amount: number) => {
    toast({ title: "Tip checkout unavailable", description: "No payment has been taken. Tips need an approved payment connection." });
  };

  return (
    <div className="dtt-page mobile-scroll-shell" style={{ "--page-tone": pageTone } as CSSProperties}>
      {/* Header — backdrop now runs down to right above the heart row */}
      <div className="relative">
        <div className="relative overflow-hidden bg-card">
          <LivingProfileBackdrop image={profileBackdrop.src} video={profileBackdrop.video} />
          <div className="absolute inset-0 bg-background/30 pointer-events-none" />
          <div className="absolute top-3 left-3 right-3 flex justify-between items-center z-10">
            <Button variant="ghost" size="icon" aria-label="Back from creator library" title="Back" onClick={onBack} className="h-11 w-11 rounded-full bg-background/60 backdrop-blur flex items-center justify-center text-foreground">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <WalletIndicator />
          </div>

          {/* Avatar, name and role sit on the extended backdrop */}
          <div className="relative z-[5] flex flex-col items-center pt-14 px-4 text-center">
            <CreatorTeaserAvatar creatorId={creatorId} creatorName={creatorName} avatarConfig={avatarConfig} photoPath={profilePhotoPath} unlocked={isUnlocked} unlocking={unlocking} onUnlock={() => handleUnlock()} canUnlock={libraryAvailable} accessAck={accessAck} onAccessAckChange={setAccessAck} isMen={isMen} toss={toss} onSequenceComplete={finishSequence} />
            <div className="mt-3 flex items-center justify-center gap-2">
              <h2 className="text-xl font-bold text-foreground">@{creatorName}</h2>
              {vipBadge && <span title="Elite VIP pass holder" className="text-xs font-semibold text-primary">VERIFIED VIP</span>}
            </div>
            <p className="text-sm text-muted-foreground mt-1">Content Creator</p>
            <AdaptiveTagBadges tags={adaptiveTags} />
            <IdVerifiedCreatorBadge creatorId={creatorId} />
            <CreatorDebutBadge creatorId={creatorId} />
            <span aria-hidden="true" className="block h-2" />
          </div>
        </div>

        {/* Heart row — sits just under the backdrop edge */}
        {creatorId && <CreatorHeartButton creatorId={creatorId} />}
        <div className="mt-3 flex justify-center" aria-label="Creator public statistics">
          <div className="text-center">
            <p className="text-xl font-bold text-primary tabular-nums">{heartCount.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">{heartCount === 1 ? "Heart" : "Hearts"}</p>
          </div>
        </div>

        {/* King of the Vault — empty until first top supporter */}
        <div className="mt-4 mx-auto max-w-xs bg-secondary/50 border border-primary/30 rounded-lg px-4 py-3">
          <div className="flex items-center justify-center gap-2">
            <Crown className="w-5 h-5 text-primary" />
            <span className="text-sm font-semibold text-primary">King of the Vault</span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">No top supporter yet</p>
        </div>
      </div>

      {/* Custom Request Button */}
      <div className="px-4 mt-4 flex flex-wrap items-center justify-center gap-3">
        <label className="text-xs text-muted-foreground">Bit-Tokens <input aria-label="Preview token quantity" type="number" min={0} step={1} value={previewTokens} onChange={event => setPreviewTokens(event.target.value)} className="w-20 h-9 ml-2 rounded-md border border-input bg-background text-foreground px-2" /></label>
        <Button variant="outline" disabled={!Number.isSafeInteger(Number(previewTokens)) || Number(previewTokens) < 1} onClick={() => previewToss(Number(previewTokens))}>PREVIEW COIN TOSS</Button>
        <p className="w-full text-center text-xs text-muted-foreground">Preview only · No Bit-Tokens spent</p>
      </div>
      <div className="px-4 mt-6">
        <Button
          variant="outline"
          size="lg"
          className="w-full text-base font-semibold gap-2 border-primary/50 text-primary hover:border-primary hover:text-primary"
          onClick={() => setShowRequest(true)}
        >
          <Palette className="w-5 h-5" />
          Request Custom Media
        </Button>
        <p className="text-center text-xs text-muted-foreground mt-1.5">
          Make a personal offer. Payment follows acceptance and requires an available checkout.
        </p>
      </div>

      {/* Send a Tip */}
      <div className="px-4 mt-3">
        <Button
          variant="neon"
          size="lg"
          className="w-full text-base font-semibold gap-2"
          onClick={() => setShowTipModal(true)}
        >
          <Heart className="w-5 h-5" />
          SEND A TIP
        </Button>
        <p className="text-center text-xs text-muted-foreground mt-1.5">
          Tips start at 1 Bit-Token ($20 value). Creators keep 100% of that spending value; DTT takes no tipping fee or share.
        </p>
      </div>

      {/* Tip Modal */}
      {showTipModal && createPortal(
        <div className="fixed inset-0 z-[210] flex items-center justify-center bg-background/80 backdrop-blur-sm p-3" role="dialog" aria-modal="true" aria-label="Send a tip" onClick={() => { if (!tipSent) { setShowTipModal(false); setSelectedTip(null); } }}>
          <div className="bg-card border border-border rounded-lg p-6 max-w-sm w-full max-h-[calc(100dvh-3rem)] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <Button variant="ghost" size="sm" className="mb-2" onClick={() => { setShowTipModal(false); setSelectedTip(null); }}>Close</Button>
            <h3 className="text-lg font-bold text-foreground text-center mb-1">
           <Heart className="w-5 h-5 inline text-primary mr-1" /> Send a Tip to {creatorName}
            </h3>
            <p className="text-xs text-muted-foreground text-center mb-4">
              Tip checkout is unavailable. The amounts below are a preview only; no payment will be taken.
            </p>
            <p className="text-xs text-muted-foreground text-center mb-4">
              Creators keep 100% of the $20-per-token spending value; DTT takes no tipping fee or share. Token purchase fees remain included in the purchase price.
            </p>
            {tipNotification ? (
              <div className="bg-green-400/10 border border-green-400/30 rounded-xl p-4 text-center">
                <p className="text-sm font-bold text-green-400">{tipNotification}</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2 mb-4">
                  {TIP_AMOUNTS.map((amt) => (
                    <Button variant="outline"
                      key={amt}
                      onClick={() => setSelectedTip(amt)}
                      className={`h-auto min-w-0 whitespace-normal py-3 rounded-lg text-sm font-bold transition-all border ${
                        selectedTip === amt
                          ? "bg-primary/20 border-primary text-primary"
                          : "bg-secondary border-border text-foreground hover:border-primary/40"
                      }`}
                    >
                      {amt} Bit-Token{amt === 1 ? "" : "s"}
                    </Button>
                  ))}
                </div>
                <label className="block text-xs text-muted-foreground mb-4">Bit-Tokens
                  <input aria-label="Tip token quantity" type="number" min={0} step={1} value={selectedTip ?? ""} onChange={event => { const value = Number(event.target.value); setSelectedTip(event.target.value !== "" && Number.isSafeInteger(value) && value >= 0 ? value : null); }} className="w-full h-10 mt-2 rounded-md border border-input bg-background text-foreground px-3" />
                </label>
                {tipPreview && (
                  <div className="bg-secondary/50 rounded-lg p-3 mb-4 text-xs text-muted-foreground space-y-1">
                    <div className="flex justify-between"><span>Tip value:</span><span className="text-foreground font-bold">${tipPreview.tipAmount}</span></div>
                    <div className="flex justify-between"><span>DTT tipping share (0%):</span><span className="text-foreground font-bold">${tipPreview.platformShare}</span></div>
                    <div className="flex justify-between border-t border-border pt-1"><span>Creator share (100%):</span><span className="text-primary font-bold">${tipPreview.creatorShare}</span></div>
                    <p>Tokens cost $25 each to buy, including the $5 purchase fee. No additional fee to tip with existing tokens.</p>
                  </div>
                )}
                <Button
                  variant="neon"
                  className="w-full"
                  disabled
                  onClick={() => selectedTip && handleSendTip(selectedTip)}
                >
                  <DollarSign className="w-4 h-4 mr-1" />
                  TIP CHECKOUT UNAVAILABLE
                </Button>
                <Button variant="outline" className="w-full mt-2" disabled={!selectedTip} onClick={() => selectedTip && previewToss(selectedTip)}>PREVIEW COIN TOSS</Button>
                <p role="status" className="mt-3 text-xs text-muted-foreground text-center">No payment has been taken. Tips need an approved payment connection.</p>
              </>
            )}
          </div>
        </div>, document.body
      )}

      {/* Full Library — unlock or watch */}
      <div ref={libraryRef} className="px-4 mt-8">
        <div className="mb-5"><CreatorShareActions creatorName={creatorName} /></div>
        <h3 className="text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
          <Lock className="w-4 h-4 text-primary" />
          Full Library
          <span className="text-xs text-muted-foreground font-normal">{vaultCount === null ? (countError ? "Unavailable" : "Checking…") : `(${vaultCount} ${vaultCount === 1 ? "item" : "items"})`}</span>
        </h3>
        {!sequencePending && libraryAvailable && <div className="mb-3"><PurchaseAccessNotice checked={accessAck} onChange={setAccessAck} /><p className="mt-2 text-xs text-muted-foreground">100 Bit-cents = 1 Bit-Token. Available Bit-cent credit is used first.</p></div>}

        {sequencePending ? <p role="status" className="text-sm text-muted-foreground py-6">Opening library…</p> : isUnlocked ? (
          <>
            <div className="bg-primary/10 border border-primary/40 rounded-xl px-4 py-3 mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-primary" />
                <span className="text-xs font-bold text-primary tracking-wider">UNLOCKED</span>
              </div>
              <span className="text-[11px] text-muted-foreground">
                {activeSub ? formatUnlockCountdown(new Date(activeSub.expires_at).getTime() - Date.now()) : ""} left
              </span>
            </div>

            {vaultError ? <p role="alert" className="text-sm text-destructive py-4">{vaultError}</p> : vaultCount === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">This creator hasn't added any long-form videos yet.</p>
            ) : vaultItems.length === 0 ? (vaultLoading ?
              <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div> : <div role="status" className="py-6 text-center text-xs text-muted-foreground">No playable items are available right now. <Button variant="link" size="sm" onClick={() => setMediaRevision(n => n + 1)}>Try again</Button></div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {vaultItems.filter(v => v.library_slot !== "early_access").map((v) => (
                  <div key={v.id} className="bg-card border border-border rounded-xl overflow-hidden">
                     {v.url && v.media_type === "photo" ? <img src={v.url} alt={v.title} className="w-full aspect-video object-contain bg-background" /> : v.url ? (
                      <ProtectedVideo src={v.url} className="w-full aspect-video object-cover bg-background" controls playsInline preload="none" />
                    ) : (
                      <div className="w-full aspect-video bg-secondary flex items-center justify-center"><Lock className="w-4 h-4 text-muted-foreground" /></div>
                    )}
                    <p className="text-xs font-semibold text-foreground p-2 truncate">{v.title}</p>
                    {v.url && <ContentEmojiReactions mediaId={v.id} />}
                    {v.allow_permanent_buyout && (v.owned ? (
                      <p className="text-[10px] font-bold text-primary px-2 pb-2">✓ IN YOUR PERMANENT VAULT</p>
                    ) : (
                      <div className="px-2 pb-2 space-y-1.5">
                        {rotatingSoon && <p role="status" className="text-[10px] font-bold text-primary bg-primary/10 border border-primary/40 rounded-md px-2 py-1 leading-snug">Rotating soon! Purchase to keep permanently in your account.</p>}
                        <Button variant="neon" size="sm" className="w-full h-auto py-1.5 text-[10px] font-bold whitespace-normal leading-tight" disabled={buyingId === v.id} onClick={() => handleBuyout(v.id)}>
                          {buyingId === v.id ? <Loader2 className="w-3 h-3 animate-spin" /> : "Save to Permanent Vault — 1 Bit-Token"}
                        </Button>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {moreVault && <Button variant="outline" disabled={vaultLoading} onClick={()=>setVaultOffset(n=>n+24)}>{vaultLoading ? 'Loading…' : 'More videos'}</Button>}
            <Button variant="outline" size="lg" className="w-full mt-3 gap-2" onClick={() => handleUnlock()} disabled={unlocking || !libraryAvailable}>
              {unlocking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              EXTEND +14 DAYS — 1 BIT-TOKEN
            </Button>
            <Button variant="outline" size="lg" className="w-full mt-2 gap-2 h-auto whitespace-normal py-3" onClick={() => handleUnlock(true)} disabled={unlocking || !libraryAvailable || !creatorId}>
              KEEP FOR A YEAR — 26 BIT-TOKENS
            </Button>
            <p className="text-center text-[10px] text-muted-foreground mt-1">26 × 14 days = 364 days ($650). Unlocking early adds time on.</p>
          </>
        ) : !libraryAvailable ? (
          <p role="status" className="py-6 text-center text-sm text-muted-foreground">{vaultCount === 0 ? "Library coming soon. Paid unlocks are unavailable until content is added." : countError || profileState === "error" ? "The library could not be checked. Paid unlocks are unavailable." : profileState === "missing" ? "This creator could not be found. The link may be out of date." : "Checking library availability…"}</p>
        ) : (
          <>
            <div className="bg-card border border-border rounded-xl p-6 text-center mb-3">
              <DttToken className="w-20 h-20 mx-auto mb-2" />
              <p className="text-sm font-bold text-foreground">Drop 1 DTT Bit-Token to unlock</p>
              <p className="text-xs text-muted-foreground mt-1">14 days of access to up to four regular long videos from @{creatorName}. The fifth video is purchased separately.</p>
            </div>
            <Button variant="neon" size="lg" className="w-full h-auto whitespace-normal py-3 text-base font-semibold gap-2" onClick={() => handleUnlock()} disabled={unlocking || !creatorId}>
              {unlocking ? <Loader2 className="w-5 h-5 animate-spin" /> : <img src={dttCoin} alt="" className="w-6 h-6 object-contain" />}
              DROP 1 BIT-TOKEN — UNLOCK 14 DAYS
            </Button>
            <Button variant="outline" size="lg" className="w-full mt-2 gap-2 h-auto whitespace-normal py-3" onClick={() => handleUnlock(true)} disabled={unlocking || !libraryAvailable || !creatorId}>
              KEEP FOR A YEAR — 26 BIT-TOKENS
            </Button>
            <p className="text-center text-[10px] text-muted-foreground mt-1">26 × 14 days = 364 days ($650). Unlocking early adds time on.</p>
            <p className="text-center text-xs text-muted-foreground mt-2">
              Your balance: <span className="text-foreground font-bold">{balance}</span> Bit-Token{balance === 1 ? "" : "s"}{bitCents > 0 ? ` + ${bitCents} Bit-cents` : ""} • 1 = 14 days
            </p>
          </>
        )}
      </div>

      {fifth && <div className="fifth-video-frame mx-4 mt-6 mb-6 overflow-hidden rounded-lg border-2 bg-card">
        <div className="aspect-video bg-secondary flex items-center justify-center">
          {isUnlocked && fifth.purchased && vaultItems.find(v => v.id === fifth.id)?.url ? <ProtectedVideo src={vaultItems.find(v => v.id === fifth.id)?.url ?? ""} className="w-full aspect-video object-contain" controls playsInline preload="none" /> : <Lock className="h-8 w-8 text-primary" />}
        </div>
        <div className="p-4 space-y-3">
          <p className="text-xs font-bold text-primary">COMING NEXT WEEK · FIFTH VIDEO</p>
          <h3 className="font-semibold text-foreground break-words">{fifth.title}</h3>
          {isUnlocked && fifth.purchased && vaultItems.find(v => v.id === fifth.id)?.url && <ContentEmojiReactions mediaId={fifth.id} />}
          <p className="text-sm text-muted-foreground">Separately paid. Watch early for 1 Bit-Token and add 14 days to your current access. Playback requires active creator access; this is not a permanent buyout.</p>
          {fifth.purchased ? <p className="text-sm text-primary">Purchased{!isUnlocked ? " · Renew library access to watch" : " · Early access unlocked"}</p> : <Button variant="neon" className="w-full h-auto py-3 whitespace-normal" disabled={!isUnlocked || fifthBusy} onClick={() => void buyFifth()}>{fifthBusy ? "Unlocking…" : isUnlocked ? "EARLY ACCESS +14 DAYS — 1 BIT-TOKEN" : "UNLOCK THE REGULAR LIBRARY FIRST"}</Button>}
        </div>
      </div>}

      {/* Top 10 Fans leaderboard + gated messaging */}
      {creatorId && <CreatorRequestMenu creatorId={creatorId} />}
      {creatorId && <TopFansSection creatorId={creatorId} creatorName={creatorName} />}

      <LegalFooter />

      {/* Custom Request Modal */}
      {showRequest && (
        <CustomRequestModal creatorName={creatorName} onClose={() => setShowRequest(false)} />
      )}
      {showBuyModal && (
        <BuyTokensModal
          onClose={() => setShowBuyModal(false)}
          onPurchase={() => { setShowBuyModal(false); refreshBalance(); }}
        />
      )}
    </div>
  );
};

export default CreatorProfile;
