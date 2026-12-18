/**
 * How a dynamical box draws its attractor on a 2D screen: which variables go across, up and
 * into the screen, and an orthographic projection with an optional slow sway (a rotation
 * about the vertical axis). Pure functions on Float32/64 arrays: no DOM, testable.
 *
 * The views were chosen to match the pictures in the literature: Lorenz's butterfly in
 * (x, z), Rössler's spiral seen from above with its fold rising, Chua's double scroll,
 * Rikitake's two lobes, and Duffing's (x, y) phase plane (its third variable is the phase of
 * the drive, so it is not a spatial axis: we never rotate it). ADR 0029 added Moore–Spiegel's
 * (height, velocity) ring, Aizawa's ball seen a little from above (it turns about its z axis,
 * so it sways further), Rucklidge's two lobes in (x, z), and Sprott's jerk in (x, ẋ).
 */

export interface View {
  /** Index of the variable drawn across (screen x), up (screen y) and into the screen. */
  readonly across: number;
  readonly up: number;
  readonly depth: number;
  /** Tilt about the horizontal axis, in radians (positive = look down from above). */
  readonly tilt: number;
  /** Base rotation about the vertical axis, in radians. */
  readonly yaw: number;
  /** Amplitude of the slow sway while playing, in radians (0 = never rotates). */
  readonly sway: number;
}

const VIEWS: Readonly<Record<string, View>> = {
  lorenz: { across: 0, up: 2, depth: 1, tilt: 0, yaw: 0.25, sway: 0.35 },
  rossler: { across: 0, up: 2, depth: 1, tilt: 1.05, yaw: 0, sway: 0.35 },
  chua: { across: 0, up: 1, depth: 2, tilt: 0, yaw: 0.35, sway: 0.4 },
  rikitake: { across: 0, up: 2, depth: 1, tilt: 0.2, yaw: 0.2, sway: 0.35 },
  duffing: { across: 0, up: 1, depth: 2, tilt: 0, yaw: 0, sway: 0 },
  moorespiegel: { across: 0, up: 1, depth: 2, tilt: 0, yaw: 0.3, sway: 0.35 },
  aizawa: { across: 0, up: 2, depth: 1, tilt: 0.3, yaw: 0, sway: 0.6 },
  rucklidge: { across: 0, up: 2, depth: 1, tilt: 0.1, yaw: 0.25, sway: 0.35 },
  sprottjerk: { across: 0, up: 1, depth: 2, tilt: 0.2, yaw: 0.2, sway: 0.35 },
  hindmarshrose: { across: 0, up: 2, depth: 1, tilt: 0.2, yaw: 0.35, sway: 0.3 },
};
const DEFAULT_VIEW: View = { across: 0, up: 1, depth: 2, tilt: 0, yaw: 0, sway: 0.3 };

export function viewOf(system: string): View {
  return VIEWS[system] ?? DEFAULT_VIEW;
}

/**
 * The view of a Chaos box whose gate watches variable `section`: the classic view, unless
 * that variable points straight into the screen (a plane facing the viewer would cover the
 * whole picture). Then the section variable and the across variable swap, so the plane is
 * seen from its edge, as a line the orbit crosses.
 */
export function chaosView(system: string, section: number): View {
  const v = viewOf(system);
  if (v.depth !== section || v.tilt >= 0.5) return v;
  return { ...v, across: v.depth, depth: v.across };
}

/** Per-variable centre and half-range, so every axis fills [-1, 1]. */
export interface Normalizer {
  readonly centre: Float64Array;
  readonly half: Float64Array;
}

export function normalizer(points: ArrayLike<number>, dim: number, count: number): Normalizer {
  const lo = new Float64Array(dim).fill(Infinity);
  const hi = new Float64Array(dim).fill(-Infinity);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < dim; k++) {
      const v = points[i * dim + k]!;
      if (v < lo[k]!) lo[k] = v;
      if (v > hi[k]!) hi[k] = v;
    }
  }
  const centre = new Float64Array(dim);
  const half = new Float64Array(dim);
  for (let k = 0; k < dim; k++) {
    centre[k] = Number.isFinite(lo[k]!) ? (lo[k]! + hi[k]!) / 2 : 0;
    half[k] = Number.isFinite(lo[k]!) && hi[k]! > lo[k]! ? (hi[k]! - lo[k]!) / 2 : 1;
  }
  return { centre, half };
}

/**
 * Project `count` points into `out` (interleaved screen x, y in [-1, 1]-ish units, y up) at
 * sway angle `swayAngle` (radians added to the view's yaw).
 */
export function project(
  points: ArrayLike<number>,
  dim: number,
  count: number,
  norm: Normalizer,
  view: View,
  swayAngle: number,
  out: Float32Array,
): void {
  const yaw = view.yaw + swayAngle;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const ct = Math.cos(view.tilt);
  const st = Math.sin(view.tilt);
  const { centre, half } = norm;
  const a = view.across;
  const u = view.up;
  const d = view.depth < dim ? view.depth : -1;
  for (let i = 0; i < count; i++) {
    const o = i * dim;
    const h = (points[o + a]! - centre[a]!) / half[a]!;
    const v = (points[o + u]! - centre[u]!) / half[u]!;
    const z = d >= 0 ? (points[o + d]! - centre[d]!) / half[d]! : 0;
    // Rotate about the vertical axis (yaw), then tilt about the horizontal axis.
    const x1 = h * cy + z * sy;
    const z1 = -h * sy + z * cy;
    out[2 * i] = x1;
    out[2 * i + 1] = v * ct + z1 * st;
  }
}

/**
 * The largest |x| and |y| the projection reaches over the whole sway, so the picture can be
 * scaled once and never clips or "breathes" while it turns.
 */
export function projectedExtent(
  points: ArrayLike<number>,
  dim: number,
  count: number,
  norm: Normalizer,
  view: View,
): [number, number] {
  const tmp = new Float32Array(2 * count);
  let mx = 1e-6;
  let my = 1e-6;
  for (const s of view.sway > 0 ? [-view.sway, 0, view.sway] : [0]) {
    project(points, dim, count, norm, view, s, tmp);
    for (let i = 0; i < count; i++) {
      mx = Math.max(mx, Math.abs(tmp[2 * i]!));
      my = Math.max(my, Math.abs(tmp[2 * i + 1]!));
    }
  }
  return [mx, my];
}
