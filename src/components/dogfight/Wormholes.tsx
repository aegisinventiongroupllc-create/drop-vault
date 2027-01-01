import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import picture from "@/assets/cockpit/dtt-wormhole.webp.asset.json";
import boardFrame from "@/assets/cockpit/dtt-billboard-frame.webp.asset.json";
import towerFrame from "@/assets/cockpit/dtt-feed-tower.webp.asset.json";
import padPicture from "@/assets/cockpit/dtt-landing-pad.webp.asset.json";
import type { Rig } from "@/lib/dogfightControls";
import { WARP } from "@/lib/dogfight";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { getAutoLang } from "@/lib/siteTranslate";
import { uiTranslation } from "@/lib/uiTranslation";
import { SCREEN as FEED_SCREEN } from "@/lib/spaceFeed";
import { paintArms, paintFlow, tintNeon } from "@/lib/dogfightArt";
import { swirlFlow } from "@/lib/countryColors";

/** Three flag colours of the country being visited; null keeps DTT's own pink and the rainbow jump. */
type Colors = readonly [string, string, string] | null;
const faded = (hex: string, alpha: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`; };

// The owner wants all of this huge: a wormhole fills the sky up close, and the billboards and screen read from far away.
const SWIRL = WARP.r * 4.4, BOARD = [1180, 553] as const, TV = 1200 / FEED_SCREEN.width, SCREEN = [1200, (FEED_SCREEN.head + FEED_SCREEN.view) * TV] as const, HEAD = FEED_SCREEN.head * TV, ROLL = 46, TUNNEL = { r: 70, length: 2200 } as const, RINGS = 7;
const GATES = WARP.gates + 1;
/** The feed screen is the giant of every sector: this many times the size of anything else floating there (the owner's rule). It stands far behind the landing pad so the whole of it can be seen. */
const TV_BIG = 5, TV_REACH = 3900;
/**
 * The photographed structures the displays sit in. Each frame picture has a dark display; these say how much of the picture that display
 * takes and how far above the picture's middle it sits, so the frame is sized and placed around a display of any size.
 */
const BOARD_FRAME = { wide: 1 / 0.7233, tall: 1 / 0.609, lift: 0.0108 } as const, TOWER_FRAME = { wide: 1 / 0.5264, tall: 1 / 0.6361, lift: 0.0436 } as const;
const BOARD_OUT = [BOARD[0] * BOARD_FRAME.wide, BOARD[1] * BOARD_FRAME.tall] as const, TOWER_OUT = [SCREEN[0] * TOWER_FRAME.wide, SCREEN[1] * TOWER_FRAME.tall] as const;
/** A picture that may arrive late or not at all: nothing is drawn until it loads, and a failed load never takes the game down. */
export function usePicture(url: string, colors: Colors = null, wait = 0): THREE.Texture {
  const source = useRef<HTMLImageElement | null>(null), [arrived, setArrived] = useState(0);
  const tinted = useRef(false);
  const map = useMemo(() => { const blank = document.createElement("canvas"); blank.width = blank.height = 2; const texture = new THREE.Texture<HTMLCanvasElement | HTMLImageElement>(blank); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; texture.needsUpdate = true; return texture; }, []);
  useEffect(() => {
    let active = true, attempt = 0, timer: ReturnType<typeof setTimeout>, image: HTMLImageElement;
    const load = () => {
      image = new Image(); image.crossOrigin = "anonymous";
      // The blank stand-in may already have been drawn at its own size, so its place on the graphics card is given up before the real picture goes in.
      image.onload = () => { if (active) { source.current = image; tinted.current = false; map.dispose(); map.image = image; map.needsUpdate = true; setArrived(n => n + 1); } };
      image.onerror = () => { if (active && attempt < 2) timer = setTimeout(load, [1200, 4000][attempt++]); };
      image.src = url;
    };
    load();
    return () => { active = false; clearTimeout(timer); image.onload = image.onerror = null; map.dispose(); };
  }, [map, url]);
  // In a country's sector the structure's neon and lit windows are repainted in that country's colours. Each picture waits its own
  // moment, so the repaints never land on one frame together.
  useEffect(() => {
    const image = source.current; if (!image || (!colors && !tinted.current)) return;
    const timer = setTimeout(() => { const next = (colors && tintNeon(image, colors)) || image; tinted.current = next !== image; map.dispose(); map.image = next; map.needsUpdate = true; }, colors ? wait : 0);
    return () => clearTimeout(timer);
  }, [map, arrived, colors, wait]);
  return map;
}
const WHITE = new THREE.Color("#ffffff");
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A huge floating billboard: dark metal, neon frame, three lines. Only DTT's own invitations: no outside brand is shown until one has agreed. */
function paintBoard(canvas: HTMLCanvasElement, top: string, middle: string, bottom: string, flag: CanvasImageSource | null = null, colors: Colors = null): void {
  canvas.width = 1024; canvas.height = 480;
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  // A lit display behind glass: deep black with a soft pink wash from below, fine scan lines, and letters that glow rather than outlines.
  ctx.fillStyle = "#04020a"; ctx.fillRect(0, 0, 1024, 480);
  const wash = ctx.createRadialGradient(512, 560, 40, 512, 560, 700); wash.addColorStop(0, faded(colors?.[0] ?? "#ff2d95", 0.34)); wash.addColorStop(1, faded(colors?.[0] ?? "#ff2d95", 0));
  ctx.fillStyle = wash; ctx.fillRect(0, 0, 1024, 480);
  if (colors) { // the other two colours rise from the corners, so all three meet behind the words
    for (const [x, color] of [[0, colors[1]], [1024, colors[2]]] as const) { const side = ctx.createRadialGradient(x, 0, 20, x, 0, 620); side.addColorStop(0, faded(color, 0.3)); side.addColorStop(1, faded(color, 0)); ctx.fillStyle = side; ctx.fillRect(0, 0, 1024, 480); }
  }
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  if (flag) { try { ctx.drawImage(flag, 452, 54, 120, 90); } catch { /* text only */ } }
  const line = (text: string, y: number, size: number, color: string, glow: string, width: number) => { ctx.font = `700 ${size}px Syncopate, sans-serif`; ctx.shadowColor = glow; ctx.shadowBlur = 26; ctx.fillStyle = color; ctx.fillText(text, 512, y, width); ctx.shadowBlur = 0; };
  line(top.slice(0, 30), flag ? 196 : 124, 40, colors?.[0] ?? "#ff5cb0", colors?.[0] ?? "#ff2d95", 880);
  line(middle.slice(0, 30), flag ? 290 : 246, 68, "#ffffff", colors?.[1] ?? "#ff8cc6", 900);
  line(bottom.slice(0, 34), flag ? 384 : 366, 34, colors?.[2] ?? "#d9c6d4", colors?.[2] ?? "#ff2d95", 880);
  ctx.fillStyle = "rgba(0,0,0,.2)"; for (let y = 0; y < 480; y += 4) ctx.fillRect(0, y, 1024, 1);
  const glass = ctx.createLinearGradient(0, 0, 1024, 480); glass.addColorStop(0, "rgba(255,255,255,.07)"); glass.addColorStop(0.35, "rgba(255,255,255,0)");
  ctx.fillStyle = glass; ctx.fillRect(0, 0, 1024, 480);
}
/** Light-speed streaks: every colour of the wormhole, running the length of the tunnel. */
function paintStreaks(seed: number, colors: Colors = null): HTMLCanvasElement {
  const canvas = document.createElement("canvas"); canvas.width = 512; canvas.height = 1024;
  const ctx = canvas.getContext("2d"); if (!ctx) return canvas;
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, 512, 1024);
  ctx.globalCompositeOperation = "lighter";
  const part = (n: number) => n - Math.floor(n), hues = [322, 300, 275, 235, 200, 175, 140, 60, 38, 12, 340];
  for (let i = 0; i < 150; i++) {
    const x = 512 * part(i * 0.618 + seed), y = 1024 * part(i * 0.377 + seed * 3), long = 180 + 620 * part(i * 0.271), wide = 1.5 + 5 * part(i * 0.53), white = part(i * 0.91) > 0.82;
    for (const shift of [0, -1024]) {
      const line = ctx.createLinearGradient(0, y + shift, 0, y + shift + long);
      const color = white ? "255,255,255" : (colors ? new THREE.Color(colors[i % 3]) : new THREE.Color().setHSL(hues[i % hues.length] / 360, 1, 0.64)).toArray().map(v => Math.round(v * 255)).join(",");
      line.addColorStop(0, `rgba(${color},0)`); line.addColorStop(0.5, `rgba(${color},${0.62 + 0.38 * part(i * 0.13)})`); line.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = line; ctx.fillRect(x, y + shift, wide, long);
    }
  }
  return canvas;
}

/** The wall of the wormhole: soft clouds of every colour that join up edge to edge, so the wall can turn and rush past for ever. */
function paintClouds(colors: Colors = null): HTMLCanvasElement {
  const size = 512, canvas = document.createElement("canvas"); canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d"); if (!ctx) return canvas;
  ctx.fillStyle = "#04000a"; ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = "lighter";
  const part = (n: number) => n - Math.floor(n);
  for (let i = 0; i < 46; i++) {
    const x = size * part(i * 0.618 + 0.11), y = size * part(i * 0.377 + 0.29), r = 50 + 120 * part(i * 0.731), hue = Math.round(360 * part(i * 0.137 + 0.8)), bright = 0.2 + 0.26 * part(i * 0.419);
    // Each cloud is drawn again one tile over wherever it crosses an edge.
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      if (x + dx + r < 0 || x + dx - r > size || y + dy + r < 0 || y + dy - r > size) continue;
      const cloud = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      if (colors) { cloud.addColorStop(0, faded(colors[i % 3], bright * 1.15)); cloud.addColorStop(0.55, faded(colors[(i + 1) % 3], bright * 0.4)); }
      else { cloud.addColorStop(0, `hsla(${hue},100%,62%,${bright})`); cloud.addColorStop(0.55, `hsla(${(hue + 30) % 360},100%,50%,${bright * 0.45})`); }
      cloud.addColorStop(1, "hsla(0,0%,0%,0)");
      ctx.fillStyle = cloud; ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
  return canvas;
}

/** The wormhole's own picture with the country's three colours spiralling into its middle, each melting into the next, so they swirl together as it turns. */
function paintSwirl(picture: HTMLImageElement, colors: readonly [string, string, string]): HTMLCanvasElement | null {
  const size = Math.min(1024, Math.max(picture.naturalWidth, 2)), canvas = document.createElement("canvas"); canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d"); if (!ctx) return null;
  try {
    ctx.drawImage(picture, 0, 0, size, size);
    ctx.globalCompositeOperation = "color"; ctx.drawImage(paintFlow(256, 256, colors, (u, v) => swirlFlow(u - 0.5, v - 0.5)), 0, 0, size, size);
    // The colour wash must not spill past the picture's own outline.
    ctx.globalCompositeOperation = "destination-in"; ctx.drawImage(picture, 0, 0, size, size);
    ctx.getImageData(0, 0, 1, 1);
  } catch { return null; }
  return canvas;
}

/**
 * Explore flight only. Each country's wormhole turns on the outer edge beside two huge billboards and pulses white as the craft closes in;
 * flying in runs the light-speed tunnel; the sector's feed screen and landing pad wait at the far end. Everything here is drawn from the
 * rules' state (gates, gateNear, warp): this component decides nothing.
 */
export default function Wormholes({ rig, dot, colors = null }: { rig: Rig; dot: THREE.Texture; colors?: Colors }) {
  const tint = useMemo(() => colors ? colors.map(color => new THREE.Color(color)) : null, [colors]);
  const whirl = useRef<HTMLImageElement | null>(null), [whirled, setWhirled] = useState(0);
  // Keep a visible glow while loading. Unlike useTexture, a failed image never throws through the whole Canvas.
  const swirl = useMemo(() => { const texture = new THREE.Texture(dot.image); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; texture.needsUpdate = true; return texture; }, [dot]);
  useEffect(() => {
    let active = true, attempt = 0, timer: ReturnType<typeof setTimeout>;
    let image: HTMLImageElement;
    const load = () => {
      image = new Image(); image.crossOrigin = "anonymous";
      image.onload = () => { if (active) { whirl.current = image; swirl.image = image; swirl.needsUpdate = true; setWhirled(n => n + 1); } };
      image.onerror = () => { if (active && attempt < 2) timer = setTimeout(load, [1200, 4000][attempt++]); };
      image.src = picture.url;
    };
    load();
    return () => { active = false; clearTimeout(timer); image.onload = image.onerror = null; swirl.dispose(); };
  }, [swirl]);
  useEffect(() => {
    const image = whirl.current; if (!image) return;
    const next = (colors && paintSwirl(image, colors)) || image;
    if (swirl.image !== next) { swirl.dispose(); swirl.image = next; swirl.needsUpdate = true; }
  }, [swirl, whirled, colors]);
  // Three arms of coloured light laid over each wormhole and turned against it, so the country's colours are seen winding into the middle.
  const arms = useMemo(() => { if (!colors) return null; const map = new THREE.CanvasTexture(paintArms(colors)); map.colorSpace = THREE.SRGBColorSpace; return map; }, [colors]);
  useEffect(() => () => arms?.dispose(), [arms]);
  const frame = usePicture(boardFrame.url, colors, 60), tower = usePicture(towerFrame.url, colors, 120), deck = usePicture(padPicture.url, colors, 180);
  // The light-speed tunnel: every colour of the rainbow, or the three colours of the country the jump is heading for.
  const jumpArt = useMemo(() => {
    const streaks = [0.13, 0.57].map(seed => { const map = new THREE.CanvasTexture(paintStreaks(seed, colors)); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(2, 2); return map; });
    const clouds = new THREE.CanvasTexture(paintClouds(colors)); clouds.colorSpace = THREE.SRGBColorSpace; clouds.wrapS = clouds.wrapT = THREE.RepeatWrapping; clouds.repeat.set(3, 2);
    return { streaks, clouds };
  }, [colors]);
  useEffect(() => () => { jumpArt.streaks.forEach(map => map.dispose()); jumpArt.clouds.dispose(); }, [jumpArt]);
  const art = useMemo(() => {
    const board = () => { const canvas = document.createElement("canvas"); paintBoard(canvas, "", "", ""); const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return { canvas, map }; };
    // The screen keeps one size for its whole life, so the picture can be swapped without rebuilding it.
    const blank = document.createElement("canvas"); blank.width = FEED_SCREEN.width; blank.height = FEED_SCREEN.head;
    const screen = new THREE.CanvasTexture(blank); screen.colorSpace = THREE.SRGBColorSpace; screen.anisotropy = 8;
    // The long feed under the title: the plane shows a window onto it, and the window rolls down the strip for ever.
    const long = document.createElement("canvas"); long.width = FEED_SCREEN.width; long.height = FEED_SCREEN.card * FEED_SCREEN.cards;
    const strip = new THREE.CanvasTexture(long); strip.colorSpace = THREE.SRGBColorSpace; strip.anisotropy = 8; strip.wrapT = THREE.RepeatWrapping;
    strip.repeat.set(1, FEED_SCREEN.view / long.height); strip.offset.y = 1 - strip.repeat.y;
    const promo = board(); paintBoard(promo.canvas, "DTT", "SPACE GALAXY", "FLY FREE"); promo.map.needsUpdate = true;
    // The owner's open invitation to brands; no brand is named until one has agreed.
    const advert = board(); paintBoard(advert.canvas, "ADVERTISE HERE", "YOUR BRAND", "ADMIN@DTTMEDIALLC.COM"); advert.map.needsUpdate = true;
    return { advert, boards: Array.from({ length: GATES }, board), promo, screen, strip, tube: new THREE.CylinderGeometry(TUNNEL.r, TUNNEL.r * 0.35, TUNNEL.length, 40, 1, true).rotateX(Math.PI / 2) };
  }, []);
  useEffect(() => () => { art.boards.forEach(board => board.map.dispose()); art.promo.map.dispose(); art.advert.map.dispose(); art.screen.dispose(); art.strip.dispose(); art.tube.dispose(); }, [art]);

  // DTT's own two boards are repainted in the sector's colours; the country boards follow on the next frame.
  useEffect(() => {
    paintBoard(art.promo.canvas, "DTT", "SPACE GALAXY", "FLY FREE", null, colors); art.promo.map.needsUpdate = true;
    paintBoard(art.advert.canvas, "ADVERTISE HERE", "YOUR BRAND", "ADMIN@DTTMEDIALLC.COM", null, colors); art.advert.map.needsUpdate = true;
    memo.current.version = -1;
  }, [art, colors]);
  const root = useRef<THREE.Group>(null), gates = useRef<(THREE.Group | null)[]>([]), place = useRef<THREE.Group>(null), tv = useRef<THREE.Group>(null), tunnel = useRef<THREE.Group>(null), flash = useRef<THREE.Sprite>(null), wall = useRef<THREE.Mesh>(null), core = useRef<THREE.Sprite>(null), dark = useRef<THREE.Mesh>(null), lines = useRef<(THREE.Mesh | null)[]>([]), rings = useRef<(THREE.Mesh | null)[]>([]), lamps = useRef<(THREE.Sprite | null)[]>([]);
  const memo = useRef({ version: -1, screenVersion: -1, flash: 0, drawn: 0, paint: 0 });
  useFrame(({ camera, clock }, delta) => {
    const s = rig.state, m = memo.current, on = s.gates.length > 0, respawning = !!s.respawn, t = rig.calm ? 0 : clock.elapsedTime, dt = Math.min(delta, 0.05);
    if (root.current) root.current.visible = on;
    if (place.current) place.current.visible = on;
    // --- Billboards name the country each wormhole leads to; they are repainted when the sector changes ---
    const look = rig.explore;
    if (on && look && look.version !== m.version) {
      m.version = look.version;
      // Every wormhole is equal: every one opens the full available destination list.
      const words = (text: string) => uiTranslation(text, getAutoLang() || "en").toUpperCase();
      art.boards.forEach(board => {
        paintBoard(board.canvas, words(GALAXY_COPY.title), words(GALAXY_COPY.pickGate), "DTT", null, colors); board.map.needsUpdate = true;
      });
    }
    if (on && look?.screen && look.screenVersion !== m.screenVersion) {
      m.screenVersion = look.screenVersion; art.screen.image = look.screen; art.screen.needsUpdate = true;
      // A refreshed feed is repainted in place and keeps rolling from where it was; only a new sector starts from the top.
      if (look.strip) { if (art.strip.image !== look.strip) { art.strip.image = look.strip; art.strip.offset.y = 1 - art.strip.repeat.y; } art.strip.needsUpdate = true; }
    }
    // The feed rolls upward like a feed being read; it stands still for visitors who asked for less motion.
    if (on && !rig.calm) art.strip.offset.y = (art.strip.offset.y - dt * ROLL / (FEED_SCREEN.card * FEED_SCREEN.cards) + 1) % 1;
    // From far away the TV is drawn closer and smaller, so it looks just as far and just as big but never drops out of sight.
    if (on && tv.current) {
      const dx = WARP.screen.x - camera.position.x, dy = WARP.screen.y - camera.position.y, dz = WARP.screen.z - camera.position.z, scale = Math.min(1, TV_REACH / Math.max(1, Math.hypot(dx, dy, dz)));
      tv.current.position.set(camera.position.x + dx * scale, camera.position.y + dy * scale, camera.position.z + dz * scale); tv.current.scale.setScalar(scale * TV_BIG);
    }
    // --- Each wormhole faces the pilot, turns slowly, and the nearest one pulses white as the craft closes in ---
    if (on) gates.current.forEach((group, i) => {
      const at = s.gates[i]; if (!group) return;
      group.visible = !!at; if (!at) return;
      // Far gates are projected inside the existing camera range, at the same apparent size; entry uses their real position.
      const distance = Math.hypot(at.x - camera.position.x, at.y - camera.position.y, at.z - camera.position.z), scale = Math.min(1, 3600 / Math.max(1, distance));
      group.position.set(camera.position.x + (at.x - camera.position.x) * scale, camera.position.y + (at.y - camera.position.y) * scale, camera.position.z + (at.z - camera.position.z) * scale);
      group.scale.setScalar(scale); group.up.set(0, 1, 0); group.lookAt(camera.position);
      const near = i === s.gateAt ? s.gateNear : 0, beat = rig.calm ? 0.6 : 0.5 + 0.5 * Math.sin(t * 4.2);
      const [outer, inner, pulse, left, right, spiral] = group.children as [THREE.Mesh, THREE.Mesh, THREE.Sprite, THREE.Object3D, THREE.Object3D, THREE.Mesh];
      // The arms of light turn the other way, faster, and breathe; they flare as the craft closes in.
      spiral.visible = !!tint; spiral.rotation.z = -t * 0.85 - i * 1.3;
      if (tint) { (spiral.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.25 * near + (rig.calm ? 0 : 0.12 * Math.sin(t * 1.3 + i)); spiral.scale.setScalar(0.9 + (rig.calm ? 0 : 0.04 * Math.sin(t * 0.9 + i * 2))); pulse.material.color.copy(tint[(Math.floor(t * 0.8) + i) % 3]).lerp(WHITE, 0.6); }
      else pulse.material.color.copy(WHITE);
      outer.rotation.z = t * 0.22 + i; inner.rotation.z = -t * 0.5 - i * 2;
      (outer.material as THREE.MeshBasicMaterial).color.setScalar(0.85 + 0.5 * near); (inner.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.4 * near;
      if (tint) (inner.material as THREE.MeshBasicMaterial).color.setScalar(1); else if (!rig.calm) (inner.material as THREE.MeshBasicMaterial).color.setHSL((t * 0.07 + i * 0.19) % 1, 0.85, 0.66);
      pulse.material.opacity = near * (0.3 + 0.5 * beat); pulse.scale.setScalar(SWIRL * (0.5 + 0.55 * near + 0.12 * beat));
      left.position.y = 90 + Math.sin(t * 0.5 + i) * 40; right.position.y = -110 + Math.cos(t * 0.45 + i * 1.7) * 40;
    });
    lamps.current.forEach((lamp, i) => { if (lamp) lamp.material.opacity = rig.calm ? 0.8 : 0.3 + 0.7 * Math.max(0, Math.sin(t * 2.4 - i * 0.8)); });
    // --- Light speed: the colours rush past, swelling and easing, the view opens wide, and one soft white bloom carries the craft out ---
    const k = s.warp ? s.warp.t / WARP.time : s.respawn ? 1 - s.respawn.left / s.respawn.total : -1, show = k >= 0 ? smooth(0, 0.12, k) * (1 - smooth(0.9, 1, k)) : 0;
    if (k >= 0) m.flash = smooth(0.78, 0.98, k); else m.flash = Math.max(0, m.flash - dt / 0.7);
    rig.warpFov = k >= 0 ? 9 * smooth(0, 0.25, k) * (1 - smooth(0.82, 1, k)) : 0;
    if (tunnel.current) {
      // The tunnel is drawn for its first frames in explore flight so its first real use costs no freeze.
      const warm = (on || respawning) && m.drawn < 3; if (on || respawning) m.drawn += 1; else m.drawn = 0;
      tunnel.current.visible = show > 0.001 || m.flash > 0.001 || warm;
      tunnel.current.position.copy(camera.position); tunnel.current.quaternion.copy(camera.quaternion);
      // The colours swell and ease quickly, and the whole wall travels round the colour wheel as the craft goes deeper.
      const now = clock.elapsedTime, swell = rig.calm ? 0.7 : 0.7 + 0.3 * Math.sin(now * 7.5), hue = rig.calm ? 0.88 : (now * 0.22) % 1;
      // Space itself goes dark behind the colours, so nothing of the old sector shows through the jump.
      if (dark.current) (dark.current.material as THREE.MeshBasicMaterial).opacity = warm ? 0 : Math.min(1, show * 1.4);
      if (wall.current) {
        const material = wall.current.material as THREE.MeshBasicMaterial;
        material.opacity = warm ? 0.01 : show * (0.75 + 0.25 * swell); if (tint) material.color.setScalar(1); else material.color.setHSL(hue, 0.55, 0.78);
        if (!rig.calm && material.map) { material.map.offset.y -= dt * 0.9; material.map.offset.x += dt * 0.16; }
      }
      lines.current.forEach((mesh, i) => {
        if (!mesh) return;
        const material = mesh.material as THREE.MeshBasicMaterial;
        material.opacity = warm ? 0.01 : show * swell * (i ? 0.8 : 1);
        if (!rig.calm && material.map) { material.map.offset.y -= dt * (i ? 1.7 : 2.6); material.map.offset.x += dt * (i ? -0.05 : 0.04); }
      });
      // Rings of light fly up out of the far end and past the canopy, each a different colour.
      rings.current.forEach((ring, i) => {
        if (!ring) return;
        const along = rig.calm ? i / RINGS : (now * 0.55 + i / RINGS) % 1, material = ring.material as THREE.MeshBasicMaterial;
        ring.position.z = -900 + along * 900; ring.scale.setScalar(26 + along * 40); ring.rotation.z = now * (i % 2 ? 0.8 : -0.6) + i;
        if (tint) material.color.copy(tint[i % 3]); else material.color.setHSL((hue + i / RINGS) % 1, 1, 0.62); material.opacity = warm ? 0.01 : show * Math.sin(along * Math.PI) * 0.85;
      });
      if (core.current) { core.current.material.opacity = warm ? 0.01 : show * (0.55 + 0.35 * swell); if (tint) core.current.material.color.copy(tint[Math.floor(now * 1.4) % 3]).lerp(WHITE, 0.45); else core.current.material.color.setHSL((hue + 0.5) % 1, 0.7, 0.8); core.current.scale.setScalar(150 + 60 * swell); }
      if (flash.current) flash.current.material.opacity = (rig.calm ? 0.5 : 0.95) * m.flash;
    }
  });

  return <>
    <group ref={root} visible={false}>
      {Array.from({ length: GATES }, (_, i) => <group key={i} ref={node => { gates.current[i] = node; }}>
        <mesh renderOrder={1}><planeGeometry args={[SWIRL, SWIRL]} /><meshBasicMaterial map={swirl} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
        <mesh renderOrder={2} position={[0, 0, 4]} scale={0.62}><planeGeometry args={[SWIRL, SWIRL]} /><meshBasicMaterial map={swirl} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
        <sprite renderOrder={3} position={[0, 0, 8]}><spriteMaterial map={dot} color="#ffffff" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
        {/* Two huge displays, each set in its own armoured frame with running lights. */}
        {([[-1, 90, art.boards[i].map], [1, -110, (i % 2 ? art.advert : art.promo).map]] as const).map(([side, y, map]) => <group key={side} position={[side * (SWIRL * 0.42 + BOARD_OUT[0] * 0.5), y, 10]}>
          <mesh position={[0, -BOARD_FRAME.lift * BOARD_OUT[1], -8]}><planeGeometry args={[BOARD_OUT[0], BOARD_OUT[1]]} /><meshBasicMaterial map={frame} alphaTest={0.5} toneMapped={false} /></mesh>
          <mesh><planeGeometry args={[BOARD[0], BOARD[1]]} /><meshBasicMaterial map={map} toneMapped={false} /></mesh>
        </group>)}
        <mesh renderOrder={2.5} position={[0, 0, 6]} visible={false}><planeGeometry args={[SWIRL, SWIRL]} /><meshBasicMaterial map={arms ?? dot} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
      </group>)}
    </group>
    {/* Where a jump ends: the sector's feed on a giant screen, and the landing pad under it. */}
    <group ref={place} visible={false}>
      <group ref={tv} position={[WARP.screen.x, WARP.screen.y, WARP.screen.z]} scale={TV_BIG}>
      <mesh position={[0, -TOWER_FRAME.lift * TOWER_OUT[1], -8]}><planeGeometry args={[TOWER_OUT[0], TOWER_OUT[1]]} /><meshBasicMaterial map={tower} alphaTest={0.5} toneMapped={false} /></mesh>
      <mesh position={[0, (SCREEN[1] - HEAD) / 2, 0]}><planeGeometry args={[SCREEN[0], HEAD]} /><meshBasicMaterial map={art.screen} toneMapped={false} /></mesh>
      <mesh position={[0, -HEAD / 2, 0]}><planeGeometry args={[SCREEN[0], SCREEN[1] - HEAD]} /><meshBasicMaterial map={art.strip} toneMapped={false} /></mesh>
      <sprite position={[0, 0, -40]} scale={[SCREEN[0] * 2, SCREEN[1] * 2.2, 1]} renderOrder={-6}><spriteMaterial map={dot} color={colors?.[0] ?? "#ff2d95"} opacity={colors ? 0.32 : 0.28} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
      </group>
      <group position={[WARP.pad.at.x, WARP.pad.at.y - 30, WARP.pad.at.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh><planeGeometry args={[WARP.pad.r * 2.08, WARP.pad.r * 2.08]} /><meshBasicMaterial map={deck} alphaTest={0.5} side={THREE.DoubleSide} toneMapped={false} /></mesh>
        {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return <sprite key={i} ref={node => { lamps.current[i] = node; }} position={[Math.cos(a) * WARP.pad.r * 0.93, Math.sin(a) * WARP.pad.r * 0.93, 6]} scale={[60, 60, 1]}>
          <spriteMaterial map={dot} color={colors?.[i % 3] ?? "#ffffff"} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>; })}
      </group>
    </group>
    {/* Drawn over the whole sector but under the cockpit (4 and up), so the jump is watched through the canopy. */}
    <group ref={tunnel} visible={false}>
      <mesh ref={dark} renderOrder={3.5} frustumCulled={false}><sphereGeometry args={[40, 16, 8]} /><meshBasicMaterial color="#05010a" side={THREE.BackSide} transparent opacity={0} depthTest={false} depthWrite={false} toneMapped={false} /></mesh>
      <mesh ref={wall} geometry={art.tube} scale={1.25} renderOrder={3.55} frustumCulled={false}>
        <meshBasicMaterial map={jumpArt.clouds} side={THREE.BackSide} transparent opacity={0} blending={THREE.AdditiveBlending} depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>
      {jumpArt.streaks.map((map, i) => <mesh key={i} ref={node => { lines.current[i] = node; }} geometry={art.tube} scale={i ? 0.6 : 1} renderOrder={3.6 + i * 0.1} frustumCulled={false}>
        <meshBasicMaterial map={map} side={THREE.BackSide} transparent opacity={0} blending={THREE.AdditiveBlending} depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>)}
      {Array.from({ length: RINGS }, (_, i) => <mesh key={i} ref={node => { rings.current[i] = node; }} renderOrder={3.75} frustumCulled={false}>
        <ringGeometry args={[0.93, 1, 72]} /><meshBasicMaterial transparent opacity={0} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>)}
      <sprite ref={core} position={[0, 0, -950]} renderOrder={3.78}><spriteMaterial map={dot} transparent opacity={0} blending={THREE.AdditiveBlending} depthTest={false} depthWrite={false} toneMapped={false} /></sprite>
      <sprite ref={flash} position={[0, 0, -8]} scale={[60, 60, 1]} renderOrder={3.8}><spriteMaterial map={dot} color="#ffffff" transparent opacity={0} blending={THREE.AdditiveBlending} depthTest={false} depthWrite={false} toneMapped={false} /></sprite>
    </group>
  </>;
}
