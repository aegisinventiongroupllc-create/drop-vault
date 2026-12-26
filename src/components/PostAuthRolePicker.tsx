import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Users, Star } from "lucide-react";
import type { UserRole } from "@/components/RoleSelection";
import type { VaultType } from "@/lib/tokenEconomy";
import LegalFooter from "@/components/LegalFooter";
import { useCreatorText } from "@/i18n/creator";
import { CATEGORY_LABELS, CREATOR_CATEGORIES, type CreatorCategory } from "@/lib/creatorCategories";
import { validContentLabels } from "@/lib/contentLabels";
import ContentLabelChoices from "./ContentLabelChoices";
import ContentLabelingNotice from "@/components/ContentLabelingNotice";
import AdaptiveTagChoices from "@/components/AdaptiveTagChoices";
import CreatorIdentityChoices from "@/components/CreatorIdentityChoices";
import type { AdaptiveTag } from "@/lib/adaptiveTags";
import CreatorLaunchCountdown from "@/components/CreatorLaunchCountdown";
import GalaxyReel from "@/components/GalaxyReel";
import { ENTRY_GLOBE } from "@/components/EntryPassGlobe";
import { isCreatorSignup } from "@/lib/foundingInvitation";
import VaultExplanation from "@/components/VaultExplanation";

interface PostAuthRolePickerProps {
  email?: string;
  existingCreator?: { category: CreatorCategory; labels: string[] };
  initialAdaptiveTags?: AdaptiveTag[];
  initialRole?: UserRole | null;
  onSelect: (role: UserRole, creatorSide?: VaultType, labels?: string[], adaptiveTags?: AdaptiveTag[]) => Promise<void>;
}

const PostAuthRolePicker = ({ email, onSelect, existingCreator, initialAdaptiveTags = [], initialRole }: PostAuthRolePickerProps) => {
  const [pickingSide, setPickingSide] = useState(() => isCreatorSignup(window.location.search) || initialRole === "creator");
  const [category, setCategory] = useState<CreatorCategory | "">(existingCreator?.category ?? "");
  const [labels, setLabels] = useState<string[]>(existingCreator?.labels ?? []);
  const [adaptiveTags, setAdaptiveTags] = useState<AdaptiveTag[]>(initialAdaptiveTags);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (role: UserRole) => { setBusy(true); setError(""); try { await onSelect(role, category || undefined, labels, adaptiveTags); } catch { setError("Couldn’t save your profile. Please retry."); } finally { setBusy(false); } };
  const ct = useCreatorText();

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-background">
      {/* Galaxy only: the one globe on this screen is the footer's, so nothing gets cut off behind the buttons. */}
      <div className="sky-backdrop-fixed pointer-events-none" aria-hidden="true"><GalaxyReel scope="brb" seconds={240} styleOverride="cluster" toneOverride={ENTRY_GLOBE.tone} /><div className="absolute inset-0 bg-background/40" /></div>
      <div className="relative flex min-h-full flex-col">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-6 px-6 pb-12 pt-24 text-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-wider text-foreground mb-1">
            <span className="notranslate" translate="no">DROPTHAT<span className="text-primary">THING™</span></span>
          </h1>
          <p className="text-muted-foreground text-sm">
            {email ? ct.signed_in_as(email) : ct.signed_in}
          </p>
          <p className="text-muted-foreground text-sm mt-1">
            {pickingSide ? ct.which_vault : ct.who_are_you}
          </p>
        </div>

        {pickingSide ? (
          <div className="flex flex-col gap-3 w-full">
            <CreatorLaunchCountdown compact hideGlobe />
            <VaultExplanation />
            <div className="rounded-lg border border-primary/40 bg-card/70 p-3 text-left text-sm text-foreground"><p className="font-semibold text-primary">WHY CREATORS COME ABOARD DTT</p><ul className="mt-2 list-disc space-y-1 pl-5 text-foreground/90"><li>Keep 90% of your vault token value on the base split — DTT takes 10%.</li><li>No subscriptions to manage and no pay-per-view haggling. Fans unlock your library with simple Bit-Tokens.</li><li>Set your own custom request menu after approval: up to six options from $25, your own turnaround days, and optional open offers. Keep 85% of each request price; fans pay the clearly shown $5 checkout fee separately. Turn requests on or off whenever you choose.</li><li>A clean teaser feed with no hashtag spam, no repost chains and no bot noise — your posts land on your own country and category page.</li><li>Fans tip you, like and comment right on your posts, and see blurred vault previews before they unlock.</li><li>Private identity review, permanent DTT watermarks on your photos and videos, and short-lived links to protect your content.</li><li>Your own globe, galaxy and colors follow you across your pages.</li></ul></div>
            <div className="rounded-lg border border-primary/40 bg-card/70 p-3 text-left text-sm text-foreground"><p className="font-semibold text-primary">Create your own colored globe and galaxy to show your personality and show it off to fans.</p><p className="mt-1 text-muted-foreground">You can also add it to your phone's lock screen and set it as your Be Right Back screen — your spot in DTT Space City.</p></div>
            <p className="text-left text-sm text-foreground">Set up your creator profile privately. Identity review and approval of everyone appearing in your content are required before publishing.</p>
            <label className="text-left text-sm font-semibold text-foreground">Profile Category
              <select required value={category} disabled={busy} onChange={event => setCategory(event.target.value as CreatorCategory)} className="mt-2 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground">
                <option value="" disabled>Select category</option>
                {CREATOR_CATEGORIES.map(value => <option key={value} value={value}>{CATEGORY_LABELS[value]}</option>)}
              </select>
            </label>
            <p className="text-left text-xs text-muted-foreground">Choose a profile category and at least one accurate content label to continue. Adaptive tags below are optional.</p>
            <ContentLabelChoices value={labels} onChange={setLabels} disabled={busy} />
            <CreatorIdentityChoices value={adaptiveTags} onChange={setAdaptiveTags} disabled={busy} />
            <AdaptiveTagChoices value={adaptiveTags} onChange={setAdaptiveTags} disabled={busy} />
            {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
            <Button variant="neon" disabled={busy || !category || !validContentLabels(labels)} onClick={() => void submit("creator")}>CONTINUE</Button>
            <ContentLabelingNotice />
            <Button
              variant="ghost" disabled={busy}
              type="button"
              className="text-xs text-muted-foreground hover:text-foreground tracking-widest mt-1"
              onClick={() => setPickingSide(false)}
            >
              {ct.back}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 w-full">
            <Button
              variant="neon"
              size="lg"
              className="w-full text-base font-semibold gap-2"
              disabled={busy}
              onClick={() => existingCreator && validContentLabels(existingCreator.labels) ? void submit("creator") : setPickingSide(true)}
            >
              <Star className="w-5 h-5" />
              {ct.im_creator}
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="w-full text-base font-semibold gap-2 border-primary/30 hover:border-primary hover:text-primary"
              disabled={busy} onClick={() => void submit("customer")}
            >
              <Users className="w-5 h-5" />
              {ct.im_customer}
            </Button>
          </div>
        )}
        {!pickingSide && error && <p role="alert" className="text-xs text-destructive">{error}</p>}

      </div>
      <LegalFooter />
      </div>
    </div>
  );
};

export default PostAuthRolePicker;
