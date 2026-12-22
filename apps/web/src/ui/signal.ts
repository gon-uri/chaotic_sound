/**
 * How strongly a box sounds right now, for everything that moves with the sound: the
 * screens, the cables and the Stage read it here, so a hit lights them all together
 * (batch 5, ADR 0045).
 *
 * The probes bring a peak `level` about 30 times a second. `boxSignal` turns it into:
 * - `light` in [0, 1]: the level on a decibel scale (0 = 36 dB below full or quieter), which
 *   rises at once and falls with a time constant of 250 ms, like phosphor;
 * - `hits` and `hitAt`: how many onsets so far, and when the last one came. An onset is a
 *   jump of at least 6 dB above that fading light. Counted at most three times a second per
 *   box, because faster flashes can harm people with photosensitive epilepsy.
 *
 * Pure bookkeeping on the probe store: no React, no DOM.
 */

import { getProbe, probeFrame } from "../audio/probes.ts";

/** Quieter than this many dB below full scale counts as silent. */
export const RANGE_DB = 36;
const RELEASE_MS = 250;
/** A rise of this many dB above the fading light is a hit. */
const HIT_DB = 6;
/** The shortest time between two hits of one box (at most three flashes a second). */
export const MIN_HIT_GAP_MS = 334;

export interface Signal {
  /** Loudness for the eye, in [0, 1]; 0 when silent or stopped. */
  readonly light: number;
  /** Onsets counted since the box started to sound. */
  readonly hits: number;
  /** `performance.now()` of the last hit, or -Infinity. */
  readonly hitAt: number;
}

export const SILENT: Signal = { light: 0, hits: 0, hitAt: Number.NEGATIVE_INFINITY };

/** A peak level (linear) as a height in [0, 1] on the 36 dB scale. */
export function levelToLight(level: number): number {
  if (!(level > 0)) return 0; // also NaN
  return Math.min(1, Math.max(0, 1 + (20 * Math.log10(level)) / RANGE_DB));
}

/** One step of the meter: `prev` at time `then`, a new `level` at time `now` (ms). */
export function stepSignal(prev: Signal, then: number, level: number, now: number): Signal {
  const target = levelToLight(level);
  const dt = Math.max(0, now - then);
  const faded = target + (prev.light - target) * Math.exp(-dt / RELEASE_MS);
  const light = Math.max(target, faded);
  const hit = target - prev.light >= HIT_DB / RANGE_DB && now - prev.hitAt >= MIN_HIT_GAP_MS;
  return hit
    ? { light, hits: prev.hits + 1, hitAt: now }
    : { light, hits: prev.hits, hitAt: prev.hitAt };
}

interface Meter {
  signal: Signal;
  at: number;
  frame: number;
}
const meters = new Map<string, Meter>();

/** The level a box's probe reports: `level`, or the louder side of the Output. */
function probeLevel(values: Readonly<Record<string, number>>): number {
  return values.level ?? Math.max(values.level_l ?? 0, values.level_r ?? 0);
}

/**
 * The signal of box `id` at time `now` (a `requestAnimationFrame` time). Cheap: it steps once
 * per probe frame, however many displays ask. A box without a probe (stopped) is SILENT.
 */
export function boxSignal(id: string, now: number): Signal {
  const probe = getProbe(id);
  if (probe === undefined) {
    meters.delete(id);
    return SILENT;
  }
  const frame = probeFrame();
  let m = meters.get(id);
  if (m === undefined) {
    m = { signal: SILENT, at: now, frame: -1 };
    meters.set(id, m);
  }
  if (m.frame !== frame) {
    m.signal = stepSignal(m.signal, m.at, probeLevel(probe.values), now);
    m.at = now;
    m.frame = frame;
  }
  return m.signal;
}
