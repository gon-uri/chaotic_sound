/**
 * Spikes and bursts of a bursting neuron (ADR 0038, ADR 0042), from its membrane potential x
 * sampled at even steps. Pure functions, no React and no engine: the Chaos box's face
 * (on the live probe trail), the exhibit (on an orbit), the lesson's widget and the tests
 * all count the same way.
 *
 * The method follows the lab's `analysis/bursts.py` (spec v0.9 §7 "burst"), simplified where
 * the neuron allows it:
 *
 * 1. A **spike** is a rise of x through `SPIKE_LEVEL` (0, in the model's units). Every
 *    Hindmarsh–Rose spike peaks at 1.6–1.8 and the cell rests near −1.3, so each spike
 *    crosses 0 exactly once on the way up (the lab uses maxima of prominence ≥ 25 % of the
 *    range: the same spikes).
 * 2. The **trough** of an interval is the lowest x between two spikes.
 * 3. A **gap** (the silence between bursts) is an interval whose trough lies below the
 *    `gapLevel`: Otsu's split of the troughs, as in the lab. Inside a burst x only falls to
 *    the saddle's level (−0.93 to −0.97), in a gap to the resting level (−1.1 to −1.4).
 * 4. A burst starts at the first spike after a gap; its spike count is the number of spikes
 *    up to the next gap. The first burst of a window has no known start: it is not counted.
 */

/** A spike is a rise of the membrane potential x through this level (model units). */
export const SPIKE_LEVEL = 0;
/** Used when there are too few troughs for Otsu's split: between −0.97 and −1.1. */
export const FALLBACK_GAP_LEVEL = -1.05;

/**
 * Indices i where x rises through `SPIKE_LEVEL` (x[i−1] < level ≤ x[i]). `x` is read as
 * `values[offset + i·stride]` for i < count (a trail interleaves x, y, z: stride 3).
 */
export function spikeIndices(
  values: ArrayLike<number>,
  count: number,
  stride = 1,
  offset = 0,
): number[] {
  const out: number[] = [];
  for (let i = 1; i < count; i++) {
    const a = values[offset + (i - 1) * stride]!;
    const b = values[offset + i * stride]!;
    if (a < SPIKE_LEVEL && b >= SPIKE_LEVEL) out.push(i);
  }
  return out;
}

/** The lowest x between consecutive spikes: one trough per interval (spikes.length − 1). */
export function troughs(
  values: ArrayLike<number>,
  spikes: readonly number[],
  stride = 1,
  offset = 0,
): number[] {
  const out: number[] = [];
  for (let k = 0; k + 1 < spikes.length; k++) {
    let m = Infinity;
    for (let i = spikes[k]!; i < spikes[k + 1]!; i++) m = Math.min(m, values[offset + i * stride]!);
    out.push(m);
  }
  return out;
}

/**
 * Otsu's two-class split of `values` (the lab's `otsu_split`): the threshold that maximizes
 * the variance between the classes, halfway between the two sorted values it separates.
 * NaN for fewer than two distinct values.
 */
export function otsuSplit(values: readonly number[]): number {
  const v = [...values].sort((a, b) => a - b);
  const n = v.length;
  if (n < 2 || v[n - 1]! - v[0]! <= 0) return Number.NaN;
  let total = 0;
  for (const x of v) total += x;
  let below = 0;
  let best = -1;
  let split = Number.NaN;
  for (let k = 1; k < n; k++) {
    below += v[k - 1]!;
    if (v[k]! - v[k - 1]! <= 0) continue;
    const m1 = below / k;
    const m2 = (total - below) / (n - k);
    const between = k * (n - k) * (m1 - m2) ** 2;
    if (between > best) {
      best = between;
      split = 0.5 * (v[k - 1]! + v[k]!);
    }
  }
  return split;
}

/** The spikes and bursts of a stretch of x. */
export interface Bursts {
  /** Sample indices of the spikes (their rise through `SPIKE_LEVEL`). */
  readonly spikes: number[];
  /** Sample indices of the burst onsets (the first spike after each gap). */
  readonly onsets: number[];
  /** Spikes of each complete burst, oldest first (one fewer than `onsets`). */
  readonly counts: number[];
  /** The trough level that separated gaps from slow spikes. */
  readonly gapLevel: number;
}

/**
 * Find the bursts of x. `gapLevel` fixes the split (the face passes the one measured on a
 * long run, so that a short window does not need many gaps); by default Otsu's split of
 * this stretch's own troughs, or `FALLBACK_GAP_LEVEL` when there are fewer than 6.
 */
export function findBursts(
  values: ArrayLike<number>,
  count: number,
  options: { stride?: number; offset?: number; gapLevel?: number } = {},
): Bursts {
  const stride = options.stride ?? 1;
  const offset = options.offset ?? 0;
  const spikes = spikeIndices(values, count, stride, offset);
  const lows = troughs(values, spikes, stride, offset);
  let gapLevel = options.gapLevel ?? Number.NaN;
  if (!Number.isFinite(gapLevel)) gapLevel = lows.length >= 6 ? otsuSplit(lows) : Number.NaN;
  if (!Number.isFinite(gapLevel)) gapLevel = FALLBACK_GAP_LEVEL;
  const onsets: number[] = [];
  const counts: number[] = [];
  let inBurst = 0;
  for (let k = 0; k < lows.length; k++) {
    inBurst++;
    if (lows[k]! < gapLevel) {
      if (onsets.length > 0) counts.push(inBurst);
      onsets.push(spikes[k + 1]!);
      inBurst = 0;
    }
  }
  return { spikes, onsets, counts, gapLevel };
}

/** Intervals between consecutive onsets, in samples (multiply by the sample spacing). */
export function onsetIntervals(onsets: readonly number[]): number[] {
  const out: number[] = [];
  for (let k = 1; k < onsets.length; k++) out.push(onsets[k]! - onsets[k - 1]!);
  return out;
}

/** Mean and coefficient of variation (standard deviation over mean) of a list. */
export function meanAndCv(values: readonly number[]): { mean: number; cv: number } {
  const n = values.length;
  if (n === 0) return { mean: Number.NaN, cv: Number.NaN };
  let s = 0;
  for (const v of values) s += v;
  const mean = s / n;
  let q = 0;
  for (const v of values) q += (v - mean) ** 2;
  return { mean, cv: Math.sqrt(q / n) / mean };
}

/**
 * A histogram of `values` in `bins` equal bins over [lo, hi] (values outside are put in the
 * end bins). Returns the counts.
 */
export function histogram(
  values: readonly number[],
  lo: number,
  hi: number,
  bins: number,
): number[] {
  const out = new Array<number>(bins).fill(0);
  const w = (hi - lo) / bins;
  for (const v of values) {
    const b = Math.min(bins - 1, Math.max(0, Math.floor((v - lo) / w)));
    out[b] = out[b]! + 1;
  }
  return out;
}
