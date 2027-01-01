import deepfield from "@/assets/brb/stars-deep-field.jpg";
import milkyway from "@/assets/brb/stars-milky-way.jpg";
import cluster from "@/assets/brb/stars-cluster.jpg";
import blueMeteor from "@/assets/brb/sky-blue-meteor.jpg";
import crescent from "@/assets/brb/sky-crescent.jpg";
import cosmicGold from "@/assets/brb/sky-cosmic-gold.jpg";
import violetWorld from "@/assets/brb/sky-violet-world.jpg";
import celestialStorm from "@/assets/brb/sky-celestial-storm.jpg";
import goldenMoon from "@/assets/brb/sky-golden-moon.jpg";
import type { StarStyle } from "@/lib/userTheme";
import diamondAsset from "@/assets/brb/diamond-dust.jpg.asset.json";

export const SKY_BACKDROPS: Record<Exclude<StarStyle, "living">, string> = {
  deepfield, milkyway, cluster, diamond: diamondAsset.url, blueMeteor, crescent, cosmicGold, violetWorld, celestialStorm, goldenMoon,
};

/** Comparison-only selection; never changes account appearance or game rules. */
export function gameSkyPicture(search: string): string {
  return new URLSearchParams(search).get("stars") === "diamond" ? SKY_BACKDROPS.diamond : SKY_BACKDROPS.cluster;
}

/** Slow independent phases; brightness only dims, never amplifies a game star. */
export function diamondStar(index: number) {
  const phase = ((index * 0.61803398875) % 1) * Math.PI * 2;
  const period = 4.5 + ((index * 0.754877666) % 1) * 4;
  return { phase, period, rate: Math.PI * 2 / period };
}

export function diamondBrightness(index: number, seconds: number, reduced = false) {
  const { phase, rate } = diamondStar(index);
  return reduced ? 0.86 : 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(seconds * rate + phase));
}