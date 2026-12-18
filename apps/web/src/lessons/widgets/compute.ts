/**
 * The numbers behind the lesson pictures, computed with the engine's own kernel and catalog
 * (the same as the sound). Pure functions, no React and no DOM, tested in
 * test/lessons.test.ts.
 */

import { chaosOutput, getSystem, integrateOrbit, orbitDiagramColumn } from "@chaotic-sound/engine";
import { catalog } from "../../store/catalog.ts";

/**
 * The growth of a distance that rises exponentially: the least-squares slope of ln d against
 * t (per second) over the samples with `lo` ≤ d ≤ `hi`. Null with fewer than 8 such samples.
 */
export function fitGrowth(
  t: readonly number[],
  d: readonly number[],
  lo = 1e-6,
  hi = 1e-2,
): number | null {
  let n = 0;
  let st = 0;
  let sy = 0;
  let stt = 0;
  let sty = 0;
  for (let i = 0; i < t.length; i++) {
    const v = d[i]!;
    if (!(v >= lo && v <= hi)) continue;
    const y = Math.log(v);
    n++;
    st += t[i]!;
    sy += y;
    stt += t[i]! * t[i]!;
    sty += t[i]! * y;
  }
  if (n < 8) return null;
  const det = n * stt - st * st;
  if (!(det > 0)) return null;
  return (n * sty - st * sy) / det;
}

/** "3.2×10⁻⁴" for a distance. */
export function sci(v: number): string {
  if (!(v > 0)) return "0";
  const e = Math.floor(Math.log10(v));
  const m = v / 10 ** e;
  const sup = String(e)
    .replace("-", "⁻")
    .replace(/\d/g, (c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)]!);
  return `${m.toFixed(1)}×10${sup}`;
}

// ---------------------------------------------------------------------------------------

const waves = new Map<string, Float64Array>();

/** Samples of a loop (per characteristic period) in `loopWave`. */
export const WAVE_SPP = 64;

/**
 * The heard variable of `system` at knob `u`: `loops` characteristic periods, WAVE_SPP
 * samples each, after a transient. Cached: the same picture at every note (that is the point).
 */
export function loopWave(system: string, u: number, observable: string, loops = 100): Float64Array {
  const key = `${system}/${u.toFixed(3)}/${observable}/${loops}`;
  const cached = waves.get(key);
  if (cached) return cached;
  const o = integrateOrbit(catalog, system, u, {
    count: loops * WAVE_SPP,
    samplesPerPeriod: WAVE_SPP,
    transientPeriods: 20,
  });
  const k = Math.max(0, getSystem(system).variables.indexOf(observable));
  const out = new Float64Array(o.count);
  for (let i = 0; i < o.count; i++) out[i] = o.points[i * o.dim + k]!;
  waves.set(key, out);
  return out;
}

// ---------------------------------------------------------------------------------------

/**
 * Where the notes of a Chaos box → Sample & hold can land: integrate the box's system at
 * knob `u`, apply its gate (spec §4.12 step 5: the `section` output rising past `threshold`,
 * with 1% hysteresis) and record the `sampled` output at each rise. Returns the values.
 */
export function sectionSamples(
  system: string,
  u: number,
  section: string,
  threshold: number,
  sampled: string,
  loops = 500,
): number[] {
  const spp = 200;
  const entry = catalog.get(system);
  const vars = getSystem(system).variables;
  const si = vars.indexOf(section);
  const xi = vars.indexOf(sampled);
  if (si < 0 || xi < 0) return [];
  const o = integrateOrbit(catalog, system, u, {
    count: loops * spp,
    samplesPerPeriod: spp,
    transientPeriods: 30,
  });
  const out = (v: number, name: string): number =>
    chaosOutput(v, entry.mean(name, u), entry.peak(name, u));
  const values: number[] = [];
  let high = false;
  for (let i = 0; i < o.count; i++) {
    const s = out(o.points[i * o.dim + si]!, section);
    if (!high && s >= threshold) {
      high = true;
      values.push(out(o.points[i * o.dim + xi]!, sampled));
    } else if (high && s < threshold - 0.01) {
      high = false;
    }
  }
  return values;
}

// ---------------------------------------------------------------------------------------

export interface Strip {
  /** Knob positions of the columns. */
  us: number[];
  /** Maxima of the heard variable per column (null: not computed yet). */
  columns: (Float64Array | null)[];
}

const strips = new Map<string, Strip>();

/** An orbit diagram over knob positions [from, to] (computed column by column, cached). */
export function strip(system: string, observable: string, from: number, to: number, n = 96): Strip {
  const key = `${system}/${observable}/${from}/${to}/${n}`;
  let s = strips.get(key);
  if (s === undefined) {
    const us = Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));
    s = { us, columns: us.map(() => null) };
    strips.set(key, s);
  }
  return s;
}

/** Compute the next missing column of a strip; false when it is complete. */
export function computeNext(s: Strip, system: string, observable: string): boolean {
  const i = s.columns.indexOf(null);
  if (i < 0) return false;
  const e = catalog.get(system);
  const p = e.pMin + s.us[i]! * (e.pMax - e.pMin);
  s.columns[i] = orbitDiagramColumn(catalog, system, p, observable, 80, 120, 40).maxima;
  return true;
}
