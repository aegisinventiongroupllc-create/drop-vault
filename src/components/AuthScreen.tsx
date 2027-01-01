import LegalLinks from "@/components/LegalLinks";
import { ENTRY_GLOBE } from "@/components/EntryPassGlobe";
import { GlobeOverrideContext } from "@/lib/userTheme";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { toast } from "@/hooks/use-toast";
import type { UserRole } from "@/components/RoleSelection";
import { logActivity } from "@/lib/activityLog";

import { adminLoginDestination, clearAdminDashboardPreview, isAdminAccessCode, isAdminSignInShortcut } from "@/lib/adminSession";
import LegalFooter from "@/components/LegalFooter";
import GalaxyReel from "@/components/GalaxyReel";
import MiniGlobe from "@/components/MiniGlobe";
import { isCreatorSignup, isCustomerSignup } from "@/lib/foundingInvitation";
import { Link } from "react-router-dom";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { setSignupIntent } from "@/lib/signupIntent";
import { requestAccountSelection, cancelAccountSelection } from "@/lib/accountSelection";
import EmailVerification, { EMAIL_VERIFICATION_RETURN } from "./EmailVerification";

interface AuthScreenProps {
  onAdmin: () => void;
  onExitPreview?: () => void;
  /** A first-time visitor arriving from the feed-or-game choice starts on account creation. */
  startSignup?: boolean;
}

type Mode = "login" | "signup" | "forgot";

const AUTH_REDIRECT_ORIGIN = "https://dropthatthing.com";

// Google must hand the session back to the same window that started sign-in.
// Live DTT hosts all resolve to the public domain; any other origin (e.g. the
// editor preview) must receive the result itself or sign-in never completes.
export const googleReturnOrigin = (origin: string = window.location.origin): string => {
  try {
    const host = new URL(origin).hostname;
    if (host === "dropthatthing.com" || host.endsWith(".dropthatthing.com") || host === "dropthatthing.lovable.app" || host === "neon-vaults.lovable.app") {
      return AUTH_REDIRECT_ORIGIN;
    }
  } catch { /* fall through */ }
  return origin;
};

const AuthScreen = ({ onAdmin, onExitPreview, startSignup }: AuthScreenProps) => {
  const [mode, setMode] = useState<Mode>(() => ["creator", "customer"].includes(new URLSearchParams(window.location.search).get("signup") ?? "") || startSignup ? "signup" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>(() => isCreatorSignup(window.location.search) ? "creator" : "customer");
  const [loading, setLoading] = useState(false);
  const [adminError, setAdminError] = useState("");
  const [registrationConsent, setRegistrationConsent] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState<string>();

  // Triple-tap the DROPTHATTHING logo to leave the signed-in preview of this page.
  const logoTaps = useRef(0);
  const logoTapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleLogoTap = () => {
    logoTaps.current += 1;
    if (logoTapTimer.current) clearTimeout(logoTapTimer.current);
    logoTapTimer.current = setTimeout(() => { logoTaps.current = 0; }, 900);
    if (logoTaps.current >= 3) {
      logoTaps.current = 0;
      if (logoTapTimer.current) { clearTimeout(logoTapTimer.current); logoTapTimer.current = null; }
      onExitPreview?.();
    }
  };

  // Pink globe on the sign-in page only; restore the default tone when leaving.
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.style.getPropertyValue("--globe-tone");
    root.style.setProperty("--globe-tone", "#ff4da6");
    return () => {
      if (prev) root.style.setProperty("--globe-tone", prev);
      else root.style.removeProperty("--globe-tone");
    };
  }, []);

  const validate = (): string | null => {
    const e = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return "Please enter a valid email address.";
    if (password.length < 6) return "Password must be at least 6 characters.";
    return null;
  };

  const handleSubmit = async () => {
    if (loading) return;
    setAdminError("");
    const trimmed = email.trim();
    // Existing verified administrators go straight to their dashboard.
    if (isAdminSignInShortcut(mode, trimmed) || isAdminAccessCode(mode, trimmed)) {
      setLoading(true);
      try {
        const destination = await adminLoginDestination(mode, trimmed);
        if (destination) window.location.assign(destination);
      } catch {
        setAdminError("Couldn't check administrator access. Please try again.");
      } finally {
        setLoading(false);
      }
      return;
    }

    // Forgot password — only email needed
    if (mode === "forgot") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        toast({ title: "Hold on", description: "Please enter a valid email address.", variant: "brand" });
        return;
      }
      setLoading(true);
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
          redirectTo: `${AUTH_REDIRECT_ORIGIN}/reset-password`,
        });
        if (error) throw error;
        toast({
          title: "Check your email",
          description: "If an account exists for that email, we sent a reset link.",
        });
        setMode("login");
      } catch (e: any) {
        toast({ title: "Couldn't send reset link", description: e?.message ?? "Try again.", variant: "brand" });
      } finally {
        setLoading(false);
      }
      return;
    }

    const err = validate();
    if (err) { toast({ title: "Hold on", description: err, variant: "brand" }); return; }
    if (mode === "signup" && !registrationConsent) { toast({title:"Please confirm you're 18+",description:"Confirm your age and agree to the Terms of Service to create your account.",variant:"brand"}); return; }

    setLoading(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: trimmed,
          password,
          options: {
            emailRedirectTo: EMAIL_VERIFICATION_RETURN,
            data: { role, age_terms_certified: true, age_terms_version: "2.0", age_terms_certified_at: new Date().toISOString() },
          },
        });
        if (error) throw error;
        await logActivity("signup", `New ${role} signup`, { role });
        if (!data.session) setVerificationEmail(trimmed);
        setMode("login");
        setPassword("");
      } else {
        clearAdminDashboardPreview();
        requestAccountSelection();
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmed,
          password,
        });
        if (error) throw error;
        onExitPreview?.();
        await logActivity("login", "Email + password");
        // Session listener in Index.tsx handles redirect.
      }
    } catch (e: any) {
      cancelAccountSelection();
      if (e?.code === "email_not_confirmed") {
        setVerificationEmail(trimmed);
        setPassword("");
        return;
      }
      const raw = e?.message ?? "Something went wrong.";
      const msg = /invalid login credentials/i.test(raw) ? "That email and password don't match. Check your password and try again." : raw;
      toast({ title: "Let's try that again", description: msg, variant: "brand" });
    } finally {
      setLoading(false);
    }
  };

  if (verificationEmail) return <EmailVerification email={verificationEmail} role={role} onBack={() => { setVerificationEmail(undefined); setMode("login"); }} />;

  return (
    <div className="dtt-auth-screen fixed inset-0 z-50 overflow-y-auto bg-background">
      <div className="flex min-h-full flex-col">
      <div className="relative isolate w-full overflow-hidden border-b border-primary/20">
        <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true" data-testid="auth-galaxy">
          <GalaxyReel scope="brb" seconds={240} styleOverride="cluster" toneOverride={ENTRY_GLOBE.tone} />
          <div className="absolute inset-0 bg-gradient-to-b from-background/25 via-background/35 to-background/85" />
        </div>
        <header className="mx-auto flex w-full max-w-5xl items-center justify-between border-b border-border/60 px-6 py-5">
          <span className="font-display text-sm font-bold text-foreground notranslate" translate="no">DTT™<span className="text-primary">.</span></span>
          <span className="text-xs text-muted-foreground">MEMBERS ONLY · 18+</span>
        </header>
        <div className="mx-auto flex w-full max-w-sm flex-col items-center px-6 pt-8 pb-7 text-center">
          <div className="mx-auto mb-5 flex justify-center" style={{ "--globe-tone": "#ff4da6" } as React.CSSProperties}>
            <GlobeOverrideContext.Provider value={ENTRY_GLOBE}><MiniGlobe size={190} speed={0.22} lights backdrop={false} dotScale={0.6} glintBoost={1.8} /></GlobeOverrideContext.Provider>
          </div>
          <h1 onClick={handleLogoTap} className="cursor-pointer select-none font-display text-2xl font-bold text-foreground notranslate">
            <span className="block">DROPTHAT</span><span className="block text-primary">THING™</span>
          </h1>
          <p className="mt-4 text-sm text-foreground/85">
            {mode === "login" && "Welcome back. Log in to continue."}
            {mode === "signup" && "Create your account to get started."}
            {mode === "forgot" && "Enter your email and we'll send you a reset link."}
          </p>
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center gap-5 px-6 pt-6 pb-10 text-center">
        {mode === "signup" && (
          <div className="grid grid-cols-2 gap-2 w-full">
            <Button
              type="button"
              onClick={() => { setRole("customer"); setSignupIntent("customer"); }}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold tracking-widest transition-all border ${
                role === "customer" ? "bg-primary text-primary-foreground border-primary" : "bg-secondary text-muted-foreground border-border"
              }`}
            >
              CUSTOMER
            </Button>
            <Button
              type="button"
              onClick={() => { setRole("creator"); setSignupIntent("creator"); }}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold tracking-widest transition-all border ${
                role === "creator" ? "bg-primary text-primary-foreground border-primary" : "bg-secondary text-muted-foreground border-border"
              }`}
            >
              CREATOR
            </Button>
          </div>
        )}

        <div className="w-full space-y-2">
          <div className="relative">
            <label htmlFor="dtt-email" className="mb-2 block text-left text-xs font-medium text-muted-foreground">Email address</label>
            <Input
              id="dtt-email"
              type="text"
              inputMode="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setAdminError(""); }}
              className="h-12 rounded-md bg-secondary/50"
              autoComplete="email"
              onKeyDown={(e) => { if (e.key === "Enter") handleSubmit(); }}
            />
          </div>
          {mode !== "forgot" && (
            <div className="relative">
              <label htmlFor="dtt-password" className="mb-2 block text-left text-xs font-medium text-muted-foreground">Password</label>
              <div className="relative">
              <Input
                id="dtt-password"
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 rounded-md bg-secondary/50 pr-11"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                onKeyDown={(e) => { if (e.key === "Enter") handleSubmit(); }}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0.5 top-1/2 h-9 w-9 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff /> : <Eye />}
              </Button>
              </div>
            </div>
          )}
        </div>

        {mode === "signup" && <label className="flex items-start gap-3 text-left text-sm text-muted-foreground"><Checkbox checked={registrationConsent} onCheckedChange={value=>setRegistrationConsent(value===true)} /><span>I confirm I’m 18 or older and agree to DTT’s Terms of Service.</span></label>}
        {mode === "signup" && <LegalLinks />}
        {adminError && <p role="alert" className="text-sm text-destructive">{adminError}</p>}
        <Button
          variant="neon"
          size="lg"
          className="h-12 w-full text-sm font-semibold"
          onClick={handleSubmit}
          disabled={loading || (mode === "signup" && !registrationConsent)}
        >
          {loading
            ? "PLEASE WAIT…"
            : mode === "login"
              ? "LOG IN"
              : mode === "signup"
                ? "CREATE ACCOUNT"
                : "SEND RESET LINK"}
        </Button>

        {mode !== "forgot" && (
          <>
          <div className="flex w-full items-center gap-4" aria-hidden="true"><span className="h-px flex-1 bg-border" /><span className="text-xs text-muted-foreground">or</span><span className="h-px flex-1 bg-border" /></div>
          <Button
            variant="outline"
            size="lg"
            className="h-12 w-full text-sm font-semibold"
            disabled={loading}
            onClick={async () => {
              setLoading(true);
              try {
                clearAdminDashboardPreview();
                requestAccountSelection();
                const result = await lovable.auth.signInWithOAuth("google", {
                  redirect_uri: googleReturnOrigin(),
                  extraParams: { prompt: "select_account" },
                });
                if (result.error) throw result.error;
                if (result.redirected) return;
                onExitPreview?.();
                await logActivity("login", "Google");
              } catch (error) {
                cancelAccountSelection();
                toast({ title: "Google sign-in failed", description: error instanceof Error ? error.message : "Try again.", variant: "brand" });
              } finally {
                setLoading(false);
              }
            }}
          >
            CONTINUE WITH GOOGLE
          </Button>
          </>
        )}



        <div className="flex flex-col items-center gap-1.5 mt-1">
          {mode === "login" && (
            <>
              <Button variant="link"
                type="button"
                onClick={() => setMode("forgot")}
                className="h-auto p-0 text-xs text-muted-foreground hover:text-primary transition-colors"
              >
                Forgot password?
              </Button>
              <Button variant="link"
                type="button"
                onClick={() => setMode("signup")}
                className="h-auto p-0 text-xs text-muted-foreground hover:text-primary transition-colors"
              >
                New here? Create an account
              </Button>
            </>
          )}
          {mode === "signup" && (
            <Button variant="link"
              type="button"
              onClick={() => setMode("login")}
              className="h-auto p-0 text-xs text-muted-foreground hover:text-primary transition-colors"
            >
              Already have an account? Log in
            </Button>
          )}
          {mode === "forgot" && (
            <Button variant="link"
              type="button"
              onClick={() => setMode("login")}
              className="h-auto p-0 text-xs text-muted-foreground hover:text-primary transition-colors"
            >
              Back to log in
            </Button>
          )}
        </div>

        <div className="grid w-full gap-2">
          <Button variant="neon" size="lg" asChild className="h-auto min-h-12 w-full whitespace-normal text-sm font-bold leading-snug"><Link to="/galaxy">{GALAXY_COPY.open}</Link></Button>
          <Button variant="outline" size="lg" asChild className="h-auto min-h-12 w-full whitespace-normal border-primary/60 text-sm font-bold leading-snug text-primary"><Link to="/galaxy?explore" data-testid="visitor-explore">{GALAXY_COPY.explore}</Link></Button>
        </div>
      </div>
      <LegalFooter />
      </div>
    </div>
  );
};

export default AuthScreen;