/**
 * The shape of a patch cable: a cubic Bézier curve that leaves the output to the right,
 * enters the input from the left, and sags in the middle like a real cable under gravity.
 * Longer cables sag more.
 */

export function cablePath(sx: number, sy: number, tx: number, ty: number): string {
  const dx = tx - sx;
  const dist = Math.hypot(dx, ty - sy);
  // How far the cable runs straight out of each jack before it bends.
  const reach = Math.min(160, Math.max(36, Math.abs(dx) * 0.4 + (dx < 0 ? 80 : 0)));
  const sag = Math.min(110, Math.max(14, dist * 0.2));
  const c1x = sx + reach;
  const c1y = sy + sag;
  const c2x = tx - reach;
  const c2y = ty + sag;
  const f = (n: number): string => n.toFixed(1);
  return `M${f(sx)},${f(sy)} C${f(c1x)},${f(c1y)} ${f(c2x)},${f(c2y)} ${f(tx)},${f(ty)}`;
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
