/**
 * Live probes (ADR 0017): what each block is doing right now, for the displays on the boxes.
 *
 * A probe never changes the sound. While probing is off a block does nothing extra; while it
 * is on, a block keeps, per chunk, the peak of its output and (dynamical blocks) a decimated
 * trail of its ODE states. The engine copies everything into one flat float buffer on
 * request (`Engine.readProbes`), so a C++/WebAssembly core can offer the same data.
 *
 * Everything here is allocation-free after construction: state lives in typed arrays, not in
 * number fields (V8 may box a float written into an object field).
 */

/** Points of a dynamical block's trail: about 8 oscillations of 32 points. */
export const TRAIL_CAPACITY = 256;
/** Trail points per oscillation of the frequency being played. */
export const TRAIL_POINTS_PER_PERIOD = 32;

/** What a block reports (static for the block's lifetime). */
export interface ProbeInfo {
  /** Names of the scalar values, in frame order (e.g. `["param", "amp", …]`). */
  readonly names: readonly string[];
  /** Numbers per trail point (the system's dimension), or 0 for no trail. */
  readonly trailDim: number;
  /** Trail capacity in points, or 0 for no trail. */
  readonly trailCapacity: number;
}

/** A buffer the engine writes a probe frame into (the worklet uses Float32Array). */
export type ProbeBuffer = Float32Array | Float64Array;

/** Floats a block occupies in a frame: its values, then (with a trail) a count and the points. */
export function probeSize(info: ProbeInfo): number {
  return info.names.length + (info.trailDim > 0 ? 1 + info.trailCapacity * info.trailDim : 0);
}

/**
 * Samples between two trail points: about fs / (32·f), at least 1, so the trail holds about
 * 32 points per oscillation whatever the note.
 */
export function trailStride(sampleRate: number, hz: number): number {
  const stride = Math.round(sampleRate / (TRAIL_POINTS_PER_PERIOD * hz));
  return stride >= 1 ? stride : 1; // also catches NaN (a broken frequency)
}

/** Running peak of |x| over one or two channels, reset when read. */
export class PeakMeter {
  /** peak[k]: the peak of channel k since the last read. */
  readonly peak: Float64Array;

  constructor(channels: number) {
    this.peak = new Float64Array(channels);
  }

  /** Raise channel `k`'s peak with the first `n` samples of `x`. */
  add(k: number, x: Float64Array, n: number): void {
    let m = this.peak[k]!;
    for (let i = 0; i < n; i++) {
      const v = x[i]! < 0 ? -x[i]! : x[i]!;
      if (v > m) m = v; // a NaN never wins a comparison, so it is ignored
    }
    this.peak[k] = m;
  }

  clear(): void {
    for (let k = 0; k < this.peak.length; k++) this.peak[k] = 0;
  }
}

/**
 * A ring buffer of the most recent ODE states. A point is the full state (all `dim`
 * variables, in the system's units). Points are taken every `stride` samples; the stride may
 * change from chunk to chunk (a pitch cable, a knob), the spacing follows it.
 */
export class Trail {
  readonly dim: number;
  readonly capacity: number;
  private readonly ring: Float64Array;
  /** [0] index of the next point to write, [1] points held, [2] samples until the next one. */
  private readonly pos = new Int32Array(3);

  constructor(dim: number, capacity = TRAIL_CAPACITY) {
    this.dim = dim;
    this.capacity = capacity;
    this.ring = new Float64Array(dim * capacity);
  }

  /** Points held (at most `capacity`). */
  get count(): number {
    return this.pos[1]!;
  }

  /** Forget every point. */
  clear(): void {
    this.pos[0] = 0;
    this.pos[1] = 0;
    this.pos[2] = 0;
  }

  /** Append one state: `dim` numbers of `src` starting at `offset`. */
  push(src: Float64Array, offset: number): void {
    const dim = this.dim;
    const head = this.pos[0]!;
    const base = head * dim;
    for (let j = 0; j < dim; j++) this.ring[base + j] = src[offset + j]!;
    this.pos[0] = head + 1 === this.capacity ? 0 : head + 1;
    if (this.pos[1]! < this.capacity) this.pos[1] = this.pos[1]! + 1;
  }

  /**
   * Take every `stride`-th state of a chunk: `states` holds `n` states of `dim` numbers,
   * state i being the one after sample i. The spacing continues across chunks.
   */
  capture(states: Float64Array, n: number, stride: number): void {
    let i = this.pos[2]!;
    if (i >= stride) i = stride - 1; // the stride shrank: do not wait longer than one stride
    for (; i < n; i += stride) this.push(states, i * this.dim);
    this.pos[2] = i - n;
  }

  /** Start the spacing so that the next point comes after `wait` more samples. */
  waitFor(wait: number): void {
    this.pos[2] = wait;
  }

  /**
   * Write the count, then the points oldest first, at `out[offset]` onward. Slots past the
   * count are left as they were.
   */
  write(out: ProbeBuffer, offset: number): void {
    const count = this.pos[1]!;
    const dim = this.dim;
    out[offset] = count;
    // The oldest point is `count` places behind the write position (modulo capacity).
    let k = this.pos[0]! - count;
    if (k < 0) k += this.capacity;
    let o = offset + 1;
    for (let p = 0; p < count; p++) {
      const base = k * dim;
      for (let j = 0; j < dim; j++) out[o++] = this.ring[base + j]!;
      k = k + 1 === this.capacity ? 0 : k + 1;
    }
  }
}
