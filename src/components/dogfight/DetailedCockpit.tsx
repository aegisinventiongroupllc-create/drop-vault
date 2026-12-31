import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import aegisWide from "@/assets/cockpit/dtt-04-cockpit-wide.webp.asset.json";
import aegisTall from "@/assets/cockpit/dtt-04-cockpit-portrait.webp.asset.json";
import viperWide from "@/assets/cockpit/dtt-cockpit-viper-wide.webp.asset.json";
import viperTall from "@/assets/cockpit/dtt-cockpit-viper-portrait.webp.asset.json";
import stormWide from "@/assets/cockpit/dtt-cockpit-storm-wide.webp.asset.json";
import stormTall from "@/assets/cockpit/dtt-cockpit-storm-portrait.webp.asset.json";
import solnovaWide from "@/assets/cockpit/dtt-cockpit-solnova-wide.webp.asset.json";
import gunnerWide from "@/assets/cockpit/dtt-gunner-wide.webp.asset.json";
import gunnerTall from "@/assets/cockpit/dtt-gunner-portrait.webp.asset.json";
import solnovaTall from "@/assets/cockpit/dtt-cockpit-solnova-portrait.webp.asset.json";
import { COCKPIT_DISTANCE, cockpitPose, handSpot, type CockpitLayout } from "@/lib/cockpitLayout";
import { DF } from "@/lib/dogfight";
import type { Rig } from "@/lib/dogfightControls";

/** One interior per craft, each in a wide and an upright version. Only the one in use is downloaded. */
const INTERIORS: Record<string, [string, string]> = {
  aegis: [aegisWide.url, aegisTall.url], viper: [viperWide.url, viperTall.url], storm: [stormWide.url, stormTall.url], solnova: [solnovaWide.url, solnovaTall.url],
  // The glass gunner seat of a linked pair, from the owner's own cockpit picture restyled for DTT.
  gunner: [gunnerWide.url, gunnerTall.url],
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

/**
 * The living cockpit. The same picture, but the patches holding the pilot's two gloves slide with what the pilot is doing (handL/handR are
 * centre and half-size, moveL/moveR the slide), the lit screens and light strips brighten with the engines and carry a slow scanning line,
 * the guns throw their light back onto the frame, and a hit washes the cabin red for a moment.
 */
export const COCKPIT_FRAGMENT = `uniform sampler2D map; uniform vec3 glow; uniform vec4 handL; uniform vec4 handR; uniform vec2 moveL; uniform vec2 moveR;
uniform float drive; uniform float time; uniform float gun; uniform float hurt; uniform float damage; uniform float lowerDeck; varying vec2 vUv;
float gloveArea(vec2 uv, vec4 hand) { vec2 d = (uv - hand.xy) / hand.zw; return smoothstep(1.0, 0.3, length(d)); }
void main() {
  vec2 uv = vUv;
  float deck = uv.y < 0.42 ? uv.y * 0.58 / 0.42 : 0.58 + (uv.y - 0.42) * 0.42 / 0.58;
  uv.y = mix(uv.y, deck, lowerDeck);
  vec4 t = texture2D(map, uv);
  if (t.a < 0.015) discard;
  float top = max(t.r, max(t.g, t.b));
  float low = min(t.r, min(t.g, t.b));
  // The cool-coloured lights and screens take the pilot's colour; the small amber warning lamps keep their own.
  float pink = smoothstep(0.5, 0.8, (top - low) / max(top, 0.02)) * smoothstep(0.1, 0.32, top) * smoothstep(-0.05, 0.2, (t.b - t.r) / max(top, 0.02));
  // Screens and light strips: brighter with the engines, a pulse running outward from the middle, and a slow scanning line.
  float pulse = 0.5 + 0.5 * sin(time * 7.0 - abs(vUv.x - 0.5) * 46.0);
  float scan = smoothstep(0.03, 0.0, abs(fract(vUv.y * 1.3 - time * 0.11) - 0.5));
  float live = 1.0 + drive * (0.3 + 0.35 * pulse) + scan * 0.45;
  vec3 lit = mix(glow * top * 1.15 * live, vec3(top), smoothstep(0.75, 1.0, low));
  float metal = dot(t.rgb, vec3(0.3, 0.5, 0.2));
  // A light tint only, so the metal reads as real metal; contrast is lifted a little because phones draw the cabin slightly soft.
  vec3 base = clamp((t.rgb - 0.5) * 1.12 + 0.5, 0.0, 1.0);
  vec3 color = mix(base, lit, pink) + glow * metal * (0.08 + drive * 0.1);
  // Gun light thrown back from the nose onto the frame, strongest high in the cabin; red wash on a hit.
  color += (glow * 0.7 + vec3(0.5, 0.42, 0.3)) * metal * gun * smoothstep(0.15, 0.7, vUv.y);
  color = mix(color, vec3(metal * 1.6, metal * 0.25, metal * 0.2), hurt * 0.45);
  // Persistent instrument warning, not a full-screen flash: only the lit cabin strips change.
  float edge = smoothstep(0.22, 0.48, abs(vUv.x - 0.5));
  color = mix(color, vec3(top * 1.25, top * 0.16, top * 0.09), pink * edge * damage * 0.7);
  // Retire the photographed stick/grip areas under the new independent gloves, leaving a dark machined side deck.
  float oldStick = smoothstep(0.22, 0.32, abs(uv.x - 0.5)) * (1.0 - smoothstep(0.18, 0.29, uv.y)) * lowerDeck;
  vec3 carbon = vec3(0.009, 0.015, 0.022) + glow * (0.008 + 0.008 * sin(uv.y * 340.0));
  color = mix(color, carbon, oldStick);
  gl_FragColor = vec4(color, t.a);
  #include <colorspace_fragment>
}`;

/** The panoramic interior of the chosen craft: one wide glass canopy over a low deck with a round centre console. Its clear canopy reveals the live 3D battle; its lights follow the pilot's neon colour. */
export default function DetailedCockpit({ layout, glow = "#ff8ad0", rig }: { layout: CockpitLayout; glow?: string; rig?: Rig }) {
  const map = useTexture((INTERIORS[layout.craft] ?? INTERIORS.aegis)[layout.portrait ? 1 : 0]) as THREE.Texture;
  useEffect(() => { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true; }, [map]);
  // One uniforms object for the life of the material: three.js keeps reading the object it compiled with, so only its values change.
  const uniforms = useMemo(() => ({
    map: { value: null as THREE.Texture | null }, glow: { value: new THREE.Color("#ff8ad0") },
    handL: { value: new THREE.Vector4(0.2, 0.15, 0.1, 0.1) }, handR: { value: new THREE.Vector4(0.8, 0.15, 0.1, 0.1) },
    moveL: { value: new THREE.Vector2() }, moveR: { value: new THREE.Vector2() },
    drive: { value: 0 }, time: { value: 0 }, gun: { value: 0 }, hurt: { value: 0 }, damage: { value: 0 }, lowerDeck: { value: 1 },
  }), []);
  uniforms.map.value = map; uniforms.glow.value.set(glow);
  uniforms.lowerDeck.value = layout.craft === "gunner" ? 0 : 1;
  // The artwork is measured from the top-left; the shader's picture runs bottom-up.
  const hand = handSpot(layout.craft, layout.portrait);
  uniforms.handL.value.set(hand.x, 1 - hand.y, hand.rx, hand.ry); uniforms.handR.value.set(1 - hand.x, 1 - hand.y, hand.rx, hand.ry);
  const eased = useRef({ lx: 0, ly: 0, rx: 0, ry: 0, drive: 0 });
  useFrame((_, delta) => {
    if (!rig) return;
    const s = rig.state, live = s.phase === "fight" && !s.docked, dt = Math.min(0.05, delta), e = eased.current;
    const pose = cockpitPose({
      throttle: live ? s.throttle : 0, boosting: live && s.boosting, braking: live && (rig.controls.brakeLock || rig.controls.brakeBtn || rig.controls.keys.has("KeyB")), pitch: s.rates.p / DF.pitch, yaw: s.rates.y / DF.yaw,
      firing: live && !rig.calm && (s.fired > 0 || s.altFired > 0), launch: live ? Math.max(0, s.missileIn) / DF.missileGap : 0, t: s.t,
    });
    // Arms follow like arms: quick, never instant. The gun kick stays sharp because it is already inside the pose.
    const k = 1 - Math.exp(-11 * dt);
    e.lx += (pose.left.x - e.lx) * k; e.ly += (pose.left.y - e.ly) * k; e.rx += (pose.right.x - e.rx) * k * 2; e.ry += (pose.right.y - e.ry) * k * 2; e.drive += (pose.drive - e.drive) * (1 - Math.exp(-4 * dt));
    uniforms.moveL.value.set(e.lx, e.ly); uniforms.moveR.value.set(e.rx, e.ry);
    uniforms.drive.value = e.drive; uniforms.time.value = rig.calm ? 0 : s.t;
    uniforms.gun.value = live && !rig.calm && (s.fired > 0 || s.altFired > 0) ? 1 : uniforms.gun.value * Math.exp(-18 * dt);
    uniforms.hurt.value = rig.calm ? 0 : Math.min(1, s.jolt);
    uniforms.damage.value = live ? Math.max(0, 1 - s.hull / (DF.hull * 0.4)) : 0;
  });
  return <mesh name="combat-cockpit-interior" position={[0, 0, -COCKPIT_DISTANCE]} renderOrder={4}>
    <planeGeometry args={[layout.imageW, layout.imageH]} />
    <shaderMaterial uniforms={uniforms} vertexShader={VERTEX} fragmentShader={COCKPIT_FRAGMENT} transparent depthTest={false} depthWrite={false} toneMapped={false} />
  </mesh>;
}
