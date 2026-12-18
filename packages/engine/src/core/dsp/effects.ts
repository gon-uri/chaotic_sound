/**
 * Kernels of the effect boxes Filter, Delay and Reverb (spec §4.6–4.9, ADR 0018). They
 * mirror `svf_filter`, `delay_echo` and `reverb_fdn` in `lab/src/chaotic_sound/dsp.py`
 * operation by operation, so both engines agree to the last bits of libm.
 *
 * C-style: each kernel keeps its state in a state object of typed arrays (allocated in the
 * constructor or when the sample rate is set), loops over the first `n` samples and
 * allocates nothing. Values are kept in locals inside the loops; helper calls that return a
 * number are written out inline, because V8 may box such a number (packages/engine/CLAUDE.md).
 */

import { FLUSH_TO_ZERO, SOFT_CLIP_KNEE } from "./filters.ts";

/** √2 (the nearest float64), used by the filter's level compensation. */
const SQRT2 = Math.sqrt(2);
/** π/2 of the equal-power dry/wet law. */
const HALF_PI = 0.5 * Math.PI;

// -- Filter (spec §4.7) ---------------------------------------------------------------------

export const FILTER_MODES = ["lowpass", "bandpass", "highpass"] as const;
export type FilterMode = (typeof FILTER_MODES)[number];
const FILTER_F_MIN = 20;
const FILTER_F_SPAN = 1000;
const FILTER_NYQUIST_FRACTION = 0.45;
const FILTER_Q_MIN = 0.5;
const FILTER_Q_SPAN = 24;

/** Cut-off frequency in hertz for the cutoff control `u` at sample rate `fs` (spec §4.7). */
export function filterCutoffHz(u: number, fs: number): number {
  return Math.min(FILTER_F_MIN * FILTER_F_SPAN ** u, FILTER_NYQUIST_FRACTION * fs);
}

/** The cutoff control that gives `hz` (the inverse of `filterCutoffHz`, not clamped). */
export function filterCutoffControl(hz: number): number {
  return Math.log(hz / FILTER_F_MIN) / Math.log(FILTER_F_SPAN);
}

/** Quality factor Q for the resonance control `r` (spec §4.7). */
export function filterQ(r: number): number {
  return FILTER_Q_MIN * FILTER_Q_SPAN ** r;
}

/** The resonance control that gives quality factor `q` (the inverse of `filterQ`). */
export function filterResonanceControl(q: number): number {
  return Math.log(q / FILTER_Q_MIN) / Math.log(FILTER_Q_SPAN);
}

/**
 * Gain of the Filter box for a sine at `f` hertz, with controls `u` (cutoff) and `r`
 * (resonance): the exact response of the digital filter, level compensation included. For
 * displays and tests; the kernel does not call it.
 *
 * The trapezoidal filter is the analog one with its frequency axis warped by tan(), so
 * with w = tan(πf/fs)/tan(πfc/fs): low-pass 1/|D|, band-pass w/|D|, high-pass w²/|D|,
 * where D = 1 − w² + i·w/Q.
 */
export function filterGain(mode: FilterMode, f: number, u: number, r: number, fs: number): number {
  const q = filterQ(r);
  const w = Math.tan((Math.PI * f) / fs) / Math.tan((Math.PI * filterCutoffHz(u, fs)) / fs);
  const den = Math.hypot(1 - w * w, w / q);
  const num = mode === "lowpass" ? 1 : mode === "bandpass" ? w : w * w;
  return num / den / Math.sqrt(Math.max(1, SQRT2 * q));
}

/** Coefficients and memories of a stereo state-variable filter. */
export class FilterState {
  /** [u_last, r_last, a1, a2, a3, κ, c]; NaN forces the first computation. */
  readonly coef = Float64Array.of(Number.NaN, Number.NaN, 0, 0, 0, 0, 0);
  /** [s1 L, s2 L, s1 R, s2 R]. */
  readonly state = new Float64Array(4);

  reset(): void {
    this.coef.set([Number.NaN, Number.NaN, 0, 0, 0, 0, 0]);
    this.state.fill(0);
  }
}

/**
 * Filter `n` samples of `xl`, `xr` (spec §4.7). `u`, `r`: smoothed cutoff and resonance;
 * `wLp`, `wBp`, `wHp`: the mode weights per sample. Writes `outL`, `outR`.
 */
export function svfFilter(
  xl: Float64Array,
  xr: Float64Array,
  u: Float64Array,
  r: Float64Array,
  wLp: Float64Array,
  wBp: Float64Array,
  wHp: Float64Array,
  fs: number,
  st: FilterState,
  outL: Float64Array,
  outR: Float64Array,
  n: number,
): void {
  const coef = st.coef;
  const state = st.state;
  for (let i = 0; i < n; i++) {
    const uu = u[i]!;
    const rr = r[i]!;
    if (uu !== coef[0] || rr !== coef[1]) {
      let fc = FILTER_F_MIN * FILTER_F_SPAN ** uu;
      const top = FILTER_NYQUIST_FRACTION * fs;
      if (fc > top) fc = top;
      const g = Math.tan((Math.PI * fc) / fs);
      const q = FILTER_Q_MIN * FILTER_Q_SPAN ** rr;
      const kappa = 1 / q;
      const a1 = 1 / (1 + g * (g + kappa));
      const a2 = g * a1;
      coef[2] = a1;
      coef[3] = a2;
      coef[4] = g * a2;
      coef[5] = kappa;
      coef[6] = 1 / Math.sqrt(Math.max(1, SQRT2 * q));
      coef[0] = uu;
      coef[1] = rr;
    }
    const a1 = coef[2]!;
    const a2 = coef[3]!;
    const a3 = coef[4]!;
    const kappa = coef[5]!;
    const c = coef[6]!;
    const wl = wLp[i]!;
    const wb = wBp[i]!;
    const wh = wHp[i]!;
    for (let ch = 0; ch < 2; ch++) {
      let v0 = ch === 0 ? xl[i]! : xr[i]!;
      if (!Number.isFinite(v0)) v0 = 0; // a non-finite input sample reads as 0 (§4.6)
      let s1 = state[2 * ch]!;
      let s2 = state[2 * ch + 1]!;
      const v3 = v0 - s2;
      const v1 = a1 * s1 + a2 * v3;
      const v2 = s2 + a2 * s1 + a3 * v3;
      s1 = 2 * v1 - s1;
      s2 = 2 * v2 - s2;
      if (Math.abs(s1) < FLUSH_TO_ZERO) s1 = 0;
      if (Math.abs(s2) < FLUSH_TO_ZERO) s2 = 0;
      state[2 * ch] = s1;
      state[2 * ch + 1] = s2;
      const hp = v0 - kappa * v1 - v2;
      const y = c * (wl * v2 + wb * v1 + wh * hp);
      if (ch === 0) outL[i] = y;
      else outR[i] = y;
    }
  }
}

// -- Delay (spec §4.8) ----------------------------------------------------------------------

const DELAY_T_MIN = 0.01;
const DELAY_T_SPAN = 300;
const DELAY_MAX_S = 3;
const DELAY_MIN_SAMPLES = 3;
/** Time constant of the tape-like slew of the delay length. */
const DELAY_SLEW_S = 0.1;
/** Largest change of the delay length per sample (the read head plays at ×0.5 … ×1.5). */
const DELAY_MAX_RATE = 0.5;
const DELAY_FEEDBACK_MAX = 0.9;
/** Cut-off of the one-pole low-pass in the feedback path. */
const DELAY_DAMP_HZ = 4000;

/** Delay time in seconds for the time control `u` (spec §4.8). */
export function delaySeconds(u: number): number {
  return DELAY_T_MIN * DELAY_T_SPAN ** u;
}

/** The time control that gives `seconds` (the inverse of `delaySeconds`, not clamped). */
export function delayControl(seconds: number): number {
  return Math.log(seconds / DELAY_T_MIN) / Math.log(DELAY_T_SPAN);
}

/** Gain from one echo to the next for the feedback knob (before the 4 kHz low-pass). */
export function delayEchoGain(feedback: number): number {
  return DELAY_FEEDBACK_MAX * feedback;
}

/** Samples per delay line: enough for 3 s plus the cubic read. */
export function delayBufferLength(fs: number): number {
  return Math.floor(DELAY_MAX_S * fs) + 8;
}

/** Lines and state of a stereo delay. Allocate with the sample rate (they hold 3 s). */
export class DelayState {
  /** [u_last, D_target, D, β, a_damp, m_last, g_dry, g_wet, w]; NaN forces initialization. */
  readonly scal = new Float64Array(9);
  /** Feedback low-pass states [f L, f R]. */
  readonly damp = new Float64Array(2);
  readonly left: Float64Array;
  readonly right: Float64Array;

  constructor(fs: number) {
    const length = delayBufferLength(fs);
    this.left = new Float64Array(length);
    this.right = new Float64Array(length);
    this.reset(fs);
  }

  reset(fs: number): void {
    const beta = 1 - Math.exp(-1 / (DELAY_SLEW_S * fs));
    const aDamp = 1 - Math.exp((-2 * Math.PI * DELAY_DAMP_HZ) / fs);
    this.scal.set([Number.NaN, 0, Number.NaN, beta, aDamp, Number.NaN, 0, 0, 0]);
    this.clear();
  }

  /** Empty the lines and the low-pass states (keeps the read position and the knobs). */
  clear(): void {
    this.left.fill(0);
    this.right.fill(0);
    this.damp.fill(0);
  }
}

/**
 * Echo `n` samples (spec §4.8). `u`: the raw time control (the slew smooths it); `fb`,
 * `mix`: smoothed knobs; `pp`: the ping-pong blend per sample. Returns 1 if a non-finite
 * value was written into a line, else 0.
 */
export function delayEcho(
  xl: Float64Array,
  xr: Float64Array,
  u: Float64Array,
  fb: Float64Array,
  mix: Float64Array,
  pp: Float64Array,
  fs: number,
  st: DelayState,
  outL: Float64Array,
  outR: Float64Array,
  n: number,
): number {
  const scal = st.scal;
  const damp = st.damp;
  const lineL = st.left;
  const lineR = st.right;
  const nbuf = lineL.length;
  const beta = scal[3]!;
  const ad = scal[4]!;
  let w = scal[8]!;
  let bad = 0;
  const width = 1 - SOFT_CLIP_KNEE;
  for (let i = 0; i < n; i++) {
    const uu = u[i]!;
    if (uu !== scal[0]) {
      let dt = DELAY_T_MIN * DELAY_T_SPAN ** uu * fs;
      if (dt < DELAY_MIN_SAMPLES) dt = DELAY_MIN_SAMPLES;
      scal[1] = dt;
      scal[0] = uu;
    }
    let d = scal[2]!;
    if (Number.isNaN(d)) d = scal[1]!; // D[−1] is the first target: no initial glide
    let step = beta * (scal[1]! - d);
    if (step > DELAY_MAX_RATE) step = DELAY_MAX_RATE;
    else if (step < -DELAY_MAX_RATE) step = -DELAY_MAX_RATE;
    d = d + step;
    scal[2] = d;
    const m = mix[i]!;
    if (m !== scal[5]) {
      scal[6] = Math.sin(HALF_PI * (1 - m));
      scal[7] = Math.sin(HALF_PI * m);
      scal[5] = m;
    }
    // Read point D samples ago, between the samples written `base` and `base − 1` samples
    // ago, at t from the older one (computed from D alone, so exact).
    const kd = Math.floor(d);
    const phi = d - kd;
    let base: number;
    let t: number;
    if (phi === 0) {
      base = kd;
      t = 0;
    } else {
      base = kd + 1;
      t = 1 - phi;
    }
    // Ring-buffer indices; i0 > −nbuf, so one correction makes them non-negative.
    const i0 = w - base;
    let jm1 = (i0 - 1) % nbuf;
    if (jm1 < 0) jm1 += nbuf;
    let j0 = i0 % nbuf;
    if (j0 < 0) j0 += nbuf;
    let j1 = (i0 + 1) % nbuf;
    if (j1 < 0) j1 += nbuf;
    let j2 = (i0 + 2) % nbuf;
    if (j2 < 0) j2 += nbuf;
    let xli = xl[i]!;
    if (!Number.isFinite(xli)) xli = 0;
    let xri = xr[i]!;
    if (!Number.isFinite(xri)) xri = 0;
    let wetL = 0;
    let wetR = 0;
    for (let ch = 0; ch < 2; ch++) {
      const line = ch === 0 ? lineL : lineR;
      const ym1 = line[jm1]!;
      const y0 = line[j0]!;
      const y1 = line[j1]!;
      const y2 = line[j2]!;
      // 4-point cubic Hermite (Catmull–Rom) interpolation.
      const c1 = 0.5 * (y1 - ym1);
      const c2 = ym1 - 2.5 * y0 + 2 * y1 - 0.5 * y2;
      const c3 = 0.5 * (y2 - ym1) + 1.5 * (y0 - y1);
      const v = ((c3 * t + c2) * t + c1) * t + y0;
      let f = damp[ch]! + ad * (v - damp[ch]!);
      if (Math.abs(f) < FLUSH_TO_ZERO) f = 0;
      damp[ch] = f;
      if (ch === 0) wetL = v;
      else wetR = v;
    }
    const g = DELAY_FEEDBACK_MAX * fb[i]!;
    const p = pp[i]!;
    const q = 1 - p;
    const inL = q * xli + p * (0.5 * (xli + xri)) + g * (q * damp[0]! + p * damp[1]!);
    const inR = q * xri + g * (q * damp[1]! + p * damp[0]!);
    // softclip (spec §4.4), written out so no number is returned from a call.
    let vL = inL;
    let ax = Math.abs(inL);
    if (ax > SOFT_CLIP_KNEE) {
      const s = inL > 0 ? 1 : -1;
      vL = s * (SOFT_CLIP_KNEE + width * Math.tanh((ax - SOFT_CLIP_KNEE) / width));
    }
    let vR = inR;
    ax = Math.abs(inR);
    if (ax > SOFT_CLIP_KNEE) {
      const s = inR > 0 ? 1 : -1;
      vR = s * (SOFT_CLIP_KNEE + width * Math.tanh((ax - SOFT_CLIP_KNEE) / width));
    }
    if (Math.abs(vL) < FLUSH_TO_ZERO) vL = 0;
    if (Math.abs(vR) < FLUSH_TO_ZERO) vR = 0;
    bad += vL * 0 + vR * 0; // NaN if either is NaN or infinite
    lineL[w] = vL;
    lineR[w] = vR;
    outL[i] = scal[6]! * xli + scal[7]! * wetL;
    outR[i] = scal[6]! * xri + scal[7]! * wetR;
    w += 1;
    if (w === nbuf) w = 0;
  }
  scal[8] = w;
  return bad === 0 ? 0 : 1;
}

// -- Reverb (spec §4.9) ---------------------------------------------------------------------

export const REVERB_LINES = 8;
const REVERB_BASE_S = 0.04;
const REVERB_T_MIN = 0.3;
const REVERB_T_SPAN = 100;
const REVERB_DAMP_SPAN = 10;
const REVERB_DIFFUSER_S = [0.0048, 0.0036, 0.0127, 0.0093] as const;
const REVERB_DIFFUSER_G = Float64Array.of(0.75, 0.75, 0.625, 0.625);
/** Signs of the input into line i (even lines take the left channel, odd the right). */
const REVERB_INPUT_SIGNS = Float64Array.of(1, 1, 1, -1, 1, -1, -1, -1);
/** Output taps: rows 1 and 2 of the 8×8 Hadamard matrix. */
const REVERB_LEFT_SIGNS = Float64Array.of(1, -1, 1, -1, 1, -1, 1, -1);
const REVERB_RIGHT_SIGNS = Float64Array.of(1, 1, -1, -1, 1, 1, -1, -1);
/** A live size change cross-fades the read taps over 50 ms (spec §6). */
const REVERB_SIZE_FADE_S = 0.05;

/** Decay time T60 in seconds for the decay control `u` (spec §4.9). */
export function reverbSeconds(u: number): number {
  return REVERB_T_MIN * REVERB_T_SPAN ** u;
}

/** The decay control that gives a T60 of `seconds` (the inverse of `reverbSeconds`). */
export function reverbControl(seconds: number): number {
  return Math.log(seconds / REVERB_T_MIN) / Math.log(REVERB_T_SPAN);
}

/** ρ: the T60 of the highest frequencies divided by the T60, for the damping knob. */
export function reverbHighRatio(damping: number): number {
  return REVERB_DAMP_SPAN ** -damping;
}

/** Nominal length in seconds of FDN line `i` (0 to 7) for `size`, before rounding. */
export function reverbLineSeconds(size: number, i: number): number {
  return 2 ** (2 * size - 1) * (REVERB_BASE_S * 2 ** (i / 7));
}

/** floor(x + 0.5): the rounding the effect boxes use to turn seconds into samples. */
function roundHalfUp(x: number): number {
  return Math.floor(x + 0.5);
}

function gcd(a: number, b: number): number {
  while (b !== 0) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}

/**
 * FDN line lengths in samples, mutually prime (spec §4.9): n_i = max(1, floor(d_i·fs + 0.5))
 * with d_i = S·0.040·2^(i/7) s and S = 2^(2·size − 1); then, line by line, n_i grows by 1
 * until it is coprime with every earlier line. Writes `out` (length 8).
 */
export function reverbLengths(size: number, fs: number, out: Float64Array): Float64Array {
  const scale = 2 ** (2 * size - 1);
  for (let i = 0; i < REVERB_LINES; i++) {
    const d = scale * (REVERB_BASE_S * 2 ** (i / 7));
    let n = Math.max(1, roundHalfUp(d * fs));
    for (let j = 0; j < i; j++) {
      if (gcd(n, out[j]!) !== 1) {
        n += 1;
        j = -1; // start the check again (the loop's j++ makes it 0)
      }
    }
    out[i] = n;
  }
  return out;
}

/** Samples per FDN line: the longest line at size 1, plus headroom for any size. */
export function reverbBufferLength(fs: number): number {
  const n = reverbLengths(1, fs, new Float64Array(REVERB_LINES));
  return Math.max(...n) + 64;
}

/** All-pass lengths M_j = max(1, floor(t_j·fs + 0.5)) samples. */
export function diffuserLengths(fs: number): number[] {
  return REVERB_DIFFUSER_S.map((t) => Math.max(1, roundHalfUp(t * fs)));
}

/**
 * Lines and state of the reverb. Allocate with the sample rate. Besides the reference
 * engine's state it holds what a live size change needs (spec §6): the next lengths, their
 * coefficients and the position in the cross-fade.
 */
export class ReverbState {
  /**
   * [decay_last, damping_last, m_last, c_in, c_in next, g_dry, g_wet, w, fade k, pending,
   * T60, ρ, fs]. T60, ρ and fs are passed to `reverbCoefficients` through this array: a number
   * argument to a call V8 does not inline can be boxed (allocated) on every call.
   */
  readonly scal = new Float64Array(13);
  /** Current line lengths n_i, the lengths being faded to, and a requested size's lengths. */
  readonly lengths = new Float64Array(REVERB_LINES);
  readonly next = new Float64Array(REVERB_LINES);
  readonly requested = new Float64Array(REVERB_LINES);
  /** Absorbent one-pole per line [c_0, b_0, c_1, b_1, …], for `lengths` and for `next`. */
  readonly coef = new Float64Array(2 * REVERB_LINES);
  readonly coefNext = new Float64Array(2 * REVERB_LINES);
  /** One-pole states z_i. */
  readonly lp = new Float64Array(REVERB_LINES);
  /** Per-sample scratch: s (mixed in place) and the raw reads r. */
  readonly s = new Float64Array(REVERB_LINES);
  readonly rd = new Float64Array(REVERB_LINES);
  readonly diff = new Float64Array(2);
  /** All-pass memories: per channel, per stage, `apMax` samples; their lengths and indices. */
  readonly apLen: Float64Array;
  readonly apIdx = new Float64Array(4);
  readonly apBuf: Float64Array;
  readonly apMax: number;
  /** The eight lines, one after the other, `stride` samples each. */
  readonly lines: Float64Array;
  readonly stride: number;
  /** Cross-fade length F in samples. */
  readonly fade: number;

  constructor(fs: number, size: number) {
    const ap = diffuserLengths(fs);
    this.apLen = Float64Array.from(ap);
    this.apMax = Math.max(...ap);
    this.apBuf = new Float64Array(2 * 4 * this.apMax);
    this.stride = reverbBufferLength(fs);
    this.lines = new Float64Array(REVERB_LINES * this.stride);
    this.fade = Math.max(1, roundHalfUp(REVERB_SIZE_FADE_S * fs));
    this.reset(fs, size);
  }

  reset(fs: number, size: number): void {
    reverbLengths(size, fs, this.lengths);
    this.scal.set([Number.NaN, Number.NaN, Number.NaN, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    this.coef.fill(0);
    this.clear();
  }

  /** Empty every line, all-pass and one-pole (silence). */
  clear(): void {
    this.apBuf.fill(0);
    this.lines.fill(0);
    this.lp.fill(0);
  }

  /**
   * Ask for new line lengths (a live `size` change). The cross-fade starts on the next
   * sample, or when a fade in progress ends.
   */
  requestSize(size: number, fs: number): void {
    reverbLengths(size, fs, this.requested);
    this.scal[9] = 1;
  }
}

/**
 * The absorbent one-poles of lines with `lengths` (spec §4.9 step 1) into `coef`, and the
 * input gain c_in into `scal[slot]`, for T60 = `scal[10]`, ρ = `scal[11]`, fs = `scal[12]`. Same
 * arithmetic as the reference engine.
 */
function reverbCoefficients(
  lengths: Float64Array,
  coef: Float64Array,
  scal: Float64Array,
  slot: number,
): void {
  const t60 = scal[10]!;
  const rho = scal[11]!;
  const fs = scal[12]!;
  for (let j = 0; j < REVERB_LINES; j++) {
    const e = (-3 * lengths[j]!) / (fs * t60);
    const g0 = 10 ** e;
    const gn = 10 ** (e / rho);
    const b = (g0 - gn) / (g0 + gn);
    coef[2 * j] = (1 - b) * g0;
    coef[2 * j + 1] = b;
  }
  let nbar = 0;
  for (let j = 0; j < REVERB_LINES; j++) nbar += lengths[j]!;
  const gb = 10 ** ((-3 * (nbar / 8)) / (fs * t60));
  scal[slot] = Math.sqrt(1 - gb * gb);
}

/**
 * Reverberate `n` samples (spec §4.9). `decay`, `damping`, `mix`: smoothed knobs. Returns 1
 * if a non-finite value was written into a line, else 0.
 */
export function reverbFdn(
  xl: Float64Array,
  xr: Float64Array,
  decay: Float64Array,
  damping: Float64Array,
  mix: Float64Array,
  fs: number,
  st: ReverbState,
  outL: Float64Array,
  outR: Float64Array,
  n: number,
): number {
  const { scal, lengths, next, coef, coefNext, lp, s, rd, diff, apLen, apIdx, apBuf, lines } = st;
  const apMax = st.apMax;
  const nb = st.stride;
  const kappa = 1 / Math.sqrt(8);
  const fadeLen = st.fade;
  let bad = 0;
  let w = scal[7]!;
  for (let i = 0; i < n; i++) {
    // A requested size starts its cross-fade when no fade is running (spec §6).
    if (scal[8] === 0 && scal[9] === 1) {
      scal[9] = 0;
      let same = true;
      for (let j = 0; j < REVERB_LINES; j++) {
        next[j] = st.requested[j]!;
        if (next[j] !== lengths[j]) same = false;
      }
      if (!same) {
        scal[8] = 1;
        scal[0] = Number.NaN; // compute the coefficients for `next` below
      }
    }
    const fading = scal[8]! > 0;
    const ud = decay[i]!;
    const um = damping[i]!;
    if (ud !== scal[0] || um !== scal[1]) {
      scal[10] = REVERB_T_MIN * REVERB_T_SPAN ** ud; // T60
      scal[11] = REVERB_DAMP_SPAN ** -um; // ρ
      scal[12] = fs;
      reverbCoefficients(lengths, coef, scal, 3);
      if (fading) reverbCoefficients(next, coefNext, scal, 4);
      scal[0] = ud;
      scal[1] = um;
    }
    const m = mix[i]!;
    if (m !== scal[2]) {
      scal[5] = Math.sin(HALF_PI * (1 - m));
      scal[6] = Math.sin(HALF_PI * m);
      scal[2] = m;
    }
    // During a fade: λ = k/F, and the coefficients and c_in are blended like the taps.
    const lam = fading ? scal[8]! / fadeLen : 0;
    const cin = fading ? (1 - lam) * scal[3]! + lam * scal[4]! : scal[3]!;
    let xli = xl[i]!;
    if (!Number.isFinite(xli)) xli = 0;
    let xri = xr[i]!;
    if (!Number.isFinite(xri)) xri = 0;
    // Input diffusion: four Schroeder all-passes per channel.
    for (let ch = 0; ch < 2; ch++) {
      let a = ch === 0 ? xli : xri;
      for (let j = 0; j < 4; j++) {
        const at = (ch * 4 + j) * apMax + apIdx[j]!;
        const dd = apBuf[at]!;
        let v = a + REVERB_DIFFUSER_G[j]! * dd;
        if (Math.abs(v) < FLUSH_TO_ZERO) v = 0;
        apBuf[at] = v;
        a = dd - REVERB_DIFFUSER_G[j]! * v;
      }
      diff[ch] = a;
    }
    for (let j = 0; j < 4; j++) {
      const k = apIdx[j]! + 1;
      apIdx[j] = k === apLen[j] ? 0 : k;
    }
    // Read each line through its absorbent one-pole (decay gain and damping).
    for (let j = 0; j < REVERB_LINES; j++) {
      let at = (w - lengths[j]!) % nb;
      if (at < 0) at += nb;
      let r = lines[j * nb + at]!;
      let c = coef[2 * j]!;
      let b = coef[2 * j + 1]!;
      if (fading) {
        let at2 = (w - next[j]!) % nb;
        if (at2 < 0) at2 += nb;
        r = (1 - lam) * r + lam * lines[j * nb + at2]!;
        c = (1 - lam) * c + lam * coefNext[2 * j]!;
        b = (1 - lam) * b + lam * coefNext[2 * j + 1]!;
      }
      rd[j] = r;
      let h = c * r + b * lp[j]!;
      if (Math.abs(h) < FLUSH_TO_ZERO) h = 0;
      lp[j] = h;
      s[j] = h;
    }
    let oL = 0;
    let oR = 0;
    for (let j = 0; j < REVERB_LINES; j++) {
      oL += REVERB_LEFT_SIGNS[j]! * rd[j]!;
      oR += REVERB_RIGHT_SIGNS[j]! * rd[j]!;
    }
    oL = kappa * oL;
    oR = kappa * oR;
    // Hadamard mixing (fast Walsh–Hadamard transform, then 1/√8).
    for (let h2 = 1; h2 < 8; h2 *= 2) {
      for (let start = 0; start < 8; start += 2 * h2) {
        for (let j = start; j < start + h2; j++) {
          const a = s[j]!;
          const b = s[j + h2]!;
          s[j] = a + b;
          s[j + h2] = a - b;
        }
      }
    }
    for (let j = 0; j < REVERB_LINES; j++) {
      let v = kappa * s[j]! + cin * REVERB_INPUT_SIGNS[j]! * diff[j % 2]!;
      if (Math.abs(v) < FLUSH_TO_ZERO) v = 0;
      bad += v * 0;
      lines[j * nb + w] = v;
    }
    outL[i] = scal[5]! * xli + scal[6]! * oL;
    outR[i] = scal[5]! * xri + scal[6]! * oR;
    w += 1;
    if (w === nb) w = 0;
    if (fading) {
      if (scal[8]! >= fadeLen) {
        // The fade is over: the new lengths and their coefficients take over.
        lengths.set(next);
        coef.set(coefNext);
        scal[3] = scal[4]!;
        scal[8] = 0;
      } else {
        scal[8] = scal[8]! + 1;
      }
    }
  }
  scal[7] = w;
  return bad === 0 ? 0 : 1;
}
