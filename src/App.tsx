import ExploreReturn from "@/components/ExploreReturn";
import AutoTranslator from "@/components/AutoTranslator";
import AccountLanguageSync from "@/components/AccountLanguageSync";
import LanguageTransition from "@/components/LanguageTransition";
import SiteLanguagePicker from "@/components/SiteLanguagePicker";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { I18nProvider } from "@/i18n/I18nContext";
import { HelmetProvider } from "react-helmet-async";
import GeoGate from "@/components/GeoGate";
import { VipFogMachine } from "@/components/VipBackdrop";
import AppUpdateWatcher from "@/components/AppUpdateWatcher";
import PWAInstallPrompt from "@/components/PWAInstallPrompt";
import BeRightBack from "@/components/BeRightBack";
import LaunchIntro from "@/components/LaunchIntro";
import NewYearFinale from "@/components/NewYearFinale";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import SecretAdmin from "./pages/SecretAdmin.tsx";
import AdminPortal from "./pages/AdminPortal.tsx";
import AdminVerificationDashboard from "./pages/AdminVerificationDashboard";
import ParticipantInvite from "./pages/ParticipantInvite";
import ResetPassword from "./pages/ResetPassword.tsx";
import Pricing from "./pages/Pricing.tsx";
import EntryPassGate from "./components/EntryPassGate";
import PersonaTest from "./pages/PersonaTest";
import FoundingCreators from "./pages/FoundingCreators";
import GalaxyPreview from "./pages/GalaxyPreview";
import EmailVerification from "./components/EmailVerification";
import InvestorPresentation from "./pages/InvestorPresentation";
import GlobeOptions from "./pages/GlobeOptions";
import StarOptions from "./pages/StarOptions";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 30 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 2,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <HelmetProvider>
      <I18nProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <AppUpdateWatcher />
            <AutoTranslator />
            <AccountLanguageSync />
            <LanguageTransition />
            <SiteLanguagePicker />
            <Routes>
              <Route path="/investors" element={<InvestorPresentation />} />
              <Route path="*" element={<>
            <VipFogMachine />
            <BeRightBack />
            <LaunchIntro />
            <NewYearFinale />
            <ExploreReturn />
            {/* Every page shares the teaser feed card look. */}
            <div className="dtt-page"><GeoGate>
              <PWAInstallPrompt />
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/index" element={<Index />} />
                <Route path="/creator/:creatorHandle" element={<Index />} />
                <Route path="/founding-creators" element={<FoundingCreators />} />
                <Route path="/galaxy" element={<GalaxyPreview />} />
                <Route path="/admin-access" element={<div className="dtt-admin-theme"><SecretAdmin /></div>} />
                <Route path="/admin-portal" element={<div className="dtt-admin-theme"><AdminPortal /></div>} />
                <Route path="/admin/verifications" element={<div className="dtt-admin-theme"><AdminVerificationDashboard /></div>} />
                <Route path="/participant-invite" element={<ParticipantInvite />} />
                <Route path="/persona-test" element={<PersonaTest />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/verify-email" element={<EmailVerification />} />
<Route path="/pricing" element={<Pricing />} />
                <Route path="/entry-pass-preview" element={<EntryPassGate onPurchased={() => { window.location.href = "/"; }} />} />
                <Route path="/globe-options" element={<GlobeOptions />} />
                <Route path="/star-options" element={<StarOptions />} />
                {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </GeoGate></div>
              </>} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </I18nProvider>
    </HelmetProvider>
  </QueryClientProvider>
);

export default App;
