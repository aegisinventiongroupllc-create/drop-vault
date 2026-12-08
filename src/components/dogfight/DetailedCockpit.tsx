import { useEffect } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import wide from "@/assets/cockpit/dtt-04-cockpit-wide.webp.asset.json";
import portrait from "@/assets/cockpit/dtt-04-cockpit-portrait.webp.asset.json";
import { COCKPIT_DISTANCE, type CockpitLayout } from "@/lib/cockpitLayout";

useTexture.preload(wide.url);
useTexture.preload(portrait.url);

/** Original high-detail DTT-04 interior. Its transparent canopy reveals the live 3D battle. */
export default function DetailedCockpit({ layout }: { layout: CockpitLayout }) {
  const maps = useTexture([wide.url, portrait.url]) as THREE.Texture[];
  const map = layout.portrait ? maps[1] : maps[0];
  useEffect(() => {
    for (const item of maps) { item.colorSpace = THREE.SRGBColorSpace; item.anisotropy = 4; item.needsUpdate = true; }
  }, [maps]);
  return <mesh position={[0, 0, -COCKPIT_DISTANCE]} renderOrder={4}>
    <planeGeometry args={[layout.imageW, layout.imageH]} />
    <meshBasicMaterial map={map} transparent alphaTest={0.015} depthTest={false} depthWrite={false} toneMapped={false} />
  </mesh>;
}
