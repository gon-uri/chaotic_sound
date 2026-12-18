/**
 * Flat pictures of attractors, for the preset cards, the welcome and the poster. Pure: it
 * takes a `Catalog`, so it runs on the main thread and in a Web Worker alike (the poster's
 * worker gets the catalog entry in a message and builds its own).
 *
 * One orbit is integrated with the engine's own kernel (`integrateOrbit`, the code that makes
 * the sound), turned to the system's classic view, and flattened to 2D.
 */

import { type Catalog, getSystem, integrateOrbit, type RangeName } from "@chaotic-sound/engine";

/** How a 3D attractor is seen: turned by `angle` about the vertical, tipped by `tilt`. */
export interface View {
  /** Radians about the vertical axis. */
  angle: number;
  /** Radians: 0 looks from the side, π/2 straight down. */
  tilt: number;
  /**
   * Scale each axis by its own range, like an oscilloscope's X and Y gains, instead of one
   * scale for all. For Chua, whose double scroll is thin in one variable and wide in another.
   */
  perAxis?: boolean;
}

/**
 * The view of each system as it is usually printed: Lorenz's butterfly in the (x, z) plane,
 * Rössler's band seen from above with its fold rising, Chua's double scroll in the (x, y) plane
 * on an oscilloscope, Rikitake's two eyes in (x, z), Duffing's phase portrait (x, y).
 */
export const CLASSIC_VIEW: Readonly<Record<string, View>> = {
  lorenz: { angle: 0, tilt: 0 },
  rossler: { angle: 0.5, tilt: 1.05 },
  chua: { angle: 0, tilt: Math.PI / 2, perAxis: true },
  rikitake: { angle: 0, tilt: 0.15 },
  duffing: { angle: 0, tilt: 0 },
  // ADR 0029. Moore–Spiegel and Sprott's jerk are far taller in z (an acceleration) than wide:
  // each axis gets its own scale, as for Chua.
  moorespiegel: { angle: 0.4, tilt: 0.3, perAxis: true },
  aizawa: { angle: 0, tilt: 0.25 },
  rucklidge: { angle: 0.3, tilt: 0.1 },
  sprottjerk: { angle: 0.3, tilt: 0.2, perAxis: true },
  // ADR 0038: the neuron's slow current z spans a twentieth of y; seen from the side, the
  // bursts are loops that climb z and the silence is the slow fall back.
  hindmarshrose: { angle: 0.35, tilt: 0.2, perAxis: true },
};

/**
 * The state variables on the three view axes, [across, up, depth]. z is "up", as in Lorenz's
 * and Rössler's classic pictures. Duffing's third variable is the drive's phase, so its view
 * is the phase portrait (x across, y up) and the phase only adds depth (as sin z).
 */
function axes(system: string): [number, number, number] {
  return system === "duffing" ? [0, 1, 2] : [0, 2, 1];
}

/** A flat orbit, centred on 0, its longer side 2 units long. */
export interface FlatOrbit {
  /** x, y pairs (y up), centred: |x| ≤ width / 2 and |y| ≤ height / 2. */
  xy: Float32Array;
  count: number;
  /** Size of the bounding box; the longer side is 2. */
  width: number;
  height: number;
  samplesPerPeriod: number;
}

export interface FlatOptions {
  count: number;
  samplesPerPeriod: number;
  transientPeriods?: number;
  view?: View;
  /** The box's range (default "chaos"; ADR 0033). */
  range?: RangeName;
}

/** Integrate `system` at knob position `u` and flatten it with `view` (default: classic). */
export function flatOrbit(
  catalog: Catalog,
  system: string,
  u: number,
  options: FlatOptions,
): FlatOrbit {
  const orbit = integrateOrbit(catalog, system, u, {
    count: options.count,
    samplesPerPeriod: options.samplesPerPeriod,
    transientPeriods: options.transientPeriods ?? 30,
    range: options.range ?? "chaos",
  });
  const phase = getSystem(system).phaseIndices;
  const [ia, iu, id] = axes(system);
  const view = options.view ?? CLASSIC_VIEW[system] ?? { angle: 0, tilt: 0 };
  const ca = Math.cos(view.angle);
  const sa = Math.sin(view.angle);
  const ct = Math.cos(view.tilt);
  const st = Math.sin(view.tilt);
  const read = (n: number, i: number): number => {
    const v = orbit.points[n * orbit.dim + i]!;
    return phase.includes(i) ? Math.sin(v) : v; // a phase is an angle: show its sine
  };
  // First pass: the raw 3D box, to put every axis on one scale (the shape keeps its proportions).
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  const idx = [ia, iu, id];
  for (let n = 0; n < orbit.count; n++) {
    for (let k = 0; k < 3; k++) {
      const v = read(n, idx[k]!);
      lo[k] = Math.min(lo[k]!, v);
      hi[k] = Math.max(hi[k]!, v);
    }
  }
  const mid = lo.map((l, k) => (l + hi[k]!) / 2);
  const widest = Math.max(...lo.map((l, k) => (hi[k]! - l) / 2)) || 1;
  const halves = lo.map((l, k) => (view.perAxis ? (hi[k]! - l) / 2 || 1 : widest));
  // Second pass: turn, tip, flatten.
  const xy = new Float32Array(orbit.count * 2);
  for (let n = 0; n < orbit.count; n++) {
    const x = (read(n, ia) - mid[0]!) / halves[0]!;
    const y = (read(n, iu) - mid[1]!) / halves[1]!;
    const z = (read(n, id) - mid[2]!) / halves[2]!;
    const across = x * ca + z * sa;
    const depth = -x * sa + z * ca;
    xy[2 * n] = across;
    xy[2 * n + 1] = y * ct + depth * st;
  }
  return fitOrbit(xy, orbit.count, options.samplesPerPeriod);
}

/** Centre the points and scale them so that the longer side of their box is 2. */
export function fitOrbit(xy: Float32Array, count: number, samplesPerPeriod: number): FlatOrbit {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (let n = 0; n < count; n++) {
    const x = xy[2 * n]!;
    const y = xy[2 * n + 1]!;
    if (!(Number.isFinite(x) && Number.isFinite(y))) continue;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  if (!(x1 >= x0 && y1 >= y0)) return { xy, count, width: 0, height: 0, samplesPerPeriod };
  const s = 2 / Math.max(x1 - x0, y1 - y0, 1e-12);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  for (let n = 0; n < count; n++) {
    xy[2 * n] = (xy[2 * n]! - cx) * s;
    xy[2 * n + 1] = (xy[2 * n + 1]! - cy) * s;
  }
  return { xy, count, width: (x1 - x0) * s, height: (y1 - y0) * s, samplesPerPeriod };
}

/**
 * Points in a miniature: 250 loops. With 100 loops (4000 points) the Choir card drew a lone
 * stray loop: Rikitake's field reversals swing wide about once every 12 loops and then spiral
 * small for a while, so a short window caught one excursion on its own. That is real dynamics,
 * not a start-up transient (a longer transient only moves the window). A longer window holds
 * several reversals, and the wide swing becomes part of the shape. More points make the
 * drawing brighter (the strokes overlap), so `Miniature` lowers its alpha to match. It costs
 * a few milliseconds once per card.
 */
export const MINIATURE_POINTS = 10_000;

/** A small cache, so each card's miniature is integrated once per page. */
const cache = new Map<string, FlatOrbit>();

/** A miniature orbit (`MINIATURE_POINTS` points), computed once and cached. */
export function miniature(
  catalog: Catalog,
  system: string,
  u: number | null,
  range: RangeName = "chaos",
): FlatOrbit {
  const knob = u ?? catalog.get(system).forRange(range).uDefault;
  const key = `${system}:${range}:${knob.toFixed(3)}`;
  let flat = cache.get(key);
  if (flat === undefined) {
    flat = flatOrbit(catalog, system, knob, {
      count: MINIATURE_POINTS,
      samplesPerPeriod: 40,
      range,
    });
    cache.set(key, flat);
  }
  return flat;
}
