import { buzz } from "@/lib/dogfightHaptics";
import "@/lib/threeSourceTags";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import PartsShips from "@/components/dogfight/PartsShips";
import GalaxyLife from "@/components/dogfight/GalaxyLife";
import { stepLife } from "@/lib/exploreLife";
import Wormholes from "@/components/dogfight/Wormholes";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { aimQuat, DF, IDLE_INPUT, gunSight, stepDogfight, type DogfightInput } from "@/lib/dogfight";
import HealthHubs from "@/components/dogfight/HealthHubs";
import Objective from "@/components/dogfight/Objective";
import CombatFx, { fxShake } from "@/components/dogfight/CombatFx";
import { readInput, rearHeld, rearOpen, type Rig } from "@/lib/dogfightControls";
import { HOLO, PINK, PINK_SOFT, paintDot, paintRock, paintPanel, paintFlag, paintPhotoSky, paintReticle, paintSky, paintVeil } from "@/lib/dogfightArt";
import { cachedCountryPalette, DTT_SKY_PALETTE, loadCountryPalette, type CountrySkyPalette } from "@/lib/countryColors";
import { GUNNER_SEAT, COCKPIT_DISTANCE, cockpitCover, cockpitLayout } from "@/lib/cockpitLayout";
import HaloControls from "./HaloControls";
import { diamondStar, gameSkyPicture } from "@/lib/skyBackdrops";
import { makeCinema } from "./cinema";
import { gunLook } from "@/lib/gunLooks";
import DetailedCockpit from "@/components/dogfight/DetailedCockpit";
import { fighterJet, paintJetSkin } from "@/components/dogfight/jetModel";
/** Chase camera seat: far enough above and behind that the pilot's craft is small and the sky ahead is open. */
/** Hull veins swell once every four seconds. */
const VEIN_RATE = Math.PI / 2;
/** Chase camera set well back (the owner found the craft too close to the screen): the pilot's craft is clear but leaves the sky and the jets ahead open. */
const CHASE_SEAT = { up: 36, back: 124 } as const;
/** The pilot's craft is drawn this far ahead of where it flies, so it sits further up the view with more open sky around it. Looks only. */
const CHASE_LEAD = 30;
/** The target sight: the view narrows to `fov` of its usual angle at `rate`; from above, the camera also moves to `up` over and `ahead` of the craft so nothing covers the target. Looks only. */
const SIGHT = { fov: 0.5, rate: 9, up: 9, ahead: 34 } as const;
/** How far the galaxy photo is dimmed: the pink clouds stay rich (the owner's pick) while lit craft, shots and blasts still stand out. */
const SKY_DIM = "#b6a6b4";
/** Interceptors are drawn larger than their hit size so a jet ahead reads as a jet, not a speck. View-only. */
const JET_SHOWN = 3.1;
/** Length of the Transformers-style mechanical docking sequence (seconds). View-only. */
const DOCK_TIME = 1.2;
import CraftChase from "@/components/dogfight/CraftChase";
import Station from "@/components/dogfight/Station";
import DttGlobe from "@/components/dogfight/DttGlobe";
import FlagPins, { PIN_SCALE } from "@/components/dogfight/FlagPins";

const MAX_ENEMIES = 8, MAX_BOLTS = 160, MAX_MISSILES = 14, MAX_TORPS = DF.torpMax, TRAIL = 320, MAX_PIPS = 6, MAX_SHARDS = 16, MAX_DEBRIS = 9, MAX_PERKS = 14, MAX_SPARKS = DF.maxSparks, DUST = 220, DUST_BOX = 260;

function texture(canvas: HTMLCanvasElement) { const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return map; }
function tinted(geometry: THREE.BufferGeometry, color: string) {
  const tint = new THREE.Color(color), count = geometry.attributes.position.count, data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) tint.toArray(data, i * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(data, 3));
  return geometry;
}
/** A lumpy, pitted boulder instead of a cut gem: smooth-shaded stone that takes the scene's light. */
function asteroid(): THREE.BufferGeometry {
  const cut = new THREE.IcosahedronGeometry(1, 3); cut.deleteAttribute("normal");
  const geometry = mergeVertices(cut); cut.dispose();
  const at = geometry.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i);
    const lump = Math.sin(v.x * 2.1 + 1.3) * Math.sin(v.y * 2.7 + 0.4) * Math.sin(v.z * 2.3 + 2.2) * 0.24
      + Math.sin(v.x * 6.1 + v.y * 4.3) * Math.sin(v.z * 5.7 + v.x * 3.1) * 0.075
      + Math.sin(v.x * 13 + v.z * 11) * Math.sin(v.y * 12 + v.x * 9) * 0.028;
    v.multiplyScalar(1 + lump); at.setXYZ(i, v.x, v.y * 0.86, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A laser torpedo: a white-hot lance of light inside a pink plasma sheath, ringed by two containment halos. It is drawn as light, so it glows rather than shines. Nose is +Z. */
function rocket() {
  const pieces = [
    tinted(new THREE.SphereGeometry(0.5, 12, 8).scale(1, 1, 5), "#ff2f8f"),
    tinted(new THREE.SphereGeometry(0.24, 10, 6).scale(1, 1, 8.5), "#ffffff"),
    tinted(new THREE.TorusGeometry(0.62, 0.07, 6, 16).translate(0, 0, 0.9), "#ff9ad2"),
    tinted(new THREE.TorusGeometry(0.5, 0.06, 6, 16).translate(0, 0, -0.9), "#ff9ad2"),
  ];
  return mergeGeometries(pieces.map(piece => { const flat = piece.index ? piece.toNonIndexed() : piece; flat.deleteAttribute("uv"); return flat; }))!.scale(1.5, 1.5, 1.5);
}

type Vec = [number, number, number];

/** A country's flag colours once they have been read from its flag; null for no country, while loading, or when the flag cannot be read. */
function useCountryPalette(code: string | null | undefined): CountrySkyPalette | null {
  const [palette, setPalette] = useState<CountrySkyPalette | null>(() => cachedCountryPalette(code));
  useEffect(() => {
    if (!code) { setPalette(null); return; }
    const hit = cachedCountryPalette(code);
    if (hit) { setPalette(hit); return; }
    let current = true;
    void loadCountryPalette(code).then(found => { if (current) setPalette(found === DTT_SKY_PALETTE ? null : found); });
    return () => { current = false; };
  }, [code]);
  return palette;
}

function World({ rig, onReady, sector, grow, country, sky }: { rig: Rig; onReady: () => void; sector?: string; grow?: number; country?: string | null; sky?: string | null }) {
  const { camera, size, gl, scene } = useThree();
  const diamond = new URLSearchParams(window.location.search).get("stars") === "diamond";
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const debug = window as unknown as { __three?: { gl: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.Camera } };
    debug.__three = { gl, scene, camera };
    return () => { if (debug.__three?.scene === scene) delete debug.__three; };
  }, [gl, scene, camera]);
  const craft = rig.state.ship.craft, heavyCode = rig.state.ship.heavy.code, glow = rig.state.ship.plasma;
  // While the jets are linked the pilot sits in the glass gunner seat, whatever the craft.
  const [linked, setLinked] = useState(false);
  const layout = useMemo(() => cockpitLayout(size.width, size.height, linked ? GUNNER_SEAT : craft), [size.width, size.height, craft, linked]);
  // The same pink galaxy as the rest of DTT: its star photo in DTT pink, wrapped sharply around the whole battle.
  const [pinkPhoto, setPinkPhoto] = useState<THREE.CanvasTexture | null>(null), [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  // Combat and Global Orbit keep DTT's pink galaxy. In explore flight the sector's own galaxy (`sky`) wears that country's flag colours:
  // sky, drifting colour clouds, stars, speed dust and the light on every hull. The things floating in it (`country`) take the colours
  // of the country a jump is heading for as soon as it is picked.
  const palette = useCountryPalette(country), skyPalette = useCountryPalette(sky);
  const colors = palette?.colors ?? null;
  useEffect(() => {
    let current = true, made: THREE.CanvasTexture | null = null;
    const picture = new Image();
    picture.onload = () => {
      if (!current) return;
      made = texture(paintPhotoSky(picture, Math.min(4096, gl.capabilities.maxTextureSize))); made.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
      setPinkPhoto(made); setPhotoImg(picture);
    };
    picture.src = gameSkyPicture(window.location.search);
    return () => { current = false; made?.dispose(); };
  }, [gl]);
  // Each country's galaxy is painted once, when it is first needed: the one being flown and the one a jump is heading for, so the
  // new sky is already waiting when the craft pops out of the wormhole.
  const skies = useRef(new Map<string, { map: THREE.CanvasTexture; veil: THREE.CanvasTexture }>()), [, setPainted] = useState(0);
  useEffect(() => {
    if (!photoImg) return;
    const want = [sky, country].filter((code): code is string => !!code), kept = skies.current;
    for (const [code, made] of kept) if (!want.includes(code)) { made.map.dispose(); made.veil.dispose(); kept.delete(code); }
    let current = true;
    for (const code of want) if (!kept.has(code)) void loadCountryPalette(code).then(found => {
      if (!current || kept.has(code) || found === DTT_SKY_PALETTE) return;
      const map = texture(paintPhotoSky(photoImg, Math.min(2048, gl.capabilities.maxTextureSize), found.colors)); map.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
      const veil = texture(paintVeil(found.colors)); veil.wrapS = THREE.RepeatWrapping;
      kept.set(code, { map, veil }); setPainted(n => n + 1);
    });
    return () => { current = false; };
  }, [photoImg, sky, country, gl]);
  useEffect(() => { const kept = skies.current; return () => { kept.forEach(made => { made.map.dispose(); made.veil.dispose(); }); kept.clear(); }; }, []);
  const worn = sky ? skies.current.get(sky) : undefined, photo = worn?.map ?? pinkPhoto;
  const rightPanel = useMemo(() => texture(paintPanel(512, 256, [{ text: "HEAT", x: 34, y: 88, size: 40, color: HOLO }, { text: heavyCode.slice(0, 5), x: 34, y: 176, size: 30, color: PINK_SOFT }], true)), [heavyCode]);
  useEffect(() => () => rightPanel.dispose(), [rightPanel]);
  const art = useMemo(() => {
    const dot = texture(paintDot());
    const ticks = [0, 1, 2, 3].map(i => {
      const angle = Math.PI / 4 + i * Math.PI / 2;
      return new THREE.PlaneGeometry(0.34, 0.055).rotateZ(angle).translate(Math.cos(angle) * 0.85, Math.sin(angle) * 0.85, 0);
    });
    const contact = mergeGeometries(ticks)!; ticks.forEach(tick => tick.dispose());
    const dashCanvas = document.createElement("canvas"); dashCanvas.width = 512; dashCanvas.height = 220;
    const flagCanvas = paintFlag(null), [stone, seams] = paintRock(1024), jet = paintJetSkin();
    return {
      rock: asteroid(), stone: texture(stone), seams: texture(seams),
      sky: texture(paintSky(1024)), dot, cross: texture(paintReticle("cross")), lock: texture(paintReticle("lock")),
      left: texture(paintPanel(512, 256, [{ text: "SHD", x: 34, y: 88, size: 40, color: HOLO }, { text: "HULL", x: 34, y: 176, size: 40, color: PINK_SOFT }], true)),
      power: ["1 WPN", "2 SHD", "3 ENG"].map(label => texture(paintPanel(256, 128, [{ text: label, x: 128, y: 66, size: 38, align: "center" }]))),
      dashCanvas, dash: texture(dashCanvas), flagCanvas, flag: texture(flagCanvas),
      contact, enemy: fighterJet(), jetSkin: texture(jet.skin), jetLights: texture(jet.lights), jetRelief: new THREE.CanvasTexture(jet.relief), missile: rocket(), tracer: new THREE.CylinderGeometry(0.26, 0.2, 18, 6).rotateX(Math.PI / 2), core: new THREE.CylinderGeometry(0.1, 0.08, 17.5, 5).rotateX(Math.PI / 2),
      bar: new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0),
    };
  }, []);
  useEffect(() => () => { for (const item of Object.values(art)) { if (Array.isArray(item)) item.forEach(map => map.dispose()); else if ("dispose" in item && typeof item.dispose === "function") item.dispose(); } }, [art]);

  const skyBox = useRef<THREE.Group>(null), veil = useRef<THREE.Mesh>(null), cockpit = useRef<THREE.Group>(null), sway = useRef<THREE.Group>(null), skin = useRef<THREE.Group>(null);
  const enemies = useRef<THREE.InstancedMesh>(null), bolts = useRef<THREE.InstancedMesh>(null), missiles = useRef<THREE.InstancedMesh>(null), shards = useRef<THREE.InstancedMesh>(null), debris = useRef<THREE.InstancedMesh>(null), rocks = useRef<THREE.InstancedMesh>(null), blips = useRef<THREE.InstancedMesh>(null);
  const cores = useRef<THREE.InstancedMesh>(null), ship = useRef<THREE.Group>(null), card = useRef<THREE.Mesh>(null), marks = useRef<THREE.Group>(null), aim = useRef<THREE.Mesh>(null), flames = useRef<THREE.Group>(null), burn = useRef<THREE.Points>(null), trail = useRef<THREE.Points>(null);
  const perkGlows = useRef<THREE.Points>(null), aura = useRef<THREE.Sprite>(null), shipLight = useRef<THREE.PointLight>(null);
  const wingman = useRef<THREE.Mesh>(null), linkBubble = useRef<THREE.Mesh>(null);
  const glows = useRef<THREE.Points>(null), sparks = useRef<THREE.Points>(null), dust = useRef<THREE.LineSegments>(null);
  const shieldBar = useRef<THREE.Mesh>(null), hullBar = useRef<THREE.Mesh>(null), heatBar = useRef<THREE.Mesh>(null), throttleBar = useRef<THREE.Mesh>(null);
  const pins = useRef<THREE.Group>(null), gunFlash = useRef<THREE.Group>(null), bracket = useRef<THREE.Mesh>(null), hazard = useRef<THREE.Sprite>(null), flash = useRef<THREE.Mesh>(null), cabin = useRef<THREE.PointLight>(null), radar = useRef<THREE.Group>(null);
  const muzzles = useRef<(THREE.Sprite | null)[]>([]), rings = useRef<(THREE.Sprite | null)[]>([]), torpRings = useRef<(THREE.Sprite | null)[]>([]), torpGlows = useRef<(THREE.Sprite | null)[]>([]), tiles = useRef<(THREE.Mesh | null)[]>([]), pips = useRef<(THREE.Mesh | null)[]>([]);
  const hitConfirm = useRef<THREE.Group>(null);
  const memo = useRef({ ready: false, baseFov: 60, kick: 0, speed: 45, dashKey: "", flagVersion: -1, aerial: false, puff: 0, watching: false, contact: 0, kill: false, linked: false, dockT: 0, zoom: 0 });

  // Pin-sharp stars over the photo, so the sky stays crisp on any screen.
  const stars = useMemo(() => {
    const count = 1400, place = new Float32Array(count * 3), tint = new Float32Array(count * 3), spot = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      spot.randomDirection().multiplyScalar(4000).toArray(place, i * 3);
      const bright = 0.25 + Math.random() ** 3 * 0.75, pink = Math.random() < 0.6;
      tint[i * 3] = bright; tint[i * 3 + 1] = bright * (pink ? 0.55 : 0.95); tint[i * 3 + 2] = bright * (pink ? 0.8 : 1);
    }
    const rhythm = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) { const star = diamondStar(i); rhythm[i * 2] = star.phase; rhythm[i * 2 + 1] = star.rate; }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.BufferAttribute(place, 3)); geometry.setAttribute("color", new THREE.BufferAttribute(tint, 3));
    geometry.setAttribute("twinkle", new THREE.BufferAttribute(rhythm, 2));
    return geometry;
  }, []);
  // The pin-sharp stars take the country's colours too; back in the pink galaxy they return to exactly what they were.
  const pinkStars = useMemo(() => Float32Array.from((stars.getAttribute("color") as THREE.BufferAttribute).array as Float32Array), [stars]);
  useEffect(() => {
    const tint = stars.getAttribute("color") as THREE.BufferAttribute, to = tint.array as Float32Array;
    if (!worn || !skyPalette) to.set(pinkStars);
    else {
      const shades = skyPalette.colors.map(color => new THREE.Color(color));
      for (let i = 0; i < tint.count; i++) {
        const bright = Math.max(pinkStars[i * 3], pinkStars[i * 3 + 1], pinkStars[i * 3 + 2]), shade = i % 4 === 3 ? null : shades[i % 4];
        to[i * 3] = bright * (shade ? 0.4 + 0.6 * shade.r : 1); to[i * 3 + 1] = bright * (shade ? 0.4 + 0.6 * shade.g : 1); to[i * 3 + 2] = bright * (shade ? 0.4 + 0.6 * shade.b : 1);
      }
    }
    tint.needsUpdate = true;
  }, [stars, pinkStars, worn, skyPalette]);
  useEffect(() => () => stars.dispose(), [stars]);
  // Reuse the existing single star draw: no extra particles, passes or per-frame uploads.
  const twinkleUniforms = useMemo(() => ({ starTime: { value: 0 }, starCalm: { value: 0 } }), []);
  const starMaterial = useMemo(() => {
    const material = new THREE.PointsMaterial({ map: art.dot, vertexColors: true, size: 2.6, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
    material.name = diamond ? "diamond-independent-twinkle" : "cluster-stars";
    material.userData.twinkleUniforms = twinkleUniforms;
    if (diamond) {
      material.customProgramCacheKey = () => "diamond-twinkle-v1";
      material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, twinkleUniforms);
        shader.vertexShader = "attribute vec2 twinkle;\nuniform float starTime;\nuniform float starCalm;\nvarying float starBrightness;\n" + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nstarBrightness = mix(0.72 + 0.28 * (0.5 + 0.5 * sin(starTime * twinkle.y + twinkle.x)), 0.86, starCalm);");
        shader.fragmentShader = "varying float starBrightness;\n" + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= starBrightness;");
      };
    }
    return material;
  }, [art.dot, diamond, twinkleUniforms]);
  useEffect(() => () => starMaterial.dispose(), [starMaterial]);
  const tools = useMemo(() => ({
    lean: new THREE.Euler(), tip: new THREE.Quaternion(), into: new THREE.Vector3(0, 0, 1),
    o: new THREE.Object3D(), v: new THREE.Vector3(), q: new THREE.Quaternion(), shipQ: new THREE.Quaternion(), chase: new THREE.Quaternion(), watch: new THREE.Quaternion(), ahead: new THREE.Vector3(), look: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.2, 0, 0)), level: new THREE.Quaternion(), sightLook: new THREE.Quaternion(), half: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0)),
    trailLife: new Float32Array(TRAIL), trailSeed: Float32Array.from({ length: TRAIL }, () => Math.random()), mine: new THREE.Color("#ff8ad0"), plasma: "#ff8ad0", craft: "", main: new THREE.Color("#ff8ad0"), side: new THREE.Color("#ff8ad0"), flash: new THREE.Color("#ff8ad0"), tint: new THREE.Color(), theirs: new THREE.Color("#ff2a18"),
    dustSeed: Float32Array.from({ length: DUST * 3 }, () => Math.random() * DUST_BOX),
    hues: [new THREE.Color("#ff3da5"), new THREE.Color("#ff7a1e"), new THREE.Color("#ffffff")],
    locked: new THREE.Color("#ff2a2a"), tracking: new THREE.Color("#3dff7a"), seeking: new THREE.Color(PINK), hot: new THREE.Color("#ff3020"), cool: new THREE.Color(HOLO),
  }), []);

  // Separate wide and upright interiors fill the screen without distorting their artwork.
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    memo.current.baseFov = layout.fov; cam.fov = layout.fov; cam.updateProjectionMatrix();
  }, [camera, layout.fov]);

  useEffect(() => {
    for (let i = 0; i < MAX_BOLTS; i++) bolts.current?.setColorAt(i, tools.mine);
    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__dogfight = { rig, sim: (seconds: number, input: Partial<DogfightInput> = {}) => { for (let i = 0; i < seconds * 60; i++) { stepDogfight(rig.state, { ...IDLE_INPUT, ...input }, 1 / 60); stepLife(rig.state, 1 / 60); } return rig.state; } };
    }
  }, [rig, tools]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05), m = memo.current, c = rig.controls, { o, v, q } = tools;
    stepDogfight(rig.state, rig.state.phase === "fight" ? readInput(c, rig.state, dt) : IDLE_INPUT, dt);
    // Explore flight's traffic, speed gates and targets move right after the craft, so their events are heard and felt this frame.
    stepLife(rig.state, dt);
    // A shared match: report this jet and show what the referee server ruled, before this frame's events are heard.
    rig.live?.sync(rig.state, dt);
    const s = rig.state, live = s.phase === "fight", calm = rig.calm;
    twinkleUniforms.starCalm.value = calm ? 1 : 0;
    if (!calm && !document.hidden) twinkleUniforms.starTime.value += dt;
    m.contact = Math.max(0, m.contact - dt);
    if (m.dockT > 0) m.dockT = Math.max(0, m.dockT - dt);
    for (const event of s.events) {
      if (event === "hit" || event === "boom") { m.contact = event === "boom" ? 0.45 : 0.22; m.kill = event === "boom"; }
      if (event === "link") {
        m.dockT = DOCK_TIME;
        if (!calm) fxShake.v = Math.max(fxShake.v, 0.95);
        // Mechanical docking sparks bursting around the locking clamps.
        for (let k = 0; k < 28 && s.sparks.length < MAX_SPARKS; k++) {
          const ang = (k / 28) * Math.PI * 2 + Math.random() * 0.2, spd = 28 + Math.random() * 68;
          s.sparks.push({ pos: { x: s.pos.x + (Math.random() - 0.5) * 14, y: s.pos.y - 6 + (Math.random() - 0.5) * 8, z: s.pos.z + (Math.random() - 0.5) * 14 }, vel: { x: Math.cos(ang) * spd, y: (Math.random() - 0.35) * spd * 0.7, z: Math.sin(ang) * spd }, life: 0.55 + Math.random() * 0.5, max: 1.05, hue: k % 3 === 0 ? 2 : k % 3 === 1 ? 0 : 1 });
        }
      } else if (event === "unlink") {
        m.dockT = 0;
        if (!calm) fxShake.v = Math.max(fxShake.v, 0.45);
      }
      rig.audio?.play(event); buzz(event, rig.calm); rig.onEvent(event, s);
    }
    s.events.length = 0;
    // Rhythmic Transformers-style hydraulic lock jolts during docking: three clamp hits then the shield-snap bass drop.
    const dockElapsed = DOCK_TIME - m.dockT;
    const dockPulse = m.dockT > 0 && !calm
      ? ([0.02, 0.16, 0.31, 0.47, 0.86].reduce((best, beat) => Math.max(best, Math.max(0, 1 - Math.abs(dockElapsed - beat) / 0.065)), 0))
      : 0;
    const dockFlash = m.dockT > 0 && !calm ? Math.max(0, 1 - Math.abs(dockElapsed - 0.88) / 0.18) : 0;
    rig.audio?.engine(Math.min(1, s.speed / 150), s.boosting, live);
    rig.audio?.space(live && s.mode === "explore");

    // Camera: the pilot's eyes, or a chase camera above and behind the craft. The view never changes the fight.
    const cam = camera as THREE.PerspectiveCamera, aerial = rig.view === "aerial", { shipQ, chase, ahead } = tools;
    shipQ.set(s.quat.x, s.quat.y, s.quat.z, s.quat.w); ahead.set(0, 0, -1).applyQuaternion(shipQ);
    m.zoom += ((s.zoomed ? 1 : 0) - m.zoom) * (calm ? 1 : 1 - Math.exp(-SIGHT.rate * dt));
    if (m.zoom < 0.002 && !s.zoomed) m.zoom = 0;
    if (aerial) {
      if (!m.aerial) chase.copy(shipQ);
      // While linked in aerial view the camera follows the gunner seat's aim so steering and firing stay playable; during a backflip it holds heading.
      const targetQ = s.linked ? (() => { const eye = aimQuat(s); return tools.sightLook.set(eye.x, eye.y, eye.z, eye.w); })() : shipQ;
      if (calm || s.flip <= 0) chase.slerp(targetQ, 1 - Math.exp(-(calm ? 30 : s.linked ? 12 : 6) * dt));
      // Hits and nearby blasts rattle the camera; boosting lets the craft pull away from it.
      const rattle = calm ? 0 : s.jolt * 1.2 + fxShake.v * 5 + dockPulse * 4.2;
      // The target sight brings the eye forward over the craft's nose and levels it, so the craft is behind the view and the target fills it.
      const up = THREE.MathUtils.lerp(CHASE_SEAT.up, SIGHT.up, m.zoom), back = THREE.MathUtils.lerp(CHASE_SEAT.back + (calm ? 0 : m.kick * 24), -(CHASE_LEAD + SIGHT.ahead), m.zoom);
      cam.position.set((Math.random() - 0.5) * rattle, up + (Math.random() - 0.5) * rattle, back).applyQuaternion(chase); cam.position.x += s.pos.x; cam.position.y += s.pos.y; cam.position.z += s.pos.z;
      cam.quaternion.copy(chase).multiply(m.zoom ? tools.sightLook.copy(tools.look).slerp(tools.level, m.zoom) : tools.look);
    } else {
      cam.position.set(s.pos.x, s.pos.y, s.pos.z); cam.quaternion.copy(shipQ);
      // Linked jets: the pilot's eyes turn with the gunner seat, all the way round.
      if (s.linked) { const eye = aimQuat(s); cam.quaternion.set(eye.x, eye.y, eye.z, eye.w); }
    }
    if (s.linked !== m.linked) { m.linked = s.linked; setLinked(s.linked); }
    // Shot down: the pilot's eyes stay at the wreck and follow the winner as it comes past and flies on.
    const victor = s.phase === "down" && s.flyby !== null ? s.enemies.find(enemy => enemy.id === s.flyby) : undefined;
    if (victor) {
      if (!m.watching) { m.watching = true; tools.watch.copy(shipQ); }
      cam.position.set(s.pos.x, s.pos.y, s.pos.z);
      if (v.set(victor.pos.x - s.pos.x, victor.pos.y - s.pos.y, victor.pos.z - s.pos.z).dot(ahead) > 0) {
        cam.quaternion.copy(shipQ); cam.up.set(0, 1, 0).applyQuaternion(shipQ); cam.lookAt(victor.pos.x, victor.pos.y, victor.pos.z); cam.up.set(0, 1, 0);
        tools.watch.slerp(cam.quaternion, calm ? 1 : 1 - Math.exp(-5 * dt));
      }
      cam.quaternion.copy(tools.watch);
    } else m.watching = false;
    // The spin: one full roll, eased in and out. With reduced motion the view holds still and only the rules count it.
    const turned = s.spin > 0 && !calm ? 1 - s.spin / DF.spinTime : 0, roll = -s.spinDir * Math.PI * 2 * turned * turned * (3 - 2 * turned);
    if (!aerial && roll) cam.quaternion.multiply(tools.tip.setFromAxisAngle(tools.into, roll));
    m.aerial = aerial;
    fxShake.v = Math.max(0, fxShake.v - dt * 1.7);
    // The cockpit shows only while flying: the start and end cards sit on open space.
    if (cockpit.current) cockpit.current.visible = !aerial && (live || !!s.respawn);
    if (ship.current) {
      ship.current.visible = aerial && s.phase !== "down" && m.zoom < 0.45;
      ship.current.position.set(s.pos.x + ahead.x * CHASE_LEAD, s.pos.y + ahead.y * CHASE_LEAD, s.pos.z + ahead.z * CHASE_LEAD); ship.current.quaternion.copy(shipQ);
      // Perks on the craft: invincible floods it with the pilot's colour; invisible thins it to a ghost that shows faintly on each pulse.
      const paint = (card.current?.material as THREE.ShaderMaterial | undefined)?.uniforms;
      if (paint?.fade) {
        paint.fade.value = s.perk !== "ghost" ? 1 : calm ? 0.3 : 0.1 + 0.5 * Math.max(0, 1 - s.pulse / DF.ghostShow);
        paint.shine.value = s.perk === "armor" ? 0.9 + (calm ? 0 : Math.sin(s.t * 5) * 0.25) : 0;
        paint.bank.value = calm ? 0 : THREE.MathUtils.clamp(s.rates.r + s.rates.y, -1, 1);
        paint.drive.value = s.boosting ? 1 : Math.min(0.6, s.throttle * 0.6);
        paint.vein.value = calm ? 0.3 : 0.15 + 0.4 * (0.5 - 0.5 * Math.cos(s.t * VEIN_RATE));
        paint.damage.value = Math.max(0, 1 - s.hull / s.ship.hull);
      }
      if (aura.current) { aura.current.visible = s.perk === "armor"; aura.current.scale.setScalar(95 + (calm ? 0 : Math.sin(s.t * 5) * 9)); }
      // Linked wingman craft sliding up and locking underneath, plus the shared bubble shield snapping around both craft.
      if (wingman.current) {
        // From the glass seat the wingman's hull would fill the view whenever the seat turns, so it is drawn from above only.
        wingman.current.visible = s.linked && aerial;
        if (s.linked) {
          const lockIn = calm ? 1 : Math.min(1, dockElapsed / 0.55);
          const ease = 1 - Math.pow(1 - lockIn, 3);
          wingman.current.position.set(0, -14 - (1 - ease) * 28, -2 + (1 - ease) * 34);
          wingman.current.scale.setScalar(2.4);
        }
      }
      if (linkBubble.current) {
        linkBubble.current.visible = s.linked;
        if (s.linked) {
          const snap = calm ? 1 : Math.min(1, Math.max(0, (dockElapsed - 0.78) / 0.24));
          const ease = 1 - Math.pow(1 - snap, 3);
          const pulse = calm ? 0 : Math.sin(s.t * 4.2) * 1.4;
          linkBubble.current.scale.setScalar((36 + pulse) * (0.25 + 0.75 * ease));
          const mat = linkBubble.current.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.14 + dockFlash * 0.34;
        }
      }
      if (shipLight.current) shipLight.current.intensity = s.perk === "armor" ? 260 : s.perk === "ghost" ? 8 : 60;
      if (flames.current) flames.current.visible = s.perk !== "ghost";
      if (flames.current) flames.current.scale.setScalar(0.7 + Math.min(1.3, s.speed / 110) + (s.boosting ? 0.8 : 0) + Math.sin(s.t * 47) * 0.05);
      // The craft's own picture, seen from behind: it stays square to the camera and banks with the roll and into each turn.
      if (card.current) {
        const { lean, tip, into } = tools;
        lean.setFromQuaternion(tip.copy(chase).invert().multiply(shipQ), "YXZ");
        // The card sits inside the craft's group, so it stays at the group's centre and only undoes the group's turn to face the camera.
        // The backflip on the picture: it tips over the top (rising as it goes), then rolls level again.
        const flipped = s.flip > 0 && !calm ? 1 - s.flip / DF.flipTime : -1, over = Math.min(1, flipped / DF.flipLoop), level = Math.max(0, (flipped - DF.flipLoop) / (1 - DF.flipLoop));
        const bank = flipped < 0 ? lean.z + lean.y * 0.7 + roll : level * Math.PI;
        card.current.quaternion.copy(shipQ).invert();
        if (flipped < 0) card.current.position.set(0, 0, 0); else card.current.position.set(0, Math.sin(over * Math.PI) * 30, 0).applyQuaternion(cam.quaternion).applyQuaternion(card.current.quaternion);
        card.current.scale.set(1, flipped < 0 ? 1 : Math.cos(over * Math.PI) || 0.001, 1);
        card.current.quaternion.multiply(cam.quaternion).multiply(tip.setFromAxisAngle(into, bank));
        // Gun flashes on the barrels, so shots read from above where the tracers fly straight away from the eye.
        if (gunFlash.current) { gunFlash.current.quaternion.copy(card.current.quaternion); gunFlash.current.visible = s.fired > 0 || s.altFired > 0; gunFlash.current.children.forEach((spark, i) => spark.scale.setScalar((rig.calm ? 12 : 11 + ((s.t * gunLook(s.ship.craft).flash.rate + i * 1.7) % 1) * 9) * gunLook(s.ship.craft).flash.size)); }
      }
    }
    if (aim.current) {
      // The aiming circle rides on the point the guns will hit for the jet in the target box; with no jet it rests straight ahead.
      const sight = gunSight(s), far = aerial ? 420 : 2;
      if (sight) { aim.current.position.set(sight.x, sight.y, sight.z); aim.current.scale.setScalar(Math.max(aerial ? 30 : 0.13, cam.position.distanceTo(aim.current.position) * (aerial ? 0.06 : 0.065))); }
      else { const eye = aimQuat(s), sight = v.set(0, 0, -1).applyQuaternion(tools.q.set(eye.x, eye.y, eye.z, eye.w)); aim.current.position.set(s.pos.x + sight.x * far, s.pos.y + sight.y * far, s.pos.z + sight.z * far); aim.current.scale.setScalar(aerial ? 30 : s.linked ? 0.22 : 0.13); }
      // Drawn at the same size on screen with the sight up, so it stays a fine mark on a magnified target.
      if (m.zoom) aim.current.scale.multiplyScalar(1 - (1 - SIGHT.fov) * m.zoom);
      aim.current.quaternion.copy(cam.quaternion); (aim.current.material as THREE.MeshBasicMaterial).opacity = sight ? 1 : 0.55;
      if (hitConfirm.current) {
        hitConfirm.current.visible = live && m.contact > 0;
        hitConfirm.current.position.copy(aim.current.position); hitConfirm.current.quaternion.copy(cam.quaternion);
        hitConfirm.current.scale.copy(aim.current.scale).multiplyScalar(calm ? 1.15 : 1.15 + m.contact * 0.5);
        for (const child of hitConfirm.current.children) {
          const material = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
          material.color.set(m.kill ? "#ff8ad0" : "#ffffff"); material.opacity = calm ? 0.85 : Math.min(1, m.contact * 8);
        }
      }
    }
    m.kick += ((s.surge > 0 ? 1.5 : s.boosting ? 1 : 0) - m.kick) * (1 - Math.exp(-5 * dt));
    const fov = (m.baseFov + (calm ? 0 : m.kick * 7 + (s.linked ? 6 : 0) + (rig.warpFov ?? 0))) * (1 - (1 - SIGHT.fov) * m.zoom);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    // The cabin keeps filling the screen while the view widens (boost, speed gate, light speed) or narrows (target sight): only its width and
    // height follow the view angle. Scaling its depth too would push it away by the same amount and leave it small in the middle of the screen.
    if (skin.current) { const fill = Math.tan(THREE.MathUtils.degToRad(fov / 2)) / Math.tan(THREE.MathUtils.degToRad(m.baseFov / 2)); skin.current.scale.set(fill, fill, 1); }
    skyBox.current?.position.copy(cam.position);
    // The colour clouds of a country's galaxy drift slowly across its stars; they hold still for visitors who asked for less motion.
    if (veil.current && !calm) { veil.current.rotation.y += dt * 0.016; veil.current.rotation.x = 0.3 + Math.sin(veil.current.rotation.y * 0.7) * 0.08; }

    // Cockpit follows the head with a little lag, so turns, thrust and hits are felt.
    if (cockpit.current && sway.current) {
      cockpit.current.position.copy(cam.position); cockpit.current.quaternion.copy(cam.quaternion);
      const push = THREE.MathUtils.clamp((s.speed - m.speed) * 0.004, -0.03, 0.03); m.speed += (s.speed - m.speed) * (1 - Math.exp(-3 * dt));
      const shake = calm ? 0 : s.jolt * 0.035 + fxShake.v * 0.02 + dockPulse * 0.048;
      if (calm) { sway.current.rotation.set(0, 0, 0); sway.current.position.set(0, 0, 0); sway.current.scale.set(1, 1, 1); }
      else {
        if (s.linked) sway.current.rotation.set(0, 0, 0); else sway.current.rotation.set(s.rates.p * 0.03, -s.rates.y * 0.035, -s.rates.y * 0.06 - s.rates.r * 0.045);
        // Drawn as much oversize as its lean needs, so a hard turn never shows the edge of the cockpit picture, even on an upright phone.
        const cover = cockpitCover(layout, sway.current.rotation.z); sway.current.scale.set(cover, cover, 1);
        sway.current.position.set((Math.random() - 0.5) * shake, Math.sin(s.t * 1.7) * 0.004 + (Math.random() - 0.5) * shake, push);
      }
    }
    muzzles.current.forEach((sprite, i) => { if (sprite) { sprite.visible = (s.fired > 0 || s.altFired > 0) && !s.linked; sprite.material.rotation = s.t * 40 + i; const flare = gunLook(s.ship.craft).flash, core = (i > 1 ? 0.07 : 0.16) * flare.size; if (i < 2) sprite.material.color.copy(tools.flash); sprite.scale.setScalar(layout.imageW * core * (rig.calm ? 1 : 0.8 + ((s.t * flare.rate + i * 0.6) % 1) * 0.5)); } });
    if (flash.current) {
      const mat = flash.current.material as THREE.MeshBasicMaterial;
      const hitOpacity = live || s.phase === "down" ? s.jolt * 0.22 : 0;
      const lockOpacity = live ? dockFlash * 0.36 : 0;
      mat.opacity = Math.max(hitOpacity, lockOpacity);
      mat.color.set(lockOpacity > hitOpacity ? glow : s.joltKind ? "#ff2010" : PINK);
      flash.current.visible = mat.opacity > 0.01;
    }
    if (cabin.current) cabin.current.intensity = (s.perk === "armor" ? 5 : 0) + 1.1 + s.jolt * 2.4 + (s.fired > 0 || s.altFired > 0 ? 0.9 : 0);

    // Interceptors and their engine glows.
    if (enemies.current && glows.current) {
      const glow = glows.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < MAX_ENEMIES; i++) {
        const enemy = s.enemies[i];
        if (enemy) {
          o.position.set(enemy.pos.x, enemy.pos.y, enemy.pos.z); o.up.set(0, 1, 0);
          o.lookAt(enemy.pos.x + enemy.dir.x, enemy.pos.y + enemy.dir.y, enemy.pos.z + enemy.dir.z); o.rotateZ(-enemy.bank); o.scale.setScalar(JET_SHOWN);
          glow.setXYZ(i, enemy.pos.x - enemy.dir.x * 6.5 * JET_SHOWN, enemy.pos.y - enemy.dir.y * 6.5 * JET_SHOWN, enemy.pos.z - enemy.dir.z * 6.5 * JET_SHOWN);
        } else { o.position.set(0, 0, 0); o.scale.setScalar(0); glow.setXYZ(i, 0, -1e6, 0); }
        o.updateMatrix(); enemies.current.setMatrixAt(i, o.matrix);
        // A ring around each interceptor, shown only in the look-back window so a pursuer is easy to pick out.
        const ring = rings.current[i];
        if (ring) { ring.visible = !!enemy; if (enemy) { ring.position.set(enemy.pos.x, enemy.pos.y, enemy.pos.z); ring.scale.setScalar(Math.max(30, Math.hypot(enemy.pos.x - s.pos.x, enemy.pos.y - s.pos.y, enemy.pos.z - s.pos.z) * 0.09)); } }
      }
      enemies.current.instanceMatrix.needsUpdate = true; glow.needsUpdate = true;
      // Every jet's hull veins swell together, slowly.
      (enemies.current.material as THREE.MeshStandardMaterial).emissiveIntensity = calm ? 1.1 : 0.7 + 0.9 * (0.5 - 0.5 * Math.cos(s.t * VEIN_RATE));
    }
    if (bolts.current) {
      const look = gunLook(s.ship.craft);
      if (tools.plasma !== s.ship.plasma || tools.craft !== s.ship.craft) {
        tools.plasma = s.ship.plasma; tools.craft = s.ship.craft; tools.mine.set(s.ship.plasma);
        tools.main.set(s.ship.plasma).lerp(tools.tint.set(look.main.tint), look.main.mix); tools.side.set(s.ship.plasma).lerp(tools.tint.set(look.side.tint), look.side.mix);
        tools.flash.set(s.ship.plasma).lerp(tools.tint.set(look.flash.tint), look.flash.mix);
      }
      for (let i = 0; i < MAX_BOLTS; i++) {
        const bolt = s.bolts[i];
        if (bolt) {
          o.position.set(bolt.pos.x, bolt.pos.y, bolt.pos.z); o.up.set(0, 1, 0); o.lookAt(bolt.pos.x + bolt.vel.x, bolt.pos.y + bolt.vel.y, bolt.pos.z + bolt.vel.z);
          // Each craft's guns have their own streak shape and colour (looks only). Seen from above the pilot's shots are drawn bolder so they read past the craft; through the target sight the eye sits at the guns, so they keep their own size.
          const far = rig.view === "aerial" && bolt.mine ? 1 + 1.6 * (1 - m.zoom) : 1, style = bolt.mine ? (bolt.alt ? look.side : look.main) : null;
          const throb = style && !calm ? 1 + style.pulse * Math.sin(bolt.life * 46 + i) : 1, wide = (style ? style.wide * throb : 1.5) * far;
          o.scale.set(wide, wide, (style ? style.long : 1) * (far > 1 ? 1.6 : 1));
          bolts.current.setColorAt(i, style ? (bolt.alt ? tools.side : tools.main) : tools.theirs);
        } else { o.position.set(0, 0, 0); o.scale.setScalar(0); }
        o.updateMatrix(); bolts.current.setMatrixAt(i, o.matrix); cores.current?.setMatrixAt(i, o.matrix);
      }
      bolts.current.instanceMatrix.needsUpdate = true; if (cores.current) cores.current.instanceMatrix.needsUpdate = true; if (bolts.current.instanceColor) bolts.current.instanceColor.needsUpdate = true;
    }
    if (missiles.current && burn.current && trail.current) {
      // Laser torpedoes: a spinning lance of light with a white-hot tail and a wake of glowing plasma that fades out. No smoke in space.
      const fire = burn.current.geometry.attributes.position as THREE.BufferAttribute, place = trail.current.geometry.attributes.position as THREE.BufferAttribute, tint = trail.current.geometry.attributes.color as THREE.BufferAttribute, life = tools.trailLife, seed = tools.trailSeed;
      for (let i = 0; i < TRAIL; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt * (0.9 + seed[i] * 0.5);
        const heat = Math.max(0, life[i]), flame = Math.max(0, heat * 3 - 2), wake = heat * heat;
        tint.setXYZ(i, wake * 0.9 + flame * 0.6, wake * 0.16 + flame * 0.7, wake * 0.5 + flame * 0.6);
        if (life[i] <= 0) place.setXYZ(i, 0, -1e6, 0);
      }
      // The last slots are enemy torpedoes: bigger, so one closing from behind is easy to see in the look-back.
      const own = MAX_MISSILES - MAX_TORPS;
      for (let i = 0; i < MAX_MISSILES; i++) {
        const torp = i >= own ? s.torpedoes[i - own] : undefined, mine = i < own ? s.missilesOut[i] : undefined;
        const missile = torp ? { pos: torp.pos, dir: torp.dir, speed: DF.torpSpeed } : mine;
        const ring = i >= own ? torpRings.current[i - own] : null;
        if (ring) {
          ring.visible = !!torp && !torp.spent && live;
          const far = torp ? Math.hypot(torp.pos.x - s.pos.x, torp.pos.y - s.pos.y, torp.pos.z - s.pos.z) : 0;
          if (torp) { ring.position.set(torp.pos.x, torp.pos.y, torp.pos.z); ring.scale.setScalar(Math.max(16, far * 0.11) * (calm ? 1 : 1 + Math.sin(s.t * 16) * 0.12)); ring.material.rotation = calm ? 0 : s.t * 2; }
          // A hot glow on the torpedo itself, kept large enough to pick out while it is still far behind.
          const hot = torpGlows.current[i - own];
          if (hot) { hot.visible = ring.visible; if (torp) { hot.position.set(torp.pos.x, torp.pos.y, torp.pos.z); hot.scale.setScalar(Math.max(16, far * 0.07) * (calm ? 1 : 1 + Math.sin(s.t * 30) * 0.15)); } }
        }
        if (missile) {
          const big = torp ? 3.6 : mine!.blast > 0 ? 1.7 : 1;
          o.position.set(missile.pos.x, missile.pos.y, missile.pos.z); o.up.set(0, 1, 0); o.lookAt(missile.pos.x + missile.dir.x, missile.pos.y + missile.dir.y, missile.pos.z + missile.dir.z); o.rotateZ(s.t * 5 + i); o.scale.setScalar(big);
          const tx = missile.pos.x - missile.dir.x * 3.4 * big, ty = missile.pos.y - missile.dir.y * 3.4 * big, tz = missile.pos.z - missile.dir.z * 3.4 * big;
          fire.setXYZ(i, tx, ty, tz);
          for (let k = 0; k < (torp ? 4 : 2); k++) {
            const slot = m.puff = (m.puff + 1) % TRAIL, back = k * missile.speed * dt * (torp ? 0.25 : 0.5), wobble = 0.5 * big;
            life[slot] = 1; place.setXYZ(slot, tx - missile.dir.x * back + (Math.random() - 0.5) * wobble, ty - missile.dir.y * back + (Math.random() - 0.5) * wobble, tz - missile.dir.z * back + (Math.random() - 0.5) * wobble);
          }
        } else { o.position.set(0, 0, 0); o.scale.setScalar(0); fire.setXYZ(i, 0, -1e6, 0); }
        o.updateMatrix(); missiles.current.setMatrixAt(i, o.matrix);
      }
      missiles.current.instanceMatrix.needsUpdate = true; fire.needsUpdate = true; place.needsUpdate = true; tint.needsUpdate = true;
    }
    if (shards.current) {
      for (let i = 0; i < MAX_SHARDS; i++) {
        const shard = s.shards[i];
        if (shard) { o.position.set(shard.pos.x, shard.pos.y, shard.pos.z); o.up.set(0, 1, 0); o.lookAt(shard.pos.x + shard.dir.x, shard.pos.y + shard.dir.y, shard.pos.z + shard.dir.z); o.rotateZ(s.t * 9 + i); o.rotateX(s.t * 4 + i * 2); o.scale.setScalar(3.2 + (i % 3) * 1.1); }
        else { o.position.set(0, 0, 0); o.scale.setScalar(0); }
        o.updateMatrix(); shards.current.setMatrixAt(i, o.matrix);
      }
      shards.current.instanceMatrix.needsUpdate = true;
    }
    if (debris.current) {
      // Fast debris flying at the fighter: tumbling hot rock.
      for (let i = 0; i < MAX_DEBRIS; i++) {
        const chunk = s.debris[i];
        if (chunk) { o.position.set(chunk.pos.x, chunk.pos.y, chunk.pos.z); o.rotation.set(chunk.seed * 6 + s.t * 5, chunk.seed * 17 + s.t * 3.4, chunk.seed * 29); o.scale.set(chunk.r * 0.8, chunk.r * 1.15, chunk.r * 0.95); }
        else { o.position.set(0, 0, 0); o.scale.setScalar(0); }
        o.updateMatrix(); debris.current.setMatrixAt(i, o.matrix);
      }
      debris.current.instanceMatrix.needsUpdate = true;
    }
    if (perkGlows.current) {
      // A gold beacon on the few asteroids that hide a perk, so a pilot can pick one out against the galaxy.
      const beacon = perkGlows.current.geometry.attributes.position as THREE.BufferAttribute; let lit = 0;
      for (const rock of s.rocks) { if (rock.perk && lit < MAX_PERKS) beacon.setXYZ(lit++, rock.pos.x, rock.pos.y, rock.pos.z); }
      for (; lit < MAX_PERKS; lit++) beacon.setXYZ(lit, 0, -1e6, 0);
      beacon.needsUpdate = true;
    }
    if (rocks.current) {
      for (let i = 0; i < DF.rocks; i++) {
        const rock = s.rocks[i];
        // From above, an asteroid sitting between the camera and the craft would fill the screen, so it is left undrawn until it is clear.
        let blocks = false;
        if (rock && aerial) {
          const a = cam.position, bx = s.pos.x - a.x, by = s.pos.y - a.y, bz = s.pos.z - a.z, k = THREE.MathUtils.clamp(((rock.pos.x - a.x) * bx + (rock.pos.y - a.y) * by + (rock.pos.z - a.z) * bz) / (bx * bx + by * by + bz * bz || 1), 0, 1);
          blocks = Math.hypot(rock.pos.x - a.x - bx * k, rock.pos.y - a.y - by * k, rock.pos.z - a.z - bz * k) < rock.r * 1.3 + 9;
        }
        if (rock && !blocks) {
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
      // Each mote is a short streak drawn back along the craft's path: the faster the flight, the longer the streak.
      const streak = calm ? 0.5 : 0.5 + Math.max(0, s.speed - 25) * (s.boosting ? 0.11 : 0.06);
      for (let i = 0; i < DUST; i++) {
        const x = s.pos.x + wrap(seed[i * 3] - s.pos.x), y = s.pos.y + wrap(seed[i * 3 + 1] - s.pos.y), z = s.pos.z + wrap(seed[i * 3 + 2] - s.pos.z);
        place.setXYZ(i * 2, x, y, z); place.setXYZ(i * 2 + 1, x - ahead.x * streak, y - ahead.y * streak, z - ahead.z * streak);
      }
      place.needsUpdate = true; (dust.current.material as THREE.LineBasicMaterial).opacity = 0.28 + Math.min(0.4, s.speed / 320);
    }

    // Target bracket in space.
    const target = s.enemies.find(enemy => enemy.id === s.lockId);
    if (bracket.current) {
      bracket.current.visible = !!target && live;
      if (target) {
        const gap = v.set(target.pos.x - s.pos.x, target.pos.y - s.pos.y, target.pos.z - s.pos.z).length();
        bracket.current.position.set(target.pos.x, target.pos.y, target.pos.z); bracket.current.quaternion.copy(cam.quaternion);
        // Third weapon off: a faint turning marker. Switched on: a steady green box that closes in, then turns red when locked.
        const paint = bracket.current.material as THREE.MeshBasicMaterial;
        if (!s.armed) bracket.current.rotateZ(s.t * 3);
        bracket.current.scale.setScalar(Math.max(22, gap * 0.075) * (s.armed ? 1.7 - 0.7 * s.lock + (s.lock >= 1 && !calm ? Math.sin(s.t * 14) * 0.06 : 0) : 1.9));
        paint.color.copy(!s.armed ? tools.seeking : s.lock >= 1 ? tools.locked : tools.tracking); paint.opacity = s.armed ? 1 : 0.4;
      }
    }
    // A fast-flight asteroid warning is attached to the rock itself, so the pilot can shoot the thing being marked.
    if (hazard.current) {
      const warning = s.hazard;
      hazard.current.visible = !!warning && live;
      if (warning) {
        const gap = v.set(warning.pos.x - s.pos.x, warning.pos.y - s.pos.y, warning.pos.z - s.pos.z).length();
        hazard.current.position.set(warning.pos.x, warning.pos.y, warning.pos.z);
        hazard.current.scale.setScalar(Math.max(28, Math.min(180, gap * 0.08)));
        (hazard.current.material as THREE.SpriteMaterial).opacity = calm ? 0.9 : 0.72 + 0.28 * Math.sin(s.t * 6);
      }
    }

    // Dashboard instruments.
    if (shieldBar.current) shieldBar.current.scale.x = Math.max(0.001, s.shield / s.ship.shield);
    if (hullBar.current) hullBar.current.scale.x = Math.max(0.001, s.hull / s.ship.hull);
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
      art.flagCanvas.getContext("2d")!.drawImage(paintFlag(rig.stationFlag ?? rig.flag), 0, 0); art.flag.needsUpdate = true;
    }
    if (!m.ready && pinkPhoto && scene.environment && scene.getObjectByName("combat-cockpit-interior")) { m.ready = true; onReady(); }
  });

  // Rear view: a second look straight back from the craft, drawn into its on-screen frame.
  const rearCam = useMemo(() => new THREE.PerspectiveCamera(38, 2.2, 1, 9000), []);
  // The film finish: bloom, grade, vignette and grain over the whole view. Devices that cannot keep up get the plain picture.
  const cinema = useMemo(() => makeCinema(gl, scene, camera, { phone: window.matchMedia?.("(pointer: coarse)").matches ?? false, calm: rig.calm }), [gl, scene, camera, rig.calm]);
  useEffect(() => () => cinema.dispose(), [cinema]);
  useEffect(() => { cinema.resize(size.width, size.height); }, [cinema, size.width, size.height]);
  useFrame(({ gl, scene }, delta) => {
    if (!cinema.draw(delta)) gl.render(scene, camera);
    const frame = rig.rearFrame, open = !rig.clean && rearOpen(rig.controls, rig.state);
    // Opened by itself it is a small mirror that leaves the flying view clear; held open by the pilot it is the large look-back.
    if (frame) { frame.style.visibility = open ? "visible" : "hidden"; const held = rearHeld(rig.controls) ? "1" : "0"; if (frame.dataset.held !== held) frame.dataset.held = held; }
    if (!frame || !open) return;
    const box = frame.getBoundingClientRect(), view = gl.domElement.getBoundingClientRect();
    if (box.width < 8 || box.height < 8) return;
    const x = box.left - view.left, y = view.bottom - box.bottom;
    rearCam.aspect = box.width / box.height; rearCam.updateProjectionMatrix();
    // A linked gunner's look back is behind where the seat is turned, not behind the wingman's nose.
    const st = rig.state, back = aimQuat(st); rearCam.quaternion.set(back.x, back.y, back.z, back.w); rearCam.position.set(0, 0, rig.view === "aerial" ? 16 : 0).applyQuaternion(rearCam.quaternion); rearCam.position.x += st.pos.x; rearCam.position.y += st.pos.y; rearCam.position.z += st.pos.z;
    // The mirror follows the danger: the nearest missile in flight, or before that the jet locking on. With neither it looks straight back.
    let danger: { x: number; y: number; z: number } | undefined, near = Infinity;
    for (const torp of st.torpedoes) { if (torp.spent || torp.life <= 0) continue; const gap = Math.hypot(torp.pos.x - st.pos.x, torp.pos.y - st.pos.y, torp.pos.z - st.pos.z); if (gap < near) { near = gap; danger = torp.pos; } }
    if (!danger && st.threat) danger = st.enemies.find(enemy => enemy.id === st.threat!.id)?.pos;
    if (danger) { rearCam.up.set(0, 1, 0).applyQuaternion(rearCam.quaternion); rearCam.lookAt(danger.x, danger.y, danger.z); } else rearCam.rotateY(Math.PI);
    rearCam.updateMatrixWorld();
    // The cockpit belongs to the forward view only, so it never fills a mirror that has turned to follow a missile ahead.
    const seat = cockpit.current, seated = seat?.visible ?? false; if (seat) seat.visible = false;
    gl.setViewport(x, y, box.width, box.height); gl.setScissor(x, y, box.width, box.height); gl.setScissorTest(true);
    if (marks.current) marks.current.visible = true;
    // The look-back frame is small, so the country markers are drawn larger there to show who is on the pilot's tail.
    pins.current?.children.forEach(pin => pin.scale.set(PIN_SCALE.rear[0], PIN_SCALE.rear[1], 1));
    gl.render(scene, rearCam);
    if (seat) seat.visible = seated;
    pins.current?.children.forEach(pin => pin.scale.set(PIN_SCALE.main[0], PIN_SCALE.main[1], 1));
    if (marks.current) marks.current.visible = false;
    gl.setScissorTest(false); gl.setViewport(0, 0, view.width, view.height);
  }, 1);

  const holo = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide } as const;
  const glassZ = -COCKPIT_DISTANCE + 0.008;

  return <>
    {/* One hard warm sun and a pink light off the galaxy from the far side: metal and rock get a lit face, a dark face and a pink edge. */}
    <ambientLight color="#c9b3e6" intensity={0.34} />
    <hemisphereLight color={worn && skyPalette ? skyPalette.glow : "#ffb3dd"} groundColor="#1a0626" intensity={0.5} />
    <directionalLight color="#fff1e6" intensity={2.5} position={[0.55, 0.8, 0.6]} />
    <directionalLight color={worn && skyPalette ? skyPalette.primary : "#ff4fb0"} intensity={1.25} position={[-0.6, -0.25, -0.8]} />
    <Environment resolution={64} frames={1}>
      <Lightformer intensity={3} color="#ff5cb8" position={[0, 4, -6]} scale={[12, 6, 1]} />
      <Lightformer intensity={1.2} color="#8a5cff" position={[-6, 0, 2]} rotation-y={Math.PI / 2} scale={[10, 6, 1]} />
      <Lightformer intensity={0.8} color="#ffffff" position={[5, 2, 3]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
    </Environment>

    {/* The pink galaxy: the wrapped sky and its stars. It travels with the pilot and can never be reached. */}
    <group ref={skyBox}>
      {photo
        ? <mesh renderOrder={-10} rotation={[0.3, 0.9, 0.12]}><sphereGeometry args={[4200, 64, 32]} /><meshBasicMaterial map={photo} color={SKY_DIM} side={THREE.BackSide} depthWrite={false} toneMapped={false} fog={false} /></mesh>
        : <mesh renderOrder={-10}><sphereGeometry args={[4200, 40, 20]} /><meshBasicMaterial map={art.sky} side={THREE.BackSide} depthWrite={false} toneMapped={false} fog={false} /></mesh>}
      {/* A country's galaxy only: clouds of its colours laid over the stars as light, drifting slowly. */}
      {worn && <mesh ref={veil} renderOrder={-9.6} rotation={[0.3, 2.1, -0.2]}><sphereGeometry args={[4120, 48, 24]} /><meshBasicMaterial map={worn.veil} transparent opacity={0.42} blending={THREE.AdditiveBlending} side={THREE.BackSide} depthWrite={false} depthTest={false} toneMapped={false} fog={false} /></mesh>}
      {/* The sun the key light comes from: a hot core inside a wide soft glare, so lit faces have a visible source. */}
      <sprite position={[2194, 3191, 2393]} scale={[2300, 2300, 1]} renderOrder={-9}><spriteMaterial map={art.dot} color="#ffb98a" opacity={0.2} blending={THREE.AdditiveBlending} depthWrite={false} depthTest={false} toneMapped={false} fog={false} /></sprite>
      <sprite position={[2194, 3191, 2393]} scale={[430, 430, 1]} renderOrder={-9}><spriteMaterial map={art.dot} color="#fff6e8" blending={THREE.AdditiveBlending} depthWrite={false} depthTest={false} toneMapped={false} fog={false} /></sprite>
      <points geometry={stars} material={starMaterial} renderOrder={-9} />
    </group>

    {/* DTT's pink globe with the launch countdown above it: a real place the pilot can fly to and circle. */}
    <DttGlobe rig={rig} dot={art.dot} jet={art.enemy} skin={art.jetSkin} />

    {/* The home station, flying the pilot's flag, with fighters launching and landing. The pilot can fly to it and around it. */}
    <Suspense fallback={null}><Station rig={rig} jet={art.enemy} skin={art.jetSkin} dot={art.dot} flag={art.flag} sector={sector} grow={grow} glow={colors?.[0]} /></Suspense>

    {/* Health and ammo hubs on the outer edge: they catch a craft, shield it, repair and rearm it. */}
    <HealthHubs rig={rig} dot={art.dot} />
    <Objective rig={rig} dot={art.dot} />
    {/* Explore flight: country wormholes on the outer edge with their billboards, the feed screen and landing pad, and the light-speed jump. */}
    <Suspense fallback={null}><Wormholes rig={rig} dot={art.dot} colors={colors} /></Suspense>
    {/* Explore flight: the big DTT parts ships with their landing decks and the jets coming and going. */}
    <PartsShips rig={rig} dot={art.dot} jet={art.enemy} skin={art.jetSkin} colors={colors} />

    {/* Explore flight: shuttles on trade lanes, speed gates, crystals and target drones, drifting rocks and dust, and holograms over open pads. */}
    <GalaxyLife rig={rig} dot={art.dot} colors={colors} />

    <lineSegments ref={dust} frustumCulled={false}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[new Float32Array(DUST * 6), 3]} /></bufferGeometry>
      <lineBasicMaterial color={worn && skyPalette ? skyPalette.glow : "#ffd6ee"} transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </lineSegments>

    {/* Blasts, smoke, hull plates and engine trails. */}
    <CombatFx rig={rig} dot={art.dot} />

    <instancedMesh ref={rocks} args={[art.rock, undefined, DF.rocks]} frustumCulled={false}>
      <meshStandardMaterial map={art.stone} color="#6f666c" bumpMap={art.stone} bumpScale={2.4} emissiveMap={art.seams} emissive="#ff3fa4" emissiveIntensity={1.9} roughness={0.95} metalness={0.04} envMapIntensity={0.55} />
    </instancedMesh>
    <instancedMesh ref={debris} args={[art.rock, undefined, MAX_DEBRIS]} frustumCulled={false}>
      <meshStandardMaterial map={art.stone} color="#b8a59a" bumpMap={art.stone} bumpScale={2.4} emissive="#ff5a1e" emissiveIntensity={0.85} roughness={0.9} metalness={0.05} envMapIntensity={0.4} />
    </instancedMesh>
    <points ref={perkGlows} frustumCulled={false}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[new Float32Array(MAX_PERKS * 3).fill(-1e6), 3]} /></bufferGeometry>
      <pointsMaterial map={art.dot} color="#ffc64a" size={34} sizeAttenuation transparent opacity={0.8} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
    <instancedMesh ref={enemies} args={[art.enemy, undefined, MAX_ENEMIES]} frustumCulled={false}>
      <meshStandardMaterial vertexColors map={art.jetSkin} bumpMap={art.jetRelief} bumpScale={0.65} roughness={0.28} metalness={0.72} envMapIntensity={1.9} emissive="#ffffff" emissiveMap={art.jetLights} emissiveIntensity={1.1} side={THREE.DoubleSide} />
    </instancedMesh>
    <points ref={glows} frustumCulled={false}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[new Float32Array(MAX_ENEMIES * 3), 3]} /></bufferGeometry>
      <pointsMaterial map={art.dot} color="#ff4a26" size={16} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
    {/* Laser bolts: an even beam of coloured light around a white-hot core. */}
    <instancedMesh ref={bolts} args={[art.tracer, undefined, MAX_BOLTS]} frustumCulled={false}>
      <meshBasicMaterial blending={THREE.AdditiveBlending} transparent depthWrite={false} toneMapped={false} />
    </instancedMesh>
    <instancedMesh ref={cores} args={[art.core, undefined, MAX_BOLTS]} frustumCulled={false}>
      <meshBasicMaterial color="#ffffff" blending={THREE.AdditiveBlending} transparent depthWrite={false} toneMapped={false} />
    </instancedMesh>
    <instancedMesh ref={missiles} args={[art.missile, undefined, MAX_MISSILES]} frustumCulled={false}>
      <meshBasicMaterial vertexColors blending={THREE.AdditiveBlending} transparent depthWrite={false} toneMapped={false} />
    </instancedMesh>
    <points ref={burn} frustumCulled={false}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[new Float32Array(MAX_MISSILES * 3).fill(-1e6), 3]} /></bufferGeometry>
      <pointsMaterial map={art.dot} color="#ffd6f0" size={3.6} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
    <points ref={trail} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[new Float32Array(TRAIL * 3).fill(-1e6), 3]} />
        <bufferAttribute attach="attributes-color" args={[new Float32Array(TRAIL * 3), 3]} />
      </bufferGeometry>
      <pointsMaterial map={art.dot} vertexColors size={2.4} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>

    {/* The pilot's own craft, seen only in the view from above. Its lights and engine glow take the pilot's neon colour. */}
    <group ref={ship} visible={false}>
      <pointLight ref={shipLight} color={glow} intensity={60} distance={40} decay={1.6} position={[0, 4, 4]} />
      <sprite ref={aura} visible={false} scale={[95, 95, 1]} renderOrder={1}><spriteMaterial map={art.dot} color={glow} opacity={0.75} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
      <group ref={flames} position={[0, -1, 9]}>
        <sprite scale={[20, 20, 1]} renderOrder={-1}><spriteMaterial map={art.dot} color={glow} opacity={0.45} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
      </group>
      <Suspense fallback={null}><CraftChase ref={card} craft={craft} glow={glow} /></Suspense>
      <mesh ref={wingman} visible={false} geometry={art.enemy} rotation={[0, Math.PI, 0]} renderOrder={1}>
        <meshStandardMaterial vertexColors map={art.jetSkin} bumpMap={art.jetRelief} bumpScale={0.65} roughness={0.28} metalness={0.72} envMapIntensity={1.9} emissive="#ffffff" emissiveMap={art.jetLights} emissiveIntensity={1.3} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={linkBubble} visible={false} renderOrder={4}>
        <sphereGeometry args={[1, 24, 18]} />
        <meshBasicMaterial color={glow} transparent opacity={0.16} wireframe blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={gunFlash} visible={false}>{[-1, 1].map(side => <sprite key={side} position={[side * 5.2, 16, 0.6]} renderOrder={3}><spriteMaterial map={art.dot} color="#fff3fb" transparent blending={THREE.AdditiveBlending} depthTest={false} depthWrite={false} toneMapped={false} /></sprite>)}</group>
    </group>
    <FlagPins ref={pins} rig={rig} count={MAX_ENEMIES} />
    <group ref={marks} visible={false}>
      {Array.from({ length: MAX_ENEMIES }, (_, i) => <sprite key={i} ref={node => { rings.current[i] = node; }} visible={false} renderOrder={7}><spriteMaterial map={art.lock} color="#ff5a4a" transparent depthTest={false} depthWrite={false} toneMapped={false} /></sprite>)}
    </group>
    {/* A red warning ring on every enemy torpedo still chasing the fighter, in the main view and the look-back alike. */}
    {Array.from({ length: MAX_TORPS }, (_, i) => <sprite key={i} ref={node => { torpRings.current[i] = node; }} visible={false} renderOrder={8}><spriteMaterial map={art.lock} color="#ff2a2a" transparent depthTest={false} depthWrite={false} toneMapped={false} /></sprite>)}
    {Array.from({ length: MAX_TORPS }, (_, i) => <sprite key={i} ref={node => { torpGlows.current[i] = node; }} visible={false} renderOrder={7}><spriteMaterial map={art.dot} color="#ff6a2a" transparent blending={THREE.AdditiveBlending} depthTest={false} depthWrite={false} toneMapped={false} /></sprite>)}
    <mesh ref={aim} renderOrder={6}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={art.cross} color={glow} {...holo} depthTest={false} /></mesh>
    {/* Asteroid debris: tumbling chunks of the broken rock, their crystal seams still glowing, so they read as they fly past. */}
    <instancedMesh ref={shards} args={[art.rock, undefined, MAX_SHARDS]} frustumCulled={false}>
      <meshStandardMaterial map={art.stone} color="#8d8088" bumpMap={art.stone} bumpScale={2.4} emissiveMap={art.seams} emissive="#ff5fb8" emissiveIntensity={3.2} roughness={0.9} metalness={0.05} envMapIntensity={0.6} />
    </instancedMesh>
    <points ref={sparks} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[new Float32Array(MAX_SPARKS * 3), 3]} />
        <bufferAttribute attach="attributes-color" args={[new Float32Array(MAX_SPARKS * 3), 3]} />
      </bufferGeometry>
      <pointsMaterial map={art.dot} vertexColors size={4.2} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
    <mesh ref={bracket} visible={false} renderOrder={5}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={art.lock} transparent depthTest={false} depthWrite={false} toneMapped={false} /></mesh>
    <sprite ref={hazard} visible={false} renderOrder={6}><spriteMaterial map={art.lock} color="#ffb020" transparent opacity={0.9} depthTest={false} depthWrite={false} toneMapped={false} /></sprite>
    {/* Four clear contact ticks hug the existing target sight; no extra text or control clutter. */}
    <group name="combat-hit-confirm" ref={hitConfirm} visible={false} renderOrder={8}>
      <mesh geometry={art.contact}><meshBasicMaterial color="#ffffff" transparent depthTest={false} depthWrite={false} toneMapped={false} /></mesh>
    </group>

    {/* The craft's cockpit rides with the camera in the cockpit view and is put away in the view from above. */}
    <group ref={cockpit}>
      <mesh ref={flash} position={[0, 0, -0.55]} visible={false} renderOrder={7}><planeGeometry args={[4, 4]} /><meshBasicMaterial color={PINK} transparent opacity={0} blending={THREE.AdditiveBlending} depthTest={false} depthWrite={false} toneMapped={false} /></mesh>
      <group ref={sway}>
        <pointLight ref={cabin} color={glow} intensity={1.1} distance={4} decay={1.5} position={[0, 0.05, -0.35]} />
        <pointLight color="#dce8ff" intensity={2.2} distance={3} decay={1.2} position={[0, 0.12, 0.15]} />
        <group ref={skin}>
          <Suspense fallback={null}><DetailedCockpit layout={layout} glow={glow} rig={rig} /></Suspense>
          {!linked && <Suspense fallback={null}><HaloControls layout={layout} rig={rig} glow={glow} /></Suspense>}

          {/* Live muzzle flashes sit on the detailed nose cannons. */}
          {[-1, 1].map((side, index) => <sprite key={side} ref={node => { muzzles.current[index] = node; }} position={[side * layout.muzzleX, layout.muzzleY, glassZ + 0.004]} scale={[layout.imageW * 0.09, layout.imageW * 0.09, 1]} visible={false} renderOrder={6}>
            <spriteMaterial map={art.dot} color={glow} blending={THREE.AdditiveBlending} depthTest={false} depthWrite={false} toneMapped={false} />
          </sprite>)}
          {/* White-hot core inside each flash, so every craft fires with the same punch. */}
          {[-1, 1].map((side, index) => <sprite key={`core${side}`} ref={node => { muzzles.current[index + 2] = node; }} position={[side * layout.muzzleX, layout.muzzleY, glassZ + 0.004]} scale={[layout.imageW * 0.09, layout.imageW * 0.09, 1]} visible={false} renderOrder={7}>
            <spriteMaterial map={art.dot} color="#ffffff" blending={THREE.AdditiveBlending} depthTest={false} depthWrite={false} toneMapped={false} />
          </sprite>)}

          {/* Floating cyan glass: shield, hull, heat and missile state remain live. */}
          <group position={[-layout.holoX, layout.holoY, glassZ]} rotation={[0, 0.22, 0.025]} renderOrder={5}>
            <mesh><planeGeometry args={[layout.holoW, layout.holoH]} /><meshBasicMaterial map={art.left} {...holo} /></mesh>
            <group position={[-layout.holoW * 0.24, layout.holoH * 0.17, 0.002]} scale={[layout.holoW * 0.52, layout.holoH * 0.095, 1]}><mesh ref={shieldBar} geometry={art.bar}><meshBasicMaterial color={HOLO} {...holo} /></mesh></group>
            <group position={[-layout.holoW * 0.24, -layout.holoH * 0.18, 0.002]} scale={[layout.holoW * 0.52, layout.holoH * 0.095, 1]}><mesh ref={hullBar} geometry={art.bar}><meshBasicMaterial color={PINK} {...holo} /></mesh></group>
            <mesh position={[layout.holoW * 0.3, 0, 0.003]}><torusGeometry args={[layout.holoW * 0.12, layout.holoW * 0.006, 5, 32]} /><meshBasicMaterial color={glow} {...holo} /></mesh>
          </group>
          <group position={[layout.holoX, layout.holoY, glassZ]} rotation={[0, -0.22, -0.025]} renderOrder={5}>
            <mesh><planeGeometry args={[layout.holoW, layout.holoH]} /><meshBasicMaterial map={rightPanel} {...holo} /></mesh>
            <group position={[-layout.holoW * 0.24, layout.holoH * 0.17, 0.002]} scale={[layout.holoW * 0.52, layout.holoH * 0.095, 1]}><mesh ref={heatBar} geometry={art.bar}><meshBasicMaterial color={HOLO} {...holo} /></mesh></group>
            {Array.from({ length: MAX_PIPS }, (_, i) => i).map(i => <mesh key={i} ref={node => { pips.current[i] = node; }} position={[layout.holoW * 0.02 + i * layout.holoW * 0.058, -layout.holoH * 0.18, 0.002]}><planeGeometry args={[layout.holoW * 0.04, layout.holoH * 0.14]} /><meshBasicMaterial color={PINK} {...holo} /></mesh>)}
            <mesh position={[layout.holoW * 0.3, 0, 0.003]}><torusGeometry args={[layout.holoW * 0.12, layout.holoW * 0.006, 5, 32]} /><meshBasicMaterial color={glow} {...holo} /></mesh>
          </group>

          {/* Wave, kills and throttle share the right recessed screen. */}
          <group position={[layout.dashX, layout.dashY, glassZ + 0.002]} renderOrder={5}>
            <mesh><planeGeometry args={[layout.dashW, layout.dashW * 0.55]} /><meshBasicMaterial map={art.dash} {...holo} /></mesh>
            <group position={[-layout.dashW * 0.2, -layout.dashW * 0.15, 0.002]} scale={[layout.dashW * 0.62, layout.dashW * 0.065, 1]}><mesh ref={throttleBar} geometry={art.bar}><meshBasicMaterial color={HOLO} {...holo} /></mesh></group>
          </group>

          {/* The live 3D radar sits inside the central armored display. */}
          <group position={[0, layout.radarY, glassZ + 0.003]} rotation={[-0.16, 0, 0]} scale={layout.radarScale} renderOrder={5}>
            <mesh><sphereGeometry args={[0.075, 20, 14]} /><meshBasicMaterial color={HOLO} transparent opacity={0.045} {...holo} /></mesh>
            <group ref={radar}>
              {[[0, 0, 0], [Math.PI / 2, 0, 0], [0, Math.PI / 2, 0]].map((turn, i) => <mesh key={i} rotation={turn as Vec}><torusGeometry args={[0.075, 0.0012, 4, 40]} /><meshBasicMaterial color={HOLO} {...holo} /></mesh>)}
            </group>
            <mesh><sphereGeometry args={[0.005, 8, 6]} /><meshBasicMaterial color="#ffffff" {...holo} /></mesh>
            <instancedMesh ref={blips} args={[undefined, undefined, MAX_ENEMIES]} frustumCulled={false}><sphereGeometry args={[0.006, 8, 6]} /><meshBasicMaterial color="#ff3020" {...holo} /></instancedMesh>
          </group>

          {/* Three mechanical dashboard keys reflect the selected power route. */}
          <group position={[0, layout.powerY, glassZ + 0.003]} renderOrder={5}>
            {[0, 1, 2].map(i => <mesh key={i} ref={node => { tiles.current[i] = node; }} position={[(i - 1) * layout.powerW * 1.12, 0, 0]}><planeGeometry args={[layout.powerW, layout.powerW * 0.5]} /><meshBasicMaterial map={art.power[i]} {...holo} /></mesh>)}
          </group>
        </group>
      </group>
    </group>
  </>;
}

/** The 3D view: from the pilot's seat, or from above and behind the craft. */
export default function DogfightScene({ rig, onReady, sector, grow, country, sky }: { rig: Rig; onReady: () => void; sector?: string; grow?: number; country?: string | null; sky?: string | null }) {
  const dpr = useMemo(() => Math.min(window.devicePixelRatio || 1, 2), []);
  return <Canvas dpr={dpr} gl={{ antialias: true, powerPreference: "high-performance" }} camera={{ fov: 60, near: 0.5, far: 5000 }} style={{ position: "absolute", inset: 0 }}>
    <World rig={rig} onReady={onReady} sector={sector} grow={grow} country={country} sky={sky} />
  </Canvas>;
}
