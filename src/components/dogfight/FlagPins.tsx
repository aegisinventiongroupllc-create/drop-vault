import { forwardRef, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { paintPin } from "@/lib/dogfightArt";
import { loadFlagArt } from "@/lib/flagArt";
import type { Rig } from "@/lib/dogfightControls";

/** A location marker carrying the pilot's country flag above every fighter: the computer pilots', and the player's own in the view from above. View only. */
/** Marker size as a share of the view's height: normal, and larger for the small look-back frame. */
export const PIN_SCALE = { main: [0.054, 0.072], rear: [0.105, 0.14] } as const;

const FlagPins = forwardRef<THREE.Group, { rig: Rig; count: number }>(({ rig, count }, ref) => {
  const pins = useRef<(THREE.Sprite | null)[]>([]);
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
      pin.visible = show; if (!show) continue;
      const at = own ? s.pos : enemy!.pos, lift = own ? 19 : 5, map = own ? kit.own.map : pinFor(enemy!.pilot.country);
      if (pin.material.map !== map) pin.material.map = map;
      pin.position.set(at.x + up.x * lift, at.y + up.y * lift, at.z + up.z * lift);
    }
  });
  return <group ref={ref}>
    {Array.from({ length: count + 1 }, (_, i) => <sprite key={i} ref={node => { pins.current[i] = node; node?.center.set(0.5, 0); }} visible={false} scale={[PIN_SCALE.main[0], PIN_SCALE.main[1], 1]} renderOrder={8}>
      <spriteMaterial map={kit.blank.map} sizeAttenuation={false} transparent depthTest={false} depthWrite={false} toneMapped={false} />
    </sprite>)}
  </group>;
});
FlagPins.displayName = "FlagPins";
export default FlagPins;
