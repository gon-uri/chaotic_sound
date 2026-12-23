/**
 * The arithmetic of the light in the cables (ADR 0045), pure: no DOM, no React.
 *
 * A signal walks along its cable at a constant speed, like a bead on a wire. So the point at
 * a fraction s of the way shows the source's value of s × travel milliseconds ago. A long
 * cable takes 0.8 s; a short one less, down to 0.2 s, so that fast pulses stay apart and a
 * trigger arrives close to the sound it starts.
 */

import type { Curve } from "../cable.ts";

/** The longest and shortest time a signal takes to cross a cable (ms), and its speed. */
export const LONGEST_MS = 800;
const SHORTEST_MS = 200;
/** Canvas units per millisecond. */
const SPEED = 0.9;

export function travelMs(length: number): number {
  return Math.min(LONGEST_MS, Math.max(SHORTEST_MS, length / SPEED));
}

/** Dashes of a control cable, in canvas units (the same as in styles/flow.css). */
export const DASH = 7;
export const GAP = 5;

// ---- The curve --------------------------------------------------------------------------

/** Steps along a cable. */
export const STEPS = 48;

export interface Line {
  /** STEPS + 1 points at equal distances along the cable: x0, y0, x1, y1, … */
  readonly points: Float32Array;
  readonly length: number;
  /** Bounding box: left, top, right, bottom. */
  readonly box: readonly [number, number, number, number];
}

/** Points at equal distances along a cubic Bézier curve. */
export function sampleCurve(c: Curve): Line {
  // First walk the curve in equal steps of its parameter, adding up the distance…
  const fine = 2 * STEPS;
  const xs = new Float64Array(fine + 1);
  const ys = new Float64Array(fine + 1);
  const along = new Float64Array(fine + 1);
  for (let i = 0; i <= fine; i++) {
    const s = i / fine;
    const r = 1 - s;
    const [a, b, d, e] = [r * r * r, 3 * r * r * s, 3 * r * s * s, s * s * s];
    xs[i] = a * c[0] + b * c[2] + d * c[4] + e * c[6];
    ys[i] = a * c[1] + b * c[3] + d * c[5] + e * c[7];
    if (i > 0) along[i] = along[i - 1]! + Math.hypot(xs[i]! - xs[i - 1]!, ys[i]! - ys[i - 1]!);
  }
  const length = along[fine]!;
  // …then read it off at equal distances.
  const points = new Float32Array(2 * (STEPS + 1));
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  let k = 0;
  for (let i = 0; i <= STEPS; i++) {
    const want = (i / STEPS) * length;
    while (k < fine - 1 && along[k + 1]! < want) k++;
    const span = along[k + 1]! - along[k]!;
    const f = span > 0 ? (want - along[k]!) / span : 0;
    const x = xs[k]! + f * (xs[k + 1]! - xs[k]!);
    const y = ys[k]! + f * (ys[k + 1]! - ys[k]!);
    points[2 * i] = x;
    points[2 * i + 1] = y;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return { points, length, box: [left, top, right, bottom] };
}

/** The point at fraction `s` of a line and the direction there: [x, y, dx, dy]. */
export function pointAt(line: Line, s: number, out: Float32Array): void {
  const f = Math.min(1, Math.max(0, s)) * STEPS;
  const i = Math.min(STEPS - 1, Math.floor(f));
  const p = line.points;
  const dx = p[2 * i + 2]! - p[2 * i]!;
  const dy = p[2 * i + 3]! - p[2 * i + 1]!;
  const d = Math.hypot(dx, dy) || 1;
  out[0] = p[2 * i]! + (f - i) * dx;
  out[1] = p[2 * i + 1]! + (f - i) * dy;
  out[2] = dx / d;
  out[3] = dy / d;
}

// ---- What an output sent, over the last second ------------------------------------------

/** Probe frames kept: at 30 a second, more than the longest travel. */
const KEPT = 48;

/** The last values of an output with their times: a ring buffer. */
export class History {
  private readonly times = new Float64Array(KEPT).fill(Number.NEGATIVE_INFINITY);
  private readonly values = new Float32Array(KEPT);
  private head = 0; // where the newest value is
  /** When the last value that is not zero was written. */
  private litAt = Number.NEGATIVE_INFINITY;

  push(t: number, v: number): void {
    this.head = (this.head + 1) % KEPT;
    this.times[this.head] = t;
    this.values[this.head] = v;
    if (v > 0) this.litAt = t;
  }

  /** The value at time `t`, on straight lines between the samples; 0 before the first one. */
  at(t: number): number {
    let i = this.head;
    if (t >= this.times[i]!) return this.values[i]!;
    for (let n = 1; n < KEPT; n++) {
      const j = (i + KEPT - 1) % KEPT;
      const [t0, t1] = [this.times[j]!, this.times[i]!];
      if (t >= t0) {
        // (t0 is -Infinity in a slot never written: the signal starts at t1.)
        return t0 === Number.NEGATIVE_INFINITY
          ? 0
          : this.values[j]! + ((t - t0) / (t1 - t0 || 1)) * (this.values[i]! - this.values[j]!);
      }
      i = j;
    }
    return 0;
  }

  /** Is there still light anywhere in a cable that takes LONGEST_MS? */
  lit(now: number): boolean {
    return now - this.litAt < LONGEST_MS + 100;
  }
}

// ---- What the light follows -------------------------------------------------------------

/** A value that rises quickly and falls gently (ms), so that a sweep reads as a sweep. */
export function ease(prev: number, target: number, dt: number, up = 10, down = 120): number {
  return target + (prev - target) * Math.exp(-Math.max(0, dt) / (target > prev ? up : down));
}

/**
 * The light an audio cable carries, from the loudness of its box (`light`, on a decibel scale)
 * and the time since its last hit (ms). Most sounds move within the top third of the decibel
 * scale, where a width in proportion would look constant: the cube spreads that part out,
 * and each hit adds a short crest that walks along the cable.
 */
export function soundLight(light: number, sinceHit: number): number {
  const crest = sinceHit >= 0 ? 0.5 * Math.exp(-sinceHit / 70) : 0;
  return light > 0 ? Math.min(1, 0.75 * light ** 3 + crest) : 0;
}

/** Gates that open more often than this blend into a steady glow (times a second). */
export const BLEND_HZ = 12;

/**
 * The rises of a gate that may still be on a cable. `blended` is true while they come faster
 * than the eye (or the 30 looks a second we get) can tell apart.
 */
export class Rises {
  readonly times: number[] = [];
  private high = false;
  private note: number | undefined;

  /** One look at the gate. A new `note` while it is high is a new key press: also a rise. */
  see(now: number, value: number, note?: number): void {
    const high = value >= 0.5;
    if (high && (!this.high || note !== this.note)) this.times.push(now);
    this.high = high;
    this.note = note;
    while (this.times.length > 0 && now - this.times[0]! > LONGEST_MS + 300) this.times.shift();
  }

  get blended(): boolean {
    const n = this.times.length;
    if (n < 5) return false;
    return (4 * 1000) / (this.times[n - 1]! - this.times[n - 5]!) > BLEND_HZ;
  }
}
