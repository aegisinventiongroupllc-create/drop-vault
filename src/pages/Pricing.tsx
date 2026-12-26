import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import PageTitleCard from "@/components/PageTitleCard";
import LegalFooter from "@/components/LegalFooter";
import VaultExplanation from "@/components/VaultExplanation";
import {
  TOKEN_INVOICE_USD,
  BUNDLE_TOKENS,
  BUNDLE_INVOICE_USD,
  tokenInvoiceTotal,
} from "@/lib/tokenEconomy";

const plans = [
  { name: "1 Bit-Token", price: TOKEN_INVOICE_USD },
  { name: `${BUNDLE_TOKENS} Bit-Tokens`, price: BUNDLE_INVOICE_USD },
  { name: "10 Bit-Tokens", price: tokenInvoiceTotal(10), best: true },
];

const Pricing = () => (
  <div className="dtt-page min-h-screen bg-background text-foreground">
    <Helmet>
      <title>Pricing — DTT Bit-Tokens</title>
      <meta name="description" content="Simple Bit-Token pricing. One coin unlocks a creator vault for 14 days." />
    </Helmet>
    <div className="mx-auto max-w-2xl px-4 py-6 space-y-8">
      <Button asChild variant="ghost" size="sm" className="gap-2 px-2">
        <Link to="/"><ArrowLeft className="h-4 w-4" /> GO BACK</Link>
      </Button>

      <PageTitleCard title="PRICING">
        <p className="mt-3 text-base text-foreground">Simple coins. No subscriptions. One for $25, five for $120, ten for $230. Each token has $20 spending value. Service and processing included; no additional DTT checkout fee.</p>
      </PageTitleCard>

      <section className="rounded-2xl border-2 border-primary neon-glow-sm bg-card p-5 space-y-2">
        <p className="text-xs font-bold tracking-widest text-foreground/70">VAULT ENTRY PASS</p>
        <p className="text-3xl font-bold text-primary">$20<span className="text-sm text-foreground"> / YEAR</span></p>
        <p className="text-sm text-foreground">
          Required annual entry to the teaser feed and creator discovery. Watch full feed posts from start to finish; Bit-Tokens to unlock private creator vaults are sold separately below.
        </p>
      </section>

      <VaultExplanation />

      <div className="grid gap-4 sm:grid-cols-2">
        {plans.map((p) => (
          <div key={p.name} className={`relative rounded-2xl border-2 p-5 bg-card ${p.best ? "border-primary neon-glow-sm" : "border-border"}`}>
            {p.best && <span className="absolute top-0 right-0 rounded-bl-lg bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">BEST VALUE</span>}
        <p className="text-base font-semibold text-foreground">{p.name}</p>
            <p className="mt-2 text-3xl font-bold text-primary">${p.price}</p>
          </div>
        ))}
      </div>

      <Button asChild className="w-full font-bold tracking-wider">
        <Link to="/" onClick={() => { sessionStorage.setItem("dtt_active_tab", "vaults"); sessionStorage.setItem("dtt_open_buy", "1"); }}>FILL YOUR VAULT</Link>
      </Button>
    </div>
    <LegalFooter />
  </div>
);

export default Pricing;
