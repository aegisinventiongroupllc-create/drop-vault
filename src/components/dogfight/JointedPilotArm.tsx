import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { armElbow, fingerCurl } from "@/lib/pilotArmRig";

type Part = { node: THREE.Object3D; shape: THREE.Vector3; layer: number };
/** Original articulated carbon/titanium pilot armor. Shoulder, elbow, wrist and fifteen finger joints; three instanced draws per arm. */
export default function JointedPilotArm({ hand, side, width, height, size, glow }: { hand: () => THREE.Group | null; side: number; width: number; height: number; size: number; glow: string }) {
  const shell = useRef<THREE.Group>(null), batches = useRef<(THREE.InstancedMesh | null)[]>([]);
  const rig = useMemo(() => {
    const root = new THREE.Group(), shoulder = new THREE.Group(), elbow = new THREE.Group(), wrist = new THREE.Group();
    root.add(shoulder); shoulder.add(elbow); elbow.add(wrist);
    const parts: Part[] = [], fingers: THREE.Group[][] = [];
    const part = (parent: THREE.Object3D, layer: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
      const node = new THREE.Object3D(); node.position.set(x, y, z); parent.add(node); parts.push({ node, layer, shape: new THREE.Vector3(sx, sy, sz) });
    };
    // Flexible under-sleeve and overlapping machined armor, sized in hand units.
    const unit = size * 0.53;
    for (const [parent, length, radius] of [[shoulder, height * 0.20, 0.38 * unit], [elbow, height * 0.22, 0.34 * unit]] as const) {
      part(parent, 0, 0, length * 0.5, 0, radius, length * 0.56, 0.27 * unit);
      // Broad overlapping plates cover the sleeve instead of bead-like bone segments.
      for (let j = 0; j < 3; j++) {
        part(parent, 1, 0, length * (0.22 + j * 0.28), 0.18 * unit, radius * 0.94, length * 0.18, 0.13 * unit);
        part(parent, 2, radius * side * 0.65, length * (0.22 + j * 0.28), 0.315 * unit, 0.018 * unit, length * 0.12, 0.009 * unit);
      }
    }
    part(elbow, 1, 0, 0, 0, 0.38 * unit, 0.22 * unit, 0.29 * unit);
    part(wrist, 1, 0, 0, 0, 0.29, 0.13, 0.16);
    part(wrist, 2, 0, 0, 0.095, 0.16, 0.013, 0.009);
    part(wrist, 0, 0, 0.24, 0, 0.27, 0.31, 0.145);
    part(wrist, 1, 0, 0.27, 0.13, 0.23, 0.21, 0.065);
    for (let j = 0; j < 4; j++) part(wrist, 2, -0.1 + j * 0.065, 0.27, 0.20, 0.012, 0.12, 0.007);
    for (let f = 0; f < 5; f++) {
      const base = new THREE.Group(); base.position.set(f === 0 ? -0.2 * side : (-0.145 + (f - 1) * 0.096) * side, f === 0 ? 0.15 : 0.44, 0);
      base.rotation.z = f === 0 ? side * 0.8 : side * (2.5 - f) * 0.06; wrist.add(base);
      const joints: THREE.Group[] = []; let parent = base;
      for (let j = 0; j < 3; j++) {
        const joint = new THREE.Group(); if (j) joint.position.y = 0.13; parent.add(joint); joints.push(joint);
        const length = f === 0 || f === 4 ? 0.115 : 0.14;
        part(joint, 0, 0, length * 0.48, 0, 0.063, length * 0.72, 0.057);
        part(joint, 1, 0, length * 0.5, 0.037, 0.056, length * 0.58, 0.035);
        part(joint, 1, 0, 0, 0.023, 0.062, 0.049, 0.046);
        parent = joint;
      }
      fingers.push(joints);
    }
    const geom = new THREE.SphereGeometry(1, 12, 8);
    // A bevelled armor shell, shared by every plate; sleeves remain curved.
    const outline = new THREE.Shape(), bevel = 0.16;
    outline.moveTo(-1 + bevel, -1); outline.lineTo(1 - bevel, -1);
    outline.quadraticCurveTo(1, -1, 1, -1 + bevel); outline.lineTo(1, 1 - bevel);
    outline.quadraticCurveTo(1, 1, 1 - bevel, 1); outline.lineTo(-1 + bevel, 1);
    outline.quadraticCurveTo(-1, 1, -1, 1 - bevel); outline.lineTo(-1, -1 + bevel);
    outline.quadraticCurveTo(-1, -1, -1 + bevel, -1);
    const armor = new THREE.ExtrudeGeometry(outline, { depth: 1.7, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.08, bevelSegments: 2, steps: 1, curveSegments: 3 });
    armor.translate(0, 0, -0.85);
    const canvas = document.createElement("canvas"); canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d")!; ctx.fillStyle = "#2b3038"; ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 4) for (let x = 0; x < 64; x += 4) { ctx.fillStyle = (x + y) % 8 ? "#414954" : "#161b23"; ctx.fillRect(x, y, 3, 2); }
    const carbon = new THREE.CanvasTexture(canvas); carbon.wrapS = carbon.wrapT = THREE.RepeatWrapping; carbon.repeat.set(3, 3); carbon.colorSpace = THREE.SRGBColorSpace;
    return { root, shoulder, elbow, wrist, fingers, parts, geom, armor, carbon, dummy: new THREE.Object3D(), inverse: new THREE.Matrix4(), counts: [0, 1, 2].map(layer => parts.filter(p => p.layer === layer).length) };
  }, [side, size, height]);
  useEffect(() => () => { rig.geom.dispose(); rig.armor.dispose(); rig.carbon.dispose(); }, [rig]);
  useFrame((_, delta) => {
    const target = hand();
    if (!target || !shell.current) return;
    const sx = side * width * 0.38, sy = -height * 0.55;
    const upper = height * 0.20, fore = height * 0.22;
    const joint = armElbow(sx, sy, target.position.x, target.position.y - size * 0.15, upper, fore, -side);
    const a = Math.atan2(-(joint.x - sx), joint.y - sy), b = Math.atan2(-(joint.wristX - joint.x), joint.wristY - joint.y);
    rig.shoulder.position.set(sx, sy, target.position.z - 0.014);
    rig.shoulder.rotation.z = a;
    rig.elbow.position.set(0, upper, 0); rig.elbow.rotation.z = b - a;
    rig.wrist.position.set(0, fore, 0); rig.wrist.scale.setScalar(size * 0.53);
    rig.wrist.rotation.set(0, 0, target.rotation.z - b);
    const gesture = target.userData.gesture === "press" ? 2 : target.userData.gesture === "clench" ? 1 : 0;
    const k = 1 - Math.exp(-18 * Math.min(delta, 0.05));
    rig.fingers.forEach((finger, f) => fingerCurl(gesture, f).forEach((angle, j) => { finger[j].rotation.x += (angle - finger[j].rotation.x) * k; }));
    rig.root.updateMatrixWorld(true);
    const counts = [0, 0, 0];
    for (const part of rig.parts) {
      const batch = batches.current[part.layer]; if (!batch) continue;
      rig.dummy.matrix.copy(part.node.matrixWorld).scale(part.shape);
      batch.setMatrixAt(counts[part.layer]++, rig.dummy.matrix);
    }
    batches.current.forEach(batch => { if (batch) batch.instanceMatrix.needsUpdate = true; });
    shell.current.userData.joints = 18; shell.current.userData.gesture = target.userData.gesture;
  });
  return <group ref={shell} name={side < 0 ? "jointed-left-arm" : "jointed-right-arm"}>
    {[0, 1, 2].map(layer => <instancedMesh key={layer} ref={node => { batches.current[layer] = node; }} args={[layer === 1 ? rig.armor : rig.geom, undefined, rig.counts[layer]]} frustumCulled={false} renderOrder={8}>
      {layer === 2 ? <meshBasicMaterial color={glow} transparent depthTest={false} depthWrite={false} toneMapped={false} /> : <meshStandardMaterial color={layer ? "#46515f" : "#202936"} map={layer ? undefined : rig.carbon} metalness={layer ? 0.6 : 0.25} roughness={layer ? 0.32 : 0.68} emissive="#172434" emissiveIntensity={0.35} transparent depthTest={false} depthWrite={false} />}
    </instancedMesh>)}
  </group>;
}