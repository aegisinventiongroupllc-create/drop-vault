import { useState } from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import CreatorIdVerification from "@/components/CreatorIdVerification";
import { openGlobeDestination } from "@/lib/globeMenu";

/**
 * What an unverified customer sees instead of adult content: entry is free, but every post stays blurred
 * and posting stays off until DTT confirms they are an adult. The tiles are placeholders; no creator media is requested.
 */
export default function VerifyToWatchGate({ userId, onVerified }: { userId: string; onVerified: () => void }) {
  const [verifying, setVerifying] = useState(false);
  return <div className="mx-auto w-full max-w-md space-y-5 px-4 py-6 text-center" data-testid="verify-to-watch">
    <div className="space-y-2">
      <p className="text-[11px] font-bold tracking-[0.3em] text-primary">FREE TO JOIN · 18+</p>
      <h1 className="font-display text-2xl font-bold text-foreground">VERIFY YOUR AGE TO WATCH</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">There is no charge to get in. Adult content stays blurred, and posting stays off, until DTT confirms you are an adult. You can set up your profile and play DTT Space Galaxy right now.</p>
    </div>
    <div className="grid grid-cols-3 gap-2" aria-hidden="true" data-testid="blurred-tiles">
      {[0, 1, 2, 3, 4, 5].map(i => <div key={i} className="relative aspect-[3/4] overflow-hidden rounded-xl border border-border bg-card">
        <div className="absolute inset-0 scale-125 blur-xl" style={{ background: `radial-gradient(circle at ${30 + i * 9}% ${35 + (i % 3) * 14}%, hsl(var(--primary) / 0.7), transparent 55%), radial-gradient(circle at ${70 - i * 6}% 75%, hsl(var(--foreground) / 0.25), transparent 60%)` }} />
        <div className="absolute inset-0 flex items-center justify-center bg-background/40"><Lock className="h-5 w-5 text-foreground/80" /></div>
      </div>)}
    </div>
    <p className="text-xs font-semibold tracking-widest text-foreground/80">BLURRED UNTIL VERIFIED</p>
    {verifying
      ? <div className="rounded-2xl border border-border bg-card p-4 text-left"><CreatorIdVerification userId={userId} audience="customer" onApproved={onVerified} /></div>
      : <Button variant="neon" className="h-auto min-h-12 w-full whitespace-normal font-bold tracking-wider" onClick={() => setVerifying(true)}>VERIFY MY AGE</Button>}
    <Button variant="outline" asChild className="h-auto min-h-11 w-full whitespace-normal font-bold"><Link to="/galaxy">PLAY DTT SPACE GALAXY</Link></Button>
    <Button variant="outline" className="h-auto min-h-11 w-full whitespace-normal font-bold" onClick={() => openGlobeDestination("profile")}>SET UP MY PROFILE</Button>
    <p className="text-[11px] leading-relaxed text-muted-foreground">Creator vaults are unlocked separately with Bit-Tokens after you are verified. Questions? admin@dttmediallc.com</p>
  </div>;
}
