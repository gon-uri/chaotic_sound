/**
 * The numbers behind the exhibit's pictures, computed with the engine (the same kernel and
 * catalog as the sound). No React here: plain functions of (system, knob position).
 */

import {
  attractorScale,
  type CatalogEntry,
  type GrowthFit,
  getSystem,
  growthRate,
  integrateOrbit,
  interp,
  type RangeName,
  twinOrbits,
} from "@chaotic-sound/engine";
import { catalog, catalogDocument } from "../store/catalog.ts";

/** Extra catalog data the exhibit reads (the `info` block of an entry; not in CatalogEntry). */
interface EntryInfo {
  candidate_range?: [number, number];
  lyapunov?: number[];
  lyapunov_per_period?: number[];
}

export function entryInfo(system: string): EntryInfo {
  return (catalogDocument.systems[system]?.info ?? {}) as EntryInfo;
}

/**
 * The lab's largest Lyapunov exponent at knob position u (interpolated), or null. On a route
 * (ADR 0033) the chunk keeps only the exponent per period (catalogPlugin.ts): divided by the
 * period at u it is the same rate per unit of system time.
 */
export function catalogLyapunov(
  system: string,
  u: number,
  range: RangeName = "chaos",
): number | null {
  const uc = Math.min(1, Math.max(0, u));
  if (range === "route") {
    const route = catalogDocument.systems[system]?.route as
      | { info?: { lyapunov_per_period?: number[] } }
      | undefined;
    const perPeriod = route?.info?.lyapunov_per_period;
    if (!perPeriod) return null;
    const e = catalog.get(system).forRange("route");
    return interp(uc, e.uGrid, Float64Array.from(perPeriod)) / e.period(uc);
  }
  const lyap = entryInfo(system).lyapunov;
  if (!lyap) return null;
  const e = catalog.get(system);
  return interp(uc, e.uGrid, Float64Array.from(lyap));
}

/** The heard variable of a box (its `observable` setting, else the catalog's default). */
export function heardVariable(entry: CatalogEntry, observable: unknown): string {
  return typeof observable === "string" && observable ? observable : entry.defaultObservable;
}

/**
 * How system variables map to the 3D view: [X, Y (up), Z] as indices into the state, and
 * their labels. z is "up" like in Lorenz's and Rössler's classic pictures. Duffing's third
 * variable is a phase, so it shows (x, y, sin z) with y up.
 */
export function viewAxes(system: string): { idx: [number, number, number]; labels: string[] } {
  if (system === "duffing") return { idx: [0, 1, 2], labels: ["x", "y", "sin z"] };
  const v = getSystem(system).variables;
  return { idx: [0, 2, 1], labels: [v[0]!, v[2]!, v[1]!] };
}

/** Centre and scale that fit an attractor into [-1, 1]³ (one scale for all axes). */
export interface Norm {
  mid: [number, number, number];
  half: number;
  /** Per-axis scales instead of `half`, for an attractor fitted axis by axis (BURSTERS). */
  halves?: [number, number, number];
}

/**
 * A bursting neuron (ADR 0038) is drawn differently from the other systems: its slow current
 * z spans a twentieth of y, so one scale for all axes flattens it to a line (each axis gets
 * its own), and its catalog period P is a whole burst of about seven spikes, so a picture
 * sampled per P needs `detail` times more points per P to show the spikes.
 */
const BURSTERS: Readonly<Record<string, { detail: number }>> = {
  hindmarshrose: { detail: 8 },
};

/** View coordinates (unnormalized) of state `n` of an interleaved array. */
function rawView(
  system: string,
  pts: ArrayLike<number>,
  n: number,
  dim: number,
  out: number[],
): void {
  const { idx } = viewAxes(system);
  for (let k = 0; k < 3; k++) {
    const v = pts[n * dim + idx[k]!]!;
    out[k] = system === "duffing" && k === 2 ? Math.sin(v) : v;
  }
}

/** Write normalized view coordinates of `count` states into `out` (3 numbers each). */
export function toView(
  system: string,
  pts: ArrayLike<number>,
  dim: number,
  count: number,
  norm: Norm,
  out: Float32Array,
  outOffset = 0,
): void {
  const tmp = [0, 0, 0];
  for (let n = 0; n < count; n++) {
    rawView(system, pts, n, dim, tmp);
    for (let k = 0; k < 3; k++) {
      out[outOffset + 3 * n + k] = (tmp[k]! - norm.mid[k]!) / (norm.halves?.[k] ?? norm.half);
    }
  }
}

/** An attractor ready to draw. */
export interface Shape {
  system: string;
  u: number;
  /** The range the knob walks (ADR 0033). */
  range: RangeName;
  /** Normalized view positions, 3 per point. */
  positions: Float32Array;
  /** Speed at each point, divided by its 95th percentile (≈ 0 … 1, a little above at most). */
  speed: Float32Array;
  /** The raw system states (to start twins from a point of the orbit). */
  states: Float64Array;
  count: number;
  dim: number;
  samplesPerPeriod: number;
  /** System time between points. */
  dt: number;
  norm: Norm;
  /** Lowest normalized coordinate on each view axis (where the axis tripod goes). */
  lo: [number, number, number];
  labels: string[];
}

/** Integrate the attractor at knob position u (or at the raw parameter value p). */
export function heroShape(
  system: string,
  u: number,
  count = 16_000,
  perPeriod = 48,
  range: RangeName = "chaos",
): Shape {
  const burster = BURSTERS[system];
  const samplesPerPeriod = perPeriod * (burster?.detail ?? 1);
  const orbit = integrateOrbit(catalog, system, u, {
    count,
    samplesPerPeriod,
    transientPeriods: 30,
    range,
  });
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  const tmp = [0, 0, 0];
  for (let n = 0; n < count; n++) {
    rawView(system, orbit.points, n, orbit.dim, tmp);
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k]!, tmp[k]!);
      hi[k] = Math.max(hi[k]!, tmp[k]!);
    }
  }
  const mid: [number, number, number] = [0, 1, 2].map((k) => (lo[k]! + hi[k]!) / 2) as [
    number,
    number,
    number,
  ];
  const half = Math.max(...[0, 1, 2].map((k) => (hi[k]! - lo[k]!) / 2)) || 1;
  const halves = [0, 1, 2].map((k) => (hi[k]! - lo[k]!) / 2 || 1) as [number, number, number];
  const norm: Norm = burster ? { mid, half, halves } : { mid, half };
  const positions = new Float32Array(count * 3);
  toView(system, orbit.points, orbit.dim, count, norm, positions);
  // Speed along the orbit (in view units per sample), scaled by its 95th percentile.
  const speed = new Float32Array(count);
  for (let n = 0; n < count - 1; n++) {
    const dx = positions[3 * n + 3]! - positions[3 * n]!;
    const dy = positions[3 * n + 4]! - positions[3 * n + 1]!;
    const dz = positions[3 * n + 5]! - positions[3 * n + 2]!;
    speed[n] = Math.hypot(dx, dy, dz);
  }
  speed[count - 1] = speed[count - 2] ?? 0;
  const sorted = Float32Array.from(speed).sort();
  const p95 = sorted[Math.floor(0.95 * (count - 1))]! || 1;
  for (let n = 0; n < count; n++) speed[n] = speed[n]! / p95;
  return {
    system,
    u,
    range,
    positions,
    speed,
    states: orbit.points,
    count,
    dim: orbit.dim,
    samplesPerPeriod,
    dt: orbit.dt,
    norm,
    lo: [0, 1, 2].map((k) => (lo[k]! - mid[k]!) / (norm.halves?.[k] ?? half)) as [
      number,
      number,
      number,
    ],
    labels: viewAxes(system).labels,
  };
}

/** A run of the butterfly-effect twins, ready to animate and plot. */
export interface TwinRun {
  /** Normalized view positions of the twins, 3 per point. */
  a: Float32Array;
  b: Float32Array;
  distance: Float64Array;
  count: number;
  samplesPerPeriod: number;
  dt: number;
  /** The attractor's RMS size: the scale at which the twins are "apart". */
  scale: number;
  fit: GrowthFit | null;
  /** First sample where the twins are 30% of the attractor's size apart, or null. */
  apart: number | null;
  /** Samples worth showing: a few periods past `apart`, or all. */
  shown: number;
  /** The lab's long-run exponent at this knob position. */
  lambda: number | null;
}

/** Twins released from state `start` (a point of `shape`'s orbit), 1e-6 apart. */
export function makeTwinRun(shape: Shape, start: Float64Array, periods = 250): TwinRun {
  const spp = shape.samplesPerPeriod;
  const count = periods * spp;
  const tw = twinOrbits(catalog, shape.system, shape.u, start, count, 1e-6, spp, shape.range);
  const scale = attractorScale(tw.a);
  const a = new Float32Array(count * 3);
  const b = new Float32Array(count * 3);
  toView(shape.system, tw.a.points, tw.a.dim, count, shape.norm, a);
  toView(shape.system, tw.b.points, tw.b.dim, count, shape.norm, b);
  let apart: number | null = null;
  for (let n = 0; n < count; n++) {
    if (tw.distance[n]! >= 0.3 * scale) {
      apart = n;
      break;
    }
  }
  const shown = apart === null ? count : Math.min(count, apart + 4 * spp);
  const fit = growthRate(tw.distance, tw.dt, 0.01 * scale, spp);
  return {
    a,
    b,
    distance: tw.distance,
    count,
    samplesPerPeriod: spp,
    dt: tw.dt,
    scale,
    fit,
    apart,
    shown,
    lambda: catalogLyapunov(shape.system, shape.u, shape.range),
  };
}

/** Wall-clock length of a twin animation: about 12 s, but not faster than 8 periods a second. */
export function twinDurationMs(run: TwinRun): number {
  const periods = run.shown / run.samplesPerPeriod;
  const msPerPeriod = Math.min(600, Math.max(125, 12_000 / periods));
  return periods * msPerPeriod;
}
