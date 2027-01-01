import { Link, useSearchParams } from "react-router-dom";
import SharedPilotCard from "@/components/dogfight/SharedPilotCard";
import { PILOT_PARAM, parsePilotShare } from "@/lib/pilotShare";
import { Helmet } from "react-helmet-async";
import CockpitDogfight from "@/components/CockpitDogfight";
import { gameSkyPicture } from "@/lib/skyBackdrops";
import DiamondTwinkle from "@/components/DiamondTwinkle";
import { getAutoLang } from "@/lib/siteTranslate";
import { uiTranslation } from "@/lib/uiTranslation";

const description = "Climb into the DTT-04 fighter and dogfight through the pink galaxy. A free look at a future Drop That Thing game. No prizes, nothing to buy.";

/** Public try-it page for the future galaxy game. No adult content, accounts, purchases or rewards. */
export default function GalaxyPreview() {
  const [params, setParams] = useSearchParams();
  const shared = parsePilotShare(params.get(PILOT_PARAM));
  const closeShared = () => setParams(previous => { const next = new URLSearchParams(previous); next.delete(PILOT_PARAM); return next; }, { replace: true });
  return <div className="dtt-galaxy-preview fixed inset-x-0 top-0 z-40 h-[100dvh] overflow-hidden bg-background text-foreground">
    <Helmet>
      <title>DTT Space Galaxy Preview — Drop That Thing™</title>
      <meta name="description" content={description} />
      <meta property="og:title" content="DTT Space Galaxy Preview" />
      <meta property="og:description" content={description} />
      <meta property="og:url" content="https://dropthatthing.com/galaxy" />
      <link rel="canonical" href="https://dropthatthing.com/galaxy" />
    </Helmet>
    <img src={gameSkyPicture(params.toString())} alt="" className="absolute inset-0 h-full w-full object-cover" />
    <div className="absolute inset-0 bg-background/35" aria-hidden="true" />
    {params.get("stars") === "diamond" && <DiamondTwinkle />}
    <header className="relative z-10 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between border-b border-primary/30 bg-background/90 px-4 pt-[env(safe-area-inset-top)]">
      <Link to="/?nointro=1" data-testid="game-back" translate="no" className="notranslate flex min-h-11 items-center rounded-lg border border-primary/60 px-4 font-display text-sm font-bold tracking-widest text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
        {uiTranslation("BACK", getAutoLang() || "en")}
      </Link>
      <span translate="no" className="notranslate font-display text-sm font-bold text-foreground">DTT™<span className="text-primary">.</span></span>
    </header>
    <main className="relative h-[calc(100%-3.5rem-env(safe-area-inset-top))] w-full">
      <CockpitDogfight />
    </main>
    {shared && <SharedPilotCard pilot={shared} onClose={closeShared} />}
  </div>;
}
