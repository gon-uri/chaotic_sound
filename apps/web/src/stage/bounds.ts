/**
 * Normalizing a live orbit to the cube [-1, 1]³. Pure functions and a small class, no
 * Three.js, so they are tested.
 *
 * A trail comes in the system's own units (Lorenz spans about 40 units, Duffing about 2).
 * We pick three of its variables (the same view as the box's screen), then track the box
 * that holds the recent points: it grows at once when the orbit reaches further, and
 * shrinks slowly when it stays smaller, so the picture never jumps or pumps.
 */

/** Which variables are drawn across, up and into the screen; depth -1 = flat (2D). */
export interface Axes {
  readonly across: number;
  readonly up: number;
  readonly depth: number;
}

/**
 * Copy `count` points of `dim` numbers each into `out` as x, y, z triples, picking the
 * variables named by `axes` (a flat view writes z = 0). Returns the number of points.
 */
export function pickAxes(
  src: ArrayLike<number>,
  dim: number,
  count: number,
  axes: Axes,
  out: Float32Array,
): number {
  const n = Math.min(count, Math.floor(out.length / 3));
  const d = axes.depth >= 0 && axes.depth < dim ? axes.depth : -1;
  for (let i = 0; i < n; i++) {
    const o = i * dim;
    out[3 * i] = src[o + axes.across]!;
    out[3 * i + 1] = src[o + axes.up]!;
    out[3 * i + 2] = d >= 0 ? src[o + d]! : 0;
  }
  return n;
}

/** Seconds per window of recent extremes (the box forgets points older than 2 windows). */
const WINDOW_S = 3;
/** Time constants (seconds) to grow and to shrink the shown box. */
const GROW_S = 0.25;
const SHRINK_S = 2.5;

export class Bounds {
  /** The box drawn now: centre and half-size per axis. */
  readonly centre = new Float64Array(3);
  readonly half = new Float64Array([1, 1, 1]);
  private readonly cur = { lo: new Float64Array(3), hi: new Float64Array(3) };
  private readonly prev = { lo: new Float64Array(3), hi: new Float64Array(3) };
  /** Keep at least the seeded box (see `keepSeed`). */
  private floor: { lo: ArrayLike<number>; hi: ArrayLike<number> } | null = null;
  private windowAge = 0;
  private seeded = false;

  constructor() {
    this.cur.lo.fill(Infinity);
    this.cur.hi.fill(-Infinity);
    this.prev.lo.fill(Infinity);
    this.prev.hi.fill(-Infinity);
  }

  /** Has the box seen any point (or a seed) yet? */
  get ready(): boolean {
    return this.seeded;
  }

  /** Start from a known box (for example a still portrait's extent), with no easing. */
  seed(lo: ArrayLike<number>, hi: ArrayLike<number>): void {
    for (let k = 0; k < 3; k++) {
      this.centre[k] = (lo[k]! + hi[k]!) / 2;
      this.half[k] = halfOf(lo[k]!, hi[k]!);
    }
    this.seeded = true;
  }

  /**
   * Seed the box and never shrink below it: for a slow orbit (a Chaos box takes seconds per
   * turn), whose recent points are a short arc and would fill the whole cell.
   */
  keepSeed(lo: ArrayLike<number>, hi: ArrayLike<number>): void {
    this.floor = { lo, hi };
    this.seed(lo, hi);
  }

  /** Take in `count` new x, y, z points. */
  include(points: Float32Array, count: number): void {
    const { lo, hi } = this.cur;
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) {
        const v = points[3 * i + k]!;
        if (!Number.isFinite(v)) continue;
        if (v < lo[k]!) lo[k] = v;
        if (v > hi[k]!) hi[k] = v;
      }
    }
    if (!this.seeded && count > 0 && Number.isFinite(lo[0]!)) {
      this.seed(lo, hi);
    }
  }

  /** Move the shown box `dt` seconds towards the recent points. */
  step(dt: number): void {
    this.windowAge += dt;
    if (this.windowAge > WINDOW_S) {
      this.windowAge = 0;
      this.prev.lo.set(this.cur.lo);
      this.prev.hi.set(this.cur.hi);
      this.cur.lo.fill(Infinity);
      this.cur.hi.fill(-Infinity);
    }
    if (!this.seeded) return;
    for (let k = 0; k < 3; k++) {
      const lo = Math.min(this.cur.lo[k]!, this.prev.lo[k]!, this.floor?.lo[k] ?? Infinity);
      const hi = Math.max(this.cur.hi[k]!, this.prev.hi[k]!, this.floor?.hi[k] ?? -Infinity);
      if (!Number.isFinite(lo) || !Number.isFinite(hi)) continue; // nothing recent: hold
      const c = (lo + hi) / 2;
      const h = halfOf(lo, hi);
      const grow = h > this.half[k]! || Math.abs(c - this.centre[k]!) > 0.5 * this.half[k]!;
      const a = 1 - Math.exp(-dt / (grow ? GROW_S : SHRINK_S));
      this.centre[k]! += (c - this.centre[k]!) * a;
      this.half[k]! += (h - this.half[k]!) * a;
    }
  }
}

/** Half the range, never zero (a flat axis keeps unit size, so nothing divides by 0). */
function halfOf(lo: number, hi: number): number {
  const h = (hi - lo) / 2;
  return h > 1e-9 ? h : 1;
}
