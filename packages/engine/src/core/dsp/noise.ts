/**
 * Kernels of the Noise and Ring modulator boxes (spec §4.15, §4.16, ADR 0026), mirroring
 * the end of `lab/src/chaotic_sound/dsp.py`.
 *
 * Noise: two mulberry32 uniforms per sample (U for `rand` and the white noise, V for the
 * pink filter's own input), six first-order sections that turn white into pink (a pole every
 * two octaves from 20 Hz, a zero an octave above each), and the equal-power mix of §4.6.
 */

import { FLUSH_TO_ZERO } from "./filters.ts";

export const NOISE_SECTIONS = 6;
export const NOISE_POLE_HZ = 20;
export const NOISE_SPACING = 4;
/** RMS of the Noise box at amp 1: the nominal level of a voice (spec §3). */
export const NOISE_RMS = 0.25;
export const SQRT3 = Math.sqrt(3);
/** Product gain 1/0.25: two voices at RMS 0.25 give a product of RMS 0.25 (spec §4.16). */
export const RINGMOD_GAIN = 4;
const HALF_PI = 0.5 * Math.PI;

/** Pink filter coefficients [a_0 … a_5, b_0 … b_5, G] at rate `fs` (spec §4.15 step 3). */
export function pinkCoefficients(fs: number): Float64Array {
  const coef = new Float64Array(2 * NOISE_SECTIONS + 1);
  const twoPi = 2 * Math.PI;
  for (let k = 0; k < NOISE_SECTIONS; k++) {
    const fp = NOISE_POLE_HZ * NOISE_SPACING ** k;
    coef[k] = Math.exp((-twoPi * fp) / fs);
    coef[NOISE_SECTIONS + k] = Math.exp((-twoPi * (2 * fp)) / fs);
  }
  // G = 1/√E, E the energy of the cascade's impulse response over floor(fs) samples.
  const state = new Float64Array(2 * NOISE_SECTIONS);
  let energy = 0;
  const n = Math.floor(fs);
  for (let i = 0; i < n; i++) {
    const h = pinkStep(i === 0 ? 1 : 0, coef, state);
    energy += h * h;
  }
  coef[2 * NOISE_SECTIONS] = 1 / Math.sqrt(energy);
  return coef;
}

/** One sample through the six sections; `state` = [x_prev 0…5, y_prev 0…5]. */
export function pinkStep(input: number, coef: Float64Array, state: Float64Array): number {
  let x = input;
  for (let k = 0; k < NOISE_SECTIONS; k++) {
    let y = x - coef[NOISE_SECTIONS + k]! * state[k]! + coef[k]! * state[NOISE_SECTIONS + k]!;
    if (Math.abs(y) < FLUSH_TO_ZERO) y = 0;
    state[k] = x;
    state[NOISE_SECTIONS + k] = y;
    x = y;
  }
  return x;
}

/** State of the Noise kernel (allocated once per box). */
export class NoiseState {
  /** The mulberry32 state (spec §4.2 step 9). */
  readonly rng = new Uint32Array(1);
  /** Pink filter memories: x_prev of the six sections, then their y_prev. */
  readonly filter = new Float64Array(2 * NOISE_SECTIONS);
  /** [c_last, g_w, g_p]: the mix gains, recomputed when the smoothed color changes. */
  readonly mix = new Float64Array(3);
  coef: Float64Array = new Float64Array(2 * NOISE_SECTIONS + 1);

  reset(seed: number, fs: number): void {
    this.rng[0] = seed >>> 0;
    this.filter.fill(0);
    this.mix[0] = Number.NaN;
    this.coef = pinkCoefficients(fs);
  }
}

/**
 * Noise before the amp (spec §4.15 steps 1–4): writes n = g_w·w + g_p·p into `mixed` and U
 * into `rand`. The pink filter runs inline (no function returning a number in the loop).
 */
export function noiseKernel(
  color: Float64Array,
  st: NoiseState,
  mixed: Float64Array,
  rand: Float64Array,
  n: number,
): void {
  const coef = st.coef;
  const f = st.filter;
  const m = st.mix;
  const g = coef[2 * NOISE_SECTIONS]!;
  let a = st.rng[0]!;
  for (let i = 0; i < n; i++) {
    // mulberry32, twice (as Mulberry32.uniform in rng.ts): U, then V.
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    const u = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    a = (a + 0x6d2b79f5) >>> 0;
    t = Math.imul(a ^ (a >>> 15), a | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    const v = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    const w = (2 * u - 1) * SQRT3;
    let x = (2 * v - 1) * SQRT3;
    for (let k = 0; k < NOISE_SECTIONS; k++) {
      let y = x - coef[NOISE_SECTIONS + k]! * f[k]! + coef[k]! * f[NOISE_SECTIONS + k]!;
      if (Math.abs(y) < FLUSH_TO_ZERO) y = 0;
      f[k] = x;
      f[NOISE_SECTIONS + k] = y;
      x = y;
    }
    const p = g * x;
    const c = color[i]!;
    if (c !== m[0]) {
      m[1] = Math.sin(HALF_PI * (1 - c));
      m[2] = Math.sin(HALF_PI * c);
      m[0] = c;
    }
    mixed[i] = m[1]! * w + m[2]! * p;
    rand[i] = u;
  }
  st.rng[0] = a;
}

/**
 * Ring modulation (spec §4.16): out = g_a·a + g_p·(4·a·b) per channel, non-finite inputs read
 * as 0. `gains` = [m_last, g_a, g_p] (m_last NaN at reset).
 */
export function ringModulate(
  aL: Float64Array,
  aR: Float64Array,
  bL: Float64Array,
  bR: Float64Array,
  mix: Float64Array,
  gains: Float64Array,
  outL: Float64Array,
  outR: Float64Array,
  n: number,
): void {
  for (let i = 0; i < n; i++) {
    const m = mix[i]!;
    if (m !== gains[0]) {
      gains[1] = Math.sin(HALF_PI * (1 - m));
      gains[2] = Math.sin(HALF_PI * m);
      gains[0] = m;
    }
    const ga = gains[1]!;
    const gp = gains[2]!;
    let a = aL[i]!;
    if (!Number.isFinite(a)) a = 0;
    let b = bL[i]!;
    if (!Number.isFinite(b)) b = 0;
    outL[i] = ga * a + gp * (RINGMOD_GAIN * a * b);
    a = aR[i]!;
    if (!Number.isFinite(a)) a = 0;
    b = bR[i]!;
    if (!Number.isFinite(b)) b = 0;
    outR[i] = ga * a + gp * (RINGMOD_GAIN * a * b);
  }
}
