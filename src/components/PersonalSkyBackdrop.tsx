import GalaxyReel from "@/components/GalaxyReel";
import MiniGlobe from "@/components/MiniGlobe";
import { ENTRY_GLOBE } from "@/components/EntryPassGlobe";
import { useEffect, useState } from "react";
import { GlobeOverrideContext, hasPersonalGlobe, hasPersonalLook, loadTheme } from "@/lib/userTheme";
import TwinklingStars from "@/components/TwinklingStars";

/** Every member page sits on the Be Right Back sky: the default pink galaxy and globe until the member saves a galaxy, globe or colors of their own. */
export default function PersonalSkyBackdrop() {
  const [theme, setTheme] = useState(loadTheme);
  useEffect(() => { const update = () => setTheme(loadTheme()); window.addEventListener("dtt-theme", update); return () => window.removeEventListener("dtt-theme", update); }, []);
  // An untouched account stays DTT pink; the untinted star photo reads blue.
  const pinkSky = !hasPersonalLook(theme) && !theme.brbStyle && !theme.brbTone;
  const globe = <MiniGlobe size={320} speed={0.05} lowPower lights backdrop={false} cameraDistance={3.8} />;
  return <div className="sky-backdrop-fixed pointer-events-none -z-10" aria-hidden="true" data-testid="personal-dashboard-sky" data-sky={pinkSky ? "pink" : "personal"}>
    {pinkSky ? <GalaxyReel scope="brb" seconds={240} styleOverride="cluster" toneOverride={ENTRY_GLOBE.tone} /> : <GalaxyReel scope="brb" seconds={240} />}
    <div className="absolute inset-0 flex items-center justify-center opacity-75" style={{ transform: "translateZ(0)" }}>{hasPersonalGlobe(theme) ? globe : <GlobeOverrideContext.Provider value={ENTRY_GLOBE}>{globe}</GlobeOverrideContext.Provider>}</div>
    <div className="absolute inset-0 bg-background/40" />
    {theme.dashboardStars && <TwinklingStars color={theme.dashboardStarTone} />}
  </div>;
}
