import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import picture from "@/assets/cockpit/dtt-station.webp.asset.json";
import type { Rig } from "@/lib/dogfightControls";

import { STATION_AT } from "@/lib/dogfightRadar";
import { landmarksFor } from "@/lib/dogfight";
export { STATION_AT };
const SIZE = [900, 600] as const, REACH = 3000, JETS = 9, LOOP = 11, RUN = 640;
/** Each hangar mouth on the picture and the way its flight deck points: x, y, then direction. */
const BAYS = [[-309, 130, -0.93, 0.36], [-309, -63, -0.86, -0.5], [294, -104, 0.86, -0.5]] as const;

/** The home space station with fighters launching for battle and others coming in to land. It flies the pilot's flag above its tower. */
/** An orbital creator billboard: a dark metal panel naming the sector. No creator is shown until the owner features one. */
function paintBillboard(sector: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas"); canvas.width = 640; canvas.height = 300;
  const ctx = canvas.getContext("2d"); if (!ctx) return canvas;
  const metal = ctx.createLinearGradient(0, 0, 0, 300); metal.addColorStop(0, "#2a2e38"); metal.addColorStop(1, "#0d1017");
  ctx.fillStyle = metal; ctx.fillRect(0, 0, 640, 300);
  ctx.strokeStyle = "#7df3ff"; ctx.lineWidth = 4; ctx.strokeRect(10, 10, 620, 280);
  ctx.strokeStyle = "#ff2d95"; ctx.lineWidth = 2; ctx.strokeRect(20, 20, 600, 260);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#7df3ff"; ctx.font = "700 34px Syncopate, sans-serif"; ctx.fillText(sector.slice(0, 26), 320, 78, 580);
  ctx.fillStyle = "#ffffff"; ctx.font = "700 44px Syncopate, sans-serif"; ctx.fillText("FEATURED CREATOR", 320, 156, 580);
  ctx.fillStyle = "#ff2d95"; ctx.font = "700 34px Syncopate, sans-serif"; ctx.fillText("SPACE OPEN", 320, 232, 580);
  return canvas;
}

/** `grow` is the size the country has earned through its active members: 1 is full size. */
export default function Station({ rig, jet, skin, dot, flag, sector = "GLOBAL ORBIT", grow = 1, glow = "#ff2d95" }: { glow?: string; rig: Rig; jet: THREE.BufferGeometry; skin?: THREE.Texture; dot: THREE.Texture; flag: THREE.Texture; sector?: string; grow?: number }) {
  const board = useMemo(() => { const texture = new THREE.CanvasTexture(paintBillboard(sector)); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; return texture; }, [sector]);
  useEffect(() => () => board.dispose(), [board]);
  const map = useTexture(picture.url) as THREE.Texture;
  useEffect(() => { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.needsUpdate = true; }, [map]);
  const lamps = useRef<(THREE.Sprite | null)[]>([]);
  const root = useRef<THREE.Group>(null), jets = useRef<THREE.InstancedMesh>(null), burn = useRef<THREE.Points>(null);
  const tools = useMemo(() => ({ o: new THREE.Object3D(), v: new THREE.Vector3() }), []);
  useFrame(({ camera, clock }) => {
    const group = root.current; if (!group) return;
    const s = rig.state, { o, v } = tools;
    // Past the edge of sight the station is drawn closer and smaller, so it looks just as far away but never drops out of view.
    const at = landmarksFor(s).station.at;
    v.set(at.x - s.pos.x, at.y - s.pos.y, at.z - s.pos.z);
    const k = Math.min(1, REACH / (v.length() || 1));
    group.position.set(s.pos.x + v.x * k, s.pos.y + v.y * k, s.pos.z + v.z * k); group.scale.setScalar(k * grow);
    group.up.set(0, 1, 0); group.lookAt(camera.position);
    // Docking lights: steady green at each hangar mouth, red runway beacons that blink in turn, and a white strobe on the tower.
    lamps.current.forEach((lamp, i) => { if (lamp) lamp.material.opacity = rig.calm || i < 3 ? 0.9 : i === 6 ? (clock.elapsedTime % 1.6 < 0.12 ? 1 : 0.08) : 0.25 + 0.75 * Math.max(0, Math.sin(clock.elapsedTime * 3 - i * 1.3)); });
    if (!jets.current || !burn.current) return;
    const t = rig.calm ? 0 : clock.elapsedTime, spots = burn.current.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < JETS; i++) {
      const bay = BAYS[i % 3], landing = i % 2 === 1, part = (t / LOOP + i / JETS) % 1, out = Math.pow(landing ? 1 - part : part, 1.5), way = landing ? -1 : 1;
      const x = bay[0] + bay[2] * RUN * out, y = bay[1] + bay[3] * RUN * out, z = 24 + out * 190;
      o.position.set(x, y, z); o.up.set(0, 1, 0); o.lookAt(x + bay[2] * way, y + bay[3] * way, z + 0.3 * way);
      o.scale.setScalar(6.5 * Math.min(1, out * 9) * Math.min(1, (1 - out) * 5)); o.updateMatrix(); jets.current.setMatrixAt(i, o.matrix);
      spots.setXYZ(i, x - bay[2] * way * 38, y - bay[3] * way * 38, z - 0.3 * way * 38);
    }
    jets.current.instanceMatrix.needsUpdate = true; spots.needsUpdate = true;
  });
  return <group ref={root} position={[STATION_AT[0], STATION_AT[1], STATION_AT[2]]}>
    <sprite scale={[1500, 1100, 1]} position={[0, 0, -30]} renderOrder={-7}><spriteMaterial map={dot} color={glow} opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
    <mesh><planeGeometry args={[SIZE[0], SIZE[1]]} /><meshBasicMaterial map={map} alphaTest={0.5} toneMapped={false} /></mesh>
    <mesh position={[0, 352, 4]}><planeGeometry args={[132, 82]} /><meshBasicMaterial map={flag} transparent opacity={0.92} depthWrite={false} toneMapped={false} /></mesh>
    {([[640, 285], [-640, 5]] as const).map(([x, y]) => <mesh key={x} position={[x, y, 6]}><planeGeometry args={[300, 140]} /><meshBasicMaterial map={board} toneMapped={false} /></mesh>)}
    {[...BAYS.map(bay => [bay[0], bay[1], "#5dff9a", 46] as const), ...BAYS.map(bay => [bay[0] + bay[2] * 150, bay[1] + bay[3] * 150, "#ff3838", 40] as const), [0, 300, "#ffffff", 64] as const].map(([x, y, color, size], i) => <sprite key={i} ref={node => { lamps.current[i] = node; }} position={[x, y, 12]} scale={[size, size, 1]}>
      <spriteMaterial map={dot} color={color} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </sprite>)}
    <instancedMesh ref={jets} args={[jet, undefined, JETS]} frustumCulled={false}>
      <meshStandardMaterial vertexColors map={skin} roughness={0.42} metalness={0.45} envMapIntensity={1.6} emissive="#aeb4c4" emissiveIntensity={0.12} side={THREE.DoubleSide} />
    </instancedMesh>
    <points ref={burn} frustumCulled={false}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[new Float32Array(JETS * 3), 3]} /></bufferGeometry>
      <pointsMaterial map={dot} color="#fff2fa" size={56} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  </group>;
}
