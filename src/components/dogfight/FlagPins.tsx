import { forwardRef, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { paintPin } from "@/lib/dogfightArt";
import { loadFlagArt } from "@/lib/flagArt";
import type { Rig } from "@/lib/dogfightControls";
import { DF, enemyDefense } from "@/lib/dogfight";

/** A location marker carrying the pilot's country flag above every fighter: the computer pilots', and the player's own in the view from above. View only. */
/** Marker size as a share of the view's height: normal, and larger for the small look-back frame. */
export const PIN_SCALE = { main: [0.042, 0.056], rear: [0.105, 0.14] } as const;
/** How far above a jet its marker and health bar float, so they never sit on the jet itself. */
const PIN_LIFT = 13;

/** Health bar under each marker, as a share of the view's height, and how many steps it empties in. */
export const BAR_SCALE = [0.075, 0.0125] as const, BAR_STEPS = 10;
/** Which bar picture shows this much health: full is BAR_STEPS, and any health at all still shows one step. */
export const barStep = (hp: number, full: number = DF.enemyHp) => hp <= 0 ? 0 : Math.max(1, Math.min(BAR_STEPS, Math.ceil((hp / full) * BAR_STEPS)));
function paintBar(step: number) {
  const canvas = document.createElement("canvas"); canvas.width = 120; canvas.height = 20;
  const ctx = canvas.getContext("2d"); if (!ctx) return canvas;
  const share = step / BAR_STEPS;
  ctx.fillStyle = "rgba(6, 4, 10, 0.82)"; ctx.fillRect(0, 0, 120, 20);
  ctx.fillStyle = share > 0.5 ? "#3dff7a" : share > 0.25 ? "#ffb020" : "#ff2a2a"; ctx.fillRect(3, 3, 114 * share, 14);
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.strokeRect(1, 1, 118, 18);
  return canvas;
}

const FlagPins = forwardRef<THREE.Group, { rig: Rig; count: number }>(({ rig, count }, ref) => {
  const pins = useRef<(THREE.Sprite | null)[]>([]), bars = useRef<(THREE.Sprite | null)[]>([]);
  // One picture per health step, shared by every jet: green, then amber, then red as it empties.
  const levels = useMemo(() => Array.from({ length: BAR_STEPS + 1 }, (_, step) => { const map = new THREE.CanvasTexture(paintBar(step)); map.colorSpace = THREE.SRGBColorSpace; return map; }), []);
  useEffect(() => () => levels.forEach(map => map.dispose()), [levels]);
  const kit = useMemo(() => {
    const sheet = (flag: HTMLImageElement | null) => { const canvas = paintPin(flag), map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; return { canvas, map }; };
    return { blank: sheet(null), own: sheet(null), byCountry: new Map<string, THREE.CanvasTexture>(), up: new THREE.Vector3(), live: true, ownVersion: -1 };
  }, []);
  useEffect(() => { kit.live = true; return () => { kit.live = false; kit.blank.map.dispose(); kit.own.map.dispose(); kit.byCountry.forEach(map => map.dispose()); kit.byCountry.clear(); }; }, [kit]);
  /** One marker picture per country, painted when its flag arrives; DTT's own marker until then. */
  const pinFor = (country: string) => {
    const made = kit.byCountry.get(country); if (made) return made;
    const canvas = paintPin(null), map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; kit.byCountry.set(country, map);
    if (country) void loadFlagArt(country).then(url => {
      if (!url || !kit.live) return;
      const picture = new Image();
      picture.onload = () => { if (kit.live) { canvas.getContext("2d")!.drawImage(paintPin(picture), 0, 0); map.needsUpdate = true; } };
      picture.src = url;
    });
    return map;
  };
  useFrame(({ camera }) => {
    const s = rig.state, up = kit.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    if (kit.ownVersion !== rig.flagVersion) { kit.ownVersion = rig.flagVersion; kit.own.canvas.getContext("2d")!.drawImage(paintPin(rig.flag), 0, 0); kit.own.map.needsUpdate = true; }
    for (let i = 0; i <= count; i++) {
      const pin = pins.current[i]; if (!pin) continue;
      const own = i === count, enemy = own ? null : s.enemies[i], show = own ? rig.view === "aerial" && s.phase !== "down" : !!enemy;
      const bar = own ? null : bars.current[i];
      if (bar) {
        bar.visible = !!enemy;
        if (enemy) { const map = levels[barStep(enemyDefense(enemy), DF.enemyHp + DF.enemyShield)]; if (bar.material.map !== map) bar.material.map = map; bar.position.set(enemy.pos.x + up.x * PIN_LIFT, enemy.pos.y + up.y * PIN_LIFT, enemy.pos.z + up.z * PIN_LIFT); }
      }
      pin.visible = show; if (!show) continue;
      const at = own ? s.pos : enemy!.pos, lift = own ? 19 : PIN_LIFT, map = own ? kit.own.map : pinFor(enemy!.pilot.country);
      if (pin.material.map !== map) pin.material.map = map;
      pin.position.set(at.x + up.x * lift, at.y + up.y * lift, at.z + up.z * lift);
    }
  });
  return <><group ref={ref}>
    {Array.from({ length: count + 1 }, (_, i) => <sprite key={i} ref={node => { pins.current[i] = node; node?.center.set(0.5, 0); }} visible={false} scale={[PIN_SCALE.main[0], PIN_SCALE.main[1], 1]} renderOrder={8}>
      <spriteMaterial map={kit.blank.map} sizeAttenuation={false} transparent depthTest={false} depthWrite={false} toneMapped={false} />
    </sprite>)}
  </group>
  {/* Every jet's health, emptying with each hit until it explodes. */}
  <group>{Array.from({ length: count }, (_, i) => <sprite key={i} ref={node => { bars.current[i] = node; node?.center.set(0.5, 1.5); }} visible={false} scale={[BAR_SCALE[0], BAR_SCALE[1], 1]} renderOrder={9}>
    <spriteMaterial map={levels[BAR_STEPS]} sizeAttenuation={false} transparent depthTest={false} depthWrite={false} toneMapped={false} />
  </sprite>)}</group></>;
});
FlagPins.displayName = "FlagPins";
export default FlagPins;
