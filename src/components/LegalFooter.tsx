import { useContext, useEffect, useState } from "react";
import DttShareQr from "@/components/DttShareQr";
import DttFutureAnnouncement from "@/components/DttFutureAnnouncement";
import VaultExplanation from "@/components/VaultExplanation";
import { CREATOR_EARNINGS_SUMMARY } from "@/lib/creatorEarningsDisclosure";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { z } from "zod";
import { REFUND_SUMMARY, DISPUTE_SUMMARY, CHARGEBACK_EARNINGS } from "@/components/RefundDisputeNotice";
import GlobeOrbitMenu from "@/components/GlobeOrbitMenu";
import EntryPassGlobe, { ENTRY_GLOBE } from "@/components/EntryPassGlobe";
import MiniGlobe from "@/components/MiniGlobe";
import GalaxyReel from "@/components/GalaxyReel";
import ShootingStarCatch from "@/components/ShootingStarCatch";
import { LEGAL_GLOBE_HINT } from "@/i18n/legalCompactCatalog";
import { activeTheme, GlobeOverrideContext, hasPersonalGlobe } from "@/lib/userTheme";
import { GameGuideContent } from "@/components/dogfight/GameGuide";
import { GALAXY_COPY } from "@/lib/galaxyFlight";

type LegalView = null | "tos" | "privacy" | "2257" | "contact" | "refund" | "aml" | "risk" | "complaints" | "dmca" | "about" | "rules" | "gaming";

const LEGAL_LINKS: { id: Exclude<LegalView, null>; label: string; compactLabel?: string; icon: string }[] = [
  { id: "gaming", label: GALAXY_COPY.guide, compactLabel: GALAXY_COPY.guideShort, icon: "gaming" },
  { id: "about", label: "About DTT™", compactLabel: "About", icon: "about" },
  { id: "rules", label: "Creator & Purchase Rules", compactLabel: "Rules", icon: "rules" },
  { id: "tos", label: "Terms of Service", compactLabel: "Terms", icon: "document" },
  { id: "privacy", label: "Privacy Policy", compactLabel: "Privacy", icon: "privacy" },
  { id: "refund", label: "Refund Policy", compactLabel: "Refund", icon: "refund" },
  { id: "aml", label: "AML / KYC", compactLabel: "AML / KYC", icon: "aml" },
  { id: "risk", label: "Risk Disclosure", compactLabel: "Risk", icon: "risk" },
  { id: "complaints", label: "Complaints", compactLabel: "Complaints", icon: "complaints" },
  { id: "2257", label: "18 U.S.C. § 2257", compactLabel: "2257", icon: "records" },
  { id: "dmca", label: "DMCA / Content Removal", compactLabel: "DMCA", icon: "copyright" },
  { id: "contact", label: "Contact", compactLabel: "Contact", icon: "contact" },
];

export const GLOBAL_RULES_NOTICE = "Drop That Thing is built for creators and fans worldwide. By using DTT, you confirm that you are at least 18 years old and that accessing or uploading content on DTT complies with the laws of your local jurisdiction.";
export const SANCTIONS_NOTICE = "DTT cannot serve regions under comprehensive U.S. sanctions, currently Cuba, Iran, North Korea and Syria.";

/** The footer globe wears the member's saved globe colors; visitors, untouched accounts and staff previews keep the pink DTT globe. */
const FooterGlobe = () => {
  const staffPreview = useContext(GlobeOverrideContext);
  const [theme, setTheme] = useState(activeTheme);
  useEffect(() => {
    const update = () => setTheme(activeTheme());
    window.addEventListener("dtt-theme", update);
    return () => window.removeEventListener("dtt-theme", update);
  }, []);
  if (staffPreview || !hasPersonalGlobe(theme)) return <EntryPassGlobe size={128} solid bright />;
  return (
    <div className="relative inline-flex shrink-0 select-none globe-breathe" data-testid="personal-footer-globe">
      <MiniGlobe size={128} speed={0.15} lights backdrop={false} cameraDistance={3.8} dotScale={1.4} />
      <p translate="no" className="notranslate absolute inset-0 flex items-center justify-center font-display text-3xl font-bold tracking-[0.35em] text-primary">DTT<sup className="self-center text-[10px] tracking-normal">™</sup></p>
    </div>
  );
};

const LegalFooter = () => {
  const [view, setView] = useState<LegalView>(null);
  const close = () => setView(null);

  return (
    <>
      <footer className="relative isolate overflow-hidden pt-5 pb-20 sm:pb-5 px-4 text-center border-t border-border mt-auto">
        {/* DTT pink galaxy fills the whole footer box; the shooting stars above it can be caught. */}
        <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true" data-testid="footer-galaxy">
          <GalaxyReel scope="brb" seconds={240} styleOverride="cluster" toneOverride={ENTRY_GLOBE.tone} />
          <div className="absolute inset-0 bg-background/25" />
        </div>
        <DttShareQr />
        <p className="mt-1 px-2 text-xs font-bold tracking-wide text-primary">{LEGAL_GLOBE_HINT}</p>
        <div className="relative mx-auto flex w-full items-start justify-center">
          <GlobeOrbitMenu role={null} tone={ENTRY_GLOBE.tone} size={128} destinations={LEGAL_LINKS} compact onPick={id => setView(id as Exclude<LegalView, null>)}>
            <FooterGlobe />
          </GlobeOrbitMenu>
        </div>
        <a
          href="https://dttmediallc.com"
          target="_blank"
          rel="noopener noreferrer"
          translate="no"
          className="notranslate tap-target relative z-10 mt-2 inline-block text-[11px] font-medium tracking-wider text-muted-foreground hover:text-primary transition-colors"
        >
          DTT Media LLC
        </a>
        <ShootingStarCatch />
      </footer>

      {view && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background/90 backdrop-blur-sm p-4"
          onClick={close}
        >
          <div
            className={`bg-card border border-border rounded-2xl w-full ${view === "gaming" ? "max-w-3xl" : "max-w-lg"} flex flex-col max-h-[90dvh] overflow-hidden`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex-1 overflow-y-auto overscroll-contain p-6" style={{ WebkitOverflowScrolling: "touch" }}>
              {view === "gaming" && <SectionShell title={GALAXY_COPY.guide}><GameGuideContent showPlay onPlay={close} /></SectionShell>}
              {view === "about" && <AboutDtt />}
              {view === "rules" && <CreatorPurchaseRules />}
              {view === "2257" && <Statement2257 />}
              {view === "tos" && <TermsOfService />}
              {view === "privacy" && <PrivacyPolicy />}
              {view === "contact" && <ContactInfo />}
              {view === "refund" && <RefundPolicy />}
              {view === "aml" && <AmlPolicy />}
              {view === "risk" && <RiskDisclosure />}
              {view === "complaints" && <Complaints />}
              {view === "dmca" && <DmcaTakedown />}
            </div>
            <div className="border-t border-border p-3 bg-card">
              <button
                onClick={close}
                className="w-full py-2.5 text-xs font-bold text-primary border border-primary/30 rounded-lg hover:bg-primary/10 transition-colors tracking-widest"
              >
                CLOSE
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};


const AboutDtt = () => (
  <SectionShell title="About DropThatThing (DTT)">
    <VaultExplanation />
    <p>Operated by DTT Media LLC, DropThatThing (DTT) is a premiere digital content marketplace engineered to redefine creator monetization in the adult entertainment industry. Built on a fair-revenue model, creators earn 90% of the $20 Bit-Token value ($18 per standard unlock), with qualifying founding, VIP and annual-award rates up to 95%. DropThatThing offers bi-weekly vault rotations and flexible micro-token access for fans. By eliminating excessive platform fees and prioritizing verified identity compliance, DTT empowers independent creators to maximize their earnings while delivering high-value, exclusive access to their audience.</p>
    <p><strong className="text-foreground">Services offered.</strong> (1) Creator Feed &amp; Discovery: creators post full videos, photos, and updates directly to their country’s teaser feed, just like a public social timeline. Fans can browse, follow, and heart content freely. (2) Vault Library Unlocks: customers who want a creator’s exclusive private content unlock their complete vault with 1 Bit-Token, adding that creator to their personal library for 14 days of unlimited access. (3) Custom requests, which creators may accept or decline. (4) Private messaging between creators and eligible top fans. (5) Creator tools for analytics, earnings history, uploads and profile customization. Payments, tips and payouts are being prepared for launch. Live sales will open after provider approval and final payment and payout checks; free private creator setup is open now.</p>
    <p><strong className="text-foreground">How payment works.</strong> Bit-Tokens cost $25 for one, $120 for five or $230 for ten, with service and processing included and no additional DTT checkout fee. Each token retains $20 spending value and gives 14 days of access to one creator's vault. Custom quantities combine ten-token bundles, then five-token bundles, then singles. Access ends automatically unless renewed. The $20 entry pass lasts 365 days; creator unlocks are purchased separately. DTT has no recurring subscriptions or pay-per-view fees; entry passes, Bit-Token unlocks and optional custom requests are separate purchases with prices shown before payment. Bit-Token purchases with cryptocurrency and debit/credit cards are being prepared for launch. Live checkout will open after provider approval and final checks. Paid access and tokens activate only after verified payment. Bit-Tokens are used only on DTT and cannot be withdrawn, traded or transferred.</p>
    <p><strong className="text-foreground">How creators are paid.</strong> Ahead of the January 1, 2027 public launch, eligible pre-launch creator signups may reserve up to 20 Founding Creator spots per country: the first 5 qualifying approved creators in each of DTT’s four categories. Signing up alone does not guarantee a spot; identity, age, residence, category and content-clearance requirements apply. Founding Creators receive a 91% creator / 9% platform revenue split on eligible Bit-Token vault transactions for life; custom requests and other transaction types follow their separately disclosed rates. A standard token unlock pays $18: 90% of the $20 token value. One Bit-Token costs $25, including $20 spending value and $5 in included processor and DTT fees. A qualifying founding vault unlock pays $18.20. Choose your category when setting up your account. Existing awards keep their original split. Pro Pass pays 92% ($18.40) and Elite Pass pays 93% ($18.60). Without a pass, each 100,000 paid followers starts a seven-day 92% Power Week, then the normal split resumes. The only lifetime 95/5 split ($19) goes to one winner per country each year across all four categories, based on the most unique paid library followers at year-end UTC, with administrator confirmation required before the award is applied. Custom requests split 85/15 for standard, founding, Pro and year-end award creators. Only a purchased Elite VIP pass activated after verified payment grants 90/10 on the agreed request price; vault awards do not change request splits. Customer-paid request fees are separate. VIP passes are limited to 1,000 worldwide and require verified payment. Creator payouts are planned through a crypto processor, including Litecoin (LTC), or into the creator’s bank account, subject to provider approval, country availability and final payout checks.</p>
    <p><strong className="text-foreground">Safety.</strong> Every visitor must confirm they are 18 or older. Before publishing any content, every creator must complete mandatory government-issued ID verification and 18+ age verification, and must provide required co-performer identity, age and consent documentation for every other person appearing. Holding photos and face-movement videos are review evidence, not automated liveness certification. All new creator media is permanently watermarked. DTT has zero tolerance for non-consensual content, child sexual abuse material (CSAM) or illegal material. Report concerns to admin@dttmediallc.com.</p>
    <DttFutureAnnouncement expanded />
    <p><strong className="text-foreground">Investor, partnership &amp; DTT Space City advertising inquiries:</strong> <a href="mailto:admin@dttmediallc.com" translate="no" className="notranslate block sm:inline text-primary hover:underline">admin@dttmediallc.com</a></p>
  </SectionShell>
);

const CreatorPurchaseRules = () => (
  <SectionShell title="Creator & Purchase Rules">
    <p><strong className="text-foreground">1. Who may be a creator.</strong> Creators must be at least 18, complete mandatory government-issued ID verification and 18+ age verification, accept the creator safety agreement, and be approved by DTT before publishing any content. Required co-performer identity, age and consent documentation must be completed before publishing content featuring anyone else. Creators are independent contractors, not employees of DTT Media LLC.</p>
    <p><strong className="text-foreground">2. What creators may upload.</strong> Only content they personally own, featuring only themselves or other verified adults who gave written consent and whose age and identity records the creator keeps (18 U.S.C. § 2257). Prohibited: anyone under 18 or appearing to be a minor, non-consensual or hidden-camera content, violence, bestiality, incest, drugs, weapons, illegal acts, or content copied from others. Violations result in removal, permanent ban, forfeiture of unpaid earnings and reporting to law enforcement.</p>
    <p><strong className="text-foreground">3. Custom requests.</strong> A creator may accept or decline any request. The price is agreed before work begins. Content is delivered only after payment is confirmed, and the fan receives 14 days of access, which can be renewed. Requests must follow the same content rules above.</p>
    <p><strong className="text-foreground">4. Buying content.</strong> Fans must be 18+. Purchases grant a personal, non-transferable license to view content on DTT only. Downloading for redistribution, re-uploading, sharing accounts or recording content is prohibited and may be pursued under the DMCA. All sales are final except as stated in the Refund Policy.</p>
    <p><strong className="text-foreground">5. No loans or credit.</strong> DTT does not offer loans, credit, cash advances, "buy now pay later" or any internal lending between users, creators or the platform. Bit-Tokens must be fully paid before they are credited and cannot be borrowed, lent or converted back to money. Creator earnings are paid only from completed, confirmed purchases.</p>
    <p><strong className="text-foreground">6. Creator payouts.</strong> Earnings follow the published revenue split. Planned payout options are through a crypto processor, including Litecoin (LTC), or into the creator’s bank account, subject to provider approval, country availability and final payout checks. {CHARGEBACK_EARNINGS} {DISPUTE_SUMMARY} Refunds and creator-departure credits follow the Refund Policy.</p>
    <p><strong className="text-foreground">7. Age restrictions.</strong> DTT is for adults 18+ only (or the age of majority where you live, if higher). Accounts found to belong to minors are closed immediately.</p>
    <p><strong className="text-foreground">8. Enforcement.</strong> DTT may remove content, suspend accounts or withhold payouts during investigations of rule violations. Report concerns to <a href="mailto:admin@dttmediallc.com" className="text-primary hover:underline">admin@dttmediallc.com</a>.</p>
  </SectionShell>
);

const SectionShell = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <>
    <h3 className="text-sm font-bold text-foreground mb-3 uppercase tracking-wider">{title}</h3>
    <div className="text-xs text-muted-foreground space-y-3 leading-relaxed">{children}</div>
  </>
);

const Statement2257 = () => (
  <SectionShell title="18 U.S.C. § 2257 Record Keeping Compliance Statement">
    <p>Drop That Thing™ is operated by <strong className="text-foreground">DTT Media LLC</strong>. DTT has zero tolerance for non-consensual content, child sexual abuse material (CSAM), depictions involving minors or other illegal material.</p>
    <p>Before publishing any content, every creator must complete mandatory government-issued ID verification and 18+ age verification. Every person appearing in adult creator content must have been at least 18 when that content was made, and creators must provide all required co-performer identity, age-at-recording and content-specific consent documentation before publication.</p>
    <p>Independent creators must supply genuine age-at-production and identity records. The applicable primary- or secondary-producer duties of each party require legal review; calling DTT a technology platform does not remove recordkeeping obligations. Creator identity records required for applicable recordkeeping duties are maintained separately from customer identity-review evidence.</p>
    <p>Creator uploads require server-recorded manual approval of adult-ID evidence and a holding photo. Manual approval does not itself satisfy all 18 U.S.C. § 2257 recordkeeping obligations or establish automated liveness or document authenticity.</p>
    <p>Compliance and content-removal contact: <a href="mailto:admin@dttmediallc.com" className="text-primary hover:underline">admin@dttmediallc.com</a>.</p>
    <CustodianBlock />
  </SectionShell>
);

const CUSTODIAN_FALLBACK = {
  custodian_name: "DTT Media LLC",
  inspection_address: "606 Liberty Avenue, Suite 300, Pittsburgh, PA 15222",
  compliance_email: "admin@dttmediallc.com",
};

const CustodianBlock = () => {
  const [c, setC] = useState(CUSTODIAN_FALLBACK);
  useEffect(() => {
    supabase.rpc("get_records_custodian")
      .then(({ data }) => { if (data?.[0]) setC(data[0]); });
  }, []);
  return (
    <p><strong className="text-foreground">Custodian of Records</strong><br/>
      {c.custodian_name}<br/>
      {c.inspection_address}<br/>
      Compliance contact: <a href={`mailto:${c.compliance_email}`} className="text-primary underline">{c.compliance_email}</a>
    </p>
  );
};

export const TermsOfService = () => (
  <SectionShell title="Terms of Service">
    <p><strong className="text-foreground">1. The Platform.</strong> Drop That Thing™ is an 18+ adult creator marketplace operated by DTT Media LLC ("DTT"), facilitating social interaction and marketplace transactions between Customers and Independent Creators.</p>
    <p><strong className="text-foreground">2. Age Requirement.</strong> You must be at least 18 years of age (or the legal age of majority in your jurisdiction). Access by minors is strictly prohibited and will result in account termination and reporting to authorities.</p>
    <p><strong className="text-foreground">3. Independent Contractors and Required Clearance.</strong> Creators are independent contractors and not employees, partners, or agents of DTT Media LLC. Creators are solely responsible for their content, taxes, and legal compliance in their jurisdiction. Before publishing any content, every creator must complete mandatory government-issued ID verification and 18+ age verification, and must provide all required co-performer identity, age-at-recording and content-specific consent documentation.</p>
    <p><strong className="text-foreground">4. Prohibited Use and Zero Tolerance.</strong> DTT has zero tolerance for non-consensual content, child sexual abuse material (CSAM), content involving minors or other illegal material. You may not use the platform for fraud, money laundering, terrorism financing, sanctions evasion, or any activity violating applicable law. Violations may result in content removal, account termination, payment holds where legally permitted, and reporting to law enforcement. Report compliance concerns to <a href="mailto:admin@dttmediallc.com" className="text-primary hover:underline">admin@dttmediallc.com</a>.</p>
    <p><strong className="text-foreground">5. Global Rules.</strong> {GLOBAL_RULES_NOTICE}</p>
    <p>{SANCTIONS_NOTICE}</p>
    <p><strong className="text-foreground">6. Payments & Fees.</strong> Bit-Tokens cost $25 for one, $120 for five or $230 for ten. Custom quantities combine ten-token bundles, then five-token bundles, then singles. Each token has $20 spending value and unlocks one creator for 14 days. Service and processing are included; there is no additional DTT checkout fee. The $20 Vault Entry Pass lasts 365 days. DTT has no recurring subscriptions or pay-per-view fees; entry passes, Bit-Token unlocks and optional custom requests are separate purchases with prices shown before payment. Separate purchases and network fees must be reviewed before payment. Cryptocurrency and debit/credit card purchases are being prepared for launch. Live checkout will open only after provider approval and final checks; unavailable methods cannot take payment. Any test checkout is for provider-authorized testing only and may involve real funds.</p>
    <p><strong className="text-foreground">7. Refunds and payment disputes.</strong> {REFUND_SUMMARY} {DISPUTE_SUMMARY} The Refund Policy provides the full terms.</p>
    <p><strong className="text-foreground">Founding Creator and creator earnings disclosure.</strong> Ahead of the January 1, 2027 public launch, eligible pre-launch creator signups may reserve up to 20 Founding Creator spots per country: the first 5 qualifying approved creators in each of DTT’s four categories. Signing up alone does not guarantee a spot; identity, age, residence, category and content-clearance requirements apply. Founding Creators receive a 91% creator / 9% platform revenue split on eligible Bit-Token vault transactions for life; custom requests and other transaction types follow their separately disclosed rates. {CREATOR_EARNINGS_SUMMARY}</p>
    <p><strong className="text-foreground">8. Account Security.</strong> You are responsible for safeguarding your credentials. Notify us immediately of unauthorized access.</p>
    <p><strong className="text-foreground">9. Liability.</strong> The platform is provided "as is." DTT's total liability is limited to fees paid in the 30 days preceding a claim.</p>
    <p><strong className="text-foreground">10. Governing Law.</strong> These terms are governed by the laws of the Commonwealth of Pennsylvania, USA. Disputes are resolved by binding arbitration to the extent permitted by applicable law. This does not limit mandatory consumer rights or payment disputes under your provider’s rules.</p>
    <p><strong className="text-foreground">11. Changes.</strong> We may amend these terms; continued use constitutes acceptance.</p>
  </SectionShell>
);

export const PrivacyPolicy = () => (
  <SectionShell title="Privacy Policy">
    <p><strong className="text-foreground">1. Operator and Data Collected.</strong> DTT Media LLC operates Drop That Thing™. Data collected may include email, account information, transaction history, IP address, device data, and government-issued ID, holding photos and face-review videos for private customer or creator review.</p>
    <p><strong className="text-foreground">2. Purpose.</strong> Age & identity verification, co-performer consent and age-at-recording review, fraud prevention, payment settlement, AML/KYC compliance, and legal audit response.</p>
    <p><strong className="text-foreground">3. Legal Basis (GDPR/UK).</strong> Contract performance, legal obligation (AML/CTF), and legitimate interests in fraud prevention.</p>
    <p><strong className="text-foreground">4. Service Providers.</strong> DTT uses cloud hosting and private storage, manual identity review, and payment services when enabled. Persona may be used for future verification; it is not currently the identity-review provider. Provider contracts and data-transfer safeguards require confirmation before launch.</p>
    <p><strong className="text-foreground">5. Identity Evidence Retention.</strong> Customer ID images and face-review videos are kept in private, access-controlled storage after the age-check decision until DTT’s specialist verification provider is in place for that service. Only authorized DTT reviewers can open them, and each viewing is logged. Creator identity, age-at-recording and consent records required for applicable recordkeeping duties are maintained separately and are not removed by customer-evidence deletion.</p>
    <p><strong className="text-foreground">6. Your Rights.</strong> Access, correction, deletion (subject to legal retention), portability, objection. Email admin@dttmediallc.com to exercise rights.</p>
    <p><strong className="text-foreground">7. Cookies.</strong> Essential cookies only; no third-party advertising trackers.</p>
    <p><strong className="text-foreground">8. Data Sales.</strong> We do not sell user data.</p>
    <p><strong className="text-foreground">9. International Transfers.</strong> Data may be processed outside your country. Applicable transfer safeguards and provider arrangements require confirmation before launch.</p>
    <p><strong className="text-foreground">10. Breach Notification.</strong> DTT will follow applicable notification duties; timing and recipients depend on the law and incident.</p>
    <p><strong className="text-foreground">11. Content Safety and Compliance Contact.</strong> DTT has zero tolerance for non-consensual content, child sexual abuse material (CSAM) or other illegal material. Report concerns to <a href="mailto:admin@dttmediallc.com" className="text-primary hover:underline">admin@dttmediallc.com</a>.</p>
  </SectionShell>
);

export const RefundPolicy = () => (
  <SectionShell title="Refund & Cancellation Policy">
    <p><strong className="text-foreground">Scope and final sales.</strong> This policy covers the Vault Entry Pass, Bit-Token purchases, creator access and buyouts, custom requests, and Pro and Elite VIP passes. {REFUND_SUMMARY}</p>
    <p><strong className="text-foreground">Payment problems and exceptions.</strong> Report duplicate charges, unauthorized payments, missing tokens, inactive paid entry or VIP benefits, and undelivered or materially different agreed requests. DTT reviews transaction and delivery records to correct errors and determine the remedy required by applicable law or payment-provider rules. A request agreement is not payment; the 48-hour delivery deadline starts only after verified payment. No purchase consent waives mandatory refund, cancellation, or dispute rights.</p>
    <p><strong className="text-foreground">Creator departure and ended access.</strong> If a creator closes their account or withdraws consent, affected access ends. Remaining vault access is credited to your DTT wallet as Bit-cents: 100 Bit-cents = 1 Bit-Token ($20 spending value). Each unused day of a 14-day access period receives 100/14 Bit-cents; unused future stacked periods are credited in full. Eligible buyouts purchased within the preceding 14 days receive 100 Bit-cents. Included checkout fees are not credited. These are DTT spending credits, not cash or card refunds; mandatory legal and payment-provider remedies remain available.</p>
    <p><strong className="text-foreground">Crypto payments.</strong> Blockchain transfers cannot be reversed through the network. This does not remove mandatory refund or dispute rights. Any required monetary remedy is arranged through a verified, lawful payment process; no automatic LTC refund or fixed wallet-arrival date is promised.</p>
    <p><strong className="text-foreground">How to report a problem.</strong> Email <a href="mailto:admin@dttmediallc.com" className="text-primary hover:underline">admin@dttmediallc.com</a> with your order ID, transaction hash (if crypto), and reason. We aim to acknowledge complaints within 2 business days and resolve them within 15 business days; complex cases may take up to 35 business days with updates. Contacting DTT is not a condition of exercising your payment-dispute rights or provider deadlines.</p>
    <p><strong className="text-foreground">Disputes and chargebacks.</strong> {DISPUTE_SUMMARY} {CHARGEBACK_EARNINGS} Suspected fraud or abuse may be reviewed using transaction records and payment-processor information. Confirmed fraud or abuse may be reported to law enforcement where permitted or required by law.</p>
  </SectionShell>
);

const AmlPolicy = () => (
  <SectionShell title="AML / KYC Policy">
    <p>DTT prohibits money laundering, terrorism financing and sanctions evasion. Applicable compliance obligations and provider responsibilities require qualified review before live payments.</p>
    <p><strong className="text-foreground">Identity Checks.</strong> Creators must submit government ID and a holding photo for adult-age and identity review by an authorized DTT administrator before uploads. Manual review alone is not comprehensive financial due diligence or automated liveness verification.</p>
    <p><strong className="text-foreground">Screening Limitations.</strong> Automated screening of every user or wallet against sanctions lists has not been established. The current entry country estimate is not a substitute for sanctions compliance.</p>
    <p><strong className="text-foreground">Payment Controls.</strong> Server-created receipts, verified processor confirmations and duplicate-credit checks protect access and balances. These controls do not prove a complete AML monitoring or reporting program.</p>
    <p><strong className="text-foreground">Prohibited Sources.</strong> Do not fund purchases with unlawful or sanctioned proceeds. DTT may investigate suspected abuse and act as required by applicable law.</p>
    <p><strong className="text-foreground">Record Keeping.</strong> A documented retention and reporting process remains a launch requirement.</p>
    <p>Compliance contact: <a href="mailto:admin@dttmediallc.com" className="text-primary hover:underline">admin@dttmediallc.com</a></p>
  </SectionShell>
);

const RiskDisclosure = () => (
  <SectionShell title="Risk Disclosure">
    <p><strong className="text-foreground">Crypto Volatility.</strong> Cryptocurrencies (LTC, BTC, ETH) are highly volatile. The fiat value of crypto sent or received may change before, during, or after the transaction.</p>
    <p><strong className="text-foreground">Irreversibility.</strong> Crypto transactions are irreversible once broadcast. Always verify the address before sending. DTT and its processors cannot recover funds sent to incorrect addresses.</p>
    <p><strong className="text-foreground">Network Fees.</strong> Blockchain network fees fluctuate and are paid by the buyer.</p>
    <p><strong className="text-foreground">No Investment.</strong> Bit-Tokens are DTT access credits, not an investment. They cannot be withdrawn, traded or transferred, and pay no interest. Unused Bit-Tokens do not expire; creator access lasts 14 days after a token is redeemed.</p>
    <p><strong className="text-foreground">Regulatory Risk.</strong> Crypto and adult-content regulations vary by jurisdiction and may change. You are responsible for compliance with your local laws.</p>
    <p><strong className="text-foreground">No Guarantees.</strong> Service availability, creator activity, and content are not guaranteed.</p>
  </SectionShell>
);

const Complaints = () => (
  <SectionShell title="Complaints Procedure">
    <p>We aim to resolve all complaints fairly and promptly.</p>
    <p><strong className="text-foreground">Step 1 — Contact Us.</strong> Email <a href="mailto:admin@dttmediallc.com" className="text-primary hover:underline">admin@dttmediallc.com</a> with subject line "COMPLAINT" and include your account email, order/transaction ID, and a description of the issue.</p>
    <p><strong className="text-foreground">Step 2 — Acknowledgement.</strong> We acknowledge complaints within 2 business days and aim to resolve within 15 business days. Complex cases may take up to 35 business days; we will keep you informed.</p>
    <p><strong className="text-foreground">Step 3 — Regulatory Escalation.</strong> Unresolved complaints may be escalated to the financial ombudsman or consumer protection authority in your jurisdiction.</p>
  </SectionShell>
);

const ContactInfo = () => (
  <SectionShell title="Contact Us">
    <p><strong className="text-foreground"><a href="https://dttmediallc.com" target="_blank" rel="noopener noreferrer" translate="no" className="notranslate hover:text-primary hover:underline transition-colors">DTT Media LLC</a></strong></p>
    <p>Operator of DropThatThing, based in Pennsylvania. The registered DMCA agent's address is 606 Liberty Ave, Suite 300, Pittsburgh, PA 15222 (registration DMCA-1083694). This is the copyright-notice address, not a confirmed general business mailbox or records inspection location. General mailing arrangements are still being confirmed; for support, partnerships, refunds, complaints and legal inquiries, use the email below.</p>
    <p><strong className="text-foreground">Support email:</strong> <a href="mailto:admin@dttmediallc.com" className="text-primary hover:underline">admin@dttmediallc.com</a></p>
    <p><strong className="text-foreground">Response time:</strong> within 2 business days.</p>
    <p className="text-muted-foreground/60 text-[10px]">Planned creator payouts: crypto processor, including Litecoin (LTC), or the creator’s bank account, subject to provider approval and country availability. Purchase availability is shown at checkout.</p>
  </SectionShell>
);

const dmcaSchema = z.object({
  complainant_name: z.string().trim().min(1, "Required").max(120),
  complainant_email: z.email("Invalid email").trim().max(255),
  complainant_address: z.string().trim().max(500).optional().or(z.literal("")),
  complainant_phone: z.string().trim().max(40).optional().or(z.literal("")),
  copyright_owner: z.string().trim().min(1, "Required").max(200),
  original_work_description: z.string().trim().min(10, "Describe your work").max(2000),
  infringing_urls: z.string().trim().min(5, "Provide at least one URL on the platform").max(4000),
  signature: z.string().trim().min(2, "Type your full legal name").max(120),
  good_faith_statement: z.literal(true, { error: "Required" }),
  accuracy_statement: z.literal(true, { error: "Required" }),
});

const DmcaTakedown = () => {
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    complainant_name: "",
    complainant_email: "",
    complainant_address: "",
    complainant_phone: "",
    copyright_owner: "",
    original_work_description: "",
    infringing_urls: "",
    signature: "",
    good_faith_statement: false,
    accuracy_statement: false,
  });

  const update = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = dmcaSchema.safeParse(form);
    if (!parsed.success) {
      const first = Object.values(parsed.error.flatten().fieldErrors)[0]?.[0];
      toast({ title: "Form incomplete", description: first || "Please review the form." });
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from("dmca_requests").insert({
      complainant_name: parsed.data.complainant_name,
      complainant_email: parsed.data.complainant_email,
      complainant_address: parsed.data.complainant_address || null,
      complainant_phone: parsed.data.complainant_phone || null,
      copyright_owner: parsed.data.copyright_owner,
      original_work_description: parsed.data.original_work_description,
      infringing_urls: parsed.data.infringing_urls,
      signature: parsed.data.signature,
      good_faith_statement: parsed.data.good_faith_statement,
      accuracy_statement: parsed.data.accuracy_statement,
      user_agent: navigator.userAgent.slice(0, 500),
    });
    setSubmitting(false);
    if (error) {
      toast({ title: "Submission failed", description: error.message });
      return;
    }
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <SectionShell title="DMCA Notice Received">
        <p>Thank you. Your takedown notice has been saved for DTT review.</p>
        <p>We aim to act on valid notices within <strong className="text-foreground">2 business days</strong>. You will receive a follow-up at the email address you provided.</p>
        <p className="text-muted-foreground/60 text-[10px]">Reference: filed {new Date().toLocaleString()}</p>
      </SectionShell>
    );
  }

  const inputCls = "w-full bg-secondary rounded-lg p-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50";
  const labelCls = "text-[10px] font-bold tracking-wider text-muted-foreground block mb-1";

  return (
    <SectionShell title="DMCA / Content Removal">
      <div className="space-y-2">
        <p>Drop That Thing™ is operated by DTT Media LLC. If you are a copyright owner (or authorized agent) and believe content on Drop That Thing infringes your copyright, you may submit a takedown notice under the <strong className="text-foreground">Digital Millennium Copyright Act, 17 U.S.C. § 512(c)</strong>.</p>
        <p>DTT has zero tolerance for non-consensual content, child sexual abuse material (CSAM) or other illegal material. For immediate compliance or content-removal review, email <a href="mailto:admin@dttmediallc.com" className="text-primary hover:underline">admin@dttmediallc.com</a>.</p>
        <p><strong className="text-foreground">Copyright Agent (Designated Agent under 17 U.S.C. § 512(c))</strong></p>
        <p>DTT Media LLC<br/>606 Liberty Ave, Suite 300, Pittsburgh, PA 15222<br/>Registered in the U.S. Copyright Office DMCA Designated Agent Directory (Registration No. DMCA-1083694).<br/>Email: <a href="mailto:admin@dttmediallc.com" className="text-primary hover:underline">admin@dttmediallc.com</a></p>
        <p className="text-muted-foreground/70 text-[10px]">Knowingly false notices may subject you to liability for damages under 17 U.S.C. § 512(f).</p>
      </div>

      <form onSubmit={submit} className="space-y-3 mt-4">
        <div>
          <label className={labelCls}>YOUR FULL NAME *</label>
          <input className={inputCls} value={form.complainant_name} onChange={update("complainant_name")} maxLength={120} required />
        </div>
        <div>
          <label className={labelCls}>EMAIL *</label>
          <input type="email" className={inputCls} value={form.complainant_email} onChange={update("complainant_email")} maxLength={255} required />
        </div>
        <div>
          <label className={labelCls}>MAILING ADDRESS</label>
          <input className={inputCls} value={form.complainant_address} onChange={update("complainant_address")} maxLength={500} />
        </div>
        <div>
          <label className={labelCls}>PHONE</label>
          <input className={inputCls} value={form.complainant_phone} onChange={update("complainant_phone")} maxLength={40} />
        </div>
        <div>
          <label className={labelCls}>COPYRIGHT OWNER (you, or whom you represent) *</label>
          <input className={inputCls} value={form.copyright_owner} onChange={update("copyright_owner")} maxLength={200} required />
        </div>
        <div>
          <label className={labelCls}>DESCRIBE THE COPYRIGHTED WORK *</label>
          <textarea rows={3} className={inputCls} value={form.original_work_description} onChange={update("original_work_description")} maxLength={2000} required />
        </div>
        <div>
          <label className={labelCls}>URL(S) ON DROPTHATTHING WHERE THE INFRINGING MATERIAL APPEARS *</label>
          <textarea rows={3} className={inputCls} placeholder="One URL per line" value={form.infringing_urls} onChange={update("infringing_urls")} maxLength={4000} required />
        </div>

        <label className="flex items-start gap-2 text-[11px] text-muted-foreground cursor-pointer">
          <input type="checkbox" checked={form.good_faith_statement} onChange={update("good_faith_statement")} className="mt-0.5" />
          <span>I have a good-faith belief that the use of the material is not authorized by the copyright owner, its agent, or the law.</span>
        </label>
        <label className="flex items-start gap-2 text-[11px] text-muted-foreground cursor-pointer">
          <input type="checkbox" checked={form.accuracy_statement} onChange={update("accuracy_statement")} className="mt-0.5" />
          <span>The information in this notice is accurate, and under penalty of perjury I am the copyright owner or authorized to act on the owner's behalf.</span>
        </label>

        <div>
          <label className={labelCls}>ELECTRONIC SIGNATURE (type your full legal name) *</label>
          <input className={inputCls} value={form.signature} onChange={update("signature")} maxLength={120} required />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 text-xs font-bold tracking-widest bg-primary text-primary-foreground rounded-lg hover:opacity-90 disabled:opacity-50"
        >
          {submitting ? "SUBMITTING…" : "SUBMIT DMCA NOTICE"}
        </button>
      </form>
    </SectionShell>
  );
};

export default LegalFooter;
