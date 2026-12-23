import aegisArt from "@/assets/cockpit/aegis-original-panel.webp.asset.json";
import viperArt from "@/assets/cockpit/viper-original-panel.webp.asset.json";
import stormArt from "@/assets/cockpit/storm-original-panel.webp.asset.json";
import solnovaArt from "@/assets/cockpit/solnova-original-panel.webp.asset.json";
import aegisSmall from "@/assets/cockpit/aegis-hover-640.webp.asset.json";
import aegisLarge from "@/assets/cockpit/aegis-hover-1280.webp.asset.json";
import viperSmall from "@/assets/cockpit/viper-hover-640.webp.asset.json";
import viperLarge from "@/assets/cockpit/viper-hover-1280.webp.asset.json";
import stormSmall from "@/assets/cockpit/storm-hover-640.webp.asset.json";
import stormLarge from "@/assets/cockpit/storm-hover-1280.webp.asset.json";
import solnovaSmall from "@/assets/cockpit/solnova-hover-640.webp.asset.json";
import solnovaLarge from "@/assets/cockpit/solnova-hover-1280.webp.asset.json";
import aegisLights from "@/assets/cockpit/aegis-hover-lights-640.webp.asset.json";
import viperLights from "@/assets/cockpit/viper-hover-lights-640.webp.asset.json";
import stormLights from "@/assets/cockpit/storm-hover-lights-640.webp.asset.json";
import solnovaLights from "@/assets/cockpit/solnova-hover-lights-640.webp.asset.json";
import type { CraftId } from "@/lib/shipBuild";

/** The owner's four fixed craft pictures, shared by the ready-screen hero and the hangar. */
export const SHIP_PICTURES: Record<CraftId, string> = {
  aegis: aegisArt.url,
  viper: viperArt.url,
  storm: stormArt.url,
  solnova: solnovaArt.url,
};

/** Only the lit parts of each showcase picture (hull veins, hover pads and their light on the floor), laid over it so they can pulse. */
export const SHIP_LIGHTS: Record<CraftId, string> = { aegis: aegisLights.url, viper: viperLights.url, storm: stormLights.url, solnova: solnovaLights.url };

/** Presentation artwork only: each craft hovering on its pads with no wheels; flight textures and craft balance stay unchanged. */
export const SHIP_SHOWCASE: Record<CraftId, { small: string; large: string; srcSet: string }> = Object.fromEntries(
  ([['aegis', aegisSmall, aegisLarge], ['viper', viperSmall, viperLarge], ['storm', stormSmall, stormLarge], ['solnova', solnovaSmall, solnovaLarge]] as const)
    .map(([id, small, large]) => [id, { small: small.url, large: large.url, srcSet: `${small.url} 640w, ${large.url} 1280w` }]),
) as Record<CraftId, { small: string; large: string; srcSet: string }>;
