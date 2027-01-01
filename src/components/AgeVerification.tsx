import LegalLinks from "@/components/LegalLinks";
import StationGrowthNote from "@/components/dogfight/StationGrowthNote";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useReducedMotion } from "framer-motion";
import EntryPassGlobe, { ENTRY_GLOBE } from "@/components/EntryPassGlobe";
import GalaxyReel from "@/components/GalaxyReel";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/i18n/I18nContext";
import LegalFooter from "@/components/LegalFooter";
import { affirmAgeConsent } from "@/lib/ageConsent";
import CreatorPaymentOverview from "@/components/CreatorPaymentOverview";
import InsideDttPreview from "@/components/InsideDttPreview";
import { Link } from "react-router-dom";
import { GALAXY_COPY } from "@/lib/galaxyFlight";

export type EntryIntent = "enter" | "login";

/** One tap records the same three statements the visitor reads above the button. */
const AgeVerification = ({ onVerified }: { onVerified: (intent: EntryIntent) => void }) => {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const reducedMotion = useReducedMotion();
  const handleEnter = async (intent: EntryIntent) => {
    if (busy) return;
    setBusy(true); setError("");

    try {
      let ipAddress = "unknown";
      try {
        const ipRes = await fetch("https://api.ipify.org?format=json");
        const ipData = await ipRes.json();
        ipAddress = ipData.ip;
      } catch {}

      const fullConsentText = `[AGE] ${t.age_consent} [TOS] ${t.tos_consent} [CONTRACTOR] ${t.contractor_consent}`;

      const result = await supabase.from("legal_consents").insert({
        ip_address: ipAddress,
        user_agent: navigator.userAgent,
        terms_version: "2.0",
        consent_text: fullConsentText,
        consent_type: "age_tos_contractor_gate",
      });
      if (result.error) throw result.error;
      const receipt=await affirmAgeConsent("entry");
      localStorage.setItem("dtt_age_consent_receipt",receipt);
      onVerified(intent);
    } catch { setError("Your consent could not be saved. Please retry before entering."); }
    finally { setBusy(false); }
  };

  return (
    <div className="dtt-consent-screen fixed inset-0 z-50 overflow-y-auto bg-background">
      <div className="relative flex min-h-full flex-col">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-5 px-6 py-16 text-center">
        <div className="relative isolate -mx-6 flex h-56 w-[calc(100%+3rem)] items-center justify-center overflow-hidden border-y border-primary/20">
          <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true" data-testid="consent-galaxy">
            <GalaxyReel scope="brb" seconds={240} styleOverride="cluster" toneOverride={ENTRY_GLOBE.tone} />
            <div className="absolute inset-0 bg-background/25" />
          </div>
          <div className="consent-globe relative h-44 w-44" aria-hidden="true">
            <EntryPassGlobe size={176} solid sharp bright motionless={Boolean(reducedMotion)} />
          </div>
        </div>

        <div>
          <h1 className="font-display text-2xl font-bold tracking-wider text-foreground mb-2">
            {t.age_title}<span className="text-primary notranslate" translate="no">THING™</span>
          </h1>
          <p className="text-sm leading-relaxed text-foreground">Drop That Thing™ is an 18+ adult creator marketplace operated by DTT Media LLC. By entering, you certify that you are at least 18 years of age (or the age of majority in your jurisdiction) and agree to our Terms of Service and Privacy Policy.</p>
        </div>

        <ul className="w-full divide-y divide-border rounded-lg border border-border bg-secondary/50 text-left" data-testid="entry-statements">
          {[t.age_consent, t.tos_consent, t.contractor_consent].map((statement) => (
            <li key={statement} className="p-3 text-xs leading-relaxed text-muted-foreground">{statement}</li>
          ))}
        </ul>
        <LegalLinks className="-my-2" />

        <div className="flex flex-col gap-3 w-full">
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button variant="neon" size="lg" className="h-auto min-h-12 w-full whitespace-normal px-2 text-sm font-semibold" onClick={() => handleEnter("enter")} disabled={busy}>
            {busy ? "SAVING…" : t.age_enter}
          </Button>
          <Button variant="outline" size="lg" className="w-full px-2 text-sm font-bold tracking-wider" onClick={() => handleEnter("login")} disabled={busy} aria-label="LOG IN">
            LOG IN
          </Button>
          <Button variant="ghost" size="lg" className="w-full text-muted-foreground" onClick={() => window.location.href = "https://google.com"}>
            {t.age_leave}
          </Button>
        </div>

      </div>
      <InsideDttPreview />
      {/* The game invitation sits under the teaser feed preview, above the payment information. */}
      <div className="mx-auto mb-8 w-full max-w-sm px-6">
        <div className="grid gap-2">
          <Button variant="neon" size="lg" asChild className="h-auto min-h-12 w-full whitespace-normal text-sm font-bold leading-snug"><Link to="/galaxy">{GALAXY_COPY.open}</Link></Button>
          <Button variant="outline" size="lg" asChild className="h-auto min-h-12 w-full whitespace-normal border-primary/60 text-sm font-bold leading-snug text-primary"><Link to="/galaxy?explore" data-testid="visitor-explore">{GALAXY_COPY.explore}</Link></Button>
          <p className="text-xs leading-relaxed text-muted-foreground">{GALAXY_COPY.exploreHelp}</p>
        </div>
        <div className="mt-3"><StationGrowthNote /></div>
      </div>
      {/* Payment information stays public on this page, below the welcome and the 18+ confirmation. */}
      <CreatorPaymentOverview />
      <LegalFooter />
      </div>
    </div>
  );
};

export default AgeVerification;
