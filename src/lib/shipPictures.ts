import aegisArt from "@/assets/cockpit/aegis-original-panel.webp.asset.json";
import viperArt from "@/assets/cockpit/viper-original-panel.webp.asset.json";
import stormArt from "@/assets/cockpit/storm-original-panel.webp.asset.json";
import solnovaArt from "@/assets/cockpit/solnova-original-panel.webp.asset.json";
import type { CraftId } from "@/lib/shipBuild";

/** The owner's four fixed craft pictures, shared by the ready-screen hero and the hangar. */
export const SHIP_PICTURES: Record<CraftId, string> = {
  aegis: aegisArt.url,
  viper: viperArt.url,
  storm: stormArt.url,
  solnova: solnovaArt.url,
};
