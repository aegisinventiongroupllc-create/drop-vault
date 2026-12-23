import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * The interceptor flown by other pilots: a twin-engine, twin-tail air-superiority fighter built from smooth lofted sections
 * (blended fuselage, tapered swept wings with real thickness, canted tails, intake trunks, bubble canopy, nozzles, wing stores),
 * skinned with painted panel lines, rivets and low-visibility grey paint. Nose is +Z, up is +Y. Drawing only.
 */
type Ring = { at: number; a: number; b: number; c1?: number; c2?: number; n?: number };
/** Half the width and length the skin picture covers, in model units before the final scale. */
const SKIN = { halfX: 6.4, tail: -7.2, long: 14.4 } as const;
const SCALE = 1.65;

/** A smooth skin through cross-sections placed along +Z. Each is a rounded shape `a` wide and `b` tall; larger `n` is boxier. */
function loft(rings: Ring[], around: number, color: string): THREE.BufferGeometry {
  const place: number[] = [], faces: number[] = [];
  for (const ring of rings) {
    const n = ring.n ?? 2;
    for (let i = 0; i < around; i++) {
      const t = (i / around) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      place.push((ring.c1 ?? 0) + ring.a * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), (ring.c2 ?? 0) + ring.b * Math.sign(s) * Math.pow(Math.abs(s), 2 / n), ring.at);
    }
  }
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < around; i++) {
    const a = k * around + i, b = k * around + (i + 1) % around, c = a + around, d = b + around;
    faces.push(a, b, c, b, d, c);
  }
  const first = rings[0], last = rings[rings.length - 1], start = place.length / 3, end = start + 1, base = (rings.length - 1) * around;
  place.push(first.c1 ?? 0, first.c2 ?? 0, first.at, last.c1 ?? 0, last.c2 ?? 0, last.at);
  for (let i = 0; i < around; i++) { faces.push(start, (i + 1) % around, i); faces.push(end, base + i, base + (i + 1) % around); }
  const made = new THREE.BufferGeometry();
  made.setAttribute("position", new THREE.Float32BufferAttribute(place, 3)); made.setIndex(faces); made.computeVertexNormals();
  const flat = made.toNonIndexed(); made.dispose();
  return paint(flat, color);
}
function paint(geometry: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const tint = new THREE.Color(color), count = geometry.attributes.position.count, data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) data.set([tint.r, tint.g, tint.b], i * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(data, 3));
  return geometry;
}
/** A plain three.js shape made ready to join the rest: no shared corners, no picture coordinates of its own. */
function part(geometry: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry; flat.deleteAttribute("uv");
  return paint(flat, color);
}
/** The same part on the other side of the craft, with its faces turned back the right way round. */
function mirror(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const twin = geometry.clone();
  for (const name of ["position", "normal", "color"] as const) {
    const data = twin.attributes[name].array as Float32Array;
    for (let i = 0; i < data.length; i += 9) {
      if (name !== "color") { data[i] = -data[i]; data[i + 3] = -data[i + 3]; data[i + 6] = -data[i + 6]; }
      for (let k = 0; k < 3; k++) { const keep = data[i + 3 + k]; data[i + 3 + k] = data[i + 6 + k]; data[i + 6 + k] = keep; }
    }
  }
  return twin;
}
const both = (geometry: THREE.BufferGeometry) => [geometry, mirror(geometry)];

/** A wing-like surface running out along +X: at each span station, where its leading and trailing edges are and how thick it is. */
function wing(stations: { x: number; lead: number; trail: number; y: number; thick: number }[], color: string): THREE.BufferGeometry {
  return loft(stations.map(s => ({ at: s.x, c1: -(s.lead + s.trail) / 2, a: (s.lead - s.trail) / 2, c2: s.y, b: s.thick, n: 2.4 })), 14, color).rotateY(Math.PI / 2);
}
/** A fin running up along +Y, leaning outward by `lean` for each unit of height. */
function fin(stations: { y: number; lead: number; trail: number; x: number; thick: number }[], color: string): THREE.BufferGeometry {
  return loft(stations.map(s => ({ at: s.y, c1: s.x, a: s.thick, c2: -(s.lead + s.trail) / 2, b: (s.lead - s.trail) / 2, n: 2.4 })), 14, color).rotateX(-Math.PI / 2);
}

const PAINT = { skin: "#ffffff", under: "#d9dde4", dark: "#5c636e", nose: "#4a505a", glass: "#0b1020", metal: "#2b2f37", burnt: "#15171b", store: "#e6e9ee" } as const;

export function fighterJet(): THREE.BufferGeometry {
  const pieces: THREE.BufferGeometry[] = [
    // Fuselage, tail to nose: a wide flat body between the engines narrowing to a pointed radar nose.
    loft([
      { at: -5.5, a: 1.18, b: 0.4, c2: 0.02, n: 3.2 }, { at: -4.6, a: 1.36, b: 0.5, c2: 0.03, n: 3.2 }, { at: -3.0, a: 1.46, b: 0.58, c2: 0.05, n: 3.2 },
      { at: -1.0, a: 1.38, b: 0.62, c2: 0.06, n: 3 }, { at: 0.8, a: 1.02, b: 0.66, c2: 0.08, n: 2.6 }, { at: 2.4, a: 0.78, b: 0.6, c2: 0.06 },
      { at: 3.9, a: 0.6, b: 0.46, c2: 0.02 }, { at: 5.0, a: 0.4, b: 0.31, c2: -0.02 }, { at: 5.9, a: 0.2, b: 0.16, c2: -0.05 }, { at: 6.6, a: 0.03, b: 0.03, c2: -0.07 },
    ], 28, PAINT.skin),
    // Radar nose cap, a shade darker than the paint.
    loft([{ at: 5.0, a: 0.405, b: 0.315, c2: -0.02 }, { at: 5.9, a: 0.205, b: 0.165, c2: -0.05 }, { at: 6.62, a: 0.03, b: 0.03, c2: -0.07 }], 28, PAINT.nose),
    // Bubble canopy and the frame behind it.
    loft([{ at: 1.3, a: 0.2, b: 0.1, c2: 0.62 }, { at: 2.0, a: 0.4, b: 0.34, c2: 0.62 }, { at: 3.0, a: 0.43, b: 0.4, c2: 0.58 }, { at: 3.8, a: 0.34, b: 0.28, c2: 0.46 }, { at: 4.45, a: 0.06, b: 0.05, c2: 0.36 }], 20, PAINT.glass),
    loft([{ at: -2.6, a: 0.3, b: 0.12, c2: 0.55 }, { at: -0.6, a: 0.42, b: 0.26, c2: 0.52 }, { at: 1.5, a: 0.4, b: 0.3, c2: 0.5 }], 16, PAINT.skin),
    // Twin nozzles: a burnt outer shell, a darker throat and a ring where the petals meet the body.
    ...[-0.62, 0.62].flatMap(x => [
      part(new THREE.CylinderGeometry(0.6, 0.47, 1.5, 24, 1, true).rotateX(Math.PI / 2).translate(x, 0.02, -6.1), PAINT.metal),
      part(new THREE.CylinderGeometry(0.5, 0.4, 1.3, 24, 1, true).rotateX(Math.PI / 2).translate(x, 0.02, -6.05), PAINT.burnt),
      part(new THREE.TorusGeometry(0.6, 0.05, 8, 24).translate(x, 0.02, -5.38), PAINT.dark),
      part(new THREE.CircleGeometry(0.42, 20).rotateY(Math.PI).translate(x, 0.02, -5.5), PAINT.burnt),
    ]),
  ];
  pieces.push(
    // Leading-edge root extensions blend the nose into the wing.
    ...both(wing([{ x: 0.5, lead: 3.6, trail: -1.2, y: 0.1, thick: 0.12 }, { x: 1.3, lead: 1.6, trail: -1.4, y: 0.1, thick: 0.1 }, { x: 1.9, lead: 0.4, trail: -1.5, y: 0.1, thick: 0.07 }], PAINT.skin)),
    // Main wings: swept, tapered, thick at the root and fine at the tip.
    ...both(wing([{ x: 1.2, lead: 0.7, trail: -4.1, y: 0.1, thick: 0.17 }, { x: 3.2, lead: -1.0, trail: -4.25, y: 0.07, thick: 0.1 }, { x: 5.5, lead: -2.9, trail: -4.45, y: 0.03, thick: 0.035 }], PAINT.skin)),
    // All-moving tailplanes.
    ...both(wing([{ x: 1.1, lead: -4.3, trail: -6.3, y: 0.02, thick: 0.09 }, { x: 2.2, lead: -5.0, trail: -6.6, y: 0, thick: 0.06 }, { x: 3.3, lead: -5.9, trail: -6.9, y: -0.02, thick: 0.025 }], PAINT.skin)),
    // Twin fins, canted outward.
    ...both(fin([{ y: 0.42, lead: -2.7, trail: -5.6, x: 1.05, thick: 0.1 }, { y: 1.5, lead: -3.7, trail: -5.75, x: 1.36, thick: 0.07 }, { y: 2.7, lead: -4.7, trail: -5.95, x: 1.72, thick: 0.03 }], PAINT.dark)),
    // Intake trunks under the wing roots, with a dark mouth.
    ...both(loft([{ at: -1.6, a: 0.5, b: 0.42, c1: 1.02, c2: -0.3, n: 4 }, { at: 0.4, a: 0.46, b: 0.4, c1: 1.02, c2: -0.3, n: 4 }, { at: 1.9, a: 0.4, b: 0.34, c1: 0.98, c2: -0.28, n: 4 }], 16, PAINT.under)),
    ...both(part(new THREE.BoxGeometry(0.66, 0.54, 0.06).translate(0.98, -0.28, 1.915), PAINT.burnt)),
    // Wing stores: a missile on each tip rail and one under each wing.
    ...both(loft([{ at: -4.6, a: 0.09, b: 0.09, c1: 5.55, c2: 0.03 }, { at: -2.4, a: 0.09, b: 0.09, c1: 5.55, c2: 0.03 }, { at: -1.9, a: 0.02, b: 0.02, c1: 5.55, c2: 0.03 }], 10, PAINT.store)),
    ...both(loft([{ at: -3.6, a: 0.11, b: 0.11, c1: 3.3, c2: -0.3 }, { at: -1.2, a: 0.11, b: 0.11, c1: 3.3, c2: -0.3 }, { at: -0.6, a: 0.02, b: 0.02, c1: 3.3, c2: -0.3 }], 10, PAINT.store)),
    ...both(part(new THREE.BoxGeometry(0.07, 0.24, 1.1).translate(3.3, -0.14, -2.5), PAINT.dark)),
  );
  const whole = mergeGeometries(pieces)!;
  pieces.forEach(piece => piece.dispose());
  // The skin picture is laid on from straight above, so its panel lines follow the plan of the craft.
  const at = whole.attributes.position as THREE.BufferAttribute, uv = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i++) { uv[i * 2] = at.getX(i) / (SKIN.halfX * 2) + 0.5; uv[i * 2 + 1] = (at.getZ(i) - SKIN.tail) / SKIN.long; }
  whole.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return whole.scale(SCALE, SCALE, SCALE);
}

/**
 * The paint and the surface relief for the fighter, both drawn from above with the nose at the top:
 * weathered two-tone grey, panel lines, rivet rows, walkway and warning markings and a small pink DTT roundel on each wing, neon veins set into the seams and glowing hover pads.
 */
export function paintJetSkin(size = 1024): { skin: HTMLCanvasElement; relief: HTMLCanvasElement; lights: HTMLCanvasElement } {
  const skin = document.createElement("canvas"), relief = document.createElement("canvas"), lights = document.createElement("canvas");
  skin.width = skin.height = relief.width = relief.height = lights.width = lights.height = size;
  const c = skin.getContext("2d"), r = relief.getContext("2d");
  const l = lights.getContext("2d");
  if (!c || !r || !l) return { skin, relief, lights };
  // Model units to picture points; the picture is mirrored left to right so both wings match.
  const px = (x: number) => (x / (SKIN.halfX * 2) + 0.5) * size, py = (z: number) => (1 - (z - SKIN.tail) / SKIN.long) * size, unit = size / (SKIN.halfX * 2);
  let seed = 7; const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  c.fillStyle = "#8f96a0"; c.fillRect(0, 0, size, size);
  r.fillStyle = "#808080"; r.fillRect(0, 0, size, size);
  // Low-visibility camouflage: soft darker patches, the same on both sides.
  for (let i = 0; i < 26; i++) {
    const x = random() * SKIN.halfX, z = SKIN.tail + random() * SKIN.long, reach = (0.7 + random() * 1.5) * unit;
    for (const side of [-1, 1]) {
      const glow = c.createRadialGradient(px(x * side), py(z), 0, px(x * side), py(z), reach);
      glow.addColorStop(0, "rgba(92, 100, 112, 0.55)"); glow.addColorStop(1, "rgba(92, 100, 112, 0)");
      c.fillStyle = glow; c.fillRect(px(x * side) - reach, py(z) - reach, reach * 2, reach * 2);
    }
  }
  // Fine wear, so no surface is one flat colour.
  for (let i = 0; i < 9000; i++) { const shade = random(); c.fillStyle = shade > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(10,12,16,0.07)"; c.fillRect(random() * size, random() * size, 1 + random() * 2, 1 + random() * 5); }
  // Exhaust and gun staining running back along the body.
  for (const x of [-0.62, 0.62]) { const soot = c.createLinearGradient(0, py(-3.2), 0, py(-5.6)); soot.addColorStop(0, "rgba(20,20,24,0)"); soot.addColorStop(1, "rgba(20,20,24,0.55)"); c.fillStyle = soot; c.fillRect(px(x) - 0.55 * unit, py(-3.2), 1.1 * unit, py(-5.6) - py(-3.2)); }
  const line = (points: [number, number][], width = 1.6) => {
    for (const side of [-1, 1]) for (const [ctx, ink] of [[c, "rgba(18,21,27,0.75)"], [r, "#2a2a2a"]] as const) {
      ctx.strokeStyle = ink; ctx.lineWidth = width; ctx.beginPath();
      points.forEach(([x, z], i) => (i ? ctx.lineTo(px(x * side), py(z)) : ctx.moveTo(px(x * side), py(z)))); ctx.stroke();
    }
  };
  const rivets = (from: [number, number], to: [number, number], count: number) => {
    for (const side of [-1, 1]) for (let i = 0; i <= count; i++) {
      const x = (from[0] + (to[0] - from[0]) * (i / count)) * side, z = from[1] + (to[1] - from[1]) * (i / count);
      c.fillStyle = "rgba(20,23,29,0.5)"; c.fillRect(px(x) - 1, py(z) - 1, 2, 2); r.fillStyle = "#5a5a5a"; r.fillRect(px(x) - 1, py(z) - 1, 2, 2);
    }
  };
  // Fuselage frames and stringers.
  for (const z of [5.0, 4.2, 3.4, 2.4, 1.3, 0.2, -0.9, -2.0, -3.1, -4.2, -5.0]) { line([[0, z], [1.5, z]]); rivets([0.05, z - 0.12], [1.4, z - 0.12], 16); }
  for (const x of [0.32, 0.72, 1.12]) line([[x, 4.4], [x, -5.4]], 1.2);
  // Wing panels: spars parallel to the swept leading edge, ribs running fore and aft, and the moving surfaces at the back.
  line([[1.2, 0.45], [5.5, -3.05]]); line([[1.2, -0.6], [5.5, -3.5]]); line([[1.2, -1.8], [5.5, -3.9]]); line([[1.3, -3.35], [5.4, -4.05]], 2.2);
  for (const x of [1.9, 2.7, 3.5, 4.3, 5.0]) { line([[x, 0.45 - (x - 1.2) * 0.81], [x, -4.3]], 1.2); rivets([x + 0.08, 0.2 - (x - 1.2) * 0.81], [x + 0.08, -4.1], 14); }
  line([[3.2, -3.5], [3.2, -4.25]], 2.2);
  // Tailplanes and fin roots.
  line([[1.1, -5.0], [3.3, -6.25]]); line([[1.1, -5.9], [3.3, -6.7]], 2.2); for (const x of [1.7, 2.4, 3.0]) line([[x, -4.7 - (x - 1.1) * 0.7], [x, -6.7]], 1.2);
  line([[1.05, -2.8], [1.05, -5.6]], 2.2); line([[1.4, -3.7], [1.4, -5.75]], 1.2);
  // Markings: walkway outline, red warning chevrons by the intakes, a pale leading-edge band, and a small DTT-pink roundel on each wing.
  for (const side of [-1, 1]) {
    c.strokeStyle = "rgba(30,34,42,0.8)"; c.lineWidth = 2; c.setLineDash([10, 7]); c.strokeRect(Math.min(px(1.25 * side), px(2.1 * side)), py(-0.9), 0.85 * unit, py(-3.2) - py(-0.9)); c.setLineDash([]);
    c.fillStyle = "rgba(190,40,48,0.9)"; c.beginPath(); c.moveTo(px(0.82 * side), py(2.1)); c.lineTo(px(1.32 * side), py(1.75)); c.lineTo(px(0.82 * side), py(1.4)); c.closePath(); c.fill();
    c.strokeStyle = "rgba(212,216,224,0.55)"; c.lineWidth = 0.14 * unit; c.beginPath(); c.moveTo(px(1.25 * side), py(0.58)); c.lineTo(px(5.5 * side), py(-2.98)); c.stroke();
    c.lineWidth = 0.09 * unit; c.strokeStyle = "#f4f6fa"; c.beginPath(); c.arc(px(3.6 * side), py(-2.9), 0.36 * unit, 0, Math.PI * 2); c.stroke();
    c.fillStyle = "#d81b78"; c.beginPath(); c.arc(px(3.6 * side), py(-2.9), 0.27 * unit, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#12141a"; c.beginPath(); c.arc(px(3.6 * side), py(-2.9), 0.1 * unit, 0, Math.PI * 2); c.fill();
  }
  // Neon veins set into the seams, and round hover pads (seen through both faces of the thin wing). `lights` holds what glows: the veins and pads at full strength over a faint copy of the paint.
  l.fillStyle = "#000"; l.fillRect(0, 0, size, size); l.globalAlpha = 0.12; l.drawImage(skin, 0, 0); l.globalAlpha = 1;
  const vein = (points: [number, number][]) => {
    for (const side of [-1, 1]) for (const [ctx, strokes] of [[c, [[7, "rgba(255,45,140,0.22)"], [2.4, "#ff4fa6"]]], [l, [[12, "rgba(255,45,140,0.3)"], [3, "#ff6ab8"]]]] as const) for (const [width, ink] of strokes) {
      ctx.strokeStyle = ink; ctx.lineWidth = width; ctx.lineJoin = "round"; ctx.beginPath();
      points.forEach(([x, z], i) => (i ? ctx.lineTo(px(x * side), py(z)) : ctx.moveTo(px(x * side), py(z)))); ctx.stroke();
    }
  };
  vein([[0.32, 4.4], [0.32, 2.4], [0.72, 2.4], [0.72, -0.9], [1.12, -0.9], [1.12, -5.4]]);
  vein([[1.2, -0.6], [5.5, -3.5]]); vein([[2.7, -0.76], [2.7, -4.3]]); vein([[4.3, -2.06], [4.3, -4.3]]); vein([[1.3, -3.35], [5.4, -4.05]]);
  vein([[1.1, -5.0], [3.3, -6.25]]); vein([[0, 1.3], [1.5, 1.3]]); vein([[0, -3.1], [1.05, -3.1]]);
  for (const [x, z, reach] of [[0.62, 0.6, 0.34], [2.3, -2.4, 0.3], [4.0, -3.4, 0.24], [0.62, -4.2, 0.3]] as const) for (const side of [-1, 1]) for (const ctx of [c, l]) {
    const pad = ctx.createRadialGradient(px(x * side), py(z), 0, px(x * side), py(z), reach * unit);
    pad.addColorStop(0, "#fff0f8"); pad.addColorStop(0.35, "#ff4fa6"); pad.addColorStop(0.6, "rgba(255,45,140,0.5)"); pad.addColorStop(1, "rgba(255,45,140,0)");
    ctx.fillStyle = pad; ctx.beginPath(); ctx.arc(px(x * side), py(z), reach * unit, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(14,16,20,0.9)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px(x * side), py(z), reach * unit * 0.62, 0, Math.PI * 2); ctx.stroke();
  }
  return { skin, relief, lights };
}
