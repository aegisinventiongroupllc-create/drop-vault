/** Two-link inverse kinematics for the seated pilot. Targets clamp to the reachable annulus, never stretching the bones. */
export function armElbow(sx: number, sy: number, tx: number, ty: number, upper: number, fore: number, side: number) {
  const dx = tx - sx, dy = ty - sy, raw = Math.hypot(dx, dy);
  const d = Math.max(Math.abs(upper - fore) + 0.0001, Math.min(upper + fore - 0.0001, raw));
  const nx = raw > 0.00001 ? dx / raw : 0, ny = raw > 0.00001 ? dy / raw : 1;
  const a = (upper * upper - fore * fore + d * d) / (2 * d), bend = Math.sqrt(Math.max(0, upper * upper - a * a));
  return { x: sx + nx * a - ny * bend * side, y: sy + ny * a + nx * bend * side, wristX: sx + nx * d, wristY: sy + ny * d };
}

/** Three articulated phalanges per finger. The index stays straight for button presses; all five close for lasers. */
export function fingerCurl(gesture: number, finger: number) {
  const curl = gesture === 1 ? 1.25 : gesture === 2 ? (finger === 1 ? 0.03 : 1.05) : 0.3;
  return [curl * 0.68, curl, curl * 0.72] as const;
}