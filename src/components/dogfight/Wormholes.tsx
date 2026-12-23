import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import picture from "@/assets/cockpit/dtt-wormhole.webp.asset.json";
import type { Rig } from "@/lib/dogfightControls";
import { WARP } from "@/lib/dogfight";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { getAutoLang } from "@/lib/siteTranslate";
import { uiTranslation } from "@/lib/uiTranslation";
import { SCREEN as FEED_SCREEN } from "@/lib/spaceFeed";

// The owner wants all of this huge: a wormhole fills the sky up close, and the billboards and screen read from far away.
const SWIRL = WARP.r * 4.4, BOARD = [1180, 553] as const, SCREEN = [2200, 1238] as const, TUNNEL = { r: 70, length: 2200 } as const;
const GATES = WARP.gates + 1;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A huge floating billboard: dark metal, neon frame, three lines. Only DTT's own invitations: no outside brand is shown until one has agreed. */
function paintBoard(canvas: HTMLCanvasElement, top: string, middle: string, bottom: string, flag: CanvasImageSource | null = null): void {
  canvas.width = 1024; canvas.height = 480;
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  const metal = ctx.createLinearGradient(0, 0, 0, 480); metal.addColorStop(0, "#2a1030"); metal.addColorStop(1, "#0a040e");
  ctx.fillStyle = metal; ctx.fillRect(0, 0, 1024, 480);
  ctx.strokeStyle = "#ff2d95"; ctx.lineWidth = 12; ctx.strokeRect(10, 10, 1004, 460);
  ctx.strokeStyle = "#ffd6ee"; ctx.lineWidth = 3; ctx.strokeRect(28, 28, 968, 424);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  if (flag) { try { ctx.drawImage(flag, 452, 54, 120, 90); } catch { /* text only */ } }
  ctx.fillStyle = "#ff2d95"; ctx.font = "700 46px Syncopate, sans-serif"; ctx.fillText(top.slice(0, 30), 512, flag ? 196 : 130, 900);
  ctx.fillStyle = "#ffffff"; ctx.font = "700 64px Syncopate, sans-serif"; ctx.fillText(middle.slice(0, 30), 512, flag ? 290 : 250, 920);
  ctx.fillStyle = "#ffd6ee"; ctx.font = "700 40px Syncopate, sans-serif"; ctx.fillText(bottom.slice(0, 34), 512, flag ? 384 : 364, 900);
}
/** Light-speed streaks: every colour of the wormhole, running the length of the tunnel. */
function paintStreaks(seed: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas"); canvas.width = 512; canvas.height = 1024;
  const ctx = canvas.getContext("2d"); if (!ctx) return canvas;
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, 512, 1024);
  ctx.globalCompositeOperation = "lighter";
  const part = (n: number) => n - Math.floor(n), hues = [322, 300, 275, 200, 45, 340];
  for (let i = 0; i < 90; i++) {
    const x = 512 * part(i * 0.618 + seed), y = 1024 * part(i * 0.377 + seed * 3), long = 180 + 620 * part(i * 0.271), wide = 1.5 + 5 * part(i * 0.53), white = part(i * 0.91) > 0.82;
    for (const shift of [0, -1024]) {
      const line = ctx.createLinearGradient(0, y + shift, 0, y + shift + long);
      const color = white ? "255,255,255" : new THREE.Color().setHSL(hues[i % hues.length] / 360, 1, 0.62).toArray().map(v => Math.round(v * 255)).join(",");
      line.addColorStop(0, `rgba(${color},0)`); line.addColorStop(0.5, `rgba(${color},${0.5 + 0.4 * part(i * 0.13)})`); line.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = line; ctx.fillRect(x, y + shift, wide, long);
    }
  }
  return canvas;
}

/**
 * Explore flight only. Each country's wormhole turns on the outer edge beside two huge billboards and pulses white as the craft closes in;
 * flying in runs the light-speed tunnel; the sector's feed screen and landing pad wait at the far end. Everything here is drawn from the
 * rules' state (gates, gateNear, warp): this component decides nothing.
 */
export default function Wormholes({ rig, dot }: { rig: Rig; dot: THREE.Texture }) {
  // Keep a visible glow while loading. Unlike useTexture, a failed image never throws through the whole Canvas.
  const swirl = useMemo(() => { const texture = new THREE.Texture(dot.image); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; texture.needsUpdate = true; return texture; }, [dot]);
  useEffect(() => {
    let active = true, attempt = 0, timer: ReturnType<typeof setTimeout>;
    let image: HTMLImageElement;
    const load = () => {
      image = new Image(); image.crossOrigin = "anonymous";
      image.onload = () => { if (active) { swirl.image = image; swirl.needsUpdate = true; } };
      image.onerror = () => { if (active && attempt < 2) timer = setTimeout(load, [1200, 4000][attempt++]); };
      image.src = picture.url;
    };
    load();
    return () => { active = false; clearTimeout(timer); image.onload = image.onerror = null; swirl.dispose(); };
  }, [swirl]);
  const art = useMemo(() => {
    const board = () => { const canvas = document.createElement("canvas"); paintBoard(canvas, "", "", ""); const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return { canvas, map }; };
    const streaks = [0.13, 0.57].map(seed => { const map = new THREE.CanvasTexture(paintStreaks(seed)); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(2, 2); return map; });
    // The screen keeps one size for its whole life, so the picture can be swapped without rebuilding it.
    const blank = document.createElement("canvas"); blank.width = FEED_SCREEN.width; blank.height = FEED_SCREEN.height;
    const screen = new THREE.CanvasTexture(blank); screen.colorSpace = THREE.SRGBColorSpace; screen.anisotropy = 8;
    const promo = board(); paintBoard(promo.canvas, "DTT", "SPACE GALAXY", "FLY FREE"); promo.map.needsUpdate = true;
    // The owner's open invitation to brands; no brand is named until one has agreed.
    const advert = board(); paintBoard(advert.canvas, "ADVERTISE HERE", "YOUR BRAND", "ADMIN@DTTMEDIALLC.COM"); advert.map.needsUpdate = true;
    return { advert, boards: Array.from({ length: GATES }, board), promo, streaks, screen, tube: new THREE.CylinderGeometry(TUNNEL.r, TUNNEL.r * 0.35, TUNNEL.length, 40, 1, true).rotateX(Math.PI / 2) };
  }, []);
  useEffect(() => () => { art.boards.forEach(board => board.map.dispose()); art.promo.map.dispose(); art.advert.map.dispose(); art.streaks.forEach(map => map.dispose()); art.screen.dispose(); art.tube.dispose(); }, [art]);

  const root = useRef<THREE.Group>(null), gates = useRef<(THREE.Group | null)[]>([]), place = useRef<THREE.Group>(null), tunnel = useRef<THREE.Group>(null), flash = useRef<THREE.Sprite>(null), lamps = useRef<(THREE.Sprite | null)[]>([]);
  const memo = useRef({ version: -1, screenVersion: -1, flash: 0, drawn: 0, paint: 0 });
  useFrame(({ camera, clock }, delta) => {
    const s = rig.state, m = memo.current, on = s.gates.length > 0, t = rig.calm ? 0 : clock.elapsedTime, dt = Math.min(delta, 0.05);
    if (root.current) root.current.visible = on;
    if (place.current) place.current.visible = on;
    // --- Billboards name the country each wormhole leads to; they are repainted when the sector changes ---
    const look = rig.explore;
    if (on && look && look.version !== m.version) {
      m.version = look.version;
      // Every wormhole is equal: every one opens the full available destination list.
      const words = (text: string) => uiTranslation(text, getAutoLang() || "en").toUpperCase();
      art.boards.forEach(board => {
        paintBoard(board.canvas, words(GALAXY_COPY.title), words(GALAXY_COPY.pickGate), "DTT"); board.map.needsUpdate = true;
      });
    }
    if (on && look?.screen && look.screenVersion !== m.screenVersion) { m.screenVersion = look.screenVersion; art.screen.image = look.screen; art.screen.needsUpdate = true; }
    // --- Each wormhole faces the pilot, turns slowly, and the nearest one pulses white as the craft closes in ---
    if (on) gates.current.forEach((group, i) => {
      const at = s.gates[i]; if (!group) return;
      group.visible = !!at; if (!at) return;
      // Far gates are projected inside the existing camera range, at the same apparent size; entry uses their real position.
      const distance = Math.hypot(at.x - camera.position.x, at.y - camera.position.y, at.z - camera.position.z), scale = Math.min(1, 3600 / Math.max(1, distance));
      group.position.set(camera.position.x + (at.x - camera.position.x) * scale, camera.position.y + (at.y - camera.position.y) * scale, camera.position.z + (at.z - camera.position.z) * scale);
      group.scale.setScalar(scale); group.up.set(0, 1, 0); group.lookAt(camera.position);
      const near = i === s.gateAt ? s.gateNear : 0, beat = rig.calm ? 0.6 : 0.5 + 0.5 * Math.sin(t * 4.2);
      const [outer, inner, pulse, left, right] = group.children as [THREE.Mesh, THREE.Mesh, THREE.Sprite, THREE.Mesh, THREE.Mesh];
      outer.rotation.z = t * 0.22 + i; inner.rotation.z = -t * 0.5 - i * 2;
      (outer.material as THREE.MeshBasicMaterial).color.setScalar(0.85 + 0.5 * near); (inner.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.4 * near;
      pulse.material.opacity = near * (0.3 + 0.5 * beat); pulse.scale.setScalar(SWIRL * (0.5 + 0.55 * near + 0.12 * beat));
      left.position.y = 90 + Math.sin(t * 0.5 + i) * 40; right.position.y = -110 + Math.cos(t * 0.45 + i * 1.7) * 40;
    });
    lamps.current.forEach((lamp, i) => { if (lamp) lamp.material.opacity = rig.calm ? 0.8 : 0.3 + 0.7 * Math.max(0, Math.sin(t * 2.4 - i * 0.8)); });
    // --- Light speed: the colours rush past, swelling and easing, the view opens wide, and one soft white bloom carries the craft out ---
    const k = s.warp ? s.warp.t / WARP.time : -1, show = k >= 0 ? smooth(0, 0.12, k) * (1 - smooth(0.9, 1, k)) : 0;
    if (k >= 0) m.flash = smooth(0.78, 0.98, k); else m.flash = Math.max(0, m.flash - dt / 0.7);
    rig.warpFov = k >= 0 ? 9 * smooth(0, 0.25, k) * (1 - smooth(0.82, 1, k)) : 0;
    if (tunnel.current) {
      // The tunnel is drawn for its first frames in explore flight so its first real use costs no freeze.
      const warm = on && m.drawn < 3; if (on) m.drawn += 1; else m.drawn = 0;
      tunnel.current.visible = show > 0.001 || m.flash > 0.001 || warm;
      tunnel.current.position.copy(camera.position); tunnel.current.quaternion.copy(camera.quaternion);
      const swell = rig.calm ? 0.7 : 0.72 + 0.28 * Math.sin(clock.elapsedTime * 7.5);
      // Space itself goes dark behind the colours, so nothing of the old sector shows through the jump.
      ((tunnel.current.children[3] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = warm ? 0 : Math.min(1, show * 1.4);
      tunnel.current.children.slice(0, 2).forEach((child, i) => {
        const material = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
        material.opacity = warm ? 0.01 : show * swell * (i ? 0.7 : 1);
        if (!rig.calm && material.map) { material.map.offset.y -= dt * (i ? 1.7 : 2.6); material.map.offset.x += dt * (i ? -0.05 : 0.04); }
      });
      if (flash.current) flash.current.material.opacity = (rig.calm ? 0.5 : 0.95) * m.flash;
    }
  });

  return <>
    <group ref={root} visible={false}>
      {Array.from({ length: GATES }, (_, i) => <group key={i} ref={node => { gates.current[i] = node; }}>
        <mesh renderOrder={1}><planeGeometry args={[SWIRL, SWIRL]} /><meshBasicMaterial map={swirl} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
        <mesh renderOrder={2} position={[0, 0, 4]} scale={0.62}><planeGeometry args={[SWIRL, SWIRL]} /><meshBasicMaterial map={swirl} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
        <sprite renderOrder={3} position={[0, 0, 8]}><spriteMaterial map={dot} color="#ffffff" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
        <mesh position={[-SWIRL * 0.42 - BOARD[0] * 0.5, 90, 10]}><planeGeometry args={[BOARD[0], BOARD[1]]} /><meshBasicMaterial map={art.boards[i].map} toneMapped={false} /></mesh>
        <mesh position={[SWIRL * 0.42 + BOARD[0] * 0.5, -110, 10]}><planeGeometry args={[BOARD[0], BOARD[1]]} /><meshBasicMaterial map={(i % 2 ? art.advert : art.promo).map} toneMapped={false} /></mesh>
      </group>)}
    </group>
    {/* Where a jump ends: the sector's feed on a giant screen, and the landing pad under it. */}
    <group ref={place} visible={false}>
      <mesh position={[WARP.screen.x, WARP.screen.y, WARP.screen.z - 6]}><planeGeometry args={[SCREEN[0] + 60, SCREEN[1] + 60]} /><meshBasicMaterial color="#14060f" toneMapped={false} /></mesh>
      <mesh position={[WARP.screen.x, WARP.screen.y, WARP.screen.z]}><planeGeometry args={[SCREEN[0], SCREEN[1]]} /><meshBasicMaterial map={art.screen} toneMapped={false} /></mesh>
      <sprite position={[WARP.screen.x, WARP.screen.y, WARP.screen.z - 40]} scale={[SCREEN[0] * 2, SCREEN[1] * 2.2, 1]} renderOrder={-6}><spriteMaterial map={dot} color="#ff2d95" opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
      <group position={[WARP.pad.at.x, WARP.pad.at.y - 30, WARP.pad.at.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh><circleGeometry args={[WARP.pad.r, 48]} /><meshBasicMaterial color="#1a0a18" side={THREE.DoubleSide} toneMapped={false} /></mesh>
        <mesh position={[0, 0, 1]}><ringGeometry args={[WARP.pad.r * 0.86, WARP.pad.r, 64]} /><meshBasicMaterial color="#ff2d95" side={THREE.DoubleSide} toneMapped={false} /></mesh>
        <mesh position={[0, 0, 2]}><ringGeometry args={[WARP.pad.r * 0.3, WARP.pad.r * 0.36, 48]} /><meshBasicMaterial color="#ffd6ee" side={THREE.DoubleSide} toneMapped={false} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} /></mesh>
        {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return <sprite key={i} ref={node => { lamps.current[i] = node; }} position={[Math.cos(a) * WARP.pad.r * 0.93, Math.sin(a) * WARP.pad.r * 0.93, 6]} scale={[76, 76, 1]}>
          <spriteMaterial map={dot} color="#ffffff" transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>; })}
      </group>
    </group>
    {/* Drawn over the whole sector but under the cockpit (4 and up), so the jump is watched through the canopy. */}
    <group ref={tunnel} visible={false}>
      {art.streaks.map((map, i) => <mesh key={i} geometry={art.tube} scale={i ? 0.6 : 1} renderOrder={3.6 + i * 0.1} frustumCulled={false}>
        <meshBasicMaterial map={map} side={THREE.BackSide} transparent opacity={0} blending={THREE.AdditiveBlending} depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>)}
      <sprite ref={flash} position={[0, 0, -8]} scale={[60, 60, 1]} renderOrder={3.8}><spriteMaterial map={dot} color="#ffffff" transparent opacity={0} blending={THREE.AdditiveBlending} depthTest={false} depthWrite={false} toneMapped={false} /></sprite>
      <mesh renderOrder={3.5} frustumCulled={false}><sphereGeometry args={[40, 16, 8]} /><meshBasicMaterial color="#05010a" side={THREE.BackSide} transparent opacity={0} depthTest={false} depthWrite={false} toneMapped={false} /></mesh>
    </group>
  </>;
}
