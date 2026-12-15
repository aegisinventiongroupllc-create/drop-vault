import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GAME } from "@/lib/dogfight";
import type { Rig } from "@/lib/dogfightControls";

const GOLD = "#ffc64a";

/**
 * The thing a game asks the pilot to reach: the gold beacon in Capture the Beacon, or the zone to hold in Orbital Hardpoint.
 * It only draws what the fight state says; it never decides a pick-up, a hold or a score.
 */
export default function Objective({ rig, dot }: { rig: Rig; dot: THREE.Texture }) {
  const root = useRef<THREE.Group>(null), beacon = useRef<THREE.Group>(null), zone = useRef<THREE.Group>(null), core = useRef<THREE.Mesh>(null), shell = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const s = rig.state, group = root.current; if (!group) return;
    const shown = s.phase === "fight" && !!s.goal && (s.mode === "ctf" || s.mode === "hardpoint");
    group.visible = shown; if (!shown || !s.goal) return;
    group.position.set(s.goal.x, s.goal.y, s.goal.z);
    const isZone = s.mode === "hardpoint", turn = rig.calm ? 0 : s.t;
    if (beacon.current) beacon.current.visible = !isZone;
    if (zone.current) zone.current.visible = isZone;
    if (core.current) { core.current.rotation.y = turn * 1.4; core.current.rotation.x = turn * 0.6; }
    if (shell.current) {
      shell.current.rotation.y = turn * 0.15;
      const inside = Math.hypot(s.pos.x - s.goal.x, s.pos.y - s.goal.y, s.pos.z - s.goal.z) < GAME.zoneR;
      (shell.current.material as THREE.MeshBasicMaterial).opacity = inside ? 0.5 : 0.28;
    }
  });
  return <group ref={root} visible={false}>
    <group ref={beacon}>
      <mesh ref={core}><octahedronGeometry args={[9, 0]} /><meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={1.6} metalness={0.7} roughness={0.25} toneMapped={false} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[GAME.beaconGrab, 0.9, 8, 64]} /><meshBasicMaterial color={GOLD} transparent opacity={0.7} toneMapped={false} /></mesh>
      <mesh><cylinderGeometry args={[0.8, 0.8, 520, 6, 1, true]} /><meshBasicMaterial color={GOLD} transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
      <sprite scale={[150, 150, 1]}><spriteMaterial map={dot} color={GOLD} opacity={0.75} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} /></sprite>
    </group>
    <group ref={zone}>
      <mesh ref={shell}><icosahedronGeometry args={[GAME.zoneR, 2]} /><meshBasicMaterial color={GOLD} wireframe transparent opacity={0.28} depthWrite={false} toneMapped={false} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[GAME.zoneR, 1.6, 8, 96]} /><meshBasicMaterial color={GOLD} transparent opacity={0.85} toneMapped={false} /></mesh>
      <sprite scale={[220, 220, 1]}><spriteMaterial map={dot} color={GOLD} opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} /></sprite>
    </group>
  </group>;
}
