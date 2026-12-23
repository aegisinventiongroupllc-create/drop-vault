import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import WORLD_BORDERS from "@/lib/worldBorders";
import { latLngToVec3 } from "@/components/HoloGlobe";
import { US_GLOW_HUBS, WORLD_GLOW_HUBS } from "@/components/CityLights";
import { LANDMARKS, WARP } from "@/lib/dogfight";
import { paintCountdown, paintGlobeName } from "@/lib/dogfightArt";
import { countdownDigits, countdownUnit, launchCountdown } from "@/lib/launchCountdown";
import type { Rig } from "@/lib/dogfightControls";
import NewYearSky from "@/components/dogfight/NewYearSky";

const AT = LANDMARKS.globe.at, R = 300, REACH = 3000, SPIN = 0.07;
// Deep space beyond even the widest wormhole ring, with clear air around it.
// Keep its projected surface behind the gates (drawn at 3,600) and inside camera far.
const EXPLORE_AT = { x: WARP.start.x, y: 1200, z: WARP.start.z + 18000 };
const EXPLORE_SIZE = 5, EXPLORE_REACH = 4400;
const UNITS = ["day", "hour", "minute", "second"] as const;
const SUN = new THREE.Vector3(0.62, 0.48, 0.62).normalize();
const SHARED_VERTEX = `varying vec3 vN; varying vec3 vP;
void main() { vN = normalize(mat3(modelMatrix) * normal); vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`;
// The world itself: a day side, a soft terminator into a dim night side, and a thin bright limb where the air catches the light.
const SURFACE = `uniform vec3 sun; varying vec3 vN; varying vec3 vP;
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
  float day = smoothstep(-0.3, 0.65, dot(n, sun)), limb = pow(1.0 - max(dot(n, v), 0.0), 3.2);
  vec3 col = mix(vec3(0.085, 0.006, 0.05), vec3(0.47, 0.035, 0.26), day);
  col += vec3(0.16, 0.02, 0.09) * pow(max(dot(reflect(-sun, n), v), 0.0), 18.0);
  col += vec3(1.0, 0.3, 0.64) * limb * (0.18 + 0.72 * day);
  gl_FragColor = vec4(col, 1.0);
}`;
// The air around it: a glow that is strongest at the edge of the world and fades smoothly into space.
const AIR = `uniform vec3 sun; varying vec3 vN; varying vec3 vP;
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
  // The shell is seen from inside its far half: zero at its outer edge, full where it meets the edge of the world.
  float edge = pow(clamp(-dot(n, v) / 0.5, 0.0, 1.0), 2.2);
  float day = 0.3 + 0.7 * smoothstep(-0.4, 0.6, dot(n, sun));
  gl_FragColor = vec4(vec3(1.0, 0.22, 0.6) * edge * day, 1.0);
}`;

/**
 * DTT's pink entry globe as a real place in the battle: dark pink world, brighter country outlines, white city lights,
 * a hot pink rim, the DTT letters facing the pilot and the launch countdown floating above. It turns slowly and can be circled.
 */
export default function DttGlobe({ rig, dot, jet, skin }: { rig: Rig; dot: THREE.Texture; jet: THREE.BufferGeometry; skin?: THREE.Texture }) {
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
    const surface = new THREE.ShaderMaterial({ uniforms: { sun: { value: SUN } }, vertexShader: SHARED_VERTEX, fragmentShader: SURFACE, toneMapped: false });
    const air = new THREE.ShaderMaterial({ uniforms: { sun: { value: SUN } }, vertexShader: SHARED_VERTEX, fragmentShader: AIR, side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    return { borders, lights, nameMap, clockCanvas, clockMap, surface, air, shown: -1, to: new THREE.Vector3() };
  }, []);
  useEffect(() => () => { art.borders.dispose(); art.lights.dispose(); art.nameMap.dispose(); art.clockMap.dispose(); art.surface.dispose(); art.air.dispose(); }, [art]);

  useFrame(({ camera }, rawDelta) => {
    const group = root.current; if (!group) return;
    const s = rig.state, to = art.to;
    const exploring = s.mode === "explore", at = exploring ? EXPLORE_AT : AT;
    const size = exploring ? EXPLORE_SIZE : 1;
    // Past the edge of sight the globe is drawn closer and smaller, so it looks just as far away but never drops out of view.
    const origin = exploring ? camera.position : s.pos;
    to.set(at.x - origin.x, at.y - origin.y, at.z - origin.z);
    const k = Math.min(1, (exploring ? EXPLORE_REACH : REACH) / (to.length() || 1));
    group.position.set(origin.x + to.x * k, origin.y + to.y * k, origin.z + to.z * k); group.scale.setScalar(k * size);
    if (world.current && !rig.calm) world.current.rotation.y += Math.min(rawDelta, 0.05) * SPIN;
    // The letters ride the side of the globe that faces the pilot and fade as the pilot skims the surface.
    if (name.current) {
      to.copy(camera.position).sub(group.position);
      const gap = to.length() / (k * size) / R;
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

  return <group ref={root} name="dtt-globe" position={[AT.x, AT.y, AT.z]}>
    <sprite scale={[R * 4.4, R * 4.4, 1]} renderOrder={-8}><spriteMaterial map={dot} color="#ff2d95" opacity={0.2} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
    {/* The air: a soft pink halo hugging the edge of the world. */}
    <mesh material={art.air} renderOrder={-7}><sphereGeometry args={[R * 1.16, 64, 32]} /></mesh>
    <group rotation={[0.3, 0, 0]}>
      <group ref={world} rotation={[0, 0.25, 0]}>
        <mesh material={art.surface}><sphereGeometry args={[R, 96, 48]} /></mesh>
        <lineSegments geometry={art.borders}><lineBasicMaterial color="#ff5fae" transparent opacity={0.6} toneMapped={false} /></lineSegments>
        <points geometry={art.lights}><pointsMaterial map={dot} color="#ffe9c9" size={R * 0.036} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>
      </group>
    </group>
    {/* New Year: fireworks out of the globe and the jets that gather to watch. */}
    <NewYearSky rig={rig} dot={dot} jet={jet} skin={skin} />
    <sprite ref={name} scale={[R * 1.5, R * 0.5625, 1]}><spriteMaterial map={art.nameMap} transparent depthWrite={false} toneMapped={false} /></sprite>
    <sprite visible={!rig.clean} position={[0, R * 1.42, 0]} scale={[R * 1.5, R * 0.44, 1]}><spriteMaterial map={art.clockMap} transparent opacity={0.8} depthWrite={false} toneMapped={false} /></sprite>
  </group>;
}
