import { forwardRef, useEffect, useMemo } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import aegis from "@/assets/cockpit/dtt-flight-aegis-veins.webp.asset.json";
import viper from "@/assets/cockpit/dtt-flight-viper-veins.webp.asset.json";
import storm from "@/assets/cockpit/dtt-flight-storm-veins.webp.asset.json";
import solnova from "@/assets/cockpit/dtt-flight-solnova-veins.webp.asset.json";
import { FRAGMENT, VERTEX } from "@/components/dogfight/DetailedCockpit";

/** Each craft's own artwork seen from behind and above, with glowing veins laid along its own panel seams and a hover field around the hull. Only the one in use is downloaded. */
const BEHIND: Record<string, string> = { aegis: aegis.url, viper: viper.url, storm: storm.url, solnova: solnova.url };
/** Width and height of the craft picture in the battle, in the same units as the fight. */
export const CHASE_SIZE = [76, 50.7] as const;

/** The cockpit paint with two extras for perks: `fade` thins the craft out while it is invisible, `shine` floods it with the pilot's colour while nothing can hurt it. */
const PAINT = FRAGMENT.replace("uniform vec3 glow;", "uniform vec3 glow; uniform float fade; uniform float shine; uniform float bank; uniform float drive; uniform float damage; uniform float vein;").replace("gl_FragColor = vec4(color, t.a);", `
  // Read the original panel relief from the artwork, keeping its silhouette and markings intact.
  float metalMask = (1.0 - pink) * smoothstep(0.08, 0.28, top);
  float bevel = clamp(length(vec2(dFdx(top), dFdy(top))) * 22.0, 0.0, 0.3);
  float reflection = pow(max(0.0, 1.0 - abs(vUv.x - (0.48 + bank * 0.12)) * 2.0), 18.0);
  color += vec3(0.65, 0.76, 0.9) * metalMask * (reflection * 0.18 + bevel * 0.22);
  // Hull veins and the hover field around the craft swell slowly, and flare with the engines.
  color += glow * pink * (drive * 0.35 + vein);
  color *= 1.0 - damage * metalMask * 0.18;
  gl_FragColor = vec4(color + glow * shine * (0.35 + top), t.a * fade);
`);

/** The pilot's chosen craft for the view from above. Its lights and engines take the pilot's neon colour; the scene places and banks it. */
const CraftChase = forwardRef<THREE.Mesh, { craft: string; glow: string }>(({ craft, glow }, ref) => {
  const map = useTexture(BEHIND[craft] ?? BEHIND.aegis) as THREE.Texture;
  // Disable mipmap downsampling blur so the craft stays as sharp in battle as in the hangar showcase.
  useEffect(() => { map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter; map.magFilter = THREE.LinearFilter; map.anisotropy = 8; map.needsUpdate = true; }, [map]);
  // One uniforms object for the life of the material; only its values change.
  const uniforms = useMemo(() => ({ map: { value: null as THREE.Texture | null }, glow: { value: new THREE.Color("#ff8ad0") }, fade: { value: 1 }, shine: { value: 0 }, bank: { value: 0 }, drive: { value: 0 }, damage: { value: 0 }, vein: { value: 0.3 } }), []);
  uniforms.map.value = map; uniforms.glow.value.set(glow);
  return <mesh name="combat-player-craft" ref={ref} renderOrder={2}>
    <planeGeometry args={[CHASE_SIZE[0], CHASE_SIZE[1]]} />
    <shaderMaterial uniforms={uniforms} vertexShader={VERTEX} fragmentShader={PAINT} transparent depthWrite={false} toneMapped={false} />
  </mesh>;
});
CraftChase.displayName = "CraftChase";
export default CraftChase;
