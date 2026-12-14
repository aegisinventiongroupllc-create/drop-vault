import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { DF, HALOS } from "@/lib/dogfight";
import type { Rig } from "@/lib/dogfightControls";

const R = DF.haloR, PINK = "#ff4fb0", CYAN = "#7df3ff";
/** Where the repair beams leave each hub: six emitters spaced round its shell. */
const EMITTERS = [0, 1, 2, 3, 4, 5].map(i => { const a = (i / 6) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * R, Math.sin(a * 2) * R * 0.25, Math.sin(a) * R); });
const DRONES = 4, WELDS = 28;

/** The name written at the top of every hub. */
function paintName(): HTMLCanvasElement {
  const canvas = document.createElement("canvas"); canvas.width = 1024; canvas.height = 128;
  const ctx = canvas.getContext("2d"); if (!ctx) return canvas;
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "700 64px Syncopate, sans-serif";
  // A station sign: a dark metal plate with a lit pink edge, bolted corners and the name in white.
  const plate = ctx.createLinearGradient(0, 0, 0, 128); plate.addColorStop(0, "rgba(38,42,54,.92)"); plate.addColorStop(1, "rgba(10,12,18,.92)");
  ctx.fillStyle = plate; ctx.fillRect(6, 6, 1012, 116);
  ctx.strokeStyle = "#ff4fb0"; ctx.lineWidth = 4; ctx.strokeRect(6, 6, 1012, 116);
  ctx.fillStyle = "#7df3ff"; for (const [x, y] of [[22, 22], [1002, 22], [22, 106], [1002, 106]]) { ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); }
  ctx.shadowColor = "#ff2d95"; ctx.shadowBlur = 14; ctx.fillStyle = "#ffffff";
  ctx.fillText("HEALTH AND AMMO HUB", 512, 66, 940); ctx.shadowBlur = 0;
  return canvas;
}

/**
 * The health and ammo hubs: gyroscope rings round a pink shield, named at the top. A hub that takes a missile shakes and its shield
 * flares; while a craft is inside, repair beams, drones, scanning rings and welding sparks work over its outside. View only.
 */
export default function HealthHubs({ rig, dot }: { rig: Rig; dot: THREE.Texture }) {
  const name = useMemo(() => { const map = new THREE.CanvasTexture(paintName()); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return map; }, []);
  const hubs = useRef<(THREE.Group | null)[]>([]), rings = useRef<(THREE.Mesh | null)[]>([]), gyroA = useRef<(THREE.Mesh | null)[]>([]), gyroB = useRef<(THREE.Mesh | null)[]>([]), shields = useRef<(THREE.Mesh | null)[]>([]);
  const repair = useRef<THREE.Group>(null), scanA = useRef<THREE.Mesh>(null), scanB = useRef<THREE.Mesh>(null), drones = useRef<(THREE.Group | null)[]>([]);
  const beams = useRef<THREE.LineSegments>(null), welds = useRef<THREE.Points>(null);
  const beamAt = useMemo(() => new Float32Array(EMITTERS.length * 6), []), weldAt = useMemo(() => new Float32Array(WELDS * 3), []);

  useFrame(() => {
    const s = rig.state, calm = rig.calm, t = s.t, hit = s.haloHit > 0 ? s.haloHit / DF.haloShake : 0;
    HALOS.forEach((at, i) => {
      const struck = s.haloAt === i ? hit : 0, hub = hubs.current[i];
      // A missile exploding on the hub makes it shudder; with reduced motion only the shield flares.
      if (hub) { const j = calm ? 0 : struck * 2.4; hub.position.set(at.x + Math.sin(t * 91) * j, at.y + Math.sin(t * 77 + 1) * j, at.z + Math.sin(t * 83 + 2) * j); }
      const ring = rings.current[i], a = gyroA.current[i], b = gyroB.current[i], shield = shields.current[i];
      if (ring) ring.rotation.y = calm ? i : t * 0.35 + i;
      if (a) a.rotation.x = calm ? 0.9 + i : t * 0.6 + i;
      if (b) b.rotation.z = calm ? 0.5 + i : -t * 0.45 + i;
      if (shield) (shield.material as THREE.MeshBasicMaterial).opacity = 0.08 + struck * 0.5 + (s.haloAt === i ? 0.05 : 0);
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
      <mesh ref={node => { rings.current[i] = node; }}>
        <torusGeometry args={[R, 3.4, 12, 72]} /><meshBasicMaterial color={PINK} toneMapped={false} fog={false} />
        {EMITTERS.map((spot, n) => <mesh key={n} position={[Math.cos((n / 6) * Math.PI * 2) * R, Math.sin((n / 6) * Math.PI * 2) * R, 0]}><octahedronGeometry args={[5, 0]} /><meshBasicMaterial color={CYAN} toneMapped={false} fog={false} /></mesh>)}
      </mesh>
      <mesh rotation-x={Math.PI / 2}><torusGeometry args={[R * 0.8, 1.3, 8, 72]} /><meshBasicMaterial color="#ffd6ee" transparent opacity={0.85} toneMapped={false} fog={false} /></mesh>
      <mesh ref={node => { gyroA.current[i] = node; }}><torusGeometry args={[R * 1.1, 1.1, 8, 72]} /><meshBasicMaterial color={CYAN} transparent opacity={0.8} toneMapped={false} fog={false} /></mesh>
      <mesh ref={node => { gyroB.current[i] = node; }}><torusGeometry args={[R * 1.2, 0.8, 8, 72]} /><meshBasicMaterial color={CYAN} transparent opacity={0.55} toneMapped={false} fog={false} /></mesh>
      <mesh ref={node => { shields.current[i] = node; }}><sphereGeometry args={[R * 0.97, 32, 16]} /><meshBasicMaterial color="#ff5cb8" transparent opacity={0.08} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} fog={false} /></mesh>
      <sprite scale={[R * 4.4, R * 4.4, 1]} renderOrder={-6}><spriteMaterial map={dot} color="#ff2d95" opacity={0.45} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} /></sprite>
      <sprite position={[0, R * 1.2 + 10, 0]} scale={[R * 1.7, R * 0.2125, 1]}><spriteMaterial map={name} transparent depthWrite={false} toneMapped={false} fog={false} /></sprite>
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
