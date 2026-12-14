import { forwardRef, useEffect, useMemo } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import aegis from "@/assets/cockpit/dtt-flight-aegis.webp.asset.json";
import viper from "@/assets/cockpit/dtt-flight-viper.webp.asset.json";
import storm from "@/assets/cockpit/dtt-flight-storm.webp.asset.json";
import solnova from "@/assets/cockpit/dtt-flight-solnova.webp.asset.json";
import { FRAGMENT, VERTEX } from "@/components/dogfight/DetailedCockpit";

/** Each craft's own artwork seen from behind and above, matching its hangar picture. Only the one in use is downloaded. */
const BEHIND: Record<string, string> = { aegis: aegis.url, viper: viper.url, storm: storm.url, solnova: solnova.url };
/** Width and height of the craft picture in the battle, in the same units as the fight. */
export const CHASE_SIZE = [48, 32] as const;

/** The cockpit paint with two extras for perks: `fade` thins the craft out while it is invisible, `shine` floods it with the pilot's colour while nothing can hurt it. */
const PAINT = FRAGMENT.replace("uniform vec3 glow;", "uniform vec3 glow; uniform float fade; uniform float shine;").replace("gl_FragColor = vec4(color, t.a);", "gl_FragColor = vec4(color + glow * shine * (0.35 + top), t.a * fade);");

/** The pilot's chosen craft for the view from above. Its lights and engines take the pilot's neon colour; the scene places and banks it. */
const CraftChase = forwardRef<THREE.Mesh, { craft: string; glow: string }>(({ craft, glow }, ref) => {
  const map = useTexture(BEHIND[craft] ?? BEHIND.aegis) as THREE.Texture;
  useEffect(() => { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true; }, [map]);
  // One uniforms object for the life of the material; only its values change.
  const uniforms = useMemo(() => ({ map: { value: null as THREE.Texture | null }, glow: { value: new THREE.Color("#ff8ad0") }, fade: { value: 1 }, shine: { value: 0 } }), []);
  uniforms.map.value = map; uniforms.glow.value.set(glow);
  return <mesh ref={ref} renderOrder={2}>
    <planeGeometry args={[CHASE_SIZE[0], CHASE_SIZE[1]]} />
    <shaderMaterial uniforms={uniforms} vertexShader={VERTEX} fragmentShader={PAINT} transparent depthWrite={false} toneMapped={false} />
  </mesh>;
});
CraftChase.displayName = "CraftChase";
export default CraftChase;
