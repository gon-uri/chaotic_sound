/**
 * The shape of a patch cable: a cubic Bézier curve that leaves the output to the right,
 * enters the input from the left, and sags in the middle like a real cable under gravity.
 * Longer cables sag more.
 */

/** The curve's four points: start, two control points, end (x and y of each). */
export type Curve = readonly [number, number, number, number, number, number, number, number];

export function cableCurve(sx: number, sy: number, tx: number, ty: number): Curve {
  const dx = tx - sx;
  const dist = Math.hypot(dx, ty - sy);
  // How far the cable runs straight out of each jack before it bends.
  const reach = Math.min(160, Math.max(36, Math.abs(dx) * 0.4 + (dx < 0 ? 80 : 0)));
  const sag = Math.min(110, Math.max(14, dist * 0.2));
  return [sx, sy, sx + reach, sy + sag, tx - reach, ty + sag, tx, ty];
}

/** The curve as an SVG path ("M… C…"). */
export function cablePath(sx: number, sy: number, tx: number, ty: number): string {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = cableCurve(sx, sy, tx, ty).map((n) => n.toFixed(1));
  return `M${x0},${y0} C${x1},${y1} ${x2},${y2} ${x3},${y3}`;
}

/** The lowest point of the cable's curve (for tests: a cable always hangs below its ends). */
export function cableLowestY(sx: number, sy: number, tx: number, ty: number): number {
  const m = /C([-\d.]+),([-\d.]+) ([-\d.]+),([-\d.]+)/.exec(cablePath(sx, sy, tx, ty));
  if (!m) return Math.max(sy, ty);
  const c1y = Number(m[2]);
  const c2y = Number(m[4]);
  let lowest = -Infinity;
  for (let i = 0; i <= 100; i++) {
    const s = i / 100;
    const r = 1 - s;
    const y = r * r * r * sy + 3 * r * r * s * c1y + 3 * r * s * s * c2y + s * s * s * ty;
    lowest = Math.max(lowest, y);
  }
  return lowest;
}
