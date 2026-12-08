import { useEffect } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import aegisWide from "@/assets/cockpit/dtt-04-cockpit-wide.webp.asset.json";
import aegisTall from "@/assets/cockpit/dtt-04-cockpit-portrait.webp.asset.json";
import viperWide from "@/assets/cockpit/dtt-cockpit-viper-wide.webp.asset.json";
import viperTall from "@/assets/cockpit/dtt-cockpit-viper-portrait.webp.asset.json";
import stormWide from "@/assets/cockpit/dtt-cockpit-storm-wide.webp.asset.json";
import stormTall from "@/assets/cockpit/dtt-cockpit-storm-portrait.webp.asset.json";
import solnovaWide from "@/assets/cockpit/dtt-cockpit-solnova-wide.webp.asset.json";
import solnovaTall from "@/assets/cockpit/dtt-cockpit-solnova-portrait.webp.asset.json";
import { COCKPIT_DISTANCE, type CockpitLayout } from "@/lib/cockpitLayout";

/** One interior per craft, each in a wide and an upright version. Only the one in use is downloaded. */
const INTERIORS: Record<string, [string, string]> = {
  aegis: [aegisWide.url, aegisTall.url], viper: [viperWide.url, viperTall.url], storm: [stormWide.url, stormTall.url], solnova: [solnovaWide.url, solnovaTall.url],
};

/** Original high-detail interior of the chosen craft. Its transparent canopy reveals the live 3D battle. */
export default function DetailedCockpit({ layout }: { layout: CockpitLayout }) {
  const map = useTexture((INTERIORS[layout.craft] ?? INTERIORS.aegis)[layout.portrait ? 1 : 0]) as THREE.Texture;
  useEffect(() => { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true; }, [map]);
  return <mesh position={[0, 0, -COCKPIT_DISTANCE]} renderOrder={4}>
    <planeGeometry args={[layout.imageW, layout.imageH]} />
    <meshBasicMaterial map={map} transparent alphaTest={0.015} depthTest={false} depthWrite={false} toneMapped={false} />
  </mesh>;
}
