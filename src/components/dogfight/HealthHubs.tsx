import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import padPicture from "@/assets/cockpit/dtt-landing-pad.webp.asset.json";
import { usePicture } from "@/components/dogfight/Wormholes";
import { DF, HALOS } from "@/lib/dogfight";
import type { Rig } from "@/lib/dogfightControls";

/** The deck is wider than the reach that catches a craft, sits `DECK` under the craft it holds, and is `HULL` thick. */
const R = DF.haloR, PAD = R * 1.45, DECK = -24, HULL = 16, PINK = "#ff4fb0", CYAN = "#7df3ff";
/** Where the repair beams leave each pad: the six lamp housings round its rim. */
const EMITTERS = [0, 1, 2, 3, 4, 5].map(i => { const a = (i / 6) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * PAD * 0.9, DECK + 3, Math.sin(a) * PAD * 0.9); });
const DRONES = 4, WELDS = 28;

/** The name on the sign over every pad. */
function paintName(): HTMLCanvasElement {
  const canvas = document.createElement("canvas"); canvas.width = 1024; canvas.height = 128;
  const ctx = canvas.getContext("2d"); if (!ctx) return canvas;
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "700 64px Syncopate, sans-serif";
  // A lit sign behind glass, like the billboards: near-black, a soft pink wash, glowing letters and no drawn outline.
  ctx.fillStyle = "#04020a"; ctx.fillRect(0, 0, 1024, 128);
  const wash = ctx.createRadialGradient(512, 170, 20, 512, 170, 520); wash.addColorStop(0, "rgba(255,45,149,.4)"); wash.addColorStop(1, "rgba(255,45,149,0)");
  ctx.fillStyle = wash; ctx.fillRect(0, 0, 1024, 128);
  ctx.shadowColor = "#ff2d95"; ctx.shadowBlur = 18; ctx.fillStyle = "#ffffff";
  ctx.fillText("RECHARGE PAD", 512, 66, 940); ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(0,0,0,.2)"; for (let y = 0; y < 128; y += 4) ctx.fillRect(0, y, 1024, 1);
  return canvas;
}

/**
 * The recharge pads: the armoured landing deck, floating level on its hover field with a beam of light over it so it can be found from
 * far off. A craft that reaches one is set down on the deck and everything is refilled; a faint shield closes over it, flaring when a
 * missile bursts on it. The beam brightens and beats while the pilot is running low. While a craft is on the deck, repair beams,
 * drones, scanning rings and welding sparks work over its outside. View only.
 */
export default function HealthHubs({ rig, dot }: { rig: Rig; dot: THREE.Texture }) {
  const name = useMemo(() => { const map = new THREE.CanvasTexture(paintName()); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return map; }, []);
  const deck = usePicture(padPicture.url);
  const hubs = useRef<(THREE.Group | null)[]>([]), beacons = useRef<(THREE.Mesh | null)[]>([]), lifts = useRef<(THREE.Sprite | null)[]>([]), shields = useRef<(THREE.Mesh | null)[]>([]);
  const repair = useRef<THREE.Group>(null), scanA = useRef<THREE.Mesh>(null), scanB = useRef<THREE.Mesh>(null), drones = useRef<(THREE.Group | null)[]>([]);
  const beams = useRef<THREE.LineSegments>(null), welds = useRef<THREE.Points>(null);
  const beamAt = useMemo(() => new Float32Array(EMITTERS.length * 6), []), weldAt = useMemo(() => new Float32Array(WELDS * 3), []);

  useFrame(() => {
    const s = rig.state, calm = rig.calm, t = s.t, hit = s.haloHit > 0 ? s.haloHit / DF.haloShake : 0;
    // Running low: every pad's beam beats so the way to one is easy to see.
    const call = s.low && s.phase === "fight" ? (calm ? 0.75 : 0.55 + 0.45 * Math.abs(Math.sin(t * 3.2))) : 0;
    HALOS.forEach((at, i) => {
      const struck = s.haloAt === i ? hit : 0, hub = hubs.current[i];
      // A missile exploding on the pad makes it shudder; with reduced motion only the shield flares.
      if (hub) { const j = calm ? 0 : struck * 2.4; hub.position.set(at.x + Math.sin(t * 91) * j, at.y + Math.sin(t * 77 + 1) * j, at.z + Math.sin(t * 83 + 2) * j); }
      const beacon = beacons.current[i], lift = lifts.current[i], shield = shields.current[i];
      if (beacon) { (beacon.material as THREE.MeshBasicMaterial).opacity = 0.1 + call * 0.22; beacon.scale.set(1 + call * 0.6, 1, 1 + call * 0.6); }
      if (lift) lift.material.opacity = calm ? 0.5 : 0.42 + 0.14 * Math.sin(t * 2.1 + i);
      if (shield) (shield.material as THREE.MeshBasicMaterial).opacity = struck * 0.5 + (s.haloAt === i ? 0.07 : 0.015);
    });

    const working = s.phase === "fight" && s.inHalo && s.haloAt >= 0, group = repair.current;
    if (group) group.visible = working;
    if (beams.current) beams.current.visible = working;
    if (!working || !group) return;
    group.position.set(s.pos.x, s.pos.y, s.pos.z);
    if (scanA.current) scanA.current.position.y = calm ? 0 : Math.sin(t * 2.4) * 4;
    if (scanB.current) scanB.current.position.z = calm ? 0 : Math.sin(t * 1.7 + 1) * 6;
    drones.current.forEach((drone, i) => {
      if (!drone) return;
      const a = (calm ? 0 : t * 1.3) + (i / DRONES) * Math.PI * 2, tilt = i % 2 ? 0.7 : -0.5;
      drone.position.set(Math.cos(a) * 6.5, Math.sin(a) * 6.5 * Math.sin(tilt), Math.sin(a) * 6.5 * Math.cos(tilt));
    });
    // Welding sparks jump over the craft's skin; they hold still with reduced motion.
    if (welds.current && !calm) {
      for (let i = 0; i < WELDS; i++) { const a = Math.random() * Math.PI * 2, y = (Math.random() - 0.5) * 2.4, r = 1.2 + Math.random() * 3; weldAt[i * 3] = Math.cos(a) * r; weldAt[i * 3 + 1] = y; weldAt[i * 3 + 2] = Math.sin(a) * r * 1.5; }
      (welds.current.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
    // Beams run from the hub's emitters to the craft.
    const hubAt = HALOS[s.haloAt];
    EMITTERS.forEach((from, i) => { beamAt.set([hubAt.x + from.x, hubAt.y + from.y, hubAt.z + from.z, s.pos.x, s.pos.y, s.pos.z], i * 6); });
    if (beams.current) { (beams.current.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true; (beams.current.material as THREE.LineBasicMaterial).opacity = calm ? 0.5 : 0.35 + 0.3 * Math.abs(Math.sin(t * 6)); }
  });

  return <>
    {HALOS.map((at, i) => <group key={i} ref={node => { hubs.current[i] = node; }} position={[at.x, at.y, at.z]}>
      {/* The deck, seen from above and from below, round a dark armoured hull. */}
      <mesh position={[0, DECK, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[PAD * 2.08, PAD * 2.08]} /><meshBasicMaterial map={deck} alphaTest={0.5} toneMapped={false} fog={false} /></mesh>
      <mesh position={[0, DECK - HULL, 0]} rotation-x={Math.PI / 2}><planeGeometry args={[PAD * 2.08, PAD * 2.08]} /><meshBasicMaterial map={deck} color="#8a8290" alphaTest={0.5} toneMapped={false} fog={false} /></mesh>
      <mesh position={[0, DECK - HULL / 2, 0]}><cylinderGeometry args={[PAD * 0.985, PAD * 0.9, HULL, 64, 1, true]} /><meshStandardMaterial color="#2a2c33" roughness={0.42} metalness={0.85} envMapIntensity={1.4} /></mesh>
      {/* The hover field holding it up, and the light over it. */}
      <sprite ref={node => { lifts.current[i] = node; }} position={[0, DECK - HULL - 14, 0]} scale={[PAD * 2.6, PAD * 0.9, 1]} renderOrder={-6}><spriteMaterial map={dot} color="#ff2d95" opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} /></sprite>
      <mesh ref={node => { beacons.current[i] = node; }} position={[0, DECK + 330, 0]}><cylinderGeometry args={[1, 4.5, 660, 12, 1, true]} /><meshBasicMaterial color={PINK} transparent opacity={0.1} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} fog={false} /></mesh>
      <mesh ref={node => { shields.current[i] = node; }} position={[0, DECK, 0]}><sphereGeometry args={[PAD * 0.98, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshBasicMaterial color="#ff5cb8" transparent opacity={0.015} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} fog={false} /></mesh>
      <sprite position={[0, DECK + PAD * 1.02 + 16, 0]} scale={[PAD * 1.3, PAD * 0.1625, 1]}><spriteMaterial map={name} transparent depthWrite={false} toneMapped={false} fog={false} /></sprite>
    </group>)}

    <group ref={repair} visible={false}>
      <mesh ref={scanA} rotation-x={Math.PI / 2}><torusGeometry args={[7, 0.12, 6, 48]} /><meshBasicMaterial color={CYAN} transparent opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} /></mesh>
      <mesh ref={scanB}><torusGeometry args={[5.5, 0.1, 6, 48]} /><meshBasicMaterial color={PINK} transparent opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} /></mesh>
      {Array.from({ length: DRONES }, (_, i) => <group key={i} ref={node => { drones.current[i] = node; }}>
        <mesh><octahedronGeometry args={[0.45, 0]} /><meshBasicMaterial color="#ffffff" toneMapped={false} fog={false} /></mesh>
        <sprite scale={[2.4, 2.4, 1]}><spriteMaterial map={dot} color={CYAN} opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} /></sprite>
      </group>)}
      <points ref={welds} frustumCulled={false}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[weldAt, 3]} /></bufferGeometry>
        <pointsMaterial map={dot} color="#fff3c4" size={0.7} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
      </points>
    </group>
    <lineSegments ref={beams} visible={false} frustumCulled={false}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[beamAt, 3]} /></bufferGeometry>
      <lineBasicMaterial color={CYAN} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} />
    </lineSegments>
  </>;
}
