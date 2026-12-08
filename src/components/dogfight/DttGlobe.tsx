import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import WORLD_BORDERS from "@/lib/worldBorders";
import { latLngToVec3 } from "@/components/HoloGlobe";
import { US_GLOW_HUBS, WORLD_GLOW_HUBS } from "@/components/CityLights";
import { LANDMARKS } from "@/lib/dogfight";
import { paintCountdown, paintGlobeName } from "@/lib/dogfightArt";
import { countdownDigits, countdownUnit, launchCountdown } from "@/lib/launchCountdown";
import type { Rig } from "@/lib/dogfightControls";

const AT = LANDMARKS.globe.at, R = 300, REACH = 3000, SPIN = 0.07;
const UNITS = ["day", "hour", "minute", "second"] as const;

/**
 * DTT's pink entry globe as a real place in the battle: dark pink world, brighter country outlines, white city lights,
 * a hot pink rim, the DTT letters facing the pilot and the launch countdown floating above. It turns slowly and can be circled.
 */
export default function DttGlobe({ rig, dot }: { rig: Rig; dot: THREE.Texture }) {
  const root = useRef<THREE.Group>(null), world = useRef<THREE.Group>(null), name = useRef<THREE.Sprite>(null);
  const art = useMemo(() => {
    const lines: number[] = [];
    for (const ring of WORLD_BORDERS) for (let i = 1; i < ring.length; i++) lines.push(...latLngToVec3(ring[i - 1][1], ring[i - 1][0], R * 1.002), ...latLngToVec3(ring[i][1], ring[i][0], R * 1.002));
    const borders = new THREE.BufferGeometry(); borders.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
    const spots: number[] = [];
    // A handful of lights around each hub, placed the same way every time.
    let seed = 20261;
    const next = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
    for (const hub of [...US_GLOW_HUBS, ...WORLD_GLOW_HUBS]) for (let i = 0; i < 4; i++) spots.push(...latLngToVec3(hub.lat + next() * 3, hub.lng + next() * 4, R * 1.012));
    const lights = new THREE.BufferGeometry(); lights.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
    const nameMap = new THREE.CanvasTexture(paintGlobeName()); nameMap.colorSpace = THREE.SRGBColorSpace; nameMap.anisotropy = 4;
    const clockCanvas = document.createElement("canvas"); clockCanvas.width = 1024; clockCanvas.height = 300;
    const clockMap = new THREE.CanvasTexture(clockCanvas); clockMap.colorSpace = THREE.SRGBColorSpace; clockMap.anisotropy = 4;
    return { borders, lights, nameMap, clockCanvas, clockMap, shown: -1, to: new THREE.Vector3() };
  }, []);
  useEffect(() => () => { art.borders.dispose(); art.lights.dispose(); art.nameMap.dispose(); art.clockMap.dispose(); }, [art]);

  useFrame(({ camera }, rawDelta) => {
    const group = root.current; if (!group) return;
    const s = rig.state, to = art.to;
    // Past the edge of sight the globe is drawn closer and smaller, so it looks just as far away but never drops out of view.
    to.set(AT.x - s.pos.x, AT.y - s.pos.y, AT.z - s.pos.z);
    const k = Math.min(1, REACH / (to.length() || 1));
    group.position.set(s.pos.x + to.x * k, s.pos.y + to.y * k, s.pos.z + to.z * k); group.scale.setScalar(k);
    if (world.current && !rig.calm) world.current.rotation.y += Math.min(rawDelta, 0.05) * SPIN;
    // The letters ride the side of the globe that faces the pilot and fade as the pilot skims the surface.
    if (name.current) {
      to.copy(camera.position).sub(group.position);
      const gap = to.length() / k / R;
      name.current.position.copy(to.normalize().multiplyScalar(R * 1.04));
      name.current.material.opacity = THREE.MathUtils.clamp((gap - 1.5) / 0.8, 0, 1);
    }
    const second = Math.floor(Date.now() / 1000);
    if (second !== art.shown) {
      art.shown = second;
      const time = launchCountdown(second * 1000);
      paintCountdown(art.clockCanvas, time.complete ? [[countdownDigits(2027, undefined, 1), ""]]
        : UNITS.map((unit, i) => { const value = [time.days, time.hours, time.minutes, time.seconds][i]; return [countdownDigits(value), countdownUnit(unit, value)] as const; }));
      art.clockMap.needsUpdate = true;
    }
  });

  return <group ref={root} position={[AT.x, AT.y, AT.z]}>
    <sprite scale={[R * 4.4, R * 4.4, 1]} renderOrder={-8}><spriteMaterial map={dot} color="#ff2d95" opacity={0.42} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
    {/* Hot pink rim: a slightly larger shell seen from behind the world. */}
    <mesh><sphereGeometry args={[R * 1.045, 64, 32]} /><meshBasicMaterial color="#ff1f7d" side={THREE.BackSide} toneMapped={false} /></mesh>
    <group rotation={[0.3, 0, 0]}>
      <group ref={world} rotation={[0, 0.25, 0]}>
        <mesh><sphereGeometry args={[R, 64, 32]} /><meshBasicMaterial color="#5e0633" toneMapped={false} /></mesh>
        <lineSegments geometry={art.borders}><lineBasicMaterial color="#ff4da6" transparent opacity={0.85} toneMapped={false} /></lineSegments>
        <points geometry={art.lights}><pointsMaterial map={dot} color="#ffffff" size={R * 0.045} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>
      </group>
    </group>
    <sprite ref={name} scale={[R * 1.5, R * 0.5625, 1]}><spriteMaterial map={art.nameMap} transparent depthWrite={false} toneMapped={false} /></sprite>
    <sprite position={[0, R * 1.62, 0]} scale={[R * 2.6, R * 0.76, 1]}><spriteMaterial map={art.clockMap} transparent depthWrite={false} toneMapped={false} /></sprite>
  </group>;
}
