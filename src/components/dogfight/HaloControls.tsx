import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import open from "@/assets/cockpit/pilot-glove-open.webp.asset.json";
import grip from "@/assets/cockpit/pilot-glove-grip.webp.asset.json";
import press from "@/assets/cockpit/pilot-glove-press.webp.asset.json";
import { COCKPIT_DISTANCE, haloPose, type CockpitLayout } from "@/lib/cockpitLayout";
import { DF } from "@/lib/dogfight";
import type { Rig } from "@/lib/dogfightControls";

/** Two lightweight photographic gloves inside holographic flight collars; all motion reads the existing flight state. */
export default function HaloControls({ layout, rig, glow }: { layout: CockpitLayout; rig: Rig; glow: string }) {
  const maps = useTexture([open.url, grip.url, press.url]);
  const hands = useRef<(THREE.Group | null)[]>([]), rings = useRef<(THREE.Group | null)[]>([]), buttons = useRef<(THREE.Mesh | null)[]>([]);
  const w = layout.imageW, h = layout.imageH, y = -h * 0.285, x = w * 0.285;
  const size = w * (layout.portrait ? 0.29 : 0.19);
  const z = -COCKPIT_DISTANCE + 0.014;
  const labels = useMemo(() => ["STOP", "LOCK / FIRE"].map(text => {
    const c = document.createElement("canvas"); c.width = 256; c.height = 80;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#08131f"; ctx.fillRect(0, 0, 256, 80);
    ctx.strokeStyle = "#a0eaff"; ctx.lineWidth = 4; ctx.strokeRect(3, 3, 250, 74);
    ctx.fillStyle = "#e4faff"; ctx.font = "bold 27px sans-serif"; ctx.textAlign = "center"; ctx.fillText(text, 128, 49);
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace; return texture;
  }), []);
  // Canvas textures are owned here; release them when this seat is replaced.
  useEffect(() => () => labels.forEach(label => label.dispose()), [labels]);
  useEffect(() => maps.forEach(map => { map.colorSpace = THREE.SRGBColorSpace; map.needsUpdate = true; }), [maps]);
  useFrame((_, delta) => {
    const s = rig.state, c = rig.controls, live = s.phase === "fight" && !s.docked;
    const act = haloPose({ throttle: s.throttle, boosting: s.boosting, braking: live && (c.brakeLock || c.brakeBtn || c.keys.has("KeyB")),
      pitch: rig.calm ? 0 : s.rates.p / DF.pitch, yaw: rig.calm ? 0 : s.rates.y / DF.yaw,
      spin: rig.calm || s.spin <= 0 ? 0 : s.spinDir * Math.sin(Math.PI * (1 - s.spin / DF.spinTime)),
      flip: rig.calm || s.flip <= 0 ? 0 : Math.sin(Math.PI * (1 - s.flip / DF.flipTime)),
      firing: live && (s.fired > 0 || s.altFired > 0), armed: live && s.armed,
      launch: live ? s.missileIn / DF.missileGap : 0, t: s.t });
    const k = rig.calm ? 1 : 1 - Math.exp(-14 * Math.min(delta, 0.05));
    [act.left, act.right].forEach((pose, i) => {
      const hand = hands.current[i], ring = rings.current[i];
      if (hand) {
        hand.position.x += ((i ? x : -x) + pose.x * w - hand.position.x) * k;
        hand.position.y += (y + pose.y * h - hand.position.y) * k;
        hand.rotation.z += (pose.turn - hand.rotation.z) * k;
        const material = (hand.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
        material.map = maps[pose.pose];
        hand.userData.gesture = pose.pose === 2 ? "press" : pose.pose === 1 ? "clench" : "steer";
      }
      if (ring) {
        ring.position.x += ((i ? x : -x) + (pose.pose === 2 ? 0 : pose.x * w * 0.6) - ring.position.x) * k;
        ring.position.y += (y + size * 0.12 + (pose.pose === 2 ? 0 : pose.y * h * 0.6) - ring.position.y) * k;
        ring.rotation.z = rig.calm ? 0 : s.t * (i ? -0.16 : 0.16);
      }
      const button = buttons.current[i];
      if (button) { const mat = button.material as THREE.MeshBasicMaterial; mat.color.set((i ? act.weapon : act.stop) ? glow : "#698aa0"); }
    });
  });
  return <group name="halo-flight-controls">
    {[-1, 1].map((side, i) => <group key={side}>
      <group ref={node => { rings.current[i] = node; }} position={[side * x, y + size * 0.12, z + 0.003]} renderOrder={6}>
        {[1, 1.12].map((r, j) => <mesh key={r} scale={[1, 0.66, 1]}>
          <torusGeometry args={[size * 0.37 * r, size * (j ? 0.005 : 0.013), 6, 48]} />
          <meshBasicMaterial color={j ? "#c6edff" : glow} transparent opacity={j ? 0.45 : 0.85} depthTest={false} depthWrite={false} toneMapped={false} />
        </mesh>)}
        <mesh rotation={[0, 0, i ? 0.4 : -0.4]} scale={[1, 0.66, 1]}><torusGeometry args={[size * 0.43, size * 0.009, 5, 32, Math.PI * 0.6]} /><meshBasicMaterial color={glow} depthTest={false} depthWrite={false} toneMapped={false} /></mesh>
      </group>
      <group ref={node => { hands.current[i] = node; }} name={i ? "pilot-right-hand" : "pilot-left-hand"} position={[side * x, y, z + 0.006]} renderOrder={7}>
        <mesh scale={[i ? -1 : 1, 1, 1]}><planeGeometry args={[size, size]} /><meshBasicMaterial map={maps[0]} transparent depthTest={false} depthWrite={false} toneMapped={false} /></mesh>
      </group>
      <mesh ref={node => { buttons.current[i] = node; }} name={i ? "torpedo-dashboard-button" : "stop-dashboard-button"} position={[side * x + (i ? -0.115 : 0.135) * w, y + 0.075 * h + size * 0.34, z + 0.004]} rotation={[-0.15, 0, side * 0.05]} renderOrder={6}>
        <planeGeometry args={[size * 0.62, size * 0.19]} /><meshBasicMaterial map={labels[i]} depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>)}
  </group>;
}