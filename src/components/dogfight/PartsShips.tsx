import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import picture from "@/assets/cockpit/dtt-parts-ship.webp.asset.json";
import type { Rig } from "@/lib/dogfightControls";
import { SUPPLY } from "@/lib/dogfight";
import { tintNeon } from "@/lib/dogfightArt";

const SIZE = [1900, 1069] as const, REACH = 3200, JETS = 5, LOOP = 26;
/** Places on the ship's picture, measured from its middle: the two engine mouths and the two ends of the landing deck. */
const ENGINES = [[-876, 150], [-876, -66]] as const, DECK = { from: 300, to: 720, y: 166 } as const, LAMPS = 6;

/**
 * The big DTT parts ships of explore flight. Each is one picture that always faces the pilot, with burning engines, runway
 * lights along its landing deck and jets coming and going. Where a pilot can land is decided by the rules (SUPPLY, shipNear):
 * this component draws only.
 */
export default function PartsShips({ rig, dot, jet, skin, colors = null }: { rig: Rig; dot: THREE.Texture; jet: THREE.BufferGeometry; skin?: THREE.Texture; colors?: readonly [string, string, string] | null }) {
  // A failed picture never throws through the whole scene: the ship's lights stay, and the hull appears when the picture arrives.
  const map = useMemo(() => { const texture = new THREE.Texture(dot.image); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; return texture; }, [dot]);
  const loaded = useRef(false), source = useRef<HTMLImageElement | null>(null), [arrived, setArrived] = useState(0);
  useEffect(() => {
    let active = true, attempt = 0, timer: ReturnType<typeof setTimeout>;
    let image: HTMLImageElement;
    const load = () => {
      image = new Image(); image.crossOrigin = "anonymous";
      image.onload = () => { if (active) { source.current = image; map.image = image; map.needsUpdate = true; loaded.current = true; setArrived(n => n + 1); } };
      image.onerror = () => { if (active && attempt < 2) timer = setTimeout(load, [1200, 4000][attempt++]); };
      image.src = picture.url;
    };
    load();
    return () => { active = false; clearTimeout(timer); image.onload = image.onerror = null; map.dispose(); };
  }, [map]);
  // In a country's sector the hull's lit windows and neon wear that country's colours; the repaint waits a moment so it never lands on the same frame as the others.
  useEffect(() => {
    const image = source.current; if (!image) return;
    const timer = setTimeout(() => { const next = (colors && tintNeon(image, colors)) || image; if (map.image !== next) { map.dispose(); map.image = next; map.needsUpdate = true; } }, colors ? 220 : 0);
    return () => clearTimeout(timer);
  }, [map, arrived, colors]);
  const root = useRef<THREE.Group>(null), ships = useRef<(THREE.Group | null)[]>([]), jets = useRef<(THREE.InstancedMesh | null)[]>([]);
  const tools = useMemo(() => ({ o: new THREE.Object3D(), v: new THREE.Vector3() }), []);
  useFrame(({ camera, clock }) => {
    const s = rig.state, on = s.mode === "explore";
    if (root.current) root.current.visible = on;
    if (!on) return;
    const t = rig.calm ? 0 : clock.elapsedTime, { o, v } = tools;
    ships.current.forEach((group, i) => {
      if (!group) return;
      const at = SUPPLY.ships[i];
      // Past the edge of sight a ship is drawn closer and smaller, so it looks just as far away but never drops out of view.
      v.set(at.x - camera.position.x, at.y + Math.sin(t * 0.35 + i * 2) * 14 - camera.position.y, at.z - camera.position.z);
      const k = Math.min(1, REACH / (v.length() || 1));
      group.position.set(camera.position.x + v.x * k, camera.position.y + v.y * k, camera.position.z + v.z * k); group.scale.setScalar(k);
      group.up.set(0, 1, 0); group.lookAt(camera.position);
      const [, hull, ...lights] = group.children as [THREE.Sprite, THREE.Mesh, ...THREE.Sprite[]];
      hull.visible = loaded.current;
      lights.forEach((light, n) => {
        if (!(light as THREE.Sprite).isSprite) return;
        // Engines breathe slowly; the deck lights run toward the bow one after another.
        light.material.opacity = n < ENGINES.length ? (rig.calm ? 0.8 : 0.62 + 0.3 * Math.sin(t * 1.6 + n)) : rig.calm ? 0.8 : 0.2 + 0.8 * Math.max(0, Math.sin(t * 3 - n * 0.9));
      });
      const flock = jets.current[i]; if (!flock) return;
      for (let n = 0; n < JETS; n++) {
        // Each jet flies a long loop round the ship, passing behind the hull and low over the landing deck.
        const a = (t / LOOP + n / JETS + i * 0.37) * Math.PI * 2, b = a + 0.02;
        const spot = (angle: number, out: THREE.Vector3) => out.set(Math.cos(angle) * 1250 + 200, DECK.y + 60 + Math.sin(angle * 2) * 130, 40 + Math.sin(angle) * 420);
        spot(a, o.position); spot(b, v); o.up.set(0, 1, 0); o.lookAt(v); o.scale.setScalar(7); o.updateMatrix(); flock.setMatrixAt(n, o.matrix);
      }
      flock.instanceMatrix.needsUpdate = true;
    });
  });
  return <group ref={root} visible={false}>
    {SUPPLY.ships.map((at, i) => <group key={i} ref={node => { ships.current[i] = node; }} position={[at.x, at.y, at.z]}>
      <sprite scale={[2700, 1500, 1]} position={[0, 0, -30]} renderOrder={-7}><spriteMaterial map={dot} color={colors?.[0] ?? "#ff2d95"} opacity={0.2} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
      <mesh><planeGeometry args={[SIZE[0], SIZE[1]]} /><meshBasicMaterial map={map} alphaTest={0.5} toneMapped={false} /></mesh>
      {ENGINES.map(([x, y]) => <sprite key={y} position={[x, y, 8]} scale={[420, 420, 1]}><spriteMaterial map={dot} color={colors?.[1] ?? "#ff5fb4"} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>)}
      {Array.from({ length: LAMPS }, (_, n) => <sprite key={n} position={[DECK.from + (DECK.to - DECK.from) * n / (LAMPS - 1), DECK.y, 10]} scale={[58, 58, 1]}><spriteMaterial map={dot} color={colors?.[n % 3] ?? "#ffffff"} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>)}
      <instancedMesh ref={node => { jets.current[i] = node; }} args={[jet, undefined, JETS]} frustumCulled={false}>
        <meshStandardMaterial vertexColors map={skin} roughness={0.42} metalness={0.45} envMapIntensity={1.6} emissive="#aeb4c4" emissiveIntensity={0.12} side={THREE.DoubleSide} />
      </instancedMesh>
    </group>)}
  </group>;
}
