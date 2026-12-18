/**
 * Trajectories for visualization (the Learn-more pages): attractor points, twin orbits for
 * the butterfly effect, local maxima for orbit diagrams, and a power spectrum. They use the
 * same RK4 kernel and catalog data as the audio path, so what you see is what you hear.
 *
 * None of this runs in the audio path. Everything here is pure: plain numbers in, new arrays
 * out (ADR 0011).
 *
 * Every function takes the box's `range` ("chaos" by default, or "route": spec v0.9 §4.2,
 * ADR 0033) and reads the tables of `entry.forRange(range)`, so a route box's pictures use
 * the route's knob map, loop time, step size and initial state, like its sound (ADR 0040).
 */

import { type Catalog, type CatalogEntry, interp, type RangeName } from "./catalog.ts";
import { tunedRenderer } from "./dsp/kernels.ts";
import { makeRk4Scratch } from "./dsp/rk4.ts";
import { getSystem } from "./dsp/systems.ts";

export interface AttractorPoints {
  /** Interleaved x, y, z, … (state variables in system order), `count` points. */
  readonly points: Float64Array;
  readonly count: number;
  readonly dim: number;
  readonly variables: readonly string[];
}

/** An integrated orbit: the points, the time between them, and what happened on the way. */
export interface Orbit extends AttractorPoints {
  /** System time between consecutive points. */
  readonly dt: number;
  /** The state after the last point (start a continuation from it). */
  readonly final: Float64Array;
  /** Safety resets (spec §4.2 step 8) during the transient and the recording. 0 is normal. */
  readonly resets: number;
  /** Indices of phase variables (never heard, never part of a distance). */
  readonly phaseIndices: readonly number[];
}

export interface OrbitOptions {
  /** Points to record. */
  readonly count: number;
  /** Points per characteristic period P(u) (default 48). */
  readonly samplesPerPeriod?: number;
  /** Periods to integrate and discard before recording (default 20). */
  readonly transientPeriods?: number;
  /** Initial state (default: the catalog's initial condition). */
  readonly x0?: ArrayLike<number>;
  /**
   * The modulated parameter's value, overriding the knob position `u`. It may lie outside the
   * knob's range (for orbit diagrams that look a little beyond it); `u` then only sets the
   * time step, through P(u), which the catalog clamps to the range.
   */
  readonly p?: number;
  /** The box's range (default "chaos"): which tables the knob reads (ADR 0033). */
  readonly range?: RangeName;
}

/**
 * The knob position of the parameter value `p`: the inverse of `entry.paramValue`. Linear
 * on a chaotic range (not clipped, so a value beyond the range gives u outside [0, 1]); on a
 * route view it inverts the monotone table `paramTable` (increasing or decreasing), clipped
 * to the route's ends.
 */
export function knobOfParam(entry: CatalogEntry, p: number): number {
  const table = entry.paramTable;
  if (table === null) return (p - entry.pMin) / (entry.pMax - entry.pMin);
  const n = table.length;
  if (table[n - 1]! > table[0]!) return interp(p, table, entry.uGrid);
  // A decreasing table (Sprott's jerk: μ falls along the route): interpolate it reversed.
  const pr = Float64Array.from(table).reverse();
  const ur = Float64Array.from(entry.uGrid).reverse();
  return interp(p, pr, ur);
}

/**
 * Integrate `system` at knob position `u` with the audio path's kernel and record `count`
 * points, `samplesPerPeriod` per characteristic period, after `transientPeriods`.
 */
export function integrateOrbit(
  catalog: Catalog,
  systemName: string,
  u: number,
  options: OrbitOptions,
): Orbit {
  const system = getSystem(systemName);
  const entry = catalog.get(systemName).forRange(options.range ?? "chaos");
  const dim = system.variables.length;
  const samplesPerPeriod = options.samplesPerPeriod ?? 48;
  const transientPeriods = options.transientPeriods ?? 20;
  const count = options.count;
  const pValue = options.p ?? entry.paramValue(u);
  const p = Float64Array.from(system.defaultParams);
  const modIndex = system.paramNames.indexOf(system.modulatedParam);
  const dt = entry.period(u) / samplesPerPeriod;
  const x = Float64Array.from(options.x0 ?? entry.initialCondition);
  if (x.length !== dim) throw new RangeError(`x0 must have ${dim} values`);
  const scratch = makeRk4Scratch(dim);
  const render = tunedRenderer(system); // the same fast kernel the audio uses
  let resets = 0;
  const run = (n: number, out: Float64Array): void => {
    resets += render(
      {
        rhs: system.rhs,
        x,
        p,
        modIndex,
        pValues: new Float64Array(n).fill(pValue),
        dtau: new Float64Array(n).fill(dt),
        hMax: entry.hMax,
        phaseIndices: system.phaseIndices,
        lo: entry.boundsLo,
        hi: entry.boundsHi,
        xReset: Float64Array.from(entry.initialCondition),
        out,
        scratch,
      },
      n,
    );
  };
  const transient = Math.round(transientPeriods * samplesPerPeriod);
  if (transient > 0) run(transient, new Float64Array(transient * dim));
  const points = new Float64Array(count * dim);
  run(count, points);
  return {
    points,
    count,
    dim,
    variables: system.variables,
    dt,
    final: Float64Array.from(x),
    resets,
    phaseIndices: system.phaseIndices,
  };
}

/**
 * Integrate `system` at knob position `u` from the catalog's initial condition and sample
 * `count` points, `samplesPerPeriod` per characteristic period, after `transientPeriods`.
 */
export function attractorPoints(
  catalog: Catalog,
  systemName: string,
  u: number,
  count = 20_000,
  samplesPerPeriod = 48,
  transientPeriods = 20,
  range: RangeName = "chaos",
): AttractorPoints {
  const o = integrateOrbit(catalog, systemName, u, {
    count,
    samplesPerPeriod,
    transientPeriods,
    range,
  });
  return { points: o.points, count: o.count, dim: o.dim, variables: o.variables };
}

/** Two orbits that start `separation` apart, and their distance over time. */
export interface TwinOrbits {
  readonly a: Orbit;
  readonly b: Orbit;
  /** Euclidean distance between the twins at each point (phase variables left out). */
  readonly distance: Float64Array;
  readonly dt: number;
}

/**
 * The butterfly effect: start one orbit at `x0` and its twin `separation` away (the offset is
 * spread equally over the non-phase variables), integrate both with no transient and return
 * both paths and their distance. `x0` should lie on the attractor (a point of an orbit).
 */
export function twinOrbits(
  catalog: Catalog,
  systemName: string,
  u: number,
  x0: ArrayLike<number>,
  count: number,
  separation = 1e-6,
  samplesPerPeriod = 48,
  range: RangeName = "chaos",
): TwinOrbits {
  const system = getSystem(systemName);
  const dim = system.variables.length;
  const free = [...Array(dim).keys()].filter((i) => !system.phaseIndices.includes(i));
  const xb = Float64Array.from(x0);
  const step = separation / Math.sqrt(free.length);
  for (const i of free) xb[i] = xb[i]! + step;
  const opts = { count, samplesPerPeriod, transientPeriods: 0, range };
  const a = integrateOrbit(catalog, systemName, u, { ...opts, x0 });
  const b = integrateOrbit(catalog, systemName, u, { ...opts, x0: xb });
  const distance = new Float64Array(count);
  for (let n = 0; n < count; n++) {
    let s = 0;
    for (const i of free) {
      const d = a.points[n * dim + i]! - b.points[n * dim + i]!;
      s += d * d;
    }
    distance[n] = Math.sqrt(s);
  }
  return { a, b, distance, dt: a.dt };
}

/**
 * The size of an attractor: the square root of the summed variances of its non-phase
 * variables (an RMS radius). Twins count as "apart" when their distance is comparable.
 */
export function attractorScale(orbit: Orbit): number {
  const { points, count, dim, phaseIndices } = orbit;
  let total = 0;
  for (let i = 0; i < dim; i++) {
    if (phaseIndices.includes(i)) continue;
    let mean = 0;
    for (let n = 0; n < count; n++) mean += points[n * dim + i]!;
    mean /= count;
    let v = 0;
    for (let n = 0; n < count; n++) {
      const d = points[n * dim + i]! - mean;
      v += d * d;
    }
    total += v / count;
  }
  return Math.sqrt(total);
}

/** An exponential fit d(t) ≈ exp(intercept + rate·t) over samples `from` to `to` (inclusive). */
export interface GrowthFit {
  readonly rate: number;
  readonly intercept: number;
  readonly from: number;
  readonly to: number;
}

/**
 * Fit the exponential growth of a twin distance: least squares of ln d against time, from
 * `skip` samples in (the offset first turns towards the fastest-growing direction) until the
 * distance first reaches `ceiling`. Returns null if there are fewer than 8 usable samples.
 * One pair of twins gives one estimate; the long-run average over the attractor is the
 * largest Lyapunov exponent.
 */
export function growthRate(
  distance: Float64Array,
  dt: number,
  ceiling: number,
  skip = 0,
): GrowthFit | null {
  let to = distance.length - 1;
  for (let n = skip; n < distance.length; n++) {
    if (distance[n]! >= ceiling) {
      to = n;
      break;
    }
  }
  const from = Math.min(skip, to);
  let sw = 0;
  let st = 0;
  let sy = 0;
  let stt = 0;
  let sty = 0;
  for (let n = from; n <= to; n++) {
    const d = distance[n]!;
    if (!(d > 0)) continue;
    const t = n * dt;
    const y = Math.log(d);
    sw += 1;
    st += t;
    sy += y;
    stt += t * t;
    sty += t * y;
  }
  if (sw < 8) return null;
  const det = sw * stt - st * st;
  if (!(det > 0)) return null;
  const rate = (sw * sty - st * sy) / det;
  const intercept = (sy - rate * st) / sw;
  return { rate, intercept, from, to };
}

/**
 * Local maxima of one variable of an interleaved series (`stride` numbers per point, the
 * variable at `offset`). Each maximum is refined with a parabola through the three samples
 * around it, so a coarse sampling still gives sharp orbit diagrams.
 */
export function localMaxima(series: Float64Array, stride: number, offset: number): Float64Array {
  const n = Math.floor(series.length / stride);
  const out: number[] = [];
  for (let i = 1; i < n - 1; i++) {
    const a = series[(i - 1) * stride + offset]!;
    const b = series[i * stride + offset]!;
    const c = series[(i + 1) * stride + offset]!;
    if (b > a && b >= c) {
      const curv = a - 2 * b + c; // < 0 at a maximum
      out.push(curv < 0 ? b - ((a - c) * (a - c)) / (8 * curv) : b);
    }
  }
  return Float64Array.from(out);
}

/** One column of an orbit diagram: the maxima of the heard variable at one parameter value. */
export interface DiagramColumn {
  readonly p: number;
  readonly maxima: Float64Array;
  /** Safety resets while integrating: a column with resets is not trustworthy. */
  readonly resets: number;
}

/**
 * The local maxima of `observable` at the parameter value `p` (which may lie a little outside
 * the knob's range), after a transient, starting from the catalog's initial condition like a
 * fresh box. With `range = "route"` the time step and the start come from the route's
 * tables, at the knob position whose parameter is `p` (the route's map is a table, not a
 * line: `knobOfParam`).
 */
export function orbitDiagramColumn(
  catalog: Catalog,
  systemName: string,
  p: number,
  observable: string,
  recordPeriods = 120,
  transientPeriods = 150,
  samplesPerPeriod = 40,
  range: RangeName = "chaos",
): DiagramColumn {
  const system = getSystem(systemName);
  const entry = catalog.get(systemName).forRange(range);
  const index = system.variables.indexOf(observable);
  if (index < 0) throw new RangeError(`${systemName} has no variable ${observable}`);
  const u = knobOfParam(entry, p);
  const o = integrateOrbit(catalog, systemName, u, {
    count: Math.round(recordPeriods * samplesPerPeriod),
    samplesPerPeriod,
    transientPeriods,
    p,
    range,
  });
  return { p, maxima: localMaxima(o.points, o.dim, index), resets: o.resets };
}

/** In-place radix-2 FFT of (re, im); the length must be a power of two. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  if (n !== im.length || (n & (n - 1)) !== 0) throw new RangeError("FFT size must be 2^k");
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]!;
      re[i] = re[j]!;
      re[j] = tr;
      const ti = im[i]!;
      im[i] = im[j]!;
      im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const xr = re[b]! * cr - im[b]! * ci;
        const xi = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - xr;
        im[b] = im[a]! - xi;
        re[a] = re[a]! + xr;
        im[a] = im[a]! + xi;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
}

/**
 * Welch power spectrum: Hann-windowed segments of length `segment` (a power of two) with 50%
 * overlap, mean removed, averaged. Returns `segment / 2 + 1` powers; bin k is the frequency
 * k / (segment · dt) for a signal sampled every dt. Only relative values matter.
 */
export function welchSpectrum(signal: Float64Array, segment: number): Float64Array {
  if (signal.length < segment) throw new RangeError("signal shorter than one segment");
  let mean = 0;
  for (const v of signal) mean += v;
  mean /= signal.length;
  const win = new Float64Array(segment);
  for (let i = 0; i < segment; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / segment);
  const out = new Float64Array(segment / 2 + 1);
  const re = new Float64Array(segment);
  const im = new Float64Array(segment);
  const hop = segment / 2;
  let segments = 0;
  for (let start = 0; start + segment <= signal.length; start += hop) {
    for (let i = 0; i < segment; i++) {
      re[i] = (signal[start + i]! - mean) * win[i]!;
      im[i] = 0;
    }
    fft(re, im);
    for (let k = 0; k < out.length; k++) out[k] = out[k]! + re[k]! * re[k]! + im[k]! * im[k]!;
    segments++;
  }
  for (let k = 0; k < out.length; k++) out[k] = out[k]! / segments;
  return out;
}
