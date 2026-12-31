import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Rig } from "@/lib/dogfightControls";
import { EXPLORE_LANDMARKS, SUPPLY, WARP } from "@/lib/dogfight";
import { LIFE } from "@/lib/exploreLife";

type Colors = readonly [string, string, string] | null;
/** The owner's hologram colours for open pads: neon pink and metallic gold. */
const HOLO_PINK = "#FF2E93", HOLO_GOLD = "#E9B949";
const TAIL = 16, TAIL_EVERY = 0.07, DEBRIS = 40, DEBRIS_BOX = 420, MOTES = 150, MOTE_BOX = 760, STREAKS = 8, REACH = 4300;
const PROPS = LIFE.crystals + LIFE.targets;
/** Open pads that wear the hologram: the landing pad and the deck of each parts ship. Where and how big. */
const SITES = [{ at: { x: WARP.pad.at.x, y: WARP.pad.at.y + 40, z: WARP.pad.at.z }, size: WARP.pad.r * 0.9 }, ...SUPPLY.ships.map(at => ({ at: { x: at.x, y: at.y + 170, z: at.z }, size: 210 }))];
/** Blinking lights on the big structures. */
const BEACONS = [
  { x: EXPLORE_LANDMARKS.station.at.x, y: EXPLORE_LANDMARKS.station.at.y + 340, z: EXPLORE_LANDMARKS.station.at.z }, { x: EXPLORE_LANDMARKS.station.at.x, y: EXPLORE_LANDMARKS.station.at.y - 340, z: EXPLORE_LANDMARKS.station.at.z },
  ...SUPPLY.ships.flatMap(at => [{ x: at.x - 620, y: at.y + 150, z: at.z }, { x: at.x + 620, y: at.y + 150, z: at.z }]),
  { x: WARP.screen.x - 2900, y: WARP.screen.y + 2300, z: WARP.screen.z }, { x: WARP.screen.x + 2900, y: WARP.screen.y + 2300, z: WARP.screen.z },
];
const LIGHTS = PROPS + LIFE.rings + BEACONS.length;
const wrap = (value: number, box: number) => ((value % box) + box) % box - box / 2;
const flat = (geometry: THREE.BufferGeometry) => { const out = geometry.index ? geometry.toNonIndexed() : geometry; out.deleteAttribute("uv"); return out; };

/**
 * Explore flight only: everything that makes the sector feel lived in. Shuttles with engine trails on their trade lanes, speed gates,
 * crystals and target drones, small rocks and dust drifting past the camera, far meteors, soft flares, warp echoes, blinking beacons
 * and the holograms over open pads. It draws lib/exploreLife's state and decides nothing; each kind is one instanced draw.
 */
export default function GalaxyLife({ rig, dot, colors = null }: { rig: Rig; dot: THREE.Texture; colors?: Colors }) {
  const art = useMemo(() => ({
    shuttle: mergeGeometries([flat(new THREE.ConeGeometry(0.7, 3.4, 6).rotateX(Math.PI / 2)), flat(new THREE.BoxGeometry(3.2, 0.22, 1.1).translate(0, 0, -0.9)), flat(new THREE.BoxGeometry(0.22, 1.1, 0.9).translate(0, 0.5, -1.2))])!,
    target: mergeGeometries([flat(new THREE.OctahedronGeometry(0.7, 0)), flat(new THREE.TorusGeometry(1, 0.09, 5, 18))])!,
    crystal: new THREE.OctahedronGeometry(1, 0).scale(0.55, 1.35, 0.55),
    gate: new THREE.TorusGeometry(LIFE.ringR, 6, 6, 36),
    stone: new THREE.IcosahedronGeometry(1, 0),
    hoop: new THREE.TorusGeometry(1, 0.016, 5, 48),
    beam: new THREE.ConeGeometry(0.11, 1, 12, 1, true).translate(0, -0.5, 0).rotateX(Math.PI),
    pulse: new THREE.RingGeometry(0.95, 1, 48).rotateX(-Math.PI / 2),
  }), []);
  useEffect(() => () => Object.values(art).forEach(item => item.dispose()), [art]);
  const tints = useMemo(() => ({
    pink: new THREE.Color(HOLO_PINK), gold: new THREE.Color(HOLO_GOLD), white: new THREE.Color("#ffffff"), hot: new THREE.Color("#ff9a3d"), paint: new THREE.Color(),
    lane: (colors ?? [HOLO_PINK, "#8fe9ff", HOLO_GOLD]).map(color => new THREE.Color(color)),
  }), [colors]);
  const tools = useMemo(() => ({
    o: new THREE.Object3D(), v: new THREE.Vector3(), clock: 0, tick: 0,
    debris: Float32Array.from({ length: DEBRIS * 3 }, () => Math.random() * DEBRIS_BOX), spin: Float32Array.from({ length: DEBRIS }, () => (Math.random() - 0.5) * 1.4),
    motes: Float32Array.from({ length: MOTES * 3 }, () => Math.random() * MOTE_BOX),
    // Far streaks: meteors ride with the camera (they are part of the sky); warp echoes hang in the sector near a hub.
    streaks: Array.from({ length: STREAKS }, () => ({ life: 0, max: 1, sky: true, at: new THREE.Vector3(), vel: new THREE.Vector3(), long: 400, tint: 0 })),
    meteorIn: 3, echoIn: 2, flareIn: 7, flare: 0, flareAt: new THREE.Vector3(),
  }), []);
  const root = useRef<THREE.Group>(null), shuttles = useRef<THREE.InstancedMesh>(null), tails = useRef<THREE.Points>(null), gates = useRef<THREE.InstancedMesh>(null), crystals = useRef<THREE.InstancedMesh>(null), targets = useRef<THREE.InstancedMesh>(null);
  const lights = useRef<THREE.Points>(null), stones = useRef<THREE.InstancedMesh>(null), motes = useRef<THREE.Points>(null), streaks = useRef<THREE.LineSegments>(null), flare = useRef<THREE.Sprite>(null);
  const hoops = useRef<THREE.InstancedMesh>(null), beams = useRef<THREE.InstancedMesh>(null), pulses = useRef<THREE.InstancedMesh>(null);

  useFrame(({ camera }, delta) => {
    const s = rig.state, life = s.life, on = s.mode === "explore" && !!life;
    if (root.current) root.current.visible = on;
    if (!on || !life) return;
    const dt = Math.min(delta, 0.05), calm = rig.calm, { o, v, streaks: pool } = tools, cam = camera.position;
    if (!calm) tools.clock += dt;
    const t = tools.clock, { pink, gold, white, hot, paint, lane } = tints;

    // --- Shuttles on their lanes, each with a fading engine trail ---
    if (shuttles.current && tails.current) {
      const place = tails.current.geometry.attributes.position as THREE.BufferAttribute, tint = tails.current.geometry.attributes.color as THREE.BufferAttribute;
      tools.tick += dt; const shift = tools.tick >= TAIL_EVERY; if (shift) tools.tick = 0;
      life.drones.forEach((drone, i) => {
        o.position.set(drone.pos.x, drone.pos.y, drone.pos.z); o.up.set(0, 1, 0); o.lookAt(drone.pos.x + drone.heading.x, drone.pos.y + drone.heading.y, drone.pos.z + drone.heading.z); o.scale.setScalar(8);
        o.updateMatrix(); shuttles.current!.setMatrixAt(i, o.matrix);
        const base = i * TAIL;
        if (shift) for (let k = TAIL - 1; k > 0; k--) place.setXYZ(base + k, place.getX(base + k - 1), place.getY(base + k - 1), place.getZ(base + k - 1));
        place.setXYZ(base, drone.pos.x - drone.heading.x * 13, drone.pos.y - drone.heading.y * 13, drone.pos.z - drone.heading.z * 13);
        const shade = lane[i % 3];
        for (let k = 0; k < TAIL; k++) { const fade = k ? (1 - k / TAIL) ** 2 * 0.55 : 1; tint.setXYZ(base + k, shade.r * fade + (k ? 0 : 0.4), shade.g * fade + (k ? 0 : 0.4), shade.b * fade + (k ? 0 : 0.4)); }
      });
      shuttles.current.instanceMatrix.needsUpdate = true; place.needsUpdate = true; tint.needsUpdate = true;
    }

    const glow = lights.current ? { place: lights.current.geometry.attributes.position as THREE.BufferAttribute, tint: lights.current.geometry.attributes.color as THREE.BufferAttribute } : null;
    // --- Speed gates: a pink hoop with a gold hoop running through it toward the far side; both flare when flown through ---
    if (gates.current) {
      life.rings.forEach((ring, i) => {
        o.position.set(ring.at.x, ring.at.y, ring.at.z); o.up.set(0, 1, 0); o.lookAt(ring.at.x + ring.axis.x, ring.at.y + ring.axis.y, ring.at.z + ring.axis.z);
        o.scale.setScalar(1 + ring.flash * 0.35); o.updateMatrix(); gates.current!.setMatrixAt(i * 2, o.matrix);
        gates.current!.setColorAt(i * 2, paint.copy(pink).multiplyScalar(0.7 + 0.25 * Math.sin(t * 2.2 + i)).lerp(white, ring.flash));
        const run = calm ? 0.5 : (t * 0.6 + i * 0.23) % 1;
        o.scale.setScalar((0.95 - run * 0.6) * (1 + ring.flash * 0.35)); o.updateMatrix(); gates.current!.setMatrixAt(i * 2 + 1, o.matrix);
        gates.current!.setColorAt(i * 2 + 1, paint.copy(gold).multiplyScalar(Math.sin(run * Math.PI) * 0.9).lerp(white, ring.flash));
        if (glow) { glow.place.setXYZ(PROPS + i, ring.at.x, ring.at.y, ring.at.z); const lit = 0.3 + ring.flash * 0.7; glow.tint.setXYZ(PROPS + i, pink.r * lit, pink.g * lit, pink.b * lit); }
      });
      gates.current.instanceMatrix.needsUpdate = true; if (gates.current.instanceColor) gates.current.instanceColor.needsUpdate = true;
    }

    // --- Crystals turn slowly; target drones circle their post. A burst one is put away until it comes back ---
    if (crystals.current && targets.current) {
      life.props.forEach((prop, i) => {
        const there = prop.back <= 0, target = prop.kind === "target";
        o.position.set(prop.pos.x, prop.pos.y, prop.pos.z); o.rotation.set(prop.phase + t * (target ? 1.6 : 0.25), prop.phase * 2 + t * (target ? 2.3 : 0.4), prop.phase * 3); o.scale.setScalar(there ? prop.r * (target ? 0.9 : 1) : 0);
        o.updateMatrix(); (target ? targets.current! : crystals.current!).setMatrixAt(target ? i - LIFE.crystals : i, o.matrix);
        if (glow) { const shade = target ? hot : lane[i % 3], lit = there ? 0.42 + (calm ? 0 : 0.14 * Math.sin(t * 2 + prop.phase)) : 0; glow.place.setXYZ(i, prop.pos.x, prop.pos.y, prop.pos.z); glow.tint.setXYZ(i, shade.r * lit, shade.g * lit, shade.b * lit); }
      });
      crystals.current.instanceMatrix.needsUpdate = true; targets.current.instanceMatrix.needsUpdate = true;
    }
    // --- Beacons blink on the big structures; a far one is drawn nearer along the same line of sight, so it never drops out of view ---
    if (glow) {
      BEACONS.forEach((at, i) => {
        v.set(at.x - cam.x, at.y - cam.y, at.z - cam.z); const far = v.length(); if (far > REACH) v.multiplyScalar(REACH / far);
        const lit = calm ? 0.6 : Math.max(0, Math.sin(t * 1.9 + i * 1.3)) ** 6, shade = i % 2 ? gold : pink;
        glow.place.setXYZ(PROPS + LIFE.rings + i, cam.x + v.x, cam.y + v.y, cam.z + v.z); glow.tint.setXYZ(PROPS + LIFE.rings + i, shade.r * lit, shade.g * lit, shade.b * lit);
      });
      glow.place.needsUpdate = true; glow.tint.needsUpdate = true;
    }

    // --- Small rocks tumbling past the camera, and a deeper layer of dust: both drift on their own, so the sky moves even at a standstill ---
    if (stones.current) {
      const seed = tools.debris;
      for (let i = 0; i < DEBRIS; i++) {
        const x = cam.x + wrap(seed[i * 3] + t * (3 + (i % 5)) - cam.x, DEBRIS_BOX), y = cam.y + wrap(seed[i * 3 + 1] + t * ((i % 3) - 1) * 2 - cam.y, DEBRIS_BOX), z = cam.z + wrap(seed[i * 3 + 2] - t * (2 + (i % 4)) - cam.z, DEBRIS_BOX);
        // One about to cross the camera itself is left out, so a pebble never fills the view.
        const near = Math.hypot(x - cam.x, y - cam.y, z - cam.z) < 16, size = 0.5 + (i % 7) * 0.3;
        o.position.set(x, y, z); o.rotation.set(i + t * tools.spin[i], i * 2.3 + t * tools.spin[i] * 0.7, i * 1.7); o.scale.set(near ? 0 : size, near ? 0 : size * 0.75, near ? 0 : size * 1.2);
        o.updateMatrix(); stones.current.setMatrixAt(i, o.matrix);
      }
      stones.current.instanceMatrix.needsUpdate = true;
    }
    if (motes.current) {
      const place = motes.current.geometry.attributes.position as THREE.BufferAttribute, seed = tools.motes;
      for (let i = 0; i < MOTES; i++) place.setXYZ(i, cam.x + wrap(seed[i * 3] + t * 1.5 - cam.x, MOTE_BOX), cam.y + wrap(seed[i * 3 + 1] - cam.y, MOTE_BOX), cam.z + wrap(seed[i * 3 + 2] + t - cam.z, MOTE_BOX));
      place.needsUpdate = true;
    }

    // --- Far meteors and warp echoes: a bright head with a tail that fades to nothing. None with reduced motion ---
    if (streaks.current) {
      const place = streaks.current.geometry.attributes.position as THREE.BufferAttribute, tint = streaks.current.geometry.attributes.color as THREE.BufferAttribute;
      const free = () => pool.find(item => item.life <= 0);
      if (!calm) {
        tools.meteorIn -= dt; tools.echoIn -= dt;
        const meteor = tools.meteorIn <= 0 ? free() : undefined;
        if (meteor) {
          tools.meteorIn = 2.5 + Math.random() * 4;
          meteor.sky = true; meteor.max = meteor.life = 0.7 + Math.random() * 0.5; meteor.long = 300 + Math.random() * 260; meteor.tint = 2;
          meteor.at.randomDirection().multiplyScalar(3500); meteor.vel.randomDirection().cross(meteor.at).normalize().multiplyScalar(1500 + Math.random() * 900);
        }
        const echo = tools.echoIn <= 0 ? free() : undefined;
        if (echo) {
          // An echo drifts where pilots come and go: by the nearest wormhole when one is in sight, otherwise by the landing pad.
          tools.echoIn = 3 + Math.random() * 4;
          const gate = s.gates[s.gateAt], hub = gate && Math.hypot(gate.x - cam.x, gate.y - cam.y, gate.z - cam.z) < REACH ? gate : WARP.pad.at;
          echo.sky = false; echo.max = echo.life = 3 + Math.random() * 1.5; echo.long = 260 + Math.random() * 220; echo.tint = Math.floor(Math.random() * 3);
          echo.at.randomDirection().multiplyScalar(260 + Math.random() * 420).add(v.set(hub.x, hub.y, hub.z)); echo.vel.randomDirection().multiplyScalar(26);
        }
      }
      pool.forEach((item, i) => {
        if (item.life <= 0) { place.setXYZ(i * 2, 0, -1e6, 0); place.setXYZ(i * 2 + 1, 0, -1e6, 0); return; }
        item.life -= dt; item.at.addScaledVector(item.vel, dt);
        const age = 1 - Math.max(0, item.life) / item.max, lit = Math.sin(age * Math.PI) * (item.sky ? 1 : 0.4), shade = item.sky ? white : lane[item.tint % 3];
        const x = item.at.x + (item.sky ? cam.x : 0), y = item.at.y + (item.sky ? cam.y : 0), z = item.at.z + (item.sky ? cam.z : 0), back = v.copy(item.vel).normalize().multiplyScalar(-item.long);
        place.setXYZ(i * 2, x, y, z); place.setXYZ(i * 2 + 1, x + back.x, y + back.y, z + back.z);
        tint.setXYZ(i * 2, shade.r * lit, shade.g * lit, shade.b * lit); tint.setXYZ(i * 2 + 1, 0, 0, 0);
      });
      place.needsUpdate = true; tint.needsUpdate = true;
    }
    // --- Now and then a soft flare swells and fades far off in the nebula ---
    if (flare.current) {
      if (!calm) { tools.flareIn -= dt; if (tools.flareIn <= 0) { tools.flareIn = 9 + Math.random() * 8; tools.flare = 2.4; tools.flareAt.randomDirection().multiplyScalar(3900); flare.current.material.color.copy(lane[Math.floor(Math.random() * 3)]); } }
      tools.flare = Math.max(0, tools.flare - dt);
      flare.current.visible = tools.flare > 0; flare.current.position.copy(cam).add(tools.flareAt); flare.current.material.opacity = Math.sin((1 - tools.flare / 2.4) * Math.PI) * 0.34;
    }

    // --- Open pads: pink and gold hologram rings turning, two searchlights sweeping, and a "signal searching" pulse spreading out ---
    if (hoops.current && beams.current && pulses.current) {
      SITES.forEach((site, i) => {
        for (let k = 0; k < 2; k++) {
          const n = i * 2 + k, side = k ? -1 : 1;
          o.position.set(site.at.x, site.at.y + site.size * 0.35, site.at.z); o.rotation.set(Math.PI / 2 + t * 0.55 * side + i, t * 0.4 * side + k * 1.1, k * 0.6); o.scale.setScalar(site.size * (k ? 0.74 : 1));
          o.updateMatrix(); hoops.current!.setMatrixAt(n, o.matrix); hoops.current!.setColorAt(n, paint.copy(k ? gold : pink).multiplyScalar(0.85 + (calm ? 0 : 0.15 * Math.sin(t * 3 + n))));
          o.position.set(site.at.x + side * site.size * 0.5, site.at.y, site.at.z); o.rotation.set(Math.sin(t * 0.5 + n * 1.9) * 0.55, 0, Math.cos(t * 0.37 + n) * 0.55 - side * 0.2); o.scale.setScalar(site.size * 2.2);
          o.updateMatrix(); beams.current!.setMatrixAt(n, o.matrix); beams.current!.setColorAt(n, paint.copy(k ? gold : pink).multiplyScalar(0.07));
          const out = calm ? 0.35 + k * 0.4 : (t * 0.33 + k * 0.5 + i * 0.17) % 1;
          o.position.set(site.at.x, site.at.y + 6, site.at.z); o.rotation.set(0, 0, 0); o.scale.setScalar(site.size * (0.25 + out * 2.6));
          o.updateMatrix(); pulses.current!.setMatrixAt(n, o.matrix); pulses.current!.setColorAt(n, paint.copy(k ? gold : pink).multiplyScalar((1 - out) ** 1.5));
        }
      });
      for (const mesh of [hoops.current, beams.current, pulses.current]) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
    }
  });

  const light = { transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending } as const;
  return <group ref={root} visible={false}>
    <instancedMesh ref={shuttles} args={[art.shuttle, undefined, LIFE.drones]} frustumCulled={false}>
      <meshStandardMaterial color="#aab2c4" roughness={0.36} metalness={0.78} envMapIntensity={1.6} emissive={colors?.[0] ?? HOLO_PINK} emissiveIntensity={0.18} flatShading />
    </instancedMesh>
    <points ref={tails} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[new Float32Array(LIFE.drones * TAIL * 3).fill(-1e6), 3]} />
        <bufferAttribute attach="attributes-color" args={[new Float32Array(LIFE.drones * TAIL * 3), 3]} />
      </bufferGeometry>
      <pointsMaterial map={dot} vertexColors size={22} sizeAttenuation {...light} />
    </points>
    <instancedMesh ref={gates} args={[art.gate, undefined, LIFE.rings * 2]} frustumCulled={false}><meshBasicMaterial {...light} /></instancedMesh>
    <instancedMesh ref={crystals} args={[art.crystal, undefined, LIFE.crystals]} frustumCulled={false}>
      <meshStandardMaterial color="#2b2030" roughness={0.14} metalness={0.6} envMapIntensity={2.4} emissive={colors?.[0] ?? HOLO_PINK} emissiveIntensity={2.4} flatShading />
    </instancedMesh>
    <instancedMesh ref={targets} args={[art.target, undefined, LIFE.targets]} frustumCulled={false}>
      <meshStandardMaterial color="#d8c08a" roughness={0.3} metalness={0.85} envMapIntensity={1.8} emissive="#ff8a2a" emissiveIntensity={1.1} flatShading />
    </instancedMesh>
    <points ref={lights} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[new Float32Array(LIGHTS * 3).fill(-1e6), 3]} />
        <bufferAttribute attach="attributes-color" args={[new Float32Array(LIGHTS * 3), 3]} />
      </bufferGeometry>
      <pointsMaterial map={dot} vertexColors size={150} sizeAttenuation {...light} />
    </points>
    <instancedMesh ref={stones} args={[art.stone, undefined, DEBRIS]} frustumCulled={false}>
      <meshStandardMaterial color="#7d7480" roughness={0.95} metalness={0.05} envMapIntensity={0.5} flatShading />
    </instancedMesh>
    <points ref={motes} frustumCulled={false}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[new Float32Array(MOTES * 3), 3]} /></bufferGeometry>
      <pointsMaterial map={dot} color={colors?.[1] ?? "#ffd6ee"} size={2.4} sizeAttenuation={false} opacity={0.5} {...light} />
    </points>
    <lineSegments ref={streaks} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[new Float32Array(STREAKS * 6).fill(-1e6), 3]} />
        <bufferAttribute attach="attributes-color" args={[new Float32Array(STREAKS * 6), 3]} />
      </bufferGeometry>
      <lineBasicMaterial vertexColors {...light} />
    </lineSegments>
    <sprite ref={flare} visible={false} scale={[1100, 1100, 1]} renderOrder={-8}><spriteMaterial map={dot} opacity={0} depthTest={false} {...light} /></sprite>
    <instancedMesh ref={hoops} args={[art.hoop, undefined, SITES.length * 2]} frustumCulled={false}><meshBasicMaterial {...light} /></instancedMesh>
    <instancedMesh ref={beams} args={[art.beam, undefined, SITES.length * 2]} frustumCulled={false}><meshBasicMaterial side={THREE.DoubleSide} {...light} /></instancedMesh>
    <instancedMesh ref={pulses} args={[art.pulse, undefined, SITES.length * 2]} frustumCulled={false}><meshBasicMaterial side={THREE.DoubleSide} {...light} /></instancedMesh>
  </group>;
}
