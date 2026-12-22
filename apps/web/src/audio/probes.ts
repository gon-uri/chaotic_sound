/**
 * Live probes: what each box is doing right now, for the displays on the boxes.
 *
 * The audio bridge publishes a frame about 30 times a second while the engine plays, and for
 * the 600 ms that the sound rings out after Stop. A
 * display reads the latest values inside `requestAnimationFrame` and draws on a <canvas>.
 * Nothing here goes through React or Zustand state, so a frame never re-renders the editor.
 *
 * This file is the contract between the audio side (which fills it) and the UI side (which
 * draws it). Keep it free of React, DOM and engine imports.
 */

export interface BlockProbe {
  /**
   * The latest scalar values, by name. Conventions (a missing name means "not available"):
   * - modulator, control_sum: `out`, the control value now, in [0, 1].
   * - dynamical: `param`, `amp`, `tonality`: the smoothed values in use, in [0, 1]. They
   *   follow the cable when one is connected, so a knob can show where it really is.
   *   `hz`: the frequency being played. `level`: the peak of |out| since the last frame.
   *   `coupling`, `sync_error`, `drive` (ADR 0026); `ratio`, `coherence`, `phase` (the
   *   phase probe against the voice whose `sync` drives this one, ADR 0039; NaN without);
   *   `loop_hz` (the loop rate really played over the last 0.5 s, ADR 0041; NaN while
   *   silent).
   * - sum: `level`. output: `level_l`, `level_r` (peaks after the volume and soft clip).
   * - filter: `cutoff`, `resonance` (smoothed, in [0, 1]), `level`.
   * - delay: `time`, `mix` (in [0, 1]), `seconds` (the delay length the tape slew has
   *   reached, in seconds), `level`.
   * - reverb: `mix`, `level`.
   * - keyboard: `pitch` (the pitch control, in [0, 1]), `gate` (0 or 1), `note` (the MIDI
   *   number being played or last played; before any key, the `note` setting).
   * - envelope: `out` (the level), `gate` (1 if the gate input is high), `stage` (0 idle,
   *   1 attack, 2 decay or sustain, 3 release).
   * - chaos: `x`, `y`, `z` (the outputs, in [0, 1]), `gate` (0 or 1), `param` (the smoothed
   *   value in use), `threshold`; and a trail (below).
   * - sample_hold: `in`, `out`, `gate` (the gate input's value).
   * - quantizer: `in`, `out` (in [0, 1]), `note` (the MIDI number chosen).
   */
  readonly values: Readonly<Record<string, number>>;
  /**
   * Dynamical and Chaos boxes only: the most recent states of the ODE, oldest first,
   * interleaved (`dim` numbers per point: x, y, z, … in the system's own units). About 32
   * points per oscillation and about 8 oscillations, whatever the note (a Chaos box: per
   * `period_s`). `null` for other boxes.
   */
  readonly trail: Float32Array | null;
  /** Numbers per trail point (the system's dimension), or 0 without a trail. */
  readonly dim: number;
}

let probes: ReadonlyMap<string, BlockProbe> = new Map();
let frame = 0;
const listeners = new Set<() => void>();

/** The latest probe of a box, or `undefined` (nothing sounds, or the box is new). */
export function getProbe(blockId: string): BlockProbe | undefined {
  return probes.get(blockId);
}

/** The scalar values that are loudness: they fall with the sound after Stop. */
const LEVELS = ["level", "level_l", "level_r"];

/**
 * Audio side only: the same probes with their levels multiplied by `gain`, the fade of the
 * output (1 while playing, falling to 0 in the 600 ms after Stop, ADR 0046). A display that
 * follows a level so fades with the sound and needs to know nothing about Stop.
 */
export function fadeLevels(
  next: ReadonlyMap<string, BlockProbe>,
  gain: number,
): ReadonlyMap<string, BlockProbe> {
  if (gain === 1) return next;
  const out = new Map<string, BlockProbe>();
  for (const [id, probe] of next) {
    const values = { ...probe.values };
    for (const name of LEVELS) {
      const v = values[name];
      if (v !== undefined) values[name] = v * gain;
    }
    out.set(id, { ...probe, values });
  }
  return out;
}

/** Counts published frames: compare it with the last value seen to skip redundant drawing. */
export function probeFrame(): number {
  return frame;
}

/** Call `fn` after each published frame. Returns an unsubscribe function. */
export function onProbeFrame(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Audio side only: replace all probes with a new frame. */
export function publishProbes(next: ReadonlyMap<string, BlockProbe>): void {
  probes = next;
  frame++;
  for (const fn of listeners) fn();
}

/** Audio side only: forget all probes (the sound has ended). */
export function clearProbes(): void {
  publishProbes(new Map());
}
