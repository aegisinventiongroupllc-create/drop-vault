import { useEffect, useMemo } from "react";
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

export const VERTEX = "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
/** Paints the interior and swaps its coloured lights and screens for the pilot's neon colour, with a faint wash of that colour over the cabin. */
export const FRAGMENT = `uniform sampler2D map; uniform vec3 glow; varying vec2 vUv;
void main() {
  vec4 t = texture2D(map, vUv);
  if (t.a < 0.015) discard;
  float top = max(t.r, max(t.g, t.b));
  float low = min(t.r, min(t.g, t.b));
  // Lit parts are both bright and strongly coloured; bare metal is neither.
  float pink = smoothstep(0.5, 0.8, (top - low) / max(top, 0.02)) * smoothstep(0.1, 0.32, top);
  vec3 lit = mix(glow * top * 1.15, vec3(top), smoothstep(0.75, 1.0, min(t.r, min(t.g, t.b))));
  vec3 color = mix(t.rgb, lit, pink) + glow * dot(t.rgb, vec3(0.3, 0.5, 0.2)) * 0.22;
  gl_FragColor = vec4(color, t.a);
  #include <colorspace_fragment>
}`;

/** Original high-detail interior of the chosen craft. Its transparent canopy reveals the live 3D battle; its lights follow the pilot's neon colour. */
export default function DetailedCockpit({ layout, glow = "#ff8ad0" }: { layout: CockpitLayout; glow?: string }) {
  const map = useTexture((INTERIORS[layout.craft] ?? INTERIORS.aegis)[layout.portrait ? 1 : 0]) as THREE.Texture;
  useEffect(() => { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true; }, [map]);
  // One uniforms object for the life of the material: three.js keeps reading the object it compiled with, so only its values change.
  const uniforms = useMemo(() => ({ map: { value: null as THREE.Texture | null }, glow: { value: new THREE.Color("#ff8ad0") } }), []);
  uniforms.map.value = map; uniforms.glow.value.set(glow);
  return <mesh position={[0, 0, -COCKPIT_DISTANCE]} renderOrder={4}>
    <planeGeometry args={[layout.imageW, layout.imageH]} />
    <shaderMaterial uniforms={uniforms} vertexShader={VERTEX} fragmentShader={FRAGMENT} transparent depthTest={false} depthWrite={false} toneMapped={false} />
  </mesh>;
}
