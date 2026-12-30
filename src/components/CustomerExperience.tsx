import LanguageToggle from "@/components/LanguageToggle";
import { useState, type ReactNode } from "react";
import CustomerGlobeHub from "@/components/CustomerGlobeHub";
import { isCustomerSignup } from "@/lib/foundingInvitation";
import NewsFeed from "@/components/NewsFeed";
import DiscoveryFeed from "@/components/DiscoveryFeed";
import GlobePicker from "@/components/GlobePicker";
import GlobalSearch from "@/components/GlobalSearch";
import CreatorProfile from "@/components/CreatorProfile";
import MemberDashboard from "@/components/MemberDashboard";
import ProfileIdentityEditor from "@/components/ProfileIdentityEditor";
import GalaxyPilotCard from "@/components/dogfight/GalaxyPilotCard";
import IdentityTabs from "@/components/IdentityTabs";
import DashboardColorPicker from "@/components/DashboardColorPicker";
import LegalFooter from "@/components/LegalFooter";
import { Button } from "@/components/ui/button";
import { allowedVaults, type CustomerPreference } from "@/lib/customerPreference";
import type { AdaptiveTag } from "@/lib/adaptiveTags";
import type { VaultType } from "@/lib/tokenEconomy";
import { dashboardStart, openGlobeDestination } from "@/lib/globeMenu";
import { stationVisit } from "@/lib/stationVisit";

interface Props {
  preview?: boolean;
  lockedContent?: ReactNode;
  balance: number;
  bitCents: number;
  preference: CustomerPreference;
  vault: VaultType;
  adaptiveTags: AdaptiveTag[];
  country: string;
  onCountry: (country: string) => void;
  onBuyTokens: () => void;
  onPreferences: () => void;
  onSignOut: () => void;
  sharedCreator?: string | null;
  settingsContent?: ReactNode;
  prelaunch?: boolean;
}

function Countries({ country, onCountry, vault, preference, adaptiveTags, onCreator }: Pick<Props, "country" | "onCountry" | "vault" | "preference" | "adaptiveTags"> & { onCreator: (name: string) => void }) {
  const [picking, setPicking] = useState(true);
  const [searching, setSearching] = useState(false);
  return <>
    <div className="px-4 pb-4"><Button variant="outline" onClick={() => setPicking(true)}>COUNTRY · {country}</Button></div>
    <DiscoveryFeed vault={vault} categories={allowedVaults(preference)} adaptiveTags={adaptiveTags} countryFilter={country} onCreatorClick={onCreator} onSearch={() => setSearching(true)} />
    {picking && <GlobePicker selected={country} onSelect={onCountry} onClose={() => setPicking(false)} />}
    {searching && <GlobalSearch categories={allowedVaults(preference)} adaptiveTags={adaptiveTags} onCreatorClick={name => { onCreator(name); setSearching(false); }} onClose={() => setSearching(false)} />}
  </>;
}

function CustomerDestination({ id, props }: { id: string; props: Props }) {
  const [creator, setCreator] = useState<string | null>(null);
  const [vaultSection, setVaultSection] = useState<"library" | "permanent">("library");
  const [requestSection, setRequestSection] = useState<"requests" | "messages">("requests");
  // The globe is navigation only. Prelaunch, preferences and verified entry still gate every destination.
  if (id === "settings" && props.settingsContent) return <>{props.settingsContent}</>;
  if (props.lockedContent && id !== "settings" && id !== "profile") return <>{props.lockedContent}</>;
  if (creator) return <CreatorProfile creatorName={creator} onBack={() => setCreator(null)} />;
  const dashboard = (section: "library" | "permanent" | "requests" | "messages") => <MemberDashboard
    section={section} balance={props.balance} bitCents={props.bitCents} onBuyTokens={props.onBuyTokens} vault={props.vault} preference={props.preference}
    onCreatorClick={setCreator} onNavigateHome={() => openGlobeDestination("countries")} countryFilter={props.country} />;
  if (id === "feed" || id === "trending") return <>
    {props.sharedCreator && <div className="px-4 pb-4"><Button variant="outline" onClick={() => setCreator(props.sharedCreator ?? null)}>VIEW @{props.sharedCreator}</Button></div>}
    <NewsFeed role="customer" initialTab={id === "trending" ? "trending" : "latest"} countryFilter={props.country} onCountry={props.onCountry} onOpenCreator={setCreator} categories={allowedVaults(props.preference)} onPreferences={props.prelaunch ? undefined : props.onPreferences} />
  </>;
  if (id === "countries") return <Countries {...props} onCreator={setCreator} />;
  if (id === "library") return <>
    <div className="mb-4 flex gap-2 border-b border-border px-4 pb-3">
      <Button variant={vaultSection === "library" ? "default" : "ghost"} onClick={() => setVaultSection("library")}>MY LIBRARY</Button>
      <Button variant={vaultSection === "permanent" ? "default" : "ghost"} onClick={() => setVaultSection("permanent")}>PERMANENT VAULT</Button>
    </div>{dashboard(vaultSection)}
  </>;
  if (id === "requests") return <>
    <div className="mb-4 flex gap-2 border-b border-border px-4 pb-3">
      <Button variant={requestSection === "requests" ? "default" : "ghost"} onClick={() => setRequestSection("requests")}>REQUESTS & CALENDAR</Button>
      <Button variant={requestSection === "messages" ? "default" : "ghost"} onClick={() => setRequestSection("messages")}>MESSAGES</Button>
    </div>{dashboard(requestSection)}
  </>;
  if (id === "profile" || id === "galaxy") return <div className="space-y-4 px-4">
    <IdentityTabs tab={id === "galaxy" ? "pilot" : "feed"} onTab={tab => openGlobeDestination(tab === "pilot" ? "galaxy" : "profile")} />
    {id === "profile" ? <><p className="text-xs leading-relaxed text-muted-foreground">Your name and picture that creators and fans see on DTT.</p><ProfileIdentityEditor /></> : <GalaxyPilotCard />}
    <LegalFooter />
  </div>;
  return <div className="space-y-5 px-4">
    <DashboardColorPicker />
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4"><h2 className="text-base font-semibold text-foreground">Language Preferences</h2><LanguageToggle /></div>
    <Button variant="outline" className="w-full" disabled={props.prelaunch} title={props.prelaunch ? "Browsing preferences open at launch" : undefined} onClick={props.onPreferences}>BROWSING PREFERENCES</Button>
    <Button variant="outline" className="w-full" onClick={() => openGlobeDestination("countries")}>COUNTRY · {props.country}</Button>
    <Button variant="outline" className="w-full" onClick={props.onSignOut}>{props.preview ? "EXIT TO ADMIN" : "LOG OUT"}</Button>
    <LegalFooter />
  </div>;
}

export default function CustomerExperience(props: Props) {
  // A "join the fan list" link opens straight on the waiting-list ticket instead of the globe.
  const start = props.prelaunch && !props.preview && isCustomerSignup(window.location.search) ? "feed" : stationVisit(window.location.search) ? "feed" : dashboardStart(window.location.search, "customer");
  return <CustomerGlobeHub preview={props.preview} start={start} renderPage={id => <CustomerDestination key={id} id={id} props={props} />} />;
}