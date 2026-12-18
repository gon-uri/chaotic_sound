/**
 * The phase probe (ADR 0039): does a driven voice keep step with the voice that drives it?
 *
 * Every Dynamical box, while probing, keeps a `LoopClock`: the times at which its loop
 * variable (the catalog's `period_observable`, the variable its pitch is tuned by) rises
 * through its mean μ(u_s), with a Schmitt trigger (it must first fall to μ − 0.1·σ, so a
 * wobble near the mean counts once). The time between two such crossings is one loop (the
 * spec's "loop time"); between them the phase φ grows linearly by one turn.
 *
 * A driven voice compares its clock with its leader's over the last 0.5 s
 * (`comparePhases`):
 *
 * - `ratio` = f_self / f_leader, each the number of loops over the time they span (1.0 in
 *   unison; 2.0 an octave above);
 * - `coherence` = |⟨exp(2πi·p·φ_leader(t_k))⟩| over the follower's crossings t_k, with p/q the
 *   simplest fraction (p, q ≤ 4) near the ratio: 1 when the leader is always at the same
 *   phase when the follower completes a loop (keeping step, 1:1, 2:1 or 3:2), near 0 when the
 *   phases slide (running free);
 * - `phase` = the angle of that mean, in turns (−0.5, 0.5]: where the leader is, on average.
 *
 * Copying is keeping step plus a small `sync_error` (the existing probe). Only the follower's
 * own state and its leader's clock are read: the probe never changes a sample.
 *
 * The clocks count samples from their own reset, so two clocks are compared in "samples
 * before now" (both boxes have processed the same chunks since either was last reset).
 * State lives in typed arrays (no number fields: V8 may box them).
 */

/** Crossings a clock remembers: 0.5 s at C8 is about 2100 loops. */
export const LOOP_CAPACITY = 4096;
/** Seconds of history the probe compares. */
export const PHASE_WINDOW_S = 0.5;
/** The Schmitt trigger's arming level below the mean, in standard deviations. */
export const PHASE_HYSTERESIS = 0.1;

const COUNT = 0; // crossings so far (also past the ring's capacity)
const ARMED = 1; // 1 once the variable has been at or below μ − 0.1·σ since the last crossing
const NOW = 2; // samples tracked since the clock was cleared
const LAST = 3; // the variable's latest value (NaN at the start)
const WINDOW = 4; // the comparison window, in samples

export class LoopClock {
  /** Crossing times (samples since the clock was cleared, fractional), a ring. */
  readonly times = new Float64Array(LOOP_CAPACITY);
  /** [count, armed, now, last value, window] (see the constants above). */
  readonly state = new Float64Array(5);

  constructor() {
    this.clear(48_000);
  }

  /** Forget every crossing; `sampleRate` sets the window. */
  clear(sampleRate: number): void {
    this.state[COUNT] = 0;
    this.state[ARMED] = 0;
    this.state[NOW] = 0;
    this.state[LAST] = Number.NaN;
    this.state[WINDOW] = PHASE_WINDOW_S * sampleRate;
  }
}

/**
 * Add `n` samples of variable `j` of the trajectory `traj` (row-major, `dim` per row), with
 * the variable's mean and standard deviation per sample, to `clock`. A module function that
 * takes only arrays and integers (see packages/engine/CLAUDE.md on boxing).
 */
export function trackLoops(
  clock: LoopClock,
  traj: Float64Array,
  dim: number,
  j: number,
  mu: Float64Array,
  sigma: Float64Array,
  n: number,
): void {
  const st = clock.state;
  const times = clock.times;
  let count = st[COUNT]!;
  let armed = st[ARMED]!;
  const now = st[NOW]!;
  let prev = st[LAST]!;
  for (let i = 0; i < n; i++) {
    const v = traj[i * dim + j]!;
    const m = mu[i]!;
    if (v <= m - PHASE_HYSTERESIS * sigma[i]!) armed = 1;
    if (armed === 1 && prev < m && m <= v) {
      times[count % LOOP_CAPACITY] = now + i - 1 + (m - prev) / (v - prev);
      count++;
      armed = 0;
    }
    prev = v;
  }
  st[COUNT] = count;
  st[ARMED] = armed;
  st[NOW] = now + n;
  st[LAST] = prev;
}

/**
 * Index (in the ring) of the oldest crossing of `clock` inside its window, and how many there
 * are, written to `span` as [first index, count]. Indices run from the oldest upward modulo
 * the capacity.
 */
function windowOf(clock: LoopClock, span: Int32Array): void {
  const st = clock.state;
  const count = st[COUNT]!;
  const start = st[NOW]! - st[WINDOW]!;
  const kept = count < LOOP_CAPACITY ? count : LOOP_CAPACITY;
  let k = 0;
  while (k < kept && clock.times[(count - 1 - k) % LOOP_CAPACITY]! >= start) k++;
  span[0] = (count - k) % LOOP_CAPACITY;
  span[1] = k;
}

/** The simplest fraction p/q (p, q ≤ 4) nearest to `r`; returns p (1 for a NaN). */
function numerator(r: number): number {
  let best = 1;
  let err = Math.abs(r - 1);
  for (let p = 1; p <= 4; p++) {
    for (let q = 1; q <= 4; q++) {
      if (gcd(p, q) !== 1) continue;
      const e = Math.abs(r - p / q);
      if (e < err) {
        err = e;
        best = p;
      }
    }
  }
  return best;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/**
 * The loop rate of `clock` over its window, in loops per sample (multiply by the sample
 * rate for Hz), or NaN with fewer than 3 crossings in it: the pitch a voice really plays,
 * which a pull moves away from its note (ADR 0041, the faces' "common pitch"). `span` is
 * scratch.
 */
export function loopRate(clock: LoopClock, span: Int32Array): number {
  windowOf(clock, span);
  const s0 = span[0]!;
  const ns = span[1]!;
  if (ns < 3) return Number.NaN;
  const ts = clock.times;
  return (ns - 1) / (ts[(s0 + ns - 1) % LOOP_CAPACITY]! - ts[s0]!);
}

/** Scratch of `comparePhases` (one per box, so reading a probe allocates nothing). */
export class PhaseScratch {
  readonly own = new Int32Array(2);
  readonly lead = new Int32Array(2);
}

/**
 * Write [ratio, coherence, phase] of `own` against `lead` over the window to
 * `out[offset …]` (NaN when either clock has fewer than 3 crossings in it).
 */
export function comparePhases(
  own: LoopClock,
  lead: LoopClock,
  scratch: PhaseScratch,
  out: Float32Array | Float64Array,
  offset: number,
): void {
  out[offset] = Number.NaN;
  out[offset + 1] = Number.NaN;
  out[offset + 2] = Number.NaN;
  windowOf(own, scratch.own);
  windowOf(lead, scratch.lead);
  const s0 = scratch.own[0]!;
  const ns = scratch.own[1]!;
  const l0 = scratch.lead[0]!;
  const nl = scratch.lead[1]!;
  if (ns < 3 || nl < 3) return;
  const ts = own.times;
  const tl = lead.times;
  const C = LOOP_CAPACITY;
  // Times relative to each clock's "now", so the two clocks share one time axis.
  const nowS = own.state[NOW]!;
  const nowL = lead.state[NOW]!;
  const fs = (ns - 1) / (ts[(s0 + ns - 1) % C]! - ts[s0]!);
  const fl = (nl - 1) / (tl[(l0 + nl - 1) % C]! - tl[l0]!);
  const ratio = fs / fl;
  out[offset] = ratio;
  const p = numerator(ratio);
  let re = 0;
  let im = 0;
  let used = 0;
  let j = 0; // the leader's crossing at or before the follower's crossing
  for (let k = 0; k < ns; k++) {
    const t = ts[(s0 + k) % C]! - nowS;
    while (j + 1 < nl && tl[(l0 + j + 1) % C]! - nowL <= t) j++;
    const a = tl[(l0 + j) % C]! - nowL;
    if (t < a || j + 1 >= nl) continue; // before the leader's first or after its last
    const b = tl[(l0 + j + 1) % C]! - nowL;
    const phi = (t - a) / (b - a); // the leader's phase within its loop, in turns
    const angle = 2 * Math.PI * p * phi;
    re += Math.cos(angle);
    im += Math.sin(angle);
    used++;
  }
  if (used === 0) return;
  re /= used;
  im /= used;
  out[offset + 1] = Math.sqrt(re * re + im * im);
  out[offset + 2] = Math.atan2(im, re) / (2 * Math.PI);
}
