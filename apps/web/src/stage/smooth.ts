/**
 * A smooth curve through a trail's points. The engine sends 32 points per turn, which look
 * like a polygon when an orbit fills the screen. A Catmull–Rom spline passes through every
 * point and needs only its two neighbours. Pure; tested in test/stage.test.ts.
 */

/** Points in the smoothed curve of `count` points with `detail` steps between two of them. */
export const smoothCount = (count: number, detail: number): number => (count - 1) * detail + 1;

/** Did a phase variable (`axis`, or -1 for none) jump from 2π to 0 between points i and j? */
export function wraps(p: ArrayLike<number>, i: number, j: number, axis: number): boolean {
  return axis >= 0 && Math.abs(p[3 * j + axis]! - p[3 * i + axis]!) > Math.PI;
}

/**
 * Write the curve through `count` points (x, y, z triples) into `out`; returns its number of
 * points. Across a phase's jump nothing is smoothed: the curve waits at the last point.
 */
export function smoothTrail(
  p: Float32Array,
  count: number,
  detail: number,
  wrapAxis: number,
  out: Float32Array,
): number {
  let o = 0;
  const put = (x: number, y: number, z: number): void => {
    out[o++] = x;
    out[o++] = y;
    out[o++] = z;
  };
  for (let i = 0; i < count - 1; i++) {
    const jump = wraps(p, i, i + 1, wrapAxis);
    // The neighbours before and after; at an end, or beside a jump, the point itself.
    const before = i > 0 && !wraps(p, i - 1, i, wrapAxis) ? i - 1 : i;
    const after = i + 2 < count && !wraps(p, i + 1, i + 2, wrapAxis) ? i + 2 : i + 1;
    for (let s = 0; s < detail; s++) {
      const t = jump ? 0 : s / detail;
      const t2 = t * t;
      const t3 = t2 * t;
      const a = (-t3 + 2 * t2 - t) / 2;
      const b = (3 * t3 - 5 * t2 + 2) / 2;
      const c = (-3 * t3 + 4 * t2 + t) / 2;
      const d = (t3 - t2) / 2;
      const at = (k: number): number =>
        a * p[3 * before + k]! +
        b * p[3 * i + k]! +
        c * p[3 * (i + 1) + k]! +
        d * p[3 * after + k]!;
      put(at(0), at(1), at(2));
    }
  }
  const e = 3 * (count - 1);
  put(p[e]!, p[e + 1]!, p[e + 2]!);
  return o / 3;
}
