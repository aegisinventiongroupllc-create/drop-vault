/** A front-facing conveyor: badges leave at the side, never behind the globe. */
export function legalOrbitPositions(count: number, offset: number, width: number) {
  const spacing = 108;
  const length = count * spacing;
  const edge = width / 2 - 38;
  return Array.from({ length: count }, (_, i) => {
    const x = ((i * spacing + offset + length / 2) % length + length) % length - length / 2;
    return { x, y: -16 + 24 * (1 - Math.min(1, (x / edge) ** 2)), visible: Math.abs(x) <= edge };
  });
}

export function legalSwipeOffset(start: number, distance: number) {
  return start + distance / 110;
}