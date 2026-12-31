import { blendFlag, flagRgb, skyFlow, swirlFlow } from "@/lib/countryColors";

/** Painted textures for the cockpit dogfight: sky, spiral galaxy, glows and instrument labels. Drawn once on the device, so nothing is downloaded. */
export const PINK = "#ff2d95", PINK_SOFT = "#ff8cc6", HOLO = "#8fefff";
export const GUNMETAL = "#343945", DARK_METAL = "#171b25", STEEL_EDGE = "#747b8c";

function board(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
  return [canvas, canvas.getContext("2d")!];
}
function rng(seed: number) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  const paint = ctx.createRadialGradient(x, y, 0, x, y, r);
  paint.addColorStop(0, color); paint.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = alpha; ctx.fillStyle = paint; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
}

type Flag = readonly [string, string, string];
/** A small picture of three colours flowing into each other; `where` says which colour sits at each spot (0-1 across and down). Stretched over a bigger picture it stays soft. */
export function paintFlow(w: number, h: number, colors: Flag, where: (u: number, v: number) => number): HTMLCanvasElement {
  const [canvas, ctx] = board(w, h), shot = ctx.createImageData(w, h), rgb = flagRgb(colors);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b] = blendFlag(rgb, where((x + 0.5) / w, (y + 0.5) / h)), i = (y * w + x) * 4;
    shot.data[i] = r; shot.data[i + 1] = g; shot.data[i + 2] = b; shot.data[i + 3] = 255;
  }
  ctx.putImageData(shot, 0, 0);
  return canvas;
}
/**
 * Drifting clouds of a country's three colours on black, laid over its galaxy as light and turned slowly, so the colours move
 * across the stars. Joins left to right, and thins to nothing at the top and bottom.
 */
export function paintVeil(colors: Flag, size = 1024): HTMLCanvasElement {
  const w = size, h = size / 2, [canvas, ctx] = board(w, h), random = rng(97), k = size / 1024;
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 70; i++) {
    const x = random() * w, band = h * (0.5 + 0.22 * Math.sin(x / w * Math.PI * 4 + 1.3)), y = band + (random() - 0.5) * h * 0.5, r = (36 + random() * random() * 170) * k;
    for (const shift of [-w, 0, w]) glow(ctx, x + shift, y, r, colors[i % 3], 0.1 + random() * 0.16);
  }
  ctx.globalCompositeOperation = "source-over";
  for (const top of [true, false]) {
    const fade = ctx.createLinearGradient(0, top ? 0 : h, 0, top ? h * 0.22 : h * 0.78);
    fade.addColorStop(0, "#000"); fade.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = fade; ctx.fillRect(0, top ? 0 : h * 0.78, w, h * 0.22);
  }
  return canvas;
}
/** Three glowing spiral arms of light on black, one per colour, melting into each other toward the middle: laid over a wormhole and turned. */
export function paintArms(colors: Flag, size = 512): HTMLCanvasElement {
  const [canvas, ctx] = board(size, size), shot = ctx.createImageData(size, size), rgb = flagRgb(colors);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (x + 0.5) / size - 0.5, dy = (y + 0.5) / size - 0.5, reach = Math.hypot(dx, dy), i = (y * size + x) * 4;
    shot.data[i + 3] = 255;
    if (reach >= 0.5) continue;
    const wind = Math.atan2(dy, dx) * 3 + 6.5 * Math.log(reach * 8 + 1), arm = (0.5 + 0.5 * Math.cos(wind)) ** 3;
    // Bright in a ring between the dark heart and the soft outer edge.
    const ring = Math.min(1, reach / 0.12) * Math.min(1, (0.5 - reach) / 0.2), lit = arm * ring * ring, [r, g, b] = blendFlag(rgb, swirlFlow(dx, dy, 2.2));
    const hot = Math.max(0, lit - 0.75) * 2.2;
    shot.data[i] = Math.min(255, r * lit + 255 * hot); shot.data[i + 1] = Math.min(255, g * lit + 255 * hot); shot.data[i + 2] = Math.min(255, b * lit + 255 * hot);
  }
  ctx.putImageData(shot, 0, 0);
  return canvas;
}

/** Whole-sky wrap: deep violet space, pink and magenta nebula clouds, star clusters. */
export function paintSky(size = 2048): HTMLCanvasElement {
  const w = size, h = size / 2, [canvas, ctx] = board(w, h), random = rng(41);
  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, "#0b0318"); base.addColorStop(0.5, "#1a0626"); base.addColorStop(1, "#090214");
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "lighter";
  const tints = ["#ff2d95", "#d81b7a", "#ff6ac1", "#8a2be2", "#b0128f", "#ff9ad5", "#4b3cff"];
  // Clouds gather along a wavy band, like a galaxy seen from inside.
  for (let i = 0; i < 210; i++) {
    const x = random() * w, band = h * (0.5 + 0.2 * Math.sin(x / w * Math.PI * 2 + 0.6)), y = band + (random() - 0.5) * h * (random() < 0.7 ? 0.42 : 0.95);
    const r = (40 + random() * random() * 300) * size / 2048, tint = tints[Math.floor(random() * tints.length)], alpha = 0.07 + random() * 0.17;
    for (const shift of [-w, 0, w]) glow(ctx, x + shift, y, r, tint, alpha);
  }
  for (let i = 0; i < 26; i++) { // bright knots
    const x = random() * w, y = h * (0.25 + random() * 0.5), r = (14 + random() * 46) * size / 2048;
    for (const shift of [-w, 0, w]) { glow(ctx, x + shift, y, r * 3, "#ff5cb8", 0.16); glow(ctx, x + shift, y, r, "#ffe3f4", 0.3); }
  }
  for (let i = 0; i < 5200; i++) {
    const x = random() * w, y = random() * h, bright = random(), r = bright > 0.985 ? 1.7 : bright > 0.9 ? 1.1 : 0.6;
    ctx.globalAlpha = 0.25 + bright * 0.75; ctx.fillStyle = bright > 0.6 ? "#ffffff" : random() < 0.5 ? "#ffc4e6" : "#c9d4ff";
    ctx.beginPath(); ctx.arc(x, y, r * size / 2048, 0, Math.PI * 2); ctx.fill();
    if (bright > 0.992) glow(ctx, x, y, 9 * size / 2048, "#ffd9ef", 0.5);
  }
  ctx.globalAlpha = 1;
  return canvas;
}

/**
 * DTT's galaxy for the whole sky: the star photo coloured DTT pink the same way the rest of the app colours it.
 * Given a country's three colours instead (its Explore sector), those colours flow through the same star clouds.
 * The photo sits unflipped along the horizon; mirrored copies continue it so no edge shows, and the far top and bottom fade to black.
 */
export function paintPhotoSky(photo: HTMLImageElement, width = 4096, tone: string | Flag = PINK): HTMLCanvasElement {
  const w = width, h = w / 2, [canvas, ctx] = board(w, h), tw = w / 2, th = h / 2;
  const sw = Math.min(photo.naturalWidth, photo.naturalHeight * 2), sh = sw / 2, sx = (photo.naturalWidth - sw) / 2, sy = (photo.naturalHeight - sh) / 2;
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
  for (let col = 0; col < 2; col++) for (let row = -1; row <= 1; row++) {
    const flipX = col === 1, flipY = row !== 0, x = col * tw, y = (h - th) / 2 + row * th;
    ctx.save(); ctx.translate(x + (flipX ? tw : 0), y + (flipY ? th : 0)); ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    ctx.drawImage(photo, sx, sy, sw, sh, 0, 0, tw, th); ctx.restore();
  }
  if (typeof tone === "string") {
    ctx.globalCompositeOperation = "color"; ctx.globalAlpha = 0.85; ctx.fillStyle = tone; ctx.fillRect(0, 0, w, h);
    // Deep-space contrast: the dark between the clouds goes near black while the bright cores and stars stay hot.
    ctx.globalCompositeOperation = "overlay"; ctx.globalAlpha = 0.42; ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
  } else {
    // A country's galaxy: its three colours flow through the star clouds in folding ribbons that meet again where the sky wraps round.
    ctx.globalCompositeOperation = "color"; ctx.globalAlpha = 0.94; ctx.drawImage(paintFlow(256, 128, tone, skyFlow), 0, 0, w, h);
    // Glowing clouds gather along the ribbons, each in the colour of the ribbon it sits in, with a few white-hot hearts.
    ctx.globalCompositeOperation = "screen";
    const random = rng(73), k = w / 2048;
    for (let i = 0; i < 54; i++) {
      const x = random() * w, y = h * (0.2 + random() * 0.6), r = (110 + random() * 300) * k, color = tone[Math.floor(skyFlow(x / w, y / h) + 0.5) % 3], alpha = 0.12 + random() * 0.16;
      for (const shift of [-w, 0, w]) glow(ctx, x + shift, y, r, color, alpha);
    }
    for (let i = 0; i < 14; i++) {
      const x = random() * w, y = h * (0.28 + random() * 0.44), r = (16 + random() * 34) * k, color = tone[Math.floor(skyFlow(x / w, y / h) + 0.5) % 3];
      for (const shift of [-w, 0, w]) { glow(ctx, x + shift, y, r * 4, color, 0.3); glow(ctx, x + shift, y, r, "#ffffff", 0.5); }
    }
    ctx.globalCompositeOperation = "overlay"; ctx.globalAlpha = 0.38; ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
  }
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  for (const top of [true, false]) {
    const fade = ctx.createLinearGradient(0, top ? 0 : h, 0, top ? h * 0.16 : h * 0.84);
    fade.addColorStop(0, "#000"); fade.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = fade; ctx.fillRect(0, top ? 0 : h * 0.84, w, h * 0.16);
  }
  return canvas;
}

/** Face-on spiral galaxy with a white-hot core and pink arms. */
export function paintGalaxy(size = 1024): HTMLCanvasElement {
  const [canvas, ctx] = board(size, size), random = rng(97), c = size / 2;
  ctx.globalCompositeOperation = "lighter";
  glow(ctx, c, c, c * 0.98, "#7a1466", 0.5);
  const arms = 2, turns = 2.6;
  for (let i = 0; i < 520; i++) { // soft cloud along the arms
    const t = Math.pow(random(), 0.8), arm = Math.floor(random() * arms), angle = arm * Math.PI * 2 / arms + t * turns * Math.PI * 2 + (random() - 0.5) * 0.5;
    const reach = c * (0.06 + t * 0.86), x = c + Math.cos(angle) * reach, y = c + Math.sin(angle) * reach;
    glow(ctx, x, y, c * (0.05 + random() * 0.1), t < 0.35 ? "#ffb6dd" : t < 0.75 ? "#ff3d9e" : "#a12bd6", 0.09 + random() * 0.1);
  }
  for (let i = 0; i < 9000; i++) { // stars
    const t = Math.pow(random(), 0.7), arm = Math.floor(random() * arms), spread = (random() + random() + random() - 1.5) * (0.25 + t * 0.5);
    const angle = arm * Math.PI * 2 / arms + t * turns * Math.PI * 2 + spread, reach = c * (0.03 + t * 0.9) * (1 + (random() - 0.5) * 0.08);
    ctx.globalAlpha = 0.25 + random() * 0.6; ctx.fillStyle = random() < 0.45 ? "#ffffff" : random() < 0.7 ? "#ffb3de" : "#ff5cb8";
    ctx.fillRect(c + Math.cos(angle) * reach, c + Math.sin(angle) * reach, random() < 0.08 ? 2 : 1, random() < 0.08 ? 2 : 1);
  }
  ctx.globalAlpha = 1;
  glow(ctx, c, c, c * 0.34, "#ff7cc8", 0.85); glow(ctx, c, c, c * 0.17, "#ffe9f6", 1); glow(ctx, c, c, c * 0.07, "#ffffff", 1);
  return canvas;
}

/** Brushed, lightly worn aircraft metal: fine grain, seams, rivets and edge catches. */
export function paintMetal(size = 512): HTMLCanvasElement {
  const [canvas, ctx] = board(size, size), random = rng(311);
  ctx.fillStyle = "#777d88"; ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const shade = 92 + Math.floor(random() * 42);
    ctx.globalAlpha = 0.12 + random() * 0.14; ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 10})`;
    ctx.fillRect(0, y, size, random() < 0.85 ? 1 : 2);
  }
  ctx.globalAlpha = 0.5; ctx.strokeStyle = "#242a35"; ctx.lineWidth = 3;
  for (const x of [8, size / 2, size - 8]) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, size); ctx.stroke(); }
  for (const y of [8, size / 2, size - 8]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke(); }
  ctx.globalAlpha = 0.65; ctx.fillStyle = "#c4c9d1";
  for (const x of [18, size / 2 - 10, size / 2 + 10, size - 18]) for (const y of [18, size / 2 - 10, size / 2 + 10, size - 18]) {
    ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 0.2; ctx.strokeStyle = "#eef2f7"; ctx.lineWidth = 1;
  for (let i = 0; i < 95; i++) {
    const x = random() * size, y = random() * size, length = 3 + random() * 24;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + length, y + (random() - 0.5) * 3); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return canvas;
}

/** Asteroid rock: mottled, pitted grey stone, and a second map of the pink crystal seams that glow through it. */
export function paintRock(size = 512): [HTMLCanvasElement, HTMLCanvasElement] {
  const [rock, ctx] = board(size, size), [seams, lit] = board(size, size), random = rng(977);
  ctx.fillStyle = "#5a4e56"; ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i++) {
    const shade = 34 + random() * 96;
    ctx.globalAlpha = 0.07 + random() * 0.11; ctx.fillStyle = `rgb(${shade},${shade * 0.9},${shade * 0.96})`;
    ctx.beginPath(); ctx.arc(random() * size, random() * size, 2 + random() ** 2 * 28, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 46; i++) {
    const x = random() * size, y = random() * size, r = 4 + random() * 17;
    ctx.globalAlpha = 0.4; ctx.fillStyle = "#19131a"; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.28; ctx.strokeStyle = "#c2b2ba"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x + r * 0.12, y + r * 0.12, r, 0.2, Math.PI * 1.1); ctx.stroke();
  }
  for (let i = 0; i < 6000; i++) {
    ctx.globalAlpha = 0.12 + random() * 0.2; ctx.fillStyle = random() < 0.5 ? "#150f14" : "#a3959c";
    ctx.fillRect(random() * size, random() * size, 1, 1);
  }
  lit.fillStyle = "#000"; lit.fillRect(0, 0, size, size);
  lit.lineCap = "round"; lit.lineJoin = "round"; lit.shadowColor = PINK; lit.shadowBlur = 9;
  for (let i = 0; i < 10; i++) {
    let x = random() * size, y = random() * size, turn = random() * Math.PI * 2;
    lit.strokeStyle = random() < 0.3 ? "#ffd3ea" : PINK_SOFT; lit.lineWidth = 1.2 + random() * 3; lit.beginPath(); lit.moveTo(x, y);
    for (let step = 0, steps = 10 + random() * 18; step < steps; step++) { turn += (random() - 0.5) * 1.3; x += Math.cos(turn) * 13; y += Math.sin(turn) * 13; lit.lineTo(x, y); }
    lit.stroke();
  }
  lit.fillStyle = "#ffe4f2";
  for (let i = 0; i < 14; i++) {
    const x = random() * size, y = random() * size, r = 3 + random() * 7, tilt = random() * Math.PI;
    lit.beginPath();
    for (let corner = 0; corner < 5; corner++) { const a = tilt + corner * Math.PI * 0.4, reach = r * (0.55 + random() * 0.6); lit.lineTo(x + Math.cos(a) * reach, y + Math.sin(a) * reach); }
    lit.closePath(); lit.fill();
  }
  ctx.globalAlpha = 0.55; ctx.globalCompositeOperation = "lighter"; ctx.drawImage(seams, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  return [rock, seams];
}

/** Round soft dot used for sparks, engine glows and muzzle flashes. */
export function paintDot(size = 64): HTMLCanvasElement {
  const [canvas, ctx] = board(size, size), c = size / 2, paint = ctx.createRadialGradient(c, c, 0, c, c, c);
  paint.addColorStop(0, "#fff"); paint.addColorStop(0.3, "rgba(255,255,255,.75)"); paint.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = paint; ctx.fillRect(0, 0, size, size);
  return canvas;
}

/** Centre crosshair (kind "cross") and the bracket that follows a target (kind "lock"). */
export function paintReticle(kind: "cross" | "lock", size = 256): HTMLCanvasElement {
  const [canvas, ctx] = board(size, size), c = size / 2;
  ctx.strokeStyle = "#fff"; ctx.lineCap = "round"; ctx.shadowColor = "#fff"; ctx.shadowBlur = 8;
  if (kind === "cross") {
    ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(c, c, c * 0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 6;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * c * 0.62, c + Math.sin(a) * c * 0.62); ctx.lineTo(c + Math.cos(a) * c * 0.9, c + Math.sin(a) * c * 0.9); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(c, c, 4, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill();
  } else {
    ctx.lineWidth = 12; const e = c * 0.86, k = c * 0.36;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.beginPath(); ctx.moveTo(c + sx * e, c + sy * (e - k)); ctx.lineTo(c + sx * e, c + sy * e); ctx.lineTo(c + sx * (e - k), c + sy * e); ctx.stroke(); }
  }
  return canvas;
}

const FONT = "Syncopate, 'Arial Black', Arial, sans-serif";
type Line = { text: string; x: number; y: number; size: number; color?: string; align?: CanvasTextAlign };
/** A lit instrument face: rounded glass with short markings. `glass` panels are see-through holograms. */
export function paintPanel(w: number, h: number, lines: Line[], glass = false): HTMLCanvasElement {
  const [canvas, ctx] = board(w, h), r = 22;
  ctx.beginPath(); ctx.roundRect(6, 6, w - 12, h - 12, r);
  ctx.fillStyle = glass ? "rgba(14, 37, 58, .3)" : "#07131b"; ctx.fill();
  ctx.lineWidth = glass ? 4 : 3; ctx.strokeStyle = HOLO; ctx.shadowColor = HOLO; ctx.shadowBlur = glass ? 12 : 8; ctx.stroke();
  ctx.shadowBlur = 0; ctx.globalAlpha = glass ? 0.14 : 0.08; ctx.strokeStyle = "#fff"; ctx.lineWidth = 1;
  for (let y = 16; y < h - 10; y += 8) { ctx.beginPath(); ctx.moveTo(12, y); ctx.lineTo(w - 12, y); ctx.stroke(); }
  ctx.globalAlpha = 1; ctx.textBaseline = "middle";
  for (const line of lines) {
    ctx.font = `700 ${line.size}px ${FONT}`; ctx.textAlign = line.align ?? "left";
    ctx.fillStyle = line.color ?? "#ffffff"; ctx.shadowColor = line.color ?? PINK_SOFT; ctx.shadowBlur = 10;
    ctx.fillText(line.text, line.x, line.y);
  }
  return canvas;
}

/** A map location marker with a country flag in its round window; DTT's own letters until a flag is known. */
export function paintPin(flag: HTMLImageElement | null): HTMLCanvasElement {
  const [canvas, ctx] = board(192, 256), cx = 96, cy = 92, r = 80;
  ctx.clearRect(0, 0, 192, 256);
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.82, Math.PI * 0.18); ctx.lineTo(cx, 250); ctx.closePath();
  ctx.fillStyle = PINK; ctx.shadowColor = PINK; ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0;
  ctx.lineWidth = 7; ctx.strokeStyle = "#ffffff"; ctx.lineJoin = "round"; ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, 60, 0, Math.PI * 2); ctx.clip();
  if (flag && flag.naturalWidth > 0) ctx.drawImage(flag, cx - 80, cy - 60, 160, 120);
  else { ctx.fillStyle = "#7a0040"; ctx.fillRect(0, 0, 192, 256); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `700 40px ${FONT}`; ctx.fillText("DTT", cx, cy + 3); }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, 60, 0, Math.PI * 2); ctx.lineWidth = 5; ctx.strokeStyle = "#ffffff"; ctx.stroke();
  return canvas;
}

/** The flag flown above the home station: the pilot's country, or DTT's own colours until one is chosen. */
export function paintFlag(flag: HTMLImageElement | null): HTMLCanvasElement {
  const [canvas, ctx] = board(256, 160);
  ctx.fillStyle = "#7a0040"; ctx.fillRect(0, 0, 256, 160);
  if (flag && flag.naturalWidth > 0) ctx.drawImage(flag, 0, 0, 256, 160);
  else { ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `700 64px ${FONT}`; ctx.fillText("DTT", 128, 84); }
  ctx.strokeStyle = PINK_SOFT; ctx.lineWidth = 8; ctx.strokeRect(4, 4, 248, 152);
  return canvas;
}

/** The globe's own lettering, as on DTT's pink entry globe. */
export function paintGlobeName(): HTMLCanvasElement {
  const [canvas, ctx] = board(1024, 384);
  ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillStyle = PINK; ctx.shadowColor = "rgba(255,45,149,0.55)"; ctx.shadowBlur = 18;
  ctx.font = `700 230px ${FONT}`;
  // Wide letter spacing, drawn letter by letter so every browser spaces it the same.
  const gap = 96, widths = ["D", "T", "T"].map(letter => ctx.measureText(letter).width), total = widths.reduce((sum, w) => sum + w, 0) + gap * 2;
  let x = (1024 - total) / 2;
  ["D", "T", "T"].forEach((letter, i) => { ctx.fillText(letter, x, 200); x += widths[i] + gap; });
  ctx.font = `700 44px ${FONT}`; ctx.fillText("TM", Math.min(x - gap + 10, 930), 112);
  return canvas;
}

/** The launch countdown that floats above the globe: four numbers with their unit words. Repainted once a second. */
export function paintCountdown(canvas: HTMLCanvasElement, cells: readonly (readonly [string, string])[]): void {
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  const w = canvas.width, h = canvas.height, col = w / cells.length;
  ctx.clearRect(0, 0, w, h); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fff"; ctx.shadowColor = "rgba(255,45,149,0.9)"; ctx.shadowBlur = 22;
  cells.forEach(([value, label], i) => {
    const x = col * (i + 0.5);
    ctx.font = `700 ${Math.round(h * 0.5)}px Arial, sans-serif`; ctx.fillText(value, x, h * 0.36, col * 0.9);
    if (label) { ctx.font = `700 ${Math.round(h * 0.15)}px Arial, sans-serif`; ctx.fillText(label.toLocaleUpperCase(), x, h * 0.8, col * 0.9); }
  });
}

/**
 * A photographed structure with its glowing parts recoloured: every strongly coloured pixel (neon strips, lit windows, engine light)
 * takes one of the three colours, which blend into each other across the picture, and keeps its own brightness; bare metal is untouched.
 * Returns null when the picture cannot be read, so the caller keeps the original.
 */
export function tintNeon(picture: HTMLImageElement, colors: readonly [string, string, string], limit = 2048): HTMLCanvasElement | null {
  const scale = Math.min(1, limit / Math.max(picture.naturalWidth, picture.naturalHeight, 1));
  const w = Math.max(1, Math.round(picture.naturalWidth * scale)), h = Math.max(1, Math.round(picture.naturalHeight * scale)), [canvas, ctx] = board(w, h);
  try {
    ctx.drawImage(picture, 0, 0, w, h);
    const shot = ctx.getImageData(0, 0, w, h);
    recolorNeon(shot.data, w, h, colors);
    ctx.putImageData(shot, 0, 0);
  } catch { return null; }
  return canvas;
}

/** The pixel rule behind tintNeon, kept apart so it can be checked without a picture. */
export function recolorNeon(data: Uint8ClampedArray, w: number, h: number, colors: readonly [string, string, string]): void {
  const rgb = colors.map(hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2];
    if (data[i + 3] < 8) continue;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    // How coloured the pixel is: grey metal scores near 0 and stays as photographed.
    const vivid = max < 40 ? 0 : (max - min) / max, keep = Math.min(1, Math.max(0, (vivid - 0.3) / 0.25));
    if (!keep) continue;
    // The three colours run across the picture on a slant and fade into one another.
    const at = ((x / w) * 2 + (y / h) * 0.6) % 3, a = Math.floor(at) % 3, c = (a + 1) % 3, mix = at - Math.floor(at), blend = mix * mix * (3 - 2 * mix);
    const tr = rgb[a][0] + (rgb[c][0] - rgb[a][0]) * blend, tg = rgb[a][1] + (rgb[c][1] - rgb[a][1]) * blend, tb = rgb[a][2] + (rgb[c][2] - rgb[a][2]) * blend;
    // Same brightness as the photographed light, in the new colour; the hottest cores stay white.
    const top = Math.max(tr, tg, tb, 1), lit = max / top, white = Math.max(0, (min - 150) / 105);
    const nr = tr * lit + (255 - tr * lit) * white, ng = tg * lit + (255 - tg * lit) * white, nb = tb * lit + (255 - tb * lit) * white;
    data[i] = r + (nr - r) * keep; data[i + 1] = g + (ng - g) * keep; data[i + 2] = b + (nb - b) * keep;
  }
}
