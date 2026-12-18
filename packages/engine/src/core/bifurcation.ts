/**
 * Bifurcation diagrams (spec v0.9, ADR 0033): for a system, a range ("chaos" or "route") and
 * a list of knob positions, the values the orbit takes each time it passes a section, after
 * a transient. One value per column in period 1, two in period 2, four in period 4, a
 * scatter in chaos: the picture of the route to chaos.
 *
 * The section is the one the lab uses (`lab/src/chaotic_sound/analysis/route.py`,
 * `section_values`): the local maxima of the system's tuning variable (`period_observable`)
 * above its mean μ(u) from the catalog, refined by a parabola through three samples. One
 * maximum per loop of the attractor.
 *
 * Columns are computed in the order given, each starting from the previous column's final
 * state (continuation, like a slowly turned knob), so a sweep from 0 to 1 needs only a short
 * transient per column. The first column starts from the range's initial condition.
 *
 * Values are normalised to [0, 1] with fixed bounds per system and range: lo = min over the
 * table of μ(u), hi = max over the table of μ(u) + π(u) (the robust peak), clipped. The same
 * knob always gives the same picture, whatever other columns are asked for.
 *
 * Pure (no DOM, no timers) and deterministic. Not for the audio thread: it allocates.
 */

import type { Catalog, RangeName } from "./catalog.ts";
import { tunedRenderer } from "./dsp/kernels.ts";
import { makeRk4Scratch } from "./dsp/rk4.ts";
import { getSystem } from "./dsp/systems.ts";

export interface BifurcationOptions {
  /** Loops integrated and discarded before the first column (default 300). */
  readonly firstTransientLoops?: number;
  /** Loops discarded before every later column (default 40: continuation does the rest). */
  readonly transientLoops?: number;
  /** Loops recorded per column (default 48): at most this many values per column. */
  readonly recordLoops?: number;
  /** Samples per loop for finding the maxima (default 24). */
  readonly samplesPerLoop?: number;
  /** RK4 steps per loop (default 256, like the audio; 96 smears Sprott's period-3 window). */
  readonly stepsPerLoop?: number;
}

export interface BifurcationDiagram {
  /** Knob position of each point (`count` of them). */
  readonly knob: Float64Array;
  /** Normalised section value of each point, in [0, 1]. */
  readonly value: Float64Array;
  readonly count: number;
  /**
   * Points of column c are `columnStart[c] … columnStart[c + 1] − 1` (length: columns + 1).
   * A column can be empty (for example after a safety reset).
   */
  readonly columnStart: Int32Array;
  /** The variable whose maxima are drawn, and the normalisation bounds (its own units). */
  readonly variable: string;
  readonly lo: number;
  readonly hi: number;
  /** Safety resets during the whole computation (spec §4.2 step 8). 0 is normal. */
  readonly resets: number;
}

/**
 * The points of a bifurcation diagram of `systemName` in `range` at the knob positions
 * `knobs` (in [0, 1], computed in this order by continuation). See the module comment.
 *
 * About 200 columns from 0 to 1 take a few hundred milliseconds in V8 with the defaults.
 */
export function bifurcationDiagram(
  catalog: Catalog,
  systemName: string,
  range: RangeName,
  knobs: ArrayLike<number>,
  options: BifurcationOptions = {},
): BifurcationDiagram {
  const system = getSystem(systemName);
  const entry = catalog.get(systemName).forRange(range);
  const variable = entry.periodObservable;
  const index = system.variables.indexOf(variable);
  if (index < 0) throw new RangeError(`${systemName} has no variable ${variable}`);
  const firstTransient = options.firstTransientLoops ?? 300;
  const transient = options.transientLoops ?? 40;
  const record = options.recordLoops ?? 48;
  const perLoop = options.samplesPerLoop ?? 24;
  const stepsPerLoop = options.stepsPerLoop ?? 256;

  // Fixed normalisation from the tables (see the module comment).
  const t = entry.tables(variable);
  let lo = Infinity;
  let hi = -Infinity;
  for (let k = 0; k < t.mean.length; k++) {
    lo = Math.min(lo, t.mean[k]!);
    hi = Math.max(hi, t.mean[k]! + t.peak[k]!);
  }
  const span = hi - lo;

  const dim = system.variables.length;
  const p = Float64Array.from(system.defaultParams);
  const modIndex = system.paramNames.indexOf(system.modulatedParam);
  const x = Float64Array.from(entry.initialCondition);
  const xReset = Float64Array.from(entry.initialCondition);
  const scratch = makeRk4Scratch(dim);
  const render = tunedRenderer(system); // the audio path's kernel
  const maxSamples = Math.max(firstTransient, transient, record) * perLoop;
  const pValues = new Float64Array(maxSamples);
  const dtau = new Float64Array(maxSamples);
  const out = new Float64Array(maxSamples * dim);
  let resets = 0;
  // `(n, pv, dt, h) => …` is an arrow function: a function value that can read the
  // variables around it (here x, p, out, …), like a Python closure.
  const run = (n: number, pv: number, dt: number, hMax: number): void => {
    for (let i = 0; i < n; i++) {
      pValues[i] = pv;
      dtau[i] = dt;
    }
    resets += render(
      {
        rhs: system.rhs,
        x,
        p,
        modIndex,
        pValues,
        dtau,
        hMax,
        phaseIndices: system.phaseIndices,
        lo: entry.boundsLo,
        hi: entry.boundsHi,
        xReset,
        out,
        scratch,
      },
      n,
    );
  };

  const columns = knobs.length;
  const knobOut: number[] = [];
  const valueOut: number[] = [];
  const columnStart = new Int32Array(columns + 1);
  for (let c = 0; c < columns; c++) {
    columnStart[c] = valueOut.length;
    const u = Math.min(1, Math.max(0, knobs[c]!));
    const pv = entry.paramValue(u);
    const loop = entry.period(u);
    const dt = loop / perLoop;
    const hMax = loop / stepsPerLoop;
    const mean = entry.mean(variable, u);
    run((c === 0 ? firstTransient : transient) * perLoop, pv, dt, hMax);
    const before = resets;
    const n = record * perLoop;
    run(n, pv, dt, hMax);
    if (resets !== before) continue; // an untrustworthy column stays empty
    for (let i = 1; i < n - 1; i++) {
      const a = out[(i - 1) * dim + index]!;
      const b = out[i * dim + index]!;
      const cc = out[(i + 1) * dim + index]!;
      if (b > a && b >= cc && b > mean) {
        const curv = a - 2 * b + cc;
        const top = curv < 0 ? b - ((a - cc) * (a - cc)) / (8 * curv) : b;
        const v = (top - lo) / span;
        knobOut.push(u);
        valueOut.push(v < 0 ? 0 : v > 1 ? 1 : v);
      }
    }
  }
  columnStart[columns] = valueOut.length;
  return {
    knob: Float64Array.from(knobOut),
    value: Float64Array.from(valueOut),
    count: valueOut.length,
    columnStart,
    variable,
    lo,
    hi,
    resets,
  };
}
