import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Rig } from "@/lib/dogfightControls";
import { rumble } from "@/lib/dogfightHaptics";
import { fxShake } from "@/components/dogfight/CombatFx";
import { BURST_BUZZ, CYCLE_SECONDS, FINALE_AT, liveShow, partyNight, shellsPerSecond, showRound } from "@/lib/newYearShow";

const R = 300, SHELLS = 40, JETS = 28, JET_SIZE = 9;
/** Real firework colours: gold, deep gold, red, DTT pink and white-hot sparks: [red, green, blue]. */
const TONES = [[1, 0.72, 0.28], [1, 0.56, 0.16], [1, 0.14, 0.16], [1, 0.18, 0.58], [1, 0.97, 0.9]] as const;
const VERTEX = `attribute vec4 tone; attribute float size; uniform float px; uniform float near; varying vec4 vTone;
void main() { vTone = tone; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(160.0, size * near * px / max(1.0, -mv.z)); }`;
const FRAGMENT = `uniform sampler2D map; varying vec4 vTone;
void main() { float a = texture2D(map, gl_PointCoord).a * vTone.a; if (a < 0.004) discard; gl_FragColor = vec4(vTone.rgb * a, a); }`;
type Shell = { on: boolean; x: number; y: number; z: number; dx: number; dy: number; dz: number; from: number; to: number; age: number; rise: number; tone: number; power: number; comet: boolean };

/**
 * New Year over the DTT globe, drawn inside the globe's own group so it shares the globe's place and far-away scaling. For the minute a
 * country reaches midnight (lib/newYearShow liveShow) shells climb out of the globe and burst into huge pink domes, the pilot's view shakes
 * and the phone rumbles. All New Year's night a flight of jets circles the globe; during a show they stop, turn to it and shake with each blast.
 */
export default function NewYearSky({ rig, dot, jet, skin }: { rig: Rig; dot: THREE.Texture; jet: THREE.BufferGeometry; skin?: THREE.Texture }) {
  const size = useThree(state => state.size);
  const sparks = useMemo(() => (typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches ? 2800 : 5200), []);
  const art = useMemo(() => {
    const at = new Float32Array(sparks * 3), tone = new Float32Array(sparks * 4), big = new Float32Array(sparks), geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(at, 3)); geometry.setAttribute("tone", new THREE.BufferAttribute(tone, 4)); geometry.setAttribute("size", new THREE.BufferAttribute(big, 1));
    const material = new THREE.ShaderMaterial({ uniforms: { map: { value: dot }, px: { value: 600 }, near: { value: 1 } }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false });
    return { geometry, material, at, tone, big, vel: new Float32Array(sparks * 3), life: new Float32Array(sparks), max: new Float32Array(sparks), a0: new Float32Array(sparks), next: 0,
      shells: Array.from({ length: SHELLS }, (): Shell => ({ on: false, x: 0, y: 0, z: 0, dx: 0, dy: 1, dz: 0, from: R, to: R * 2, age: 0, rise: 1, tone: 0, power: 1, comet: false })) };
  }, [dot, sparks]);
  useEffect(() => () => { art.geometry.dispose(); art.material.dispose(); }, [art]);
  const group = useRef<THREE.Group>(null), flock = useRef<THREE.InstancedMesh>(null), flash = useRef<THREE.Sprite>(null);
  const memo = useRef({ owed: 0, round: -1, finale: -1, live: false, lastBoom: 0, lastBuzz: 0, shake: 0, turn: 0, stop: 0, flash: 0 });
  const tools = useMemo(() => ({ o: new THREE.Object3D(), v: new THREE.Vector3() }), []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05), m = memo.current, now = Date.now(), calm = rig.calm;
    const show = liveShow(now), second = show ? (now - show.start) / 1000 : -1, party = show !== null || partyNight(now);
    const k = group.current?.parent?.scale.x ?? 1;
    art.material.uniforms.px.value = size.height * 0.9; art.material.uniforms.near.value = k;
    const { at, tone, big, vel, life, max, a0 } = art;
    const spark = (x: number, y: number, z: number, vx: number, vy: number, vz: number, t: number, alpha: number, width: number, lasts: number) => {
      const i = art.next; art.next = (i + 1) % sparks;
      at[i * 3] = x; at[i * 3 + 1] = y; at[i * 3 + 2] = z; vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
      const c = TONES[t]; tone[i * 4] = c[0]; tone[i * 4 + 1] = c[1]; tone[i * 4 + 2] = c[2]; tone[i * 4 + 3] = alpha; a0[i] = alpha; big[i] = width; life[i] = lasts; max[i] = lasts;
    };
    const launch = (dx: number, dy: number, dz: number, to: number, power: number, comet = false) => {
      const shell = art.shells.find(each => !each.on); if (!shell) return;
      const length = Math.hypot(dx, dy, dz) || 1;
      Object.assign(shell, { on: true, dx: dx / length, dy: dy / length, dz: dz / length, from: R * 1.02, to, age: 0, rise: comet ? 0.9 : 1.1 + Math.random() * 0.5, tone: comet ? 4 : power > 1.4 ? Math.floor(Math.random() * 2) : Math.floor(Math.random() * 4), power, comet });
    };
    const blast = (shell: Shell) => {
      const count = Math.round((shell.comet ? 40 : 150) * shell.power * (sparks < 3000 ? 0.6 : 1)), speed = (shell.comet ? 90 : 230) * shell.power;
      for (let n = 0; n < count; n++) {
        // Evenly over a ball, so the burst is a round dome from every side.
        const u = 1 - 2 * (n + 0.5) / count, ring = Math.sqrt(1 - u * u), turn = n * 2.399963, pace = speed * (0.82 + Math.random() * 0.18);
        spark(shell.x, shell.y, shell.z, Math.cos(turn) * ring * pace, u * pace, Math.sin(turn) * ring * pace, Math.random() < 0.16 ? 4 : shell.tone, 1, shell.comet ? 26 : 44 * Math.sqrt(shell.power), (shell.comet ? 1.3 : 2.6) * (0.75 + Math.random() * 0.5));
      }
      const large = shell.power > 1.4;
      if (!calm) { m.shake = Math.max(m.shake, large ? 1 : 0.45); fxShake.v = Math.max(fxShake.v, large ? 0.8 : 0.22); m.flash = Math.max(m.flash, large ? 1 : 0.4); }
      if (now - m.lastBoom > (large ? 250 : 480)) { m.lastBoom = now; rig.audio?.play("boom"); }
      if (now - m.lastBuzz > 450) { m.lastBuzz = now; rumble(large ? BURST_BUZZ.big : BURST_BUZZ.shell, calm); }
    };

    if (show && !calm) {
      const { round, at: into } = showRound(second);
      // Each round opens like the video: three giant domes stacked over the top of the globe, then white comets.
      if (round !== m.round && into < 2) { m.round = round; [2.2, 2.9, 3.6].forEach((height, n) => launch((n - 1) * 0.12, 1, 0.1 * n, R * height, 1.7 + round * 0.25)); for (let n = 0; n < 7; n++) launch((n - 3) * 0.16, 1, 0.3, R * (1.6 + (n % 3) * 0.3), 1, true); }
      if (m.finale !== round && into >= FINALE_AT) { m.finale = round; rumble(BURST_BUZZ.finale, calm); m.flash = 1; }
      m.owed += shellsPerSecond(second) * dt;
      while (m.owed >= 1) {
        m.owed -= 1;
        // Out of the upper half of the globe, in every direction.
        const turn = Math.random() * Math.PI * 2, lift = 0.15 + Math.random() * 0.85, flat = Math.sqrt(1 - lift * lift);
        launch(Math.cos(turn) * flat, lift, Math.sin(turn) * flat, R * (1.7 + Math.random() * 1.7), into >= FINALE_AT && Math.random() < 0.4 ? 1.6 : 1);
      }
    } else if (!show) { m.round = -1; m.finale = -1; m.owed = 0; }
    if (show && second >= 0 && second < CYCLE_SECONDS * 3) m.live = true;

    // Shells climb with a bright tail, then burst.
    for (const shell of art.shells) {
      if (!shell.on) continue;
      shell.age += dt;
      const part = Math.min(1, shell.age / shell.rise), far = shell.from + (shell.to - shell.from) * (1 - (1 - part) ** 2.2);
      shell.x = shell.dx * far; shell.y = shell.dy * far; shell.z = shell.dz * far;
      spark(shell.x, shell.y, shell.z, 0, 0, 0, 4, 0.9, shell.comet ? 22 : 14, shell.comet ? 0.7 : 0.35);
      if (part >= 1) { shell.on = false; blast(shell); }
    }
    // Sparks slow, droop back toward the globe like a willow and fade.
    if (m.live) {
      const slow = Math.exp(-1.25 * dt); let alive = false;
      for (let i = 0; i < sparks; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) { tone[i * 4 + 3] = 0; continue; }
        alive = true;
        const x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2], far = Math.hypot(x, y, z) || 1, pull = 34 * dt / far;
        vel[i * 3] = vel[i * 3] * slow - x * pull; vel[i * 3 + 1] = vel[i * 3 + 1] * slow - y * pull; vel[i * 3 + 2] = vel[i * 3 + 2] * slow - z * pull;
        at[i * 3] = x + vel[i * 3] * dt; at[i * 3 + 1] = y + vel[i * 3 + 1] * dt; at[i * 3 + 2] = z + vel[i * 3 + 2] * dt;
        const left = life[i] / max[i]; tone[i * 4 + 3] = a0[i] * Math.min(1, left * 1.6) * (0.7 + 0.3 * Math.sin(life[i] * 31 + i));
      }
      art.geometry.attributes.position.needsUpdate = true; art.geometry.attributes.tone.needsUpdate = true; art.geometry.attributes.size.needsUpdate = true;
      if (!alive && !show) m.live = false;
    }
    m.shake = Math.max(0, m.shake - dt * 2.4); m.flash = Math.max(0, m.flash - dt * 1.8);
    if (flash.current) flash.current.material.opacity = m.flash * 0.5;

    // The watching jets: circling on New Year's night, coming to a stop and turning to the globe while the fireworks go.
    const jets = flock.current;
    if (jets) {
      jets.visible = party;
      if (party) {
        m.stop += ((show ? 1 : 0) - m.stop) * Math.min(1, dt * 0.8);
        if (!calm) m.turn += dt * 0.11 * (1 - m.stop);
        const { o, v } = tools;
        for (let n = 0; n < JETS; n++) {
          const ring = n % 3, a = m.turn * (1 - ring * 0.18) + (n / JETS) * Math.PI * 2, wide = R * (2.1 + ring * 0.55), tilt = (ring - 1) * 0.42;
          const place = (angle: number, out: THREE.Vector3) => out.set(Math.cos(angle) * wide, Math.sin(angle) * wide * Math.sin(tilt) + R * 0.25 * ring, Math.sin(angle) * wide * Math.cos(tilt));
          place(a, o.position); place(a + 0.03, v);
          // Flying: nose along the circle. Stopped: nose to the globe.
          v.lerp(tools.v.clone().set(0, R * 0.9, 0), m.stop);
          o.up.set(0, 1, 0); o.lookAt(v);
          if (m.shake > 0) { o.position.x += (Math.random() - 0.5) * m.shake * 9; o.position.y += (Math.random() - 0.5) * m.shake * 9; o.rotateZ((Math.random() - 0.5) * m.shake * 0.12); }
          o.scale.setScalar(JET_SIZE); o.updateMatrix(); jets.setMatrixAt(n, o.matrix);
        }
        jets.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return <group ref={group}>
    <points geometry={art.geometry} material={art.material} frustumCulled={false} renderOrder={5} />
    <sprite ref={flash} scale={[R * 7, R * 7, 1]} renderOrder={4}><spriteMaterial map={dot} color="#ffd9ee" opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
    <instancedMesh ref={flock} args={[jet, undefined, JETS]} frustumCulled={false} visible={false}>
      <meshStandardMaterial vertexColors map={skin} roughness={0.42} metalness={0.45} envMapIntensity={1.6} emissive="#aeb4c4" emissiveIntensity={0.12} side={THREE.DoubleSide} />
    </instancedMesh>
  </group>;
}
