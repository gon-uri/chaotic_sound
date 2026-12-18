/**
 * The playing boxes' arithmetic (spec §3, §4.10–4.14, ADR 0021): Keyboard, Envelope, Chaos,
 * Sample & hold and Quantizer. Mirrors the end of `lab/src/chaotic_sound/dsp.py` operation
 * by operation.
 *
 * Two kinds of code live here:
 * - **mappings** from a knob to a time, a note or an output (`envelopeSeconds`,
 *   `glideSeconds`, `quantizeMidi`, `chaosOutput`, …). The editor imports them for its
 *   readouts, and the blocks use the same expressions, so a readout is what the engine does;
 * - **kernels** (`envelopeKernel`, `sampleHoldKernel`, `quantizeKernel`, `schmittGate`):
 *   C-style loops over the first `n` samples, with their state in caller-owned typed arrays.
 *   They allocate nothing and call no function that returns a number inside the loop.
 */

import { FLUSH_TO_ZERO } from "./filters.ts";

/** A gate is high at or above this value (spec §3). */
export const GATE_HIGH = 0.5;

// -- Keyboard (spec §4.10) -------------------------------------------------------------------

/** Held keys a Keyboard box remembers; pressing a 17th forgets the oldest. */
export const KEYBOARD_MAX_KEYS = 16;
const GLIDE_T_MIN = 0.002;
const GLIDE_T_SPAN = 500;

/** Keyboard glide time constant in seconds for the knob `u`: 0.002·500^u, and 0 (no glide) at 0. */
export function glideSeconds(u: number): number {
  return u <= 0 ? 0 : GLIDE_T_MIN * GLIDE_T_SPAN ** u;
}

/** The glide knob that gives a time constant of `seconds` (the inverse of `glideSeconds`). */
export function glideControl(seconds: number): number {
  return Math.log(seconds / GLIDE_T_MIN) / Math.log(GLIDE_T_SPAN);
}

/** The pitch control of MIDI note `midi` in the range [midiMin, midiMax]: clipped to [0, 1]. */
export function keyboardPitch(midi: number, midiMin: number, midiMax: number): number {
  const q = (midi - midiMin) / (midiMax - midiMin);
  return q < 0 ? 0 : q > 1 ? 1 : q;
}

/** True if `note` is a valid key number: an integer in [0, 127] (other events are ignored). */
export function isKeyNumber(note: unknown): note is number {
  return typeof note === "number" && Number.isInteger(note) && note >= 0 && note <= 127;
}

// -- Envelope (spec §4.11) -------------------------------------------------------------------

const ENVELOPE_T_MIN = 0.001;
const ENVELOPE_T_SPAN = 10_000;
/** The attack is a one-pole toward 1.2 that stops at 1 (the classic analog shape). */
export const ENVELOPE_ATTACK_TARGET = 1.2;
/** ln 6: a one-pole toward 1.2 from 0 reaches 1 when (1 − a)^N = 1/6. */
const LN6 = Math.log(6);
/** ln 1000: a one-pole loses 60 dB of its distance to the target when (1 − d)^N = 1/1000. */
const LN1000 = Math.log(1000);
/** Envelope stages, as the probe reports them. Sustain is where the decay settles. */
export const ENVELOPE_IDLE = 0;
export const ENVELOPE_ATTACK = 1;
export const ENVELOPE_DECAY = 2;
export const ENVELOPE_RELEASE = 3;

/** Envelope time in seconds for a knob `u`: T = 0.001·10000^u (1 ms … 10 s). */
export function envelopeSeconds(u: number): number {
  return ENVELOPE_T_MIN * ENVELOPE_T_SPAN ** u;
}

/** The knob that gives a time of `seconds` (the inverse of `envelopeSeconds`, not clamped). */
export function envelopeControl(seconds: number): number {
  return Math.log(seconds / ENVELOPE_T_MIN) / Math.log(ENVELOPE_T_SPAN);
}

/** Attack coefficient a = 1 − exp(−ln 6/(T_a·fs)) for the attack knob `u`. */
export function envelopeAttackCoefficient(u: number, fs: number): number {
  return 1 - Math.exp(-LN6 / (envelopeSeconds(u) * fs));
}

/** Decay or release coefficient 1 − exp(−ln 1000/(T·fs)) for the knob `u`. */
export function envelopeFallCoefficient(u: number, fs: number): number {
  return 1 - Math.exp(-LN1000 / (envelopeSeconds(u) * fs));
}

/**
 * Envelope over the first `n` samples (spec §4.11). `state` = [y, stage, gate high on the
 * previous sample (0/1)]; `gate` is null without a cable (the gate is then 0). `coef` =
 * [a, d, r, sustain].
 */
export function envelopeKernel(
  gate: Float64Array | null,
  coef: Float64Array,
  state: Float64Array,
  out: Float64Array,
  n: number,
): void {
  const a = coef[0]!;
  const d = coef[1]!;
  const r = coef[2]!;
  const sustain = coef[3]!;
  let y = state[0]!;
  let stage = state[1]!;
  let prev = state[2] !== 0;
  for (let i = 0; i < n; i++) {
    const high = gate !== null && gate[i]! >= GATE_HIGH;
    if (high && !prev) stage = ENVELOPE_ATTACK;
    else if (!high && (stage === ENVELOPE_ATTACK || stage === ENVELOPE_DECAY)) {
      stage = ENVELOPE_RELEASE;
    }
    prev = high;
    if (stage === ENVELOPE_ATTACK) {
      y = y + a * (ENVELOPE_ATTACK_TARGET - y);
      if (y >= 1) {
        y = 1;
        stage = ENVELOPE_DECAY;
      }
    } else if (stage === ENVELOPE_DECAY) {
      y = y + d * (sustain - y);
    } else if (stage === ENVELOPE_RELEASE) {
      y = y + r * (0 - y);
    }
    if (Math.abs(y) < FLUSH_TO_ZERO) {
      y = 0;
      if (stage === ENVELOPE_RELEASE) stage = ENVELOPE_IDLE;
    }
    out[i] = y;
  }
  state[0] = y;
  state[1] = stage;
  state[2] = prev ? 1 : 0;
}

// -- Chaos (spec §4.12) ----------------------------------------------------------------------

export const CHAOS_PERIOD_MIN = 0.01;
export const CHAOS_PERIOD_MAX = 600;
const CHAOS_SLEW_MIN = 0.005;
const CHAOS_SLEW_PERIODS = 2;
const CHAOS_SLEW_MAX = 0.25;
/** The Chaos gate falls only below threshold − 0.01: one clean edge per crossing. */
export const CHAOS_HYSTERESIS = 0.01;
/** 2π in float64 (2·π), as in the phase wrap of spec §4.2 step 6. */
const TWO_PI = 2 * Math.PI;

/** α of the Chaos parameter smoother: τ = min(max(0.005, 2·T), 0.25) seconds. */
export function chaosSlewCoefficient(periodS: number, fs: number): number {
  const tau = Math.min(Math.max(CHAOS_SLEW_MIN, CHAOS_SLEW_PERIODS * periodS), CHAOS_SLEW_MAX);
  return 1 - Math.exp(-1 / (tau * fs));
}

/** A state variable as a control: clip(0.5 + 0.5·((v − μ)/π), 0, 1), so 0.5 is its mean. */
export function chaosOutput(v: number, mean: number, peak: number): number {
  const o = 0.5 + 0.5 * ((v - mean) / peak);
  return o < 0 ? 0 : o > 1 ? 1 : o;
}

/** A phase variable in [0, 2π) as a control: clip(v/(2π), 0, 1), a ramp. */
export function chaosPhaseOutput(v: number): number {
  const o = v / TWO_PI;
  return o < 0 ? 0 : o > 1 ? 1 : o;
}

/** Inverse of `chaosOutput` inside (0, 1): the state value that gives the control `o`. */
export function chaosValue(o: number, mean: number, peak: number): number {
  return mean + ((o - 0.5) / 0.5) * peak;
}

/**
 * The Chaos gate over the first `n` samples (spec §4.12 step 5): it goes high when
 * s ≥ θ and low when s < θ − 0.01. `state[0]` is 1 while the gate is high.
 */
export function schmittGate(
  s: Float64Array,
  theta: number,
  state: Float64Array,
  out: Float64Array,
  n: number,
): void {
  let high = state[0] !== 0;
  const fall = theta - CHAOS_HYSTERESIS;
  for (let i = 0; i < n; i++) {
    if (high) {
      if (s[i]! < fall) high = false;
    } else if (s[i]! >= theta) {
      high = true;
    }
    out[i] = high ? 1 : 0;
  }
  state[0] = high ? 1 : 0;
}

// -- Sample & hold (spec §4.13) --------------------------------------------------------------

/**
 * Sample & hold over the first `n` samples. `state` = [h, gate high on the previous sample
 * (0/1), started (0/1)]. `x` and `gate` are null without a cable (`in` then reads 0; without
 * a gate it follows its input).
 */
export function sampleHoldKernel(
  x: Float64Array | null,
  gate: Float64Array | null,
  state: Float64Array,
  out: Float64Array,
  n: number,
): void {
  let h = state[0]!;
  let prev = state[1] !== 0;
  let started = state[2] !== 0;
  for (let i = 0; i < n; i++) {
    const v = x === null ? 0 : x[i]!;
    if (gate !== null) {
      const high = gate[i]! >= GATE_HIGH;
      if ((high && !prev) || !started) h = v;
      prev = high;
    } else {
      h = v;
      prev = false;
    }
    started = true;
    out[i] = h;
  }
  state[0] = h;
  state[1] = prev ? 1 : 0;
  state[2] = started ? 1 : 0;
}

// -- Quantizer (spec §4.14) ------------------------------------------------------------------

/** Roots of the Quantizer by pitch class (C = 0). */
export const NOTE_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;
export type NoteName = (typeof NOTE_NAMES)[number];

/** Quantizer scales as semitones above the root, in menu order (spec §4.14). */
export const SCALES = {
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  pentatonic_major: [0, 2, 4, 7, 9],
  pentatonic_minor: [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  harmonic_minor: [0, 2, 3, 5, 7, 8, 11],
  whole_tone: [0, 2, 4, 6, 8, 10],
  fifths: [0, 7],
  octaves: [0],
} as const satisfies Readonly<Record<string, readonly number[]>>;
// `as const` keeps the exact names as a type; `satisfies` checks the shape without widening.
export type ScaleName = keyof typeof SCALES;
export const SCALE_NAMES = Object.keys(SCALES) as ScaleName[];

/**
 * Lookup tables of the allowed notes over k = midiMin … midiMax: `lower[k − midiMin]` is the
 * largest allowed note ≤ k and `upper[k − midiMin]` the smallest ≥ k, or −1 if none. A note
 * is allowed when it lies in the range and its pitch class above the root is in the scale;
 * a range with no note of the scale allows every semitone.
 */
export function quantizerTables(
  scale: ScaleName,
  root: NoteName,
  midiMin: number,
  midiMax: number,
): { lower: Float64Array; upper: Float64Array } {
  const r = NOTE_NAMES.indexOf(root);
  const steps: readonly number[] = SCALES[scale];
  const size = midiMax - midiMin + 1;
  const allowed = new Uint8Array(size);
  let any = false;
  for (let i = 0; i < size; i++) {
    const pc = (((midiMin + i - r) % 12) + 12) % 12; // a mathematical mod, like Python's %
    if (steps.includes(pc)) {
      allowed[i] = 1;
      any = true;
    }
  }
  if (!any) allowed.fill(1);
  const lower = new Float64Array(size);
  const upper = new Float64Array(size);
  let last = -1;
  for (let i = 0; i < size; i++) {
    if (allowed[i]) last = midiMin + i;
    lower[i] = last;
  }
  last = -1;
  for (let i = size - 1; i >= 0; i--) {
    if (allowed[i]) last = midiMin + i;
    upper[i] = last;
  }
  return { lower, upper };
}

/**
 * Quantizer over the first `n` samples: x = low + in·(high − low), m = mMin + x·(mMax − mMin),
 * then the nearest allowed note (a tie goes down). `out` gets the note as a pitch control,
 * `notes` its MIDI number. `x` is null without a cable (the input is 0).
 */
export function quantizeKernel(
  x: Float64Array | null,
  low: number,
  high: number,
  mMin: number,
  mMax: number,
  lower: Float64Array,
  upper: Float64Array,
  out: Float64Array,
  notes: Float64Array,
  n: number,
): void {
  const span = mMax - mMin;
  for (let i = 0; i < n; i++) {
    const xi = low + (x === null ? 0 : x[i]!) * (high - low);
    const m = mMin + xi * span;
    const f = Math.floor(m);
    const c = Math.ceil(m);
    const lo = f >= mMin ? lower[f - mMin]! : -1;
    const hi = c <= mMax ? upper[c - mMin]! : -1;
    const note = hi < 0 || (lo >= 0 && m - lo <= hi - m) ? lo : hi; // a tie goes down
    notes[i] = note;
    out[i] = (note - mMin) / span;
  }
}

/**
 * The note the Quantizer chooses for a (fractional) MIDI number `m`, by name of scale and
 * root, over [midiMin, midiMax]. For readouts and tests (it builds the tables each call);
 * the block precomputes them and runs the same arithmetic in `quantizeKernel`.
 */
export function quantizeMidi(
  m: number,
  scale: ScaleName,
  root: NoteName,
  midiMin: number,
  midiMax: number,
): number {
  const { lower, upper } = quantizerTables(scale, root, midiMin, midiMax);
  const out = new Float64Array(1);
  const notes = new Float64Array(1);
  const x = Float64Array.of((m - midiMin) / (midiMax - midiMin));
  // low = 0, high = 1: the kernel's x is the input itself.
  quantizeKernel(x, 0, 1, midiMin, midiMax, lower, upper, out, notes, 1);
  return notes[0]!;
}
