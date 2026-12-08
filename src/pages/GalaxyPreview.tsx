import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import GalaxyFlightGame from "@/components/GalaxyFlightGame";
import sky from "@/assets/brb/stars-cluster.jpg";

const description = "Fly a pink DTT fighter to your country's planet. A free 24-second look at a future Drop That Thing game. No prizes, nothing to buy.";

/** Public try-it page for the future galaxy game. No adult content, accounts, purchases or rewards. */
export default function GalaxyPreview() {
  return <div className="dtt-galaxy-preview fixed inset-x-0 top-0 z-40 h-[100dvh] overflow-hidden bg-background text-foreground">
    <Helmet>
      <title>Galaxy Fighter Preview — Drop That Thing™</title>
      <meta name="description" content={description} />
      <meta property="og:title" content="DTT · Galaxy Fighter Preview" />
      <meta property="og:description" content={description} />
      <meta property="og:url" content="https://dropthatthing.com/galaxy" />
      <link rel="canonical" href="https://dropthatthing.com/galaxy" />
    </Helmet>
    <img src={sky} alt="" className="absolute inset-0 h-full w-full object-cover" />
    <div className="absolute inset-0 bg-background/35" aria-hidden="true" />
    <main className="relative mx-auto h-full w-full max-w-[480px]">
      <GalaxyFlightGame />
      <Link to="/?nointro=1" translate="no" className="notranslate tap-target absolute left-4 top-4 font-display text-sm font-bold text-foreground">DTT™<span className="text-primary">.</span></Link>
    </main>
  </div>;
}
