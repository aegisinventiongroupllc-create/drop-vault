import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DF, IDLE_INPUT, stepDogfight, type DogfightInput } from "@/lib/dogfight";
import { readInput, type Rig } from "@/lib/dogfightControls";
import { DARK_METAL, GUNMETAL, HOLO, PINK, PINK_SOFT, STEEL_EDGE, paintDot, paintGalaxy, paintMetal, paintPanel, paintPlanet, paintReticle, paintSky } from "@/lib/dogfightArt";

const MAX_ENEMIES = 8, MAX_BOLTS = 160, MAX_MISSILES = 6, MAX_SPARKS = DF.maxSparks, DUST = 220, DUST_BOX = 260;
/** The cockpit is laid out for a wide screen; tall phones squeeze it sideways so the dashboard still fits. */
const DESIGN_HALF_W = Math.tan(THREE.MathUtils.degToRad(46)), DESIGN_HALF_H = Math.tan(THREE.MathUtils.degToRad(30.2));

function texture(canvas: HTMLCanvasElement) { const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return map; }
function tinted(geometry: THREE.BufferGeometry, color: string) {
  const tint = new THREE.Color(color), count = geometry.attributes.position.count, data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) tint.toArray(data, i * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(data, 3));
  return geometry;
}
/** Enemy interceptor, nose toward +Z: armoured dart fuselage, swept wings, twin engines and a red canopy. */
function interceptor() {
  return mergeGeometries([
    tinted(new THREE.ConeGeometry(1.05, 9.5, 8).rotateX(Math.PI / 2), "#8b8f9d"),
    tinted(new THREE.CylinderGeometry(1.05, 1.45, 4.8, 8).rotateX(Math.PI / 2).translate(0, 0, -3.2), "#464b58"),
    tinted(new THREE.BoxGeometry(6.8, 0.24, 2.7).rotateY(0.28).translate(3.15, -0.1, -1.7), "#656a78"),
    tinted(new THREE.BoxGeometry(6.8, 0.24, 2.7).rotateY(-0.28).translate(-3.15, -0.1, -1.7), "#656a78"),
    tinted(new THREE.BoxGeometry(3.5, 0.16, 1.4).rotateY(-0.35).translate(3.4, 0, -4.1), "#a52843"),
    tinted(new THREE.BoxGeometry(3.5, 0.16, 1.4).rotateY(0.35).translate(-3.4, 0, -4.1), "#a52843"),
    tinted(new THREE.BoxGeometry(0.2, 2.6, 3.2).rotateZ(-0.22).translate(1.35, 1.1, -4), "#737886"),
    tinted(new THREE.BoxGeometry(0.2, 2.6, 3.2).rotateZ(0.22).translate(-1.35, 1.1, -4), "#737886"),
    tinted(new THREE.SphereGeometry(0.82, 12, 8).scale(0.85, 0.62, 1.65).translate(0, 0.75, 0.2), "#e72c50"),
    tinted(new THREE.CylinderGeometry(0.62, 0.72, 1.3, 10).rotateX(Math.PI / 2).translate(1.05, -0.2, -5.5), "#ff6a2a"),
    tinted(new THREE.CylinderGeometry(0.62, 0.72, 1.3, 10).rotateX(Math.PI / 2).translate(-1.05, -0.2, -5.5), "#ff6a2a"),
  ])!.scale(1.65, 1.65, 1.65);
}

type Vec = [number, number, number];
function Strut({ a, b, w = 0.055, d = 0.07, material }: { a: Vec; b: Vec; w?: number; d?: number; material: THREE.Material }) {
  const { position, quaternion, size } = useMemo(() => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), way = to.clone().sub(from);
    return { position: from.clone().add(to).multiplyScalar(0.5), quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()), size: way.length() };
  }, [a, b]);
  return <mesh position={position} quaternion={quaternion} material={material}><boxGeometry args={[w, size, d]} /></mesh>;
}

function ConsoleKeys({ side }: { side: number }) {
  const keys = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    if (!keys.current) return;
    const object = new THREE.Object3D();
    const colors = [new THREE.Color(HOLO), new THREE.Color(PINK), new THREE.Color("#ffc76a")];
    for (let i = 0; i < 18; i++) {
      object.position.set(((i % 6) - 2.5) * 0.064, 0.074, Math.floor(i / 6) * 0.065 - 0.02);
      object.scale.set(i % 6 === 5 ? 0.65 : 1, 1, 1); object.updateMatrix();
      keys.current.setMatrixAt(i, object.matrix); keys.current.setColorAt(i, colors[(i + (side > 0 ? 1 : 0)) % colors.length]);
    }
    keys.current.instanceMatrix.needsUpdate = true;
    if (keys.current.instanceColor) keys.current.instanceColor.needsUpdate = true;
  }, [side]);
  return <instancedMesh ref={keys} args={[undefined, undefined, 18]}>
    <boxGeometry args={[0.045, 0.018, 0.038]} /><meshBasicMaterial toneMapped={false} />
  </instancedMesh>;
}

/** A tactile flight stick and a gloved pilot hand, mirrored on both side consoles. */
function PilotStick({ side, metal, rubber, glove }: { side: number; metal: THREE.Material; rubber: THREE.Material; glove: THREE.Material }) {
  return <group position={[side * 0.6, -0.47, -0.68]} rotation={[-0.12, 0, side * -0.1]} scale={0.52}>
    <mesh material={metal}><cylinderGeometry args={[0.115, 0.15, 0.055, 16]} /></mesh>
    <mesh position={[0, 0.13, 0]} rotation={[0.08, 0, side * 0.06]} material={rubber}><cylinderGeometry args={[0.026, 0.038, 0.25, 10]} /></mesh>
    <mesh position={[0, 0.27, -0.015]} scale={[0.75, 1.15, 0.85]} material={rubber}><sphereGeometry args={[0.075, 12, 10]} /></mesh>
    <mesh position={[side * -0.035, 0.335, -0.015]} material={rubber}><boxGeometry args={[0.1, 0.045, 0.09]} /></mesh>
    <mesh position={[side * -0.035, 0.362, -0.015]}><cylinderGeometry args={[0.022, 0.022, 0.018, 12]} /><meshBasicMaterial color={side < 0 ? PINK : HOLO} toneMapped={false} /></mesh>
    <mesh position={[side * 0.035, 0.2, 0.045]} rotation={[0.7, 0, side * 0.3]} material={glove}><sphereGeometry args={[0.09, 12, 10]} /></mesh>
    {[0, 1, 2, 3].map(finger => <mesh key={finger} position={[side * (0.015 + finger * 0.018), 0.245 - finger * 0.012, -0.005]} rotation={[Math.PI / 2.6, 0, side * 0.2]} material={glove}>
      <capsuleGeometry args={[0.014, 0.075, 4, 8]} />
    </mesh>)}
    <mesh position={[side * 0.06, 0.09, 0.12]} rotation={[0.85, 0, side * -0.2]} material={glove}><capsuleGeometry args={[0.055, 0.2, 6, 10]} /></mesh>
  </group>;
}

function World({ rig, onReady }: { rig: Rig; onReady: () => void }) {
  const { camera, size } = useThree();
  const art = useMemo(() => {
    const dot = texture(paintDot());
    const metal = texture(paintMetal()); metal.wrapS = metal.wrapT = THREE.RepeatWrapping; metal.repeat.set(2, 2);
    const dashCanvas = document.createElement("canvas"); dashCanvas.width = 512; dashCanvas.height = 220;
    const planetCanvas = paintPlanet(null);
    return {
      sky: texture(paintSky(2048)), galaxy: texture(paintGalaxy(1024)), dot, metal, cross: texture(paintReticle("cross")), lock: texture(paintReticle("lock")),
      left: texture(paintPanel(512, 256, [{ text: "SHD", x: 34, y: 88, size: 40, color: HOLO }, { text: "HULL", x: 34, y: 176, size: 40, color: PINK_SOFT }], true)),
      right: texture(paintPanel(512, 256, [{ text: "HEAT", x: 34, y: 88, size: 40, color: HOLO }, { text: "MSL", x: 34, y: 176, size: 40, color: PINK_SOFT }], true)),
      centre: texture(paintPanel(512, 208, [{ text: "DTT-04", x: 256, y: 62, size: 48, align: "center" }, { text: "TACTICAL FIGHTER", x: 256, y: 116, size: 22, color: PINK_SOFT, align: "center" }, { text: "SYSTEM ACTIVE", x: 256, y: 168, size: 20, color: HOLO, align: "center" }])),
      flight: texture(paintPanel(512, 256, [{ text: "FLIGHT", x: 34, y: 58, size: 32 }, { text: "NAV // DTT", x: 34, y: 116, size: 27, color: PINK_SOFT }, { text: "GYRO SYNC", x: 34, y: 182, size: 27 }])),
      system: texture(paintPanel(512, 256, [{ text: "DTT SYSTEM", x: 34, y: 58, size: 30 }, { text: "CANNONS x2", x: 34, y: 116, size: 27, color: PINK_SOFT }, { text: "LOCK READY", x: 34, y: 182, size: 27 }])),
      power: ["1 WPN", "2 SHD", "3 ENG"].map(label => texture(paintPanel(256, 128, [{ text: label, x: 128, y: 66, size: 38, align: "center" }]))),
      dashCanvas, dash: texture(dashCanvas), planetCanvas, planet: texture(planetCanvas),
      frame: new THREE.MeshStandardMaterial({ color: GUNMETAL, map: metal, metalness: 0.82, roughness: 0.38, envMapIntensity: 0.8 }),
      shell: new THREE.MeshStandardMaterial({ color: DARK_METAL, map: metal, metalness: 0.68, roughness: 0.48, envMapIntensity: 0.65 }),
      edge: new THREE.MeshStandardMaterial({ color: STEEL_EDGE, metalness: 0.9, roughness: 0.28 }),
      rubber: new THREE.MeshStandardMaterial({ color: "#171920", roughness: 0.88, metalness: 0.05 }),
      glove: new THREE.MeshStandardMaterial({ color: "#383039", roughness: 0.92, metalness: 0.02 }),
      trim: new THREE.MeshBasicMaterial({ color: PINK, toneMapped: false }),
      enemy: interceptor(), missile: new THREE.ConeGeometry(0.4, 2.6, 6).rotateX(Math.PI / 2),
      bar: new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0),
    };
  }, []);
  useEffect(() => () => { for (const item of Object.values(art)) { if (Array.isArray(item)) item.forEach(map => map.dispose()); else if ("dispose" in item && typeof item.dispose === "function") item.dispose(); } }, [art]);

  const skyBox = useRef<THREE.Group>(null), cockpit = useRef<THREE.Group>(null), sway = useRef<THREE.Group>(null);
  const enemies = useRef<THREE.InstancedMesh>(null), bolts = useRef<THREE.InstancedMesh>(null), missiles = useRef<THREE.InstancedMesh>(null), rocks = useRef<THREE.InstancedMesh>(null), blips = useRef<THREE.InstancedMesh>(null);
  const glows = useRef<THREE.Points>(null), sparks = useRef<THREE.Points>(null), dust = useRef<THREE.Points>(null);
  const shieldBar = useRef<THREE.Mesh>(null), hullBar = useRef<THREE.Mesh>(null), heatBar = useRef<THREE.Mesh>(null), throttleBar = useRef<THREE.Mesh>(null);
  const bracket = useRef<THREE.Mesh>(null), flash = useRef<THREE.Mesh>(null), cabin = useRef<THREE.PointLight>(null), radar = useRef<THREE.Group>(null);
  const muzzles = useRef<(THREE.Sprite | null)[]>([]), cannons = useRef<(THREE.Group | null)[]>([]), tiles = useRef<(THREE.Mesh | null)[]>([]), pips = useRef<(THREE.Mesh | null)[]>([]);
  const memo = useRef({ ready: false, baseFov: 60, kick: 0, speed: 45, dashKey: "", flagVersion: -1, recoil: 0 });

  const tools = useMemo(() => ({
    o: new THREE.Object3D(), v: new THREE.Vector3(), q: new THREE.Quaternion(), mine: new THREE.Color("#ff8ad0"), theirs: new THREE.Color("#ff2a18"),
    dustSeed: Float32Array.from({ length: DUST * 3 }, () => Math.random() * DUST_BOX),
    hues: [new THREE.Color("#ff3da5"), new THREE.Color("#ff7a1e"), new THREE.Color("#ffffff")],
    locked: new THREE.Color("#ffffff"), seeking: new THREE.Color(PINK), hot: new THREE.Color("#ff3020"), cool: new THREE.Color(HOLO),
  }), []);

  // Field of view: wide screens get the full cockpit; tall phones keep a usable width.
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height), cam = camera as THREE.PerspectiveCamera;
    const fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(DESIGN_HALF_W / aspect)), 40, 88);
    memo.current.baseFov = fov; cam.fov = fov; cam.updateProjectionMatrix();
    const halfH = Math.tan(THREE.MathUtils.degToRad(fov / 2)), halfW = halfH * aspect;
    cockpit.current?.scale.set(Math.min(1, halfW / DESIGN_HALF_W), THREE.MathUtils.clamp(halfH / DESIGN_HALF_H, 0.7, 1.45), 1);
  }, [camera, size.width, size.height]);

  useEffect(() => {
    for (let i = 0; i < MAX_BOLTS; i++) bolts.current?.setColorAt(i, tools.mine);
    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__dogfight = { rig, sim: (seconds: number, input: Partial<DogfightInput> = {}) => { for (let i = 0; i < seconds * 60; i++) stepDogfight(rig.state, { ...IDLE_INPUT, ...input }, 1 / 60); return rig.state; } };
    }
  }, [rig, tools]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05), m = memo.current, c = rig.controls, { o, v, q } = tools;
    stepDogfight(rig.state, rig.state.phase === "fight" ? readInput(c, rig.state, dt) : IDLE_INPUT, dt);
    const s = rig.state, live = s.phase === "fight", calm = rig.calm;
    for (const event of s.events) { rig.audio?.play(event); rig.onEvent(event, s); }
    s.events.length = 0;
    rig.audio?.engine(Math.min(1, s.speed / 150), s.boosting, live);

    // Camera: always the pilot's eyes.
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.set(s.pos.x, s.pos.y, s.pos.z); cam.quaternion.set(s.quat.x, s.quat.y, s.quat.z, s.quat.w);
    m.kick += ((s.boosting ? 1 : 0) - m.kick) * (1 - Math.exp(-5 * dt));
    const fov = m.baseFov + (calm ? 0 : m.kick * 7);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    skyBox.current?.position.copy(cam.position);

    // Cockpit follows the head with a little lag, so turns, thrust and hits are felt.
    if (cockpit.current && sway.current) {
      cockpit.current.position.copy(cam.position); cockpit.current.quaternion.copy(cam.quaternion);
      const push = THREE.MathUtils.clamp((s.speed - m.speed) * 0.004, -0.03, 0.03); m.speed += (s.speed - m.speed) * (1 - Math.exp(-3 * dt));
      const shake = calm ? 0 : s.jolt * 0.035;
      if (calm) { sway.current.rotation.set(0, 0, 0); sway.current.position.set(0, 0, 0); }
      else {
        sway.current.rotation.set(s.rates.p * 0.03, -s.rates.y * 0.035, -s.rates.y * 0.06 - s.rates.r * 0.045);
        sway.current.position.set((Math.random() - 0.5) * shake, Math.sin(s.t * 1.7) * 0.004 + (Math.random() - 0.5) * shake, push);
      }
    }
    m.recoil = Math.max(s.fired > 0 ? 1 : 0, m.recoil - dt * 9);
    cannons.current.forEach(cannon => { if (cannon) cannon.position.z = calm ? 0 : m.recoil * 0.07; });
    muzzles.current.forEach((sprite, i) => { if (sprite) { sprite.visible = s.fired > 0; sprite.material.rotation = s.t * 40 + i; } });
    if (flash.current) { const mat = flash.current.material as THREE.MeshBasicMaterial; mat.opacity = live || s.phase === "down" ? s.jolt * 0.22 : 0; mat.color.set(s.joltKind ? "#ff2010" : PINK); flash.current.visible = mat.opacity > 0.01; }
    if (cabin.current) cabin.current.intensity = 1.1 + s.jolt * 2.4 + (s.fired > 0 ? 0.9 : 0);

    // Interceptors and their engine glows.
    if (enemies.current && glows.current) {
      const glow = glows.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < MAX_ENEMIES; i++) {
        const enemy = s.enemies[i];
        if (enemy) {
          o.position.set(enemy.pos.x, enemy.pos.y, enemy.pos.z); o.up.set(0, 1, 0);
          o.lookAt(enemy.pos.x + enemy.dir.x, enemy.pos.y + enemy.dir.y, enemy.pos.z + enemy.dir.z); o.rotateZ(-enemy.bank); o.scale.setScalar(1);
          glow.setXYZ(i, enemy.pos.x - enemy.dir.x * 6.5, enemy.pos.y - enemy.dir.y * 6.5, enemy.pos.z - enemy.dir.z * 6.5);
        } else { o.position.set(0, 0, 0); o.scale.setScalar(0); glow.setXYZ(i, 0, -1e6, 0); }
        o.updateMatrix(); enemies.current.setMatrixAt(i, o.matrix);
      }
      enemies.current.instanceMatrix.needsUpdate = true; glow.needsUpdate = true;
    }
    if (bolts.current) {
      for (let i = 0; i < MAX_BOLTS; i++) {
        const bolt = s.bolts[i];
        if (bolt) {
          o.position.set(bolt.pos.x, bolt.pos.y, bolt.pos.z); o.up.set(0, 1, 0); o.lookAt(bolt.pos.x + bolt.vel.x, bolt.pos.y + bolt.vel.y, bolt.pos.z + bolt.vel.z);
          o.scale.set(bolt.mine ? 1 : 1.5, bolt.mine ? 1 : 1.5, 1); bolts.current.setColorAt(i, bolt.mine ? tools.mine : tools.theirs);
        } else { o.position.set(0, 0, 0); o.scale.setScalar(0); }
        o.updateMatrix(); bolts.current.setMatrixAt(i, o.matrix);
      }
      bolts.current.instanceMatrix.needsUpdate = true; if (bolts.current.instanceColor) bolts.current.instanceColor.needsUpdate = true;
    }
    if (missiles.current) {
      for (let i = 0; i < MAX_MISSILES; i++) {
        const missile = s.missilesOut[i];
        if (missile) { o.position.set(missile.pos.x, missile.pos.y, missile.pos.z); o.up.set(0, 1, 0); o.lookAt(missile.pos.x + missile.dir.x, missile.pos.y + missile.dir.y, missile.pos.z + missile.dir.z); o.scale.setScalar(1); }
        else { o.position.set(0, 0, 0); o.scale.setScalar(0); }
        o.updateMatrix(); missiles.current.setMatrixAt(i, o.matrix);
      }
      missiles.current.instanceMatrix.needsUpdate = true;
    }
    if (rocks.current) {
      for (let i = 0; i < DF.rocks; i++) {
        const rock = s.rocks[i];
        if (rock) {
          o.position.set(rock.pos.x, rock.pos.y, rock.pos.z); o.rotation.set(rock.seed * 6 + s.t * rock.spin, rock.seed * 17, rock.seed * 29 + s.t * rock.spin * 0.6);
          o.scale.set(rock.r * (0.6 + rock.seed * 0.3), rock.r * 1.2, rock.r * (0.85 - rock.seed * 0.25));
        } else { o.position.set(0, 0, 0); o.scale.setScalar(0); }
        o.updateMatrix(); rocks.current.setMatrixAt(i, o.matrix);
      }
      rocks.current.instanceMatrix.needsUpdate = true;
    }
    if (sparks.current) {
      const place = sparks.current.geometry.attributes.position as THREE.BufferAttribute, tint = sparks.current.geometry.attributes.color as THREE.BufferAttribute, count = Math.min(MAX_SPARKS, s.sparks.length);
      for (let i = 0; i < count; i++) { const spark = s.sparks[i], fade = spark.life / spark.max, hue = tools.hues[spark.hue]; place.setXYZ(i, spark.pos.x, spark.pos.y, spark.pos.z); tint.setXYZ(i, hue.r * fade, hue.g * fade, hue.b * fade); }
      sparks.current.geometry.setDrawRange(0, count); place.needsUpdate = true; tint.needsUpdate = true;
    }
    if (dust.current) {
      const place = dust.current.geometry.attributes.position as THREE.BufferAttribute, seed = tools.dustSeed, wrap = (value: number) => ((value % DUST_BOX) + DUST_BOX) % DUST_BOX - DUST_BOX / 2;
      for (let i = 0; i < DUST; i++) place.setXYZ(i, s.pos.x + wrap(seed[i * 3] - s.pos.x), s.pos.y + wrap(seed[i * 3 + 1] - s.pos.y), s.pos.z + wrap(seed[i * 3 + 2] - s.pos.z));
      place.needsUpdate = true;
    }

    // Target bracket in space.
    const target = s.enemies.find(enemy => enemy.id === s.lockId);
    if (bracket.current) {
      bracket.current.visible = !!target && live;
      if (target) {
        const gap = v.set(target.pos.x - s.pos.x, target.pos.y - s.pos.y, target.pos.z - s.pos.z).length();
        bracket.current.position.set(target.pos.x, target.pos.y, target.pos.z); bracket.current.quaternion.copy(cam.quaternion);
        if (s.lock < 1) bracket.current.rotateZ(s.t * 3);
        bracket.current.scale.setScalar(Math.max(22, gap * 0.075) * (2 - s.lock));
        (bracket.current.material as THREE.MeshBasicMaterial).color.copy(s.lock >= 1 ? tools.locked : tools.seeking);
      }
    }

    // Dashboard instruments.
    if (shieldBar.current) shieldBar.current.scale.x = Math.max(0.001, s.shield / DF.shield);
    if (hullBar.current) hullBar.current.scale.x = Math.max(0.001, s.hull / DF.hull);
    if (heatBar.current) { heatBar.current.scale.x = Math.max(0.001, s.heat); (heatBar.current.material as THREE.MeshBasicMaterial).color.copy(s.overheated ? tools.hot : tools.cool).lerp(tools.hot, s.overheated ? 0 : s.heat * 0.8); }
    if (throttleBar.current) throttleBar.current.scale.x = Math.max(0.001, Math.min(1, s.speed / (DF.maxSpeed * DF.boost * DF.engineBoost)));
    pips.current.forEach((pip, i) => { if (pip) pip.visible = i < s.missiles; });
    tiles.current.forEach((tile, i) => { if (tile) (tile.material as THREE.MeshBasicMaterial).color.setScalar(i === s.power ? 1 : 0.3); });
    const dashKey = `${s.wave}|${s.kills}|${s.enemies.length}`;
    if (dashKey !== m.dashKey) {
      m.dashKey = dashKey;
      const ctx = art.dashCanvas.getContext("2d")!;
      ctx.drawImage(paintPanel(512, 220, [
        { text: `WAVE ${Math.max(1, s.wave)}/${DF.waves}`, x: 30, y: 52, size: 34 },
        { text: `KILLS ${s.kills}`, x: 30, y: 106, size: 34, color: PINK_SOFT },
        { text: "SPD", x: 30, y: 166, size: 30, color: HOLO },
      ]), 0, 0);
      art.dash.needsUpdate = true;
    }
    if (blips.current && radar.current) {
      radar.current.rotation.y = s.t * 0.4;
      q.copy(cam.quaternion).invert();
      for (let i = 0; i < MAX_ENEMIES; i++) {
        const enemy = s.enemies[i];
        if (enemy) {
          v.set(enemy.pos.x - s.pos.x, enemy.pos.y - s.pos.y, enemy.pos.z - s.pos.z).applyQuaternion(q);
          const reach = Math.min(1, v.length() / DF.radar); v.normalize().multiplyScalar(reach * 0.072);
          o.position.copy(v); o.scale.setScalar(enemy.id === s.lockId ? 1.7 : 1);
        } else { o.position.set(0, 0, 0); o.scale.setScalar(0); }
        o.rotation.set(0, 0, 0); o.updateMatrix(); blips.current.setMatrixAt(i, o.matrix);
      }
      blips.current.instanceMatrix.needsUpdate = true;
    }
    if (m.flagVersion !== rig.flagVersion) {
      m.flagVersion = rig.flagVersion;
      art.planetCanvas.getContext("2d")!.drawImage(paintPlanet(rig.flag), 0, 0); art.planet.needsUpdate = true;
    }
    if (!m.ready) { m.ready = true; onReady(); }
  });

  const cannonAt = (side: number, index: number) => (
    <group key={side} position={[side * DF.muzzle.x * 1.08, DF.muzzle.y - 0.14, 0]}>
      <group ref={node => { cannons.current[index] = node; }}>
        <mesh position={[0, 0, -2.45]} rotation={[Math.PI / 2, 0, 0]} material={art.frame}><cylinderGeometry args={[0.055, 0.075, 2.5, 10]} /></mesh>
        <mesh position={[0, -0.02, -1.45]} material={art.shell}><boxGeometry args={[0.17, 0.13, 0.5]} /></mesh>
        <mesh position={[0, 0, -3.72]} rotation={[Math.PI / 2, 0, 0]} material={art.trim}><cylinderGeometry args={[0.07, 0.07, 0.06, 10]} /></mesh>
        <mesh position={[0, 0, -3.0]} rotation={[Math.PI / 2, 0, 0]} material={art.trim}><cylinderGeometry args={[0.068, 0.068, 0.03, 10]} /></mesh>
        <sprite ref={node => { muzzles.current[index] = node; }} position={[0, 0, -3.8]} scale={[0.7, 0.7, 1]} visible={false}>
          <spriteMaterial map={art.dot} color="#ffb0e0" blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </sprite>
      </group>
    </group>
  );
  const holo = { transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide } as const;

  return <>
    <ambientLight color="#d8b8ff" intensity={0.55} />
    <hemisphereLight args={["#ff9ad5", "#2a0a3a", 0.7]} />
    <directionalLight color="#ffe3f3" intensity={1.45} position={[0.3, 0.5, -1]} />
    <Environment resolution={64} frames={1}>
      <Lightformer intensity={3} color="#ff5cb8" position={[0, 4, -6]} scale={[12, 6, 1]} />
      <Lightformer intensity={1.2} color="#8a5cff" position={[-6, 0, 2]} rotation-y={Math.PI / 2} scale={[10, 6, 1]} />
      <Lightformer intensity={0.8} color="#ffffff" position={[5, 2, 3]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
    </Environment>

    {/* The pink galaxy: wrapped sky, the spiral itself and the visitor's planet. None of it can be reached. */}
    <group ref={skyBox}>
      <mesh renderOrder={-10}><sphereGeometry args={[4200, 40, 20]} /><meshBasicMaterial map={art.sky} side={THREE.BackSide} depthWrite={false} toneMapped={false} fog={false} /></mesh>
      <mesh position={[500, 420, -3600]} rotation={[-0.75, 0.25, 0.5]} renderOrder={-9}><planeGeometry args={[4200, 4200]} /><meshBasicMaterial map={art.galaxy} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} /></mesh>
      <group position={[-2200, 380, -3400]}>
        <mesh rotation={[0.2, 0.6, -0.25]}><sphereGeometry args={[220, 40, 24]} /><meshStandardMaterial map={art.planet} roughness={0.9} metalness={0} emissiveMap={art.planet} emissive="#ffffff" emissiveIntensity={0.45} toneMapped={false} /></mesh>
        <mesh rotation={[1.25, 0.2, 0]}><ringGeometry args={[290, 350, 64]} /><meshBasicMaterial color="#ffb6dd" transparent opacity={0.5} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
        <sprite scale={[1000, 1000, 1]} renderOrder={-8}><spriteMaterial map={art.dot} color="#ff2d95" opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
      </group>
    </group>

    <points ref={dust} frustumCulled={false}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[new Float32Array(DUST * 3), 3]} /></bufferGeometry>
      <pointsMaterial map={art.dot} color="#ffd6ee" size={0.5} sizeAttenuation transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>

    <instancedMesh ref={rocks} args={[undefined, undefined, DF.rocks]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#ff66b8" emissive="#c2157a" emissiveIntensity={0.55} roughness={0.18} metalness={0.35} flatShading envMapIntensity={1.6} />
    </instancedMesh>
    <instancedMesh ref={enemies} args={[art.enemy, undefined, MAX_ENEMIES]} frustumCulled={false}>
      <meshStandardMaterial vertexColors roughness={0.45} metalness={0.5} flatShading />
    </instancedMesh>
    <points ref={glows} frustumCulled={false}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[new Float32Array(MAX_ENEMIES * 3), 3]} /></bufferGeometry>
      <pointsMaterial map={art.dot} color="#ff4a26" size={16} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
    <instancedMesh ref={bolts} args={[undefined, undefined, MAX_BOLTS]} frustumCulled={false}>
      <boxGeometry args={[0.6, 0.6, 11]} />
      <meshBasicMaterial blending={THREE.AdditiveBlending} transparent depthWrite={false} toneMapped={false} />
    </instancedMesh>
    <instancedMesh ref={missiles} args={[art.missile, undefined, MAX_MISSILES]} frustumCulled={false}>
      <meshBasicMaterial color="#ffffff" toneMapped={false} />
    </instancedMesh>
    <points ref={sparks} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[new Float32Array(MAX_SPARKS * 3), 3]} />
        <bufferAttribute attach="attributes-color" args={[new Float32Array(MAX_SPARKS * 3), 3]} />
      </bufferGeometry>
      <pointsMaterial map={art.dot} vertexColors size={4.2} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
    <mesh ref={bracket} visible={false} renderOrder={5}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={art.lock} transparent depthTest={false} depthWrite={false} toneMapped={false} /></mesh>

    {/* DTT-04 cockpit. It rides with the camera, so the view can never leave the pilot's seat. */}
    <group ref={cockpit}>
      <mesh position={[0, 0, -2]} scale={0.13} renderOrder={6}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={art.cross} color={PINK_SOFT} {...holo} depthTest={false} /></mesh>
      <mesh ref={flash} position={[0, 0, -0.4]} visible={false} renderOrder={7}><planeGeometry args={[4, 4]} /><meshBasicMaterial color={PINK} transparent opacity={0} blending={THREE.AdditiveBlending} depthTest={false} depthWrite={false} toneMapped={false} /></mesh>
      <group ref={sway}>
        <pointLight ref={cabin} color="#ff8ecb" intensity={1.1} distance={4} decay={1.5} position={[0, 0.05, -0.35]} />
        <pointLight color="#dce8ff" intensity={2.2} distance={3} decay={1.2} position={[0, 0.12, 0.15]} />
        {/* Armoured nose and recessed twin cannons outside the glass */}
        <mesh position={[0, -0.88, -2.8]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.8, 0.8, 0.08]} material={art.frame}><coneGeometry args={[0.72, 3.4, 4, 1, false, Math.PI / 4]} /></mesh>
        <mesh position={[0, -0.82, -2.75]} material={art.edge}><boxGeometry args={[0.012, 0.006, 2.2]} /></mesh>
        {[-1, 1].map((side, index) => cannonAt(side, index))}

        {/* Low layered dashboard: a broad armoured sill, raised centre and angled side consoles. */}
        <mesh position={[0, -0.79, -1.05]} material={art.shell}><boxGeometry args={[2.9, 0.58, 0.65]} /></mesh>
        <mesh position={[0, -0.365, -0.79]} material={art.frame}><boxGeometry args={[1.32, 0.35, 0.12]} /></mesh>
        <mesh position={[0, -0.172, -0.8]} material={art.shell}><boxGeometry args={[1.38, 0.025, 0.16]} /></mesh>
        <mesh position={[0, -0.182, -0.705]} material={art.trim}><boxGeometry args={[1.15, 0.006, 0.008]} /></mesh>
        {[-1, 1].map(side => <group key={side} position={[side * 0.72, -0.57, -0.7]} rotation={[-0.3, side * -0.12, side * -0.08]}>
          <mesh material={art.frame}><boxGeometry args={[0.62, 0.14, 0.58]} /></mesh>
          <mesh position={[0, 0.075, -0.15]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.36, 0.15]} /><meshBasicMaterial map={side < 0 ? art.flight : art.system} toneMapped={false} /></mesh>
          <ConsoleKeys side={side} />
          <mesh position={[side * 0.25, 0.085, 0.12]} material={art.edge}><boxGeometry args={[0.035, 0.035, 0.28]} /></mesh>
        </group>)}

        {/* Slim faceted canopy, with a second steel catch along each load-bearing strut. */}
        {[-1, 1].map(side => <group key={side}>
          <Strut a={[side * 1.08, -0.28, -0.9]} b={[side * 0.52, 0.41, -0.8]} w={0.038} d={0.055} material={art.frame} />
          <Strut a={[side * 1.055, -0.27, -0.875]} b={[side * 0.51, 0.405, -0.78]} w={0.009} d={0.058} material={art.edge} />
          <Strut a={[side * 1.08, -0.28, -0.9]} b={[side * 2.1, 0.75, -0.6]} w={0.045} d={0.065} material={art.frame} />
          <Strut a={[side * 0.52, 0.41, -0.8]} b={[side * 1.7, 0.63, -0.65]} w={0.035} d={0.05} material={art.frame} />
        </group>)}
        <Strut a={[-0.56, 0.41, -0.8]} b={[0.56, 0.41, -0.8]} w={0.035} d={0.055} material={art.frame} />
        <mesh position={[0, 0.435, -0.72]} material={art.shell}><boxGeometry args={[0.38, 0.085, 0.22]} /></mesh>
        <mesh position={[0, 0.385, -0.65]} material={art.frame}><boxGeometry args={[0.28, 0.025, 0.12]} /></mesh>
        {[-1, 0, 1].map(i => <mesh key={i} position={[i * 0.085, 0.367, -0.585]}><boxGeometry args={[0.035, 0.012, 0.018]} /><meshBasicMaterial color={i ? "#ffb347" : PINK} toneMapped={false} /></mesh>)}

        {/* Floating cyan glass, kept above the sight line like the reference cockpit. */}
        <group position={[-0.49, 0.18, -0.95]} rotation={[0, 0.28, 0.04]}>
          <mesh><planeGeometry args={[0.35, 0.175]} /><meshBasicMaterial map={art.left} {...holo} /></mesh>
          <group position={[-0.04, 0.028, 0.002]} scale={[0.18, 0.024, 1]}><mesh ref={shieldBar} geometry={art.bar}><meshBasicMaterial color={HOLO} {...holo} /></mesh></group>
          <group position={[-0.04, -0.032, 0.002]} scale={[0.18, 0.024, 1]}><mesh ref={hullBar} geometry={art.bar}><meshBasicMaterial color={PINK} {...holo} /></mesh></group>
          <mesh position={[0.105, 0, 0.003]}><torusGeometry args={[0.047, 0.002, 5, 32]} /><meshBasicMaterial color={HOLO} {...holo} /></mesh>
        </group>
        <group position={[0.49, 0.18, -0.95]} rotation={[0, -0.28, -0.04]}>
          <mesh><planeGeometry args={[0.35, 0.175]} /><meshBasicMaterial map={art.right} {...holo} /></mesh>
          <group position={[-0.04, 0.028, 0.002]} scale={[0.18, 0.024, 1]}><mesh ref={heatBar} geometry={art.bar}><meshBasicMaterial color={HOLO} {...holo} /></mesh></group>
          {[0, 1, 2, 3].map(i => <mesh key={i} ref={node => { pips.current[i] = node; }} position={[-0.085 + i * 0.045, -0.032, 0.002]}><planeGeometry args={[0.026, 0.034]} /><meshBasicMaterial color={PINK} {...holo} /></mesh>)}
          <mesh position={[0.105, 0, 0.003]}><torusGeometry args={[0.047, 0.002, 5, 32]} /><meshBasicMaterial color={HOLO} {...holo} /></mesh>
        </group>

        {/* Recessed dashboard screens and the 1-2-3 power selector. */}
        <mesh position={[0, -0.325, -0.724]}><planeGeometry args={[0.36, 0.155]} /><meshBasicMaterial map={art.centre} toneMapped={false} /></mesh>
        <group position={[-0.405, -0.325, -0.723]} rotation={[0, 0.12, 0]}>
          {[0, 1, 2].map(i => <mesh key={i} ref={node => { tiles.current[i] = node; }} position={[(i - 1) * 0.089, 0, 0]}><planeGeometry args={[0.082, 0.135]} /><meshBasicMaterial map={art.power[i]} toneMapped={false} /></mesh>)}
        </group>
        <group position={[0.405, -0.325, -0.723]} rotation={[0, -0.12, 0]}>
          <mesh><planeGeometry args={[0.26, 0.135]} /><meshBasicMaterial map={art.dash} toneMapped={false} /></mesh>
          <group position={[-0.055, -0.034, 0.002]} scale={[0.17, 0.022, 1]}><mesh ref={throttleBar} geometry={art.bar}><meshBasicMaterial color={HOLO} toneMapped={false} /></mesh></group>
        </group>
        {[-1, 1].flatMap(side => [0, 1, 2, 3].map(i => <mesh key={`${side}${i}`} position={[side * (0.61 + i * 0.052), -0.35, -0.71]}><boxGeometry args={[0.032, 0.025, 0.012]} /><meshBasicMaterial color={[PINK, HOLO, "#ffd24a", "#7dffb0"][i]} toneMapped={false} /></mesh>))}

        {/* The radar is inside the centre screen rather than floating in the pilot's view. */}
        <group position={[0, -0.34, -0.705]} scale={0.38}>
          <mesh><sphereGeometry args={[0.075, 20, 14]} /><meshBasicMaterial color={HOLO} transparent opacity={0.08} depthWrite={false} toneMapped={false} /></mesh>
          <group ref={radar}>
            {[[0, 0, 0], [Math.PI / 2, 0, 0], [0, Math.PI / 2, 0]].map((turn, i) => <mesh key={i} rotation={turn as Vec}><torusGeometry args={[0.075, 0.0012, 4, 40]} /><meshBasicMaterial color={HOLO} toneMapped={false} /></mesh>)}
          </group>
          <mesh><sphereGeometry args={[0.005, 8, 6]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>
          <instancedMesh ref={blips} args={[undefined, undefined, MAX_ENEMIES]} frustumCulled={false}><sphereGeometry args={[0.006, 8, 6]} /><meshBasicMaterial color="#ff3020" toneMapped={false} depthTest={false} /></instancedMesh>
        </group>

        {/* Two hands, sticks and a mechanical throttle complete the seated pilot view. */}
        {[-1, 1].map(side => <PilotStick key={side} side={side} metal={art.frame} rubber={art.rubber} glove={art.glove} />)}
        <group position={[0, -0.66, -0.65]} rotation={[-0.18, 0, 0]}>
          <mesh material={art.frame}><boxGeometry args={[0.26, 0.055, 0.32]} /></mesh>
          {[-1, 1].map(side => <group key={side} position={[side * 0.055, 0.09, 0]} rotation={[-0.25, 0, 0]}>
            <mesh material={art.edge}><boxGeometry args={[0.025, 0.18, 0.025]} /></mesh>
            <mesh position={[0, 0.1, 0]} material={art.rubber}><boxGeometry args={[0.055, 0.055, 0.075]} /></mesh>
          </group>)}
        </group>
      </group>
    </group>
  </>;
}

/** The 3D view. The camera is the pilot's eyes for the whole visit; there is no outside view. */
export default function DogfightScene({ rig, onReady }: { rig: Rig; onReady: () => void }) {
  const dpr = useMemo(() => Math.min(window.devicePixelRatio || 1, 1.5), []);
  return <Canvas dpr={dpr} gl={{ antialias: true, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.05, far: 9000 }} style={{ position: "absolute", inset: 0 }}>
    <World rig={rig} onReady={onReady} />
  </Canvas>;
}
