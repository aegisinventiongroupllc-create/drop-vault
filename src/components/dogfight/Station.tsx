import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import picture from "@/assets/cockpit/dtt-station.webp.asset.json";
import type { Rig } from "@/lib/dogfightControls";

/** Where the station floats in the battle. It is scenery: nothing collides with it and it never changes the fight. */
export const STATION_AT = [1400, 220, -2600] as const;
const SIZE = [900, 600] as const, REACH = 3000, JETS = 9, LOOP = 11, RUN = 640;
/** Each hangar mouth on the picture and the way its flight deck points: x, y, then direction. */
const BAYS = [[-309, 130, -0.93, 0.36], [-309, -63, -0.86, -0.5], [294, -104, 0.86, -0.5]] as const;

/** The home space station with fighters launching for battle and others coming in to land. It flies the pilot's flag above its tower. */
export default function Station({ rig, jet, dot, flag }: { rig: Rig; jet: THREE.BufferGeometry; dot: THREE.Texture; flag: THREE.Texture }) {
  const map = useTexture(picture.url) as THREE.Texture;
  useEffect(() => { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.needsUpdate = true; }, [map]);
  const root = useRef<THREE.Group>(null), jets = useRef<THREE.InstancedMesh>(null), burn = useRef<THREE.Points>(null);
  const tools = useMemo(() => ({ o: new THREE.Object3D(), v: new THREE.Vector3() }), []);
  useFrame(({ camera, clock }) => {
    const group = root.current; if (!group) return;
    const s = rig.state, { o, v } = tools;
    // Past the edge of sight the station is drawn closer and smaller, so it looks just as far away but never drops out of view.
    v.set(STATION_AT[0] - s.pos.x, STATION_AT[1] - s.pos.y, STATION_AT[2] - s.pos.z);
    const k = Math.min(1, REACH / (v.length() || 1));
    group.position.set(s.pos.x + v.x * k, s.pos.y + v.y * k, s.pos.z + v.z * k); group.scale.setScalar(k);
    group.up.set(0, 1, 0); group.lookAt(camera.position);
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
    <sprite scale={[1500, 1100, 1]} position={[0, 0, -30]} renderOrder={-7}><spriteMaterial map={dot} color="#ff2d95" opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
    <mesh><planeGeometry args={[SIZE[0], SIZE[1]]} /><meshBasicMaterial map={map} alphaTest={0.5} toneMapped={false} /></mesh>
    <mesh position={[0, 352, 4]}><planeGeometry args={[132, 82]} /><meshBasicMaterial map={flag} transparent opacity={0.92} depthWrite={false} toneMapped={false} /></mesh>
    <instancedMesh ref={jets} args={[jet, undefined, JETS]} frustumCulled={false}>
      <meshStandardMaterial vertexColors roughness={0.12} metalness={0.9} envMapIntensity={2.4} emissive="#aeb4c4" emissiveIntensity={0.16} side={THREE.DoubleSide} />
    </instancedMesh>
    <points ref={burn} frustumCulled={false}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[new Float32Array(JETS * 3), 3]} /></bufferGeometry>
      <pointsMaterial map={dot} color="#fff2fa" size={56} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  </group>;
}
