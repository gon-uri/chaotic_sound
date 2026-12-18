/**
 * Shared parts of the effect boxes Filter, Delay and Reverb (spec §4.6, ADR 0018): the knob
 * smoother and the silent input used when nothing is connected.
 */

import { onePole } from "../dsp/filters.ts";

/**
 * A knob with an optional control cable, smoothed by the one-pole of spec §4.2 step 2. The
 * smoother's state starts at the first value it sees (no initial glide), so a steady knob
 * gives exactly its value. A live change only moves `value`: the smoother glides to it.
 */
export class SmoothedKnob {
  /** The knob setting (changed live by `setParam`). */
  value: number;
  /** Smoothed values of the current chunk. */
  readonly out: Float64Array;
  private readonly raw: Float64Array;
  private readonly state = new Float64Array(1);
  private started = false;

  constructor(value: number, maxFrames: number) {
    this.value = value;
    this.raw = new Float64Array(maxFrames);
    this.out = new Float64Array(maxFrames);
  }

  /** Forget the smoother's state (the next chunk starts it again). */
  reset(): void {
    this.started = false;
  }

  /** The unsmoothed control of the chunk: the cable if connected, else the knob. */
  rawValues(cable: Float64Array | null, n: number): Float64Array {
    if (cable !== null) return cable;
    const v = this.value;
    for (let i = 0; i < n; i++) this.raw[i] = v; // a plain loop: `fill(v)` can box v
    return this.raw;
  }

  /** Smooth `n` samples of the cable (or the knob) into `out` with coefficient `alpha`. */
  smooth(cable: Float64Array | null, n: number, alpha: number): Float64Array {
    if (n === 0) return this.out;
    const x = this.rawValues(cable, n);
    if (!this.started) {
      this.state[0] = x[0]!;
      this.started = true;
    }
    onePole(x, this.state, alpha, this.out, n);
    return this.out;
  }
}

/** True if every value is finite (their sum is finite). */
export function allFinite(a: Float64Array): boolean {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i]! * 0; // NaN for NaN or ±∞, else 0
  return s === 0;
}
