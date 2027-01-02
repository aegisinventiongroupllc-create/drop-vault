import VipBackdrop from "@/components/VipBackdrop";
import DashboardColorPicker, { type DashboardColorPickerHandle } from "@/components/DashboardColorPicker";
import { useEffect, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { toast } from "@/hooks/use-toast";
import { normalizeSelfie } from "@/lib/normalizeSelfie";
import { streamPortrait } from "@/lib/streamPortrait";
import { clearPortraitDraft, readPortraitDraft, savePortraitDraft } from "@/lib/avatarDraft";
import { dttColorHex, parseDttColors, type DttColor } from "@/lib/dttIcon";
import { HANDLE_PATTERN, openHandles } from "@/lib/handleIdeas";
import ProfileAvatar, {
  DEFAULT_AVATAR, parseAvatarConfig, type AvatarConfig,
} from "@/components/ProfileAvatar";
import { selectableCountries } from "@/lib/countryOptions";
import { countryName } from "@/lib/siteTranslate";
import { parseCreatorBackdrop } from "@/lib/creatorBackdrop";
import ProfileBackdropPicker from "@/components/ProfileBackdropPicker";
import { useProfileBackdrop } from "@/hooks/useProfileBackdrop";
import LivingProfileBackdrop from "@/components/LivingProfileBackdrop";
import CreatorCategorySetting from "@/components/CreatorCategorySetting";
import ProfilePictureStudio from "@/components/ProfilePictureStudio";
import { identityColor } from "@/lib/gameIdentity";
import { validateTheme } from "@/lib/userTheme";

const LETTERS = ["D", "first T", "second T"] as const;
const nameFree = async (name: string) => {
  const { data, error } = await supabase.rpc("display_name_available", { _name: name });
  if (error || typeof data !== "boolean") throw new Error("unavailable");
  return data;
};

const DRAFT_KEY = "dtt_avatar_draft";
const PROFILE_COUNTRIES = selectableCountries(true);

const readDraft = (): { handle?: string; avatar?: AvatarConfig } | null => {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return { handle: typeof parsed.handle === "string" ? parsed.handle : undefined, avatar: parsed.avatar ? parseAvatarConfig(parsed.avatar) : undefined };
  } catch {
    return null;
  }
};

const ProfileIdentityEditor = ({ compact = false, creator = false, onSaved }: { compact?: boolean; creator?: boolean; onSaved?: (handle: string, avatar: AvatarConfig) => void }) => {
  const profileBackdrop = useProfileBackdrop();
  const [handle, setHandle] = useState("");
  const [country, setCountry] = useState("GLOBAL");
  const [isCreator, setIsCreator] = useState(creator);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [avatar, setAvatar] = useState<AvatarConfig>({ ...DEFAULT_AVATAR, useDttIcon: true });
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string>();
  const [profileGlow, setProfileGlow] = useState("#ff2e93");
  const [saving, setSaving] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [portraitPreview, setPortraitPreview] = useState<string>();
  const [portraitBlob, setPortraitBlob] = useState<Blob>();
  const [photoStage, setPhotoStage] = useState("");
  // Name check while typing: taken names are caught before Save, with open alternatives offered.
  const [nameState, setNameState] = useState<"idle" | "checking" | "free" | "taken">("idle");
  const [ideas, setIdeas] = useState<string[]>([]);
  const [nameEdited, setNameEdited] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [handleError, setHandleError] = useState("");
  const handleInput = useRef<HTMLInputElement>(null);
  const [look, setLook] = useState({ open: false, dirty: false });
  const colorPicker = useRef<DashboardColorPickerHandle>(null);
  const dirty = useRef(false);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }
      setUserId(user.id);
      const { data } = await supabase.from("profiles").select("display_name, avatar_config, country, tags, role, ui_theme").eq("user_id", user.id).maybeSingle();
      if (data) {
        setHandle(data.display_name ?? "");
        setCountry(data.country || "GLOBAL");
        setIsCreator(creator || (data as { role?: string }).role === "creator");
        setProfileGlow(identityColor(validateTheme((data as { ui_theme?: unknown }).ui_theme)));
        const storedTags = (data as { tags?: string[] }).tags;
        setTags(Array.isArray(storedTags) ? storedTags : []);
        const stored = parseAvatarConfig(data.avatar_config);
        setAvatar(stored.portraitPath ? stored : { ...stored, useDttIcon: true });
      }
      // Unsaved edits (e.g. from before the camera opened) win over the stored profile.
      const draft = readDraft();
      if (draft?.handle !== undefined) setHandle(draft.handle);
      if (draft?.avatar) { setAvatar(draft.avatar); dirty.current = true; }
      try {
        const portrait = await readPortraitDraft();
        if (portrait) {
          setPortraitBlob(portrait);
          setPortraitPreview(URL.createObjectURL(portrait));
          dirty.current = true;
        }
      } catch { /* device storage may be disabled */ }
      setLoading(false);
    })();
  }, []);

  // Keep a draft of unsaved changes so nothing is lost if the screen reloads.
  useEffect(() => {
    if (loading || !dirty.current) return;
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ handle, avatar })); } catch { /* storage full */ }
  }, [handle, avatar, loading]);

  const updateAvatar: typeof setAvatar = (value) => { dirty.current = true; setAvatar(value); };
  const updateHandle = (value: string) => { dirty.current = true; setHandleError(""); setNameEdited(true); setHandle(value); };
  const showTaken = async (name: string) => {
    setNameState("taken");
    setIdeas(await openHandles(name, nameFree));
  };

  useEffect(() => {
    if (!nameEdited) return;
    const clean = handle.trim();
    setIdeas([]);
    if (!HANDLE_PATTERN.test(clean)) { setNameState("idle"); return; }
    setNameState("checking");
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const free = await nameFree(clean);
        if (!active) return;
        if (free) setNameState("free"); else await showTaken(clean);
      } catch { if (active) setNameState("idle"); }
    }, 450);
    return () => { active = false; window.clearTimeout(timer); };
  }, [handle, nameEdited]);

  const save = async (blobOverride?: Blob, avatarOverride?: AvatarConfig) => {
    // Personal colors never depend on changing a public identity.
    const lookSaved = await colorPicker.current?.saveLook();
    if (!dirty.current && !blobOverride && !avatarOverride) {
      if (!lookSaved) toast({ title: "Nothing new to save" });
      return;
    }
    const currentAvatar = avatarOverride ?? avatar;
    const blobToUpload = currentAvatar.useDttIcon ? undefined : blobOverride ?? portraitBlob;
    const clean = handle.trim().replace(/^@/, "");
    if (!HANDLE_PATTERN.test(clean)) {
      setHandleError("Use 3–24 letters, numbers, underscores, or periods. Start with a letter, number, or underscore.");
      handleInput.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      handleInput.current?.focus({ preventScroll: true });
      return;
    }
    if (nameState === "taken") {
      handleInput.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      handleInput.current?.focus({ preventScroll: true });
      return;
    }
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    let avatarToSave = currentAvatar;
    let previousPortraitPath: string | undefined;
    let uploadedPortraitPath: string | undefined;
    if (user && blobToUpload) {
      previousPortraitPath = currentAvatar.portraitPath;
      const extension = blobToUpload.type === "image/jpeg" ? "jpg" : blobToUpload.type === "image/png" ? "png" : "webp";
      const portraitPath = `${user.id}/portrait-${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("profile-avatars").upload(portraitPath, blobToUpload, { contentType: blobToUpload.type || "image/webp", upsert: true });
      if (uploadError) {
        setSaving(false);
        toast({ title: "Couldn't save portrait", description: uploadError.message, variant: "destructive" });
        return;
      }
      uploadedPortraitPath = portraitPath;
      avatarToSave = { ...currentAvatar, portraitPath, useDttIcon: undefined };
    }
    let tagsToSave = tags;
    if (user && isCreator) {
      const { data: latest, error: readError } = await supabase.from("profiles").select("avatar_config, content_labels").eq("user_id", user.id).single();
      if (readError) { setSaving(false); toast({ title: "Couldn't save profile", description: readError.message, variant: "destructive" }); return; }
      const config = latest.avatar_config;
      const backdrop = config && typeof config === "object" && !Array.isArray(config) ? parseCreatorBackdrop(config.creatorBackdrop) : undefined;
      avatarToSave = { ...avatarToSave, creatorBackdrop: backdrop };
      tagsToSave = [...new Set([...tags, ...(latest.content_labels ?? [])])];
    }
    const { error } = user
      ? await supabase.from("profiles").update({ display_name: clean, avatar_config: avatarToSave as unknown as Json, country, tags: tagsToSave }).eq("user_id", user.id)
      : { error: new Error("Please sign in again.") };
    setSaving(false);
    if (error) {
      if (uploadedPortraitPath) void supabase.storage.from("profile-avatars").remove([uploadedPortraitPath]);
      const duplicate = "code" in error && error.code === "23505";
      if (duplicate) {
        void showTaken(clean);
        handleInput.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        toast({ title: "That name is taken", description: "Pick one of the open names shown under the name box.", variant: "destructive" });
      } else toast({ title: "Couldn't save profile", description: error.message, variant: "destructive" });
      return;
    }
    setHandle(clean);
    setAvatar(avatarToSave);
    setPortraitBlob(undefined);
    if (user && previousPortraitPath?.startsWith(`${user.id}/`) && previousPortraitPath !== avatarToSave.portraitPath) {
      void supabase.storage.from("profile-avatars").remove([previousPortraitPath]);
    }
    dirty.current = false;
    setNameEdited(false);
    setNameState("idle");
    try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
    void clearPortraitDraft().catch(() => undefined);
    onSaved?.(clean, avatarToSave);
    window.dispatchEvent(new Event("dtt-profile-changed"));
    toast({ title: "Profile saved", description: `Saved to @${clean}.` });
  };

  const saveRef = useRef(save);
  saveRef.current = save;

  const saveFinishedPicture = async (dataUrl: string) => {
    if (!userId) return;
    try {
      const blob = await (await fetch(dataUrl)).blob();
      const next = { ...avatar, useDttIcon: undefined };
      setPortraitBlob(blob);
      setPortraitPreview(dataUrl);
      setPhotoError("");
      updateAvatar(next);
      await saveRef.current(blob, next);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Please try again.";
      setPhotoError(message);
      toast({ title: "Couldn't save profile picture", description: message, variant: "destructive" });
    }
  };

  const processPhoto = async (file: File) => {
    // Admin passcode previews have no member account, so portraits can't be made or saved there.
    const { data: { session: startSession } } = await supabase.auth.getSession();
    if (!startSession) {
      toast({ title: "Log in with a real account", description: "Admin preview has no account. Log in with a creator or customer email to make and save your emoji.", variant: "destructive" });
      return;
    }
    setProcessingPhoto(true);
    setPhotoError("");
    setPhotoStage("Preparing your photo…");
    try {
      file = await normalizeSelfie(file);
      if (file.size > 8 * 1024 * 1024) throw new Error("Choose a photo under 8 MB.");
      // The portrait service reads the selfie directly; no device-side WASM scan is needed.
      const mappedAvatar = { ...avatar, useDttIcon: undefined };
       updateAvatar(mappedAvatar);
      setPhotoStage("Creating illustrated portrait…");
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Your login expired. Log in again, then retake your photo.");
      const form = new FormData();
      form.set("image", file, file.name || "selfie.jpg");
      form.set("style", mappedAvatar.style);
      const endpoint = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-avatar-portrait`;
      let finalSave: Promise<void> | undefined;
      await streamPortrait(endpoint, form, {
        Authorization: `Bearer ${session.access_token}`,
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      }, (dataUrl, isFinal) => {
        setPortraitPreview(dataUrl);
        setPhotoStage(isFinal ? "Portrait ready" : "Rendering preview…");
        if (isFinal) finalSave = fetch(dataUrl).then((response) => response.blob()).then((blob) => {
          setPortraitBlob(blob);
          void savePortraitDraft(blob).catch(() => undefined);
           return saveRef.current(blob, mappedAvatar);
         });
      });
      await finalSave;
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : "Try another photo.");
      toast({ title: "Couldn't create avatar", description: error instanceof Error ? error.message : "Try another photo.", variant: "destructive" });
    } finally {
      setProcessingPhoto(false);
      setPhotoStage("");
    }
  };

  if (loading) return <Loader2 className="h-5 w-5 animate-spin text-primary" />;

  return (
    <section className={compact ? "dtt-dashboard space-y-5" : "dtt-dashboard w-full max-w-md space-y-5"}>
      <div className="relative flex items-center gap-5 overflow-hidden border-b border-border bg-background/95 py-3 backdrop-blur">
        <LivingProfileBackdrop image={profileBackdrop.src} video={profileBackdrop.video} />
        <div className="absolute inset-0 bg-background/50 pointer-events-none" />
        <div className="relative z-10 shrink-0 p-1">
          <ProfileAvatar config={avatar} previewUrl={portraitPreview} className={`dtt-photo-pop h-28 w-28 border-[3px] border-primary transition-all duration-200 sm:h-32 sm:w-32 ${processingPhoto && portraitPreview ? "blur-[2px]" : ""}`} label={handle || "Your"} />
          {!isCreator && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-primary bg-background px-2 py-0.5 text-[8px] font-black uppercase text-primary">{avatar.useDttIcon ? "DTT icon" : "Profile picture"}</span>}
        </div>
        <div className="relative z-10 min-w-0 flex-1 text-left">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Private identity</p>
          <p className="truncate text-lg font-bold text-foreground">@{handle || "your_handle"}</p>
          <p className="text-xs text-muted-foreground">Your email always stays private.</p>
        </div>
      </div>

      {!isCreator && <ProfileBackdropPicker />}
      <div className="text-left">
        <label htmlFor="display-handle" className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Public avatar name</label>
        <Input ref={handleInput} id="display-handle" value={handle} maxLength={24} autoComplete="nickname" placeholder="neon_player" aria-invalid={!!handleError} aria-describedby={handleError ? "display-handle-error" : undefined} onChange={(event) => updateHandle(event.target.value.replace(/[^A-Za-z0-9_.]/g, ""))} />
        {handleError && <p id="display-handle-error" role="alert" className="mt-2 text-xs text-destructive">{handleError}</p>}
        {nameState === "checking" && <p className="mt-2 text-xs text-muted-foreground">Checking that name…</p>}
        {nameState === "free" && <p role="status" className="mt-2 text-xs font-bold text-primary">@{handle.trim()} is available.</p>}
        {nameState === "taken" && <div role="alert" className="mt-2 space-y-2 text-xs text-destructive">
          <p>@{handle.trim()} is already taken. Capital letters don't make a name different.</p>
          {ideas.length > 0 && <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted-foreground">Open names:</span>
            {ideas.map((idea) => <button key={idea} type="button" onClick={() => updateHandle(idea)} className="min-h-9 rounded-full border border-primary/60 bg-primary/10 px-3 text-xs font-bold text-primary">@{idea}</button>)}
          </div>}
        </div>}
      </div>

      {isCreator && <p className="dtt-panel p-3 text-left text-xs text-muted-foreground">Your creator gallery remains the place for public real photos and videos. This picture is your shared DTT and Space Galaxy profile picture.</p>}
      <div className="dtt-panel space-y-4 p-3 text-left sm:p-4">
        {avatar.useDttIcon && <p className="text-xs leading-relaxed text-muted-foreground">Color your DTT letters in “Your colors & look” below — pick D, first T or second T, then a color.</p>}
        {!avatar.useDttIcon && <div>
          <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Choose your emoji style</p>
          <div className="grid grid-cols-2 rounded-md border border-border bg-background p-1" role="group" aria-label="Emoji style">
            {(["woman", "man"] as const).map((style) => (
              <Button
                key={style}
                type="button"
                variant={avatar.style === style ? "default" : "ghost"}
                size="sm"
                className="h-10 rounded px-4 text-xs font-black uppercase"
                aria-pressed={avatar.style === style}
                onClick={() => updateAvatar((current) => ({
                  ...current,
                  style,
                  jawline: style === "woman" ? "oval" : "strong",
                  hair: style === "woman" ? "waves" : "crop",
                  facialHair: style === "woman" ? "none" : current.facialHair,
                }))}
              >
                {style === "woman" ? "Women" : "Men"}
              </Button>
            ))}
          </div>
        </div>}
        {userId && <ProfilePictureStudio
          owner={userId}
          glow={profileGlow}
          busy={processingPhoto || saving}
          status={processingPhoto ? (photoStage || "Creating your portrait…") : ""}
          error={photoError}
          onPhoto={(file) => void processPhoto(file)}
          onDtt={() => {
            setPortraitBlob(undefined);
            setPortraitPreview(undefined);
            setPhotoError("");
            void clearPortraitDraft().catch(() => undefined);
            updateAvatar((current) => ({ ...current, useDttIcon: true }));
          }}
          onFinished={(dataUrl) => void saveFinishedPicture(dataUrl)}
        />}
        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          Photo portraits are processed securely; your original selfie is not saved. Suit and avatar tools keep their source media on this device.
        </p>
      </div>

      <DashboardColorPicker ref={colorPicker} embedded onLookState={setLook} extraParts={!isCreator && avatar.useDttIcon ? LETTERS.map((letter, index) => ({
        id: `dtt-letter-${index}`,
        label: `DTT logo · ${letter}`,
        color: dttColorHex(parseDttColors(avatar.dttLetterColors)[index]),
        onChange: (color: string) => updateAvatar((current) => {
          const colors = parseDttColors(current.dttLetterColors);
          colors[index] = color as DttColor;
          return { ...current, dttLetterColors: colors, useDttIcon: true };
        }),
      })) : []} />

      {isCreator && (
      <div className="space-y-3 rounded-lg border border-border bg-card/50 p-3 text-left sm:p-4">
        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Get found in search</p>
        <CreatorCategorySetting />
        <div>
          <label htmlFor="identity-country" className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Your country</label>
          <select
            id="identity-country"
            value={country}
            onChange={(e) => { dirty.current = true; setCountry(e.target.value); }}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
          >
            {PROFILE_COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>{c.flag} {c.code === "GLOBAL" ? c.name : countryName(c.code, c.name)}</option>
            ))}
          </select>
          <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
            🔒 The globe only shows the country you live in — never your exact location. We care about your safety.
          </p>
        </div>
        <div>
          <label htmlFor="identity-tags" className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Your tags (up to 8)</label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => { dirty.current = true; setTags(tags.filter((t) => t !== tag)); }}
                className="rounded-full bg-primary/15 border border-primary/40 px-2.5 py-1 text-xs font-bold text-primary active:scale-95 transition-all"
                aria-label={`Remove tag ${tag}`}
              >
                {tag} ✕
              </button>
            ))}
          </div>
          <Input
            id="identity-tags"
            value={tagInput}
            maxLength={24}
            placeholder="e.g. petite, curvy, cosplay — press Enter"
            onChange={(e) => setTagInput(e.target.value.replace(/[^A-Za-z0-9 _-]/g, ""))}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              const clean = tagInput.trim().toLowerCase();
              if (!clean || tags.includes(clean) || tags.length >= 8) { setTagInput(""); return; }
              dirty.current = true;
              setTags([...tags, clean]);
              setTagInput("");
            }}
          />
          <p className="mt-1 text-[10px] text-muted-foreground">Words customers type to find you. Describe your style and vibe.</p>
        </div>
      </div>
      )}

      <div className="sticky bottom-0 z-20 -mx-4 border-t border-primary/30 bg-background/95 px-4 pb-3 pt-3 backdrop-blur">
        <div className="flex gap-2">
          {/* While colors are open, Undo and Reset stay beside Save instead of at the end of the page. */}
          {look.open && <>
            <Button variant="outline" type="button" disabled={!look.dirty} aria-label="UNDO CHANGES" onClick={() => colorPicker.current?.undo()} className="px-3 text-[11px] font-bold tracking-widest text-muted-foreground">UNDO</Button>
            <Button variant="outline" type="button" aria-label="RESET TO DTT COLORS" onClick={() => colorPicker.current?.reset()} className="px-3 text-[11px] font-bold tracking-widest text-muted-foreground">RESET</Button>
          </>}
          <Button variant="neon" className="min-w-0 flex-1 shadow-lg" aria-label="SAVE PROFILE & LOOK" onClick={() => void save()} disabled={saving || processingPhoto}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
            {look.open ? "SAVE" : "SAVE PROFILE & LOOK"}
          </Button>
        </div>
      </div>
    </section>
  );
};

export default ProfileIdentityEditor;