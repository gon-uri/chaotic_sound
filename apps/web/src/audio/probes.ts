/**
 * Live probes: what each box is doing right now, for the displays on the boxes.
 *
 * The audio bridge publishes a frame about 30 times a second while the engine plays. A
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
   * - sum: `level`. output: `level_l`, `level_r` (peaks after the volume and soft clip).
   * - filter: `cutoff`, `resonance` (smoothed, in [0, 1]), `level`.
   * - delay: `time`, `mix` (in [0, 1]), `seconds` (the delay length the tape slew has
   *   reached, in seconds), `level`.
   * - reverb: `mix`, `level`.
   */
  readonly values: Readonly<Record<string, number>>;
  /**
   * Dynamical boxes only: the most recent states of the ODE, oldest first, interleaved
   * (`dim` numbers per point: x, y, z, … in the system's own units). About 32 points per
   * oscillation and about 8 oscillations, whatever the note. `null` for other boxes.
   */
  readonly trail: Float32Array | null;
  /** Numbers per trail point (the system's dimension), or 0 without a trail. */
  readonly dim: number;
}

let probes: ReadonlyMap<string, BlockProbe> = new Map();
let frame = 0;
const listeners = new Set<() => void>();

/** The latest probe of a box, or `undefined` (not playing, or the box is new). */
export function getProbe(blockId: string): BlockProbe | undefined {
  return probes.get(blockId);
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

/** Audio side only: forget all probes (playback stopped). */
export function clearProbes(): void {
  publishProbes(new Map());
}
