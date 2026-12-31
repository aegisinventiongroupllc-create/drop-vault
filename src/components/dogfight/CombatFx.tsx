import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { DF, type Dogfight } from "@/lib/dogfight";
import type { Rig } from "@/lib/dogfightControls";

/** How hard a nearby blast is shaking the view right now; the scene adds it to the camera and lets it die away. View only. */
export const fxShake = { v: 0 };

const BLASTS = 6, CHUNKS = 16, SMOKE = 320, FIRE = 1100, BLAST_LIFE = 2.8;
/** Where the engines sit on the pilot's own craft, in the craft's own directions. */
const ENGINES = [[-2.3, -1, 9.5], [2.3, -1, 9.5]] as const;

const VERTEX = `attribute vec4 tone; attribute float size; uniform float px; varying vec4 vTone;
void main() { vTone = tone; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(420.0, size * px / max(1.0, -mv.z)); }`;
const FRAGMENT = `uniform sampler2D map; varying vec4 vTone;
void main() { float a = texture2D(map, gl_PointCoord).a * vTone.a; if (a < 0.004) discard; gl_FragColor = vec4(vTone.rgb, a); }`;

/** A pool of soft round puffs that each carry their own colour, size and fade: smoke, fire and engine trails. */
type Cloud = { n: number; next: number; geometry: THREE.BufferGeometry; at: Float32Array; tone: Float32Array; size: Float32Array; vel: Float32Array; life: Float32Array; max: Float32Array; a0: Float32Array; s0: Float32Array; grow: Float32Array };
function cloud(n: number): Cloud {
  const at = new Float32Array(n * 3).fill(-1e6), tone = new Float32Array(n * 4), size = new Float32Array(n), geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(at, 3)); geometry.setAttribute("tone", new THREE.BufferAttribute(tone, 4)); geometry.setAttribute("size", new THREE.BufferAttribute(size, 1));
  return { n, next: 0, geometry, at, tone, size, vel: new Float32Array(n * 3), life: new Float32Array(n), max: new Float32Array(n), a0: new Float32Array(n), s0: new Float32Array(n), grow: new Float32Array(n) };
}
function puff(c: Cloud, x: number, y: number, z: number, vx: number, vy: number, vz: number, r: number, g: number, b: number, alpha: number, size: number, grow: number, life: number) {
  const i = c.next; c.next = (i + 1) % c.n;
  c.at[i * 3] = x; c.at[i * 3 + 1] = y; c.at[i * 3 + 2] = z; c.vel[i * 3] = vx; c.vel[i * 3 + 1] = vy; c.vel[i * 3 + 2] = vz;
  c.tone[i * 4] = r; c.tone[i * 4 + 1] = g; c.tone[i * 4 + 2] = b; c.tone[i * 4 + 3] = alpha;
  c.a0[i] = alpha; c.s0[i] = size; c.size[i] = size; c.grow[i] = grow; c.life[i] = life; c.max[i] = life;
}
function age(c: Cloud, dt: number, drag: number) {
  const slow = Math.exp(-drag * dt);
  for (let i = 0; i < c.n; i++) {
    if (c.life[i] <= 0) continue;
    c.life[i] -= dt;
    if (c.life[i] <= 0) { c.at[i * 3 + 1] = -1e6; c.tone[i * 4 + 3] = 0; continue; }
    const fade = c.life[i] / c.max[i];
    for (let k = 0; k < 3; k++) { c.at[i * 3 + k] += c.vel[i * 3 + k] * dt; c.vel[i * 3 + k] *= slow; }
    c.tone[i * 4 + 3] = c.a0[i] * fade; c.size[i] = Math.max(0.1, c.s0[i] + c.grow[i] * (1 - fade));
  }
  for (const name of ["position", "tone", "size"]) (c.geometry.attributes[name] as THREE.BufferAttribute).needsUpdate = true;
}
/** The shock ring thrown out by a blast. */
function paintRing(): HTMLCanvasElement {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d"); if (!ctx) return canvas;
  const paint = ctx.createRadialGradient(128, 128, 84, 128, 128, 126);
  paint.addColorStop(0, "rgba(255,255,255,0)"); paint.addColorStop(0.72, "rgba(255,255,255,.9)"); paint.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = paint; ctx.fillRect(0, 0, 256, 256);
  return canvas;
}
/** A torn piece of hull: an uneven, bent slab of metal instead of a neat tile. */
function wreckage(): THREE.BufferGeometry {
  const slab = new THREE.DodecahedronGeometry(1, 0), at = slab.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i), z = at.getZ(i); at.setXYZ(i, x * 1.5 + z * 0.35, y * 0.3 + Math.sin(x * 2.4) * 0.16, z * 0.85 - x * 0.2); }
  slab.computeVertexNormals();
  return slab;
}
type Blast = { t: number; x: number; y: number; z: number; big: number; vx: number; vy: number; vz: number };
type Seen = { x: number; y: number; z: number; vx: number; vy: number; vz: number; tx: number; ty: number; tz: number; stamp: number; smokeIn: number; hp: number };

/**
 * What a hit and a kill look like: a white flash, a shock ring, a fireball that cools into drifting smoke, tumbling hull plates,
 * smoke and fire trailing from a damaged jet, dust from a broken asteroid, and engine trails behind every craft.
 * It only watches the fight; nothing here changes a rule or a score. Reduced motion drops the flash and the camera shake.
 */
export default function CombatFx({ rig, dot }: { rig: Rig; dot: THREE.Texture }) {
  const { gl, camera } = useThree();
  const art = useMemo(() => {
    const ring = new THREE.CanvasTexture(paintRing());
    const uniforms = { map: { value: dot }, px: { value: 600 } };
    const make = (blending: THREE.Blending) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending, toneMapped: false });
    return { ring, uniforms, smoke: cloud(SMOKE), fire: cloud(FIRE), smokePaint: make(THREE.NormalBlending), firePaint: make(THREE.AdditiveBlending), plate: wreckage() };
  }, [dot]);
  useEffect(() => () => { art.ring.dispose(); art.smoke.geometry.dispose(); art.fire.geometry.dispose(); art.smokePaint.dispose(); art.firePaint.dispose(); art.plate.dispose(); }, [art]);

  const flashes = useRef<(THREE.Sprite | null)[]>([]), rings = useRef<(THREE.Sprite | null)[]>([]), plates = useRef<THREE.InstancedMesh>(null), lamp = useRef<THREE.PointLight>(null);
  const memo = useRef({ state: null as Dogfight | null, phase: "", tick: 0, slot: 0, engines: [0, 0, 0, 0, 0, 0], enginesSet: false });
  const jets = useRef(new Map<number, Seen>()), rocks = useRef(new Map<number, { x: number; y: number; z: number }>());
  const blasts = useMemo<Blast[]>(() => Array.from({ length: BLASTS }, () => ({ t: BLAST_LIFE, x: 0, y: 0, z: 0, big: 1, vx: 0, vy: 0, vz: 0 })), []);
  const seeds = useMemo(() => Float32Array.from({ length: BLASTS * CHUNKS * 7 }, () => Math.random() * 2 - 1), []);
  const tools = useMemo(() => ({ o: new THREE.Object3D(), v: new THREE.Vector3(), q: new THREE.Quaternion(), tint: new THREE.Color(), pixels: new THREE.Vector2() }), []);
  const streaks = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(BLASTS * CHUNKS * 6), 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(BLASTS * CHUNKS * 6), 3));
    return geometry;
  }, []);
  useEffect(() => () => { streaks.dispose(); fxShake.v = 0; }, [streaks]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05), s = rig.state, m = memo.current, calm = rig.calm, { smoke, fire } = art, { o, v, q, tint } = tools;
    const cam = camera as THREE.PerspectiveCamera;
    art.uniforms.px.value = gl.getDrawingBufferSize(tools.pixels).y * 0.5 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const rand = () => Math.random() * 2 - 1;

    const explode = (x: number, y: number, z: number, vx: number, vy: number, vz: number, big: number) => {
      const blast = blasts[m.slot]; m.slot = (m.slot + 1) % BLASTS;
      Object.assign(blast, { t: 0, x, y, z, big, vx, vy, vz });
      for (let i = 0; i < 7; i++) puff(fire, x + rand() * 2, y + rand() * 2, z + rand() * 2, vx * 0.3 + rand() * 14, vy * 0.3 + rand() * 14, vz * 0.3 + rand() * 14, 1, 0.96, 0.86, 0.95, 14 * big, 34 * big, 0.3 + Math.random() * 0.15);
      for (let i = 0; i < 26; i++) { const push = 22 + Math.random() * 62; puff(fire, x, y, z, vx * 0.35 + rand() * push, vy * 0.35 + rand() * push, vz * 0.35 + rand() * push, 1, 0.42 + Math.random() * 0.3, 0.1, 0.85, 8 * big, 24 * big, 0.5 + Math.random() * 0.7); }
      for (let i = 0; i < 14; i++) { const push = 8 + Math.random() * 22, shade = 0.1 + Math.random() * 0.1; puff(smoke, x + rand() * 5, y + rand() * 5, z + rand() * 5, vx * 0.25 + rand() * push, vy * 0.25 + rand() * push, vz * 0.25 + rand() * push, shade * 1.15, shade, shade * 1.05, 0.5, 14 * big, 46 * big, 2.2 + Math.random() * 1.5); }
      const far = Math.hypot(x - s.pos.x, y - s.pos.y, z - s.pos.z);
      if (!calm) fxShake.v = Math.max(fxShake.v, Math.min(1, Math.max(0, 1.5 - far / 240)) * big);
    };

    // A new flight starts with a clean slate, so jets left behind by the last one do not blow up.
    if (m.state !== s) {
      m.state = s; m.phase = s.phase; jets.current.clear(); rocks.current.clear(); m.enginesSet = false;
      for (const blast of blasts) blast.t = BLAST_LIFE;
      for (const pool of [smoke, fire]) { pool.life.fill(0); pool.tone.fill(0); pool.at.fill(-1e6); }
      fxShake.v = 0;
    }
    m.tick += 1;
    for (const enemy of s.enemies) {
      const tx = enemy.pos.x - enemy.dir.x * 7, ty = enemy.pos.y - enemy.dir.y * 7, tz = enemy.pos.z - enemy.dir.z * 7;
      let jet = jets.current.get(enemy.id);
      if (!jet) { jet = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, tx, ty, tz, stamp: 0, smokeIn: 0, hp: enemy.hp }; jets.current.set(enemy.id, jet); }
      // Contact sparks only on an actual hull loss, never just because a gun fires.
      if (enemy.hp < jet.hp) {
        for (let k = 0; k < (calm ? 3 : 12); k++) {
          const push = 18 + Math.random() * 38;
          puff(fire, enemy.pos.x + rand() * 2, enemy.pos.y + rand() * 2, enemy.pos.z + rand() * 2,
            enemy.dir.x * enemy.speed * 0.25 + rand() * push, enemy.dir.y * enemy.speed * 0.25 + rand() * push, enemy.dir.z * enemy.speed * 0.25 + rand() * push,
            1, 0.72 + Math.random() * 0.25, 0.35, calm ? 0.35 : 0.9, 2.5, -1.8, 0.2 + Math.random() * 0.25);
        }
      }
      jet.hp = enemy.hp;
      jet.x = enemy.pos.x; jet.y = enemy.pos.y; jet.z = enemy.pos.z; jet.vx = enemy.dir.x * enemy.speed; jet.vy = enemy.dir.y * enemy.speed; jet.vz = enemy.dir.z * enemy.speed; jet.stamp = m.tick;
      // Engine trail: two puffs a frame along the path flown, so it reads as one streak at any frame rate.
      for (let k = 0; k < 2; k++) { const part = k / 2; puff(fire, tx + (jet.tx - tx) * part, ty + (jet.ty - ty) * part, tz + (jet.tz - tz) * part, 0, 0, 0, 1, 0.42, 0.16, 0.5, 2.8, -2.2, 0.42); }
      jet.tx = tx; jet.ty = ty; jet.tz = tz;
      // A jet that has taken half its damage trails smoke; one hit from the end, it burns.
      const hurt = enemy.hp <= DF.enemyHp / 2;
      if (hurt && (jet.smokeIn -= dt) <= 0) {
        jet.smokeIn = 0.05;
        puff(smoke, tx, ty, tz, rand() * 3, rand() * 3 + 1.5, rand() * 3, 0.17, 0.15, 0.16, 0.42, 3.2, 10, 1.3);
        if (enemy.hp <= DF.enemyHp * 0.25) puff(fire, enemy.pos.x + rand() * 2, enemy.pos.y + rand(), enemy.pos.z + rand() * 2, rand() * 4, rand() * 4, rand() * 4, 1, 0.5, 0.1, 0.8, 3.4, 4, 0.32);
      }
    }
    for (const [id, jet] of jets.current) { if (jet.stamp !== m.tick) { explode(jet.x, jet.y, jet.z, jet.vx, jet.vy, jet.vz, 1); jets.current.delete(id); } }
    // A broken asteroid is moved somewhere new by the rules; where it stood, it leaves a cloud of dust.
    for (const rock of s.rocks) {
      const was = rocks.current.get(rock.id);
      if (!was) { rocks.current.set(rock.id, { x: rock.pos.x, y: rock.pos.y, z: rock.pos.z }); continue; }
      if (Math.abs(was.x - rock.pos.x) + Math.abs(was.y - rock.pos.y) + Math.abs(was.z - rock.pos.z) > 40) {
        for (let i = 0; i < 10; i++) { const push = 6 + Math.random() * 16, shade = 0.2 + Math.random() * 0.12; puff(smoke, was.x + rand() * 6, was.y + rand() * 6, was.z + rand() * 6, rand() * push, rand() * push, rand() * push, shade * 1.2, shade * 0.95, shade * 1.1, 0.42, 10, 30, 1.6 + Math.random()); }
        was.x = rock.pos.x; was.y = rock.pos.y; was.z = rock.pos.z;
      }
    }
    if (s.phase === "down" && m.phase === "fight") explode(s.pos.x, s.pos.y, s.pos.z, 0, 0, 0, 1.5);
    m.phase = s.phase;

    // The pilot's own engine trails, in the view from behind, in the pilot's colour.
    if (rig.view === "aerial" && s.phase === "fight" && s.perk !== "ghost") {
      q.set(s.quat.x, s.quat.y, s.quat.z, s.quat.w); tint.set(s.ship.plasma);
      ENGINES.forEach((spot, i) => {
        v.set(spot[0], spot[1], spot[2]).applyQuaternion(q); const x = s.pos.x + v.x, y = s.pos.y + v.y, z = s.pos.z + v.z, e = m.engines;
        if (m.enginesSet && s.speed > 4) for (let k = 0; k < 2; k++) { const part = k / 2; puff(fire, x + (e[i * 3] - x) * part, y + (e[i * 3 + 1] - y) * part, z + (e[i * 3 + 2] - z) * part, 0, 0, 0, 0.35 + tint.r * 0.65, 0.35 + tint.g * 0.65, 0.35 + tint.b * 0.65, s.boosting ? 0.85 : 0.5, s.boosting ? 4.6 : 3, s.boosting ? -3.2 : -2.4, s.boosting ? 0.7 : 0.42); }
        e[i * 3] = x; e[i * 3 + 1] = y; e[i * 3 + 2] = z;
      });
      m.enginesSet = true;
    } else m.enginesSet = false;

    age(smoke, dt, 1.1); age(fire, dt, 1.6);

    // Hot fragments stretch into fading streaks; one pooled draw call for every blast.
    const streakAt = streaks.attributes.position as THREE.BufferAttribute, streakTint = streaks.attributes.color as THREE.BufferAttribute;
    // Each blast: the flash, the ring racing outward, and the hull plates tumbling away as they cool.
    let newest: Blast | null = null;
    blasts.forEach((blast, i) => {
      const live = blast.t < BLAST_LIFE; if (live) blast.t += dt;
      const t = blast.t, flash = flashes.current[i], ring = rings.current[i];
      if (live && (!newest || t < newest.t)) newest = blast;
      if (flash) { const part = t / 0.32; flash.visible = !calm && part < 1; if (flash.visible) { flash.position.set(blast.x, blast.y, blast.z); flash.scale.setScalar((36 + 130 * part * (2 - part)) * blast.big); flash.material.opacity = 0.9 * (1 - part); } }
      if (ring) { const part = t / 0.9; ring.visible = !calm && part < 1; if (ring.visible) { ring.position.set(blast.x, blast.y, blast.z); ring.scale.setScalar((30 + 400 * (1 - (1 - part) ** 3)) * blast.big); ring.material.opacity = 0.7 * (1 - part) ** 1.5; } }
      for (let c = 0; c < CHUNKS; c++) {
        const at = (i * CHUNKS + c) * 7, left = 1 - t / BLAST_LIFE;
        if (live && left > 0) {
          const run = (1 - Math.exp(-0.7 * t)) / 0.7, push = 55 + (seeds[at + 3] + 1) * 38;
          o.position.set(blast.x + (blast.vx * 0.5 + seeds[at] * push) * run, blast.y + (blast.vy * 0.5 + seeds[at + 1] * push) * run, blast.z + (blast.vz * 0.5 + seeds[at + 2] * push) * run);
          o.rotation.set(seeds[at + 4] * 6 * t, seeds[at + 5] * 7 * t, seeds[at + 6] * 5 * t); o.scale.setScalar((1.8 + (seeds[at + 3] + 1) * 1.2) * blast.big * Math.min(1, left * 2.5));
        } else { o.position.set(0, -1e6, 0); o.scale.setScalar(0); }
        const index = (i * CHUNKS + c) * 2, ember = !calm && live ? Math.max(0, 1 - t / 1.4) : 0;
        const tail = (55 + (seeds[at + 3] + 1) * 38) * Math.min(t, 0.12) * Math.exp(-0.7 * t);
        streakAt.setXYZ(index, o.position.x, o.position.y, o.position.z);
        streakAt.setXYZ(index + 1, o.position.x - seeds[at] * tail, o.position.y - seeds[at + 1] * tail, o.position.z - seeds[at + 2] * tail);
        streakTint.setXYZ(index, ember, ember * 0.8, ember * 0.45);
        streakTint.setXYZ(index + 1, ember * 0.25, ember * 0.06, 0);
        o.updateMatrix(); plates.current?.setMatrixAt(i * CHUNKS + c, o.matrix);
      }
    });
    streakAt.needsUpdate = true; streakTint.needsUpdate = true;
    if (plates.current) { plates.current.instanceMatrix.needsUpdate = true; (plates.current.material as THREE.MeshStandardMaterial).emissiveIntensity = newest && !calm ? Math.max(0, 0.5 - (newest as Blast).t * 0.6) : 0; }
    if (lamp.current) {
      const lit = newest as Blast | null, glow = lit && lit.t < 0.6 ? (1 - lit.t / 0.6) ** 2 : 0;
      lamp.current.intensity = calm ? 0 : 2600 * glow * (lit?.big ?? 1); if (lit) lamp.current.position.set(lit.x, lit.y, lit.z);
    }
  });

  return <>
    <points geometry={art.smoke.geometry} material={art.smokePaint} frustumCulled={false} renderOrder={2} />
    <points name="combat-impact-fire" geometry={art.fire.geometry} material={art.firePaint} frustumCulled={false} renderOrder={3} />
    <lineSegments name="combat-ember-streaks" geometry={streaks} frustumCulled={false} renderOrder={3}>
      <lineBasicMaterial vertexColors transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </lineSegments>
    <instancedMesh ref={plates} args={[art.plate, undefined, BLASTS * CHUNKS]} frustumCulled={false}>
      <meshStandardMaterial color="#6b707a" roughness={0.38} metalness={0.85} envMapIntensity={1.8} emissive="#ff5a14" emissiveIntensity={0} flatShading />
    </instancedMesh>
    <pointLight ref={lamp} color="#ffb070" intensity={0} distance={700} decay={1.2} />
    {blasts.map((_, i) => <group key={i}>
      <sprite ref={node => { flashes.current[i] = node; }} visible={false} renderOrder={4}><spriteMaterial map={dot} color="#fff4e0" transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} /></sprite>
      <sprite ref={node => { rings.current[i] = node; }} visible={false} renderOrder={4}><spriteMaterial map={art.ring} color="#ffd0a8" transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} /></sprite>
    </group>)}
  </>;
}
