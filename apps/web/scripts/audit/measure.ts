/**
 * The audit's measurements (ADR 0036): pure functions of a stereo render, shared by the
 * audit script (`npm run audit`) and the preset guard test (test/presetLevels.test.ts).
 *
 * Nothing here knows about patches or the engine: it takes two Float64Arrays (left and
 * right, nominally in [-1, 1]) and a sample rate, and returns numbers. No dependencies: the
 * FFT, the K-weighting filter and the loudness gating are written out below.
 *
 * TypeScript notes for a Python reader: `Float64Array` is a fixed-size typed array (like a
 * NumPy float64 vector); `x!` tells the type checker "this index exists" (the project uses
 * `noUncheckedIndexedAccess`, so every `a[i]` is `number | undefined` until asserted).
 */

/** The only sample rate the K-weighting coefficients below are written for. */
export const AUDIT_RATE = 48_000;

/**
 * The editor's presets sit in this loudness window (integrated loudness, LUFS; ADR 0036
 * "The loudness window"): −16 LUFS ± 2.5 LU. The guard test (test/presetLevels.test.ts)
 * allows 1 LU more on each side, because it renders only 8 seconds.
 */
export const LOUDNESS_WINDOW = { target: -16, low: -18.5, high: -13.5 } as const;

/** The Output box's soft-clip knee (spec §4.4): a preset's peak must stay below it. */
export const KNEE = 0.9;

/** dB of gain that the Output volume knob gives (spec §4.4: v = volume^(1/(2·log10 2))). */
export function volumeDb(volume: number): number {
  return 20 * Math.log10(volume ** (1 / (2 * Math.log10(2))));
}

// ---------------------------------------------------------------------------------------
// Loudness: ITU-R BS.1770-4 (K-weighting, 400 ms gated blocks) and EBU Tech 3342 (range).

/**
 * The two K-weighting biquads of BS.1770-4 at 48 kHz, as printed in the Recommendation:
 * a high shelf (+4 dB above ~1.5 kHz, the head's effect) and a high-pass (~38 Hz, "RLB").
 */
const K_SHELF = {
  b: [1.53512485958697, -2.69169618940638, 1.19839281085285],
  a: [-1.69065929318241, 0.73248077421585],
} as const;
const K_HIGHPASS = { b: [1.0, -2.0, 1.0], a: [-1.99004745483398, 0.99007225036621] } as const;

/** Apply both K-weighting stages (direct form I) to one channel. */
export function kWeight(x: Float64Array): Float64Array {
  const y = new Float64Array(x.length);
  for (const f of [K_SHELF, K_HIGHPASS]) {
    const src = f === K_SHELF ? x : y;
    const [b0, b1, b2] = f.b;
    const [a1, a2] = f.a;
    let x1 = 0;
    let x2 = 0;
    let y1 = 0;
    let y2 = 0;
    for (let i = 0; i < src.length; i++) {
      const xi = src[i]!;
      const yi = b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = xi;
      y2 = y1;
      y1 = yi;
      y[i] = yi;
    }
  }
  return y;
}

/** Loudness (LUFS) of a summed mean square: −0.691 + 10·log10(z). −∞ for silence. */
function lufs(z: number): number {
  return z > 0 ? -0.691 + 10 * Math.log10(z) : Number.NEGATIVE_INFINITY;
}

/**
 * The K-weighted energy of each 100 ms step, summed over both channels (channel weights
 * 1, as BS.1770 gives for left and right). Every loudness below is built from these: a
 * 400 ms block is 4 steps, a 3 s short-term window is 30.
 */
export function stepEnergies(left: Float64Array, right: Float64Array, fs: number): Float64Array {
  if (fs !== AUDIT_RATE) throw new RangeError(`the audit measures at 48 kHz, not ${fs}`);
  const step = Math.round(0.1 * fs);
  const n = Math.floor(left.length / step);
  const out = new Float64Array(n);
  for (const ch of [kWeight(left), kWeight(right)]) {
    for (let s = 0; s < n; s++) {
      let sum = 0;
      for (let i = s * step; i < (s + 1) * step; i++) sum += ch[i]! * ch[i]!;
      out[s]! += sum / step;
    }
  }
  return out;
}

/** Mean of `steps` consecutive step energies starting at each step (a sliding window). */
function windows(e: Float64Array, steps: number): Float64Array {
  const n = Math.max(0, e.length - steps + 1);
  const out = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    let s = 0;
    for (let k = 0; k < steps; k++) s += e[j + k]!;
    out[j] = s / steps;
  }
  return out;
}

/**
 * Integrated loudness (BS.1770-4 §2.8): 400 ms blocks with 75 % overlap, an absolute gate
 * at −70 LUFS, then a relative gate 10 LU below the loudness of what passed. `from` and
 * `to` (in 100 ms steps) restrict it to a stretch. −∞ if nothing passes (silence).
 */
export function gatedLoudness(e: Float64Array, from = 0, to = e.length): number {
  const blocks = windows(e.subarray(from, to), 4);
  const passA = [...blocks].filter((z) => lufs(z) > -70);
  if (passA.length === 0) return Number.NEGATIVE_INFINITY;
  const rel = lufs(passA.reduce((a, b) => a + b, 0) / passA.length) - 10;
  const passR = passA.filter((z) => lufs(z) > rel);
  return lufs(passR.reduce((a, b) => a + b, 0) / passR.length);
}

/** Momentary loudness (400 ms) every 100 ms: the level curve of the pictures. */
export function momentary(e: Float64Array): number[] {
  return [...windows(e, 4)].map(lufs);
}

/** The q-th quantile (0…1) of a sorted array, linearly interpolated. */
function quantile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return Number.NaN;
  const pos = q * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.min(sorted.length - 1, lo + 1);
  return sorted[lo]! + (pos - lo) * (sorted[hi]! - sorted[lo]!);
}

/**
 * Loudness range (EBU Tech 3342): the short-term loudness (3 s windows, every 100 ms),
 * gated at −70 LUFS and 20 LU below their power mean; the spread from the 10th to the
 * 95th percentile, in LU. A steady drone is 1–3 LU, music with dynamics 5–15.
 */
export function loudnessRange(e: Float64Array): number {
  const st = [...windows(e, 30)];
  const passA = st.filter((z) => lufs(z) > -70);
  if (passA.length === 0) return 0;
  const rel = lufs(passA.reduce((a, b) => a + b, 0) / passA.length) - 20;
  const l = passA
    .filter((z) => lufs(z) > rel)
    .map(lufs)
    .sort((a, b) => a - b);
  return quantile(l, 0.95) - quantile(l, 0.1);
}

// ---------------------------------------------------------------------------------------
// FFT (radix 2, in place) and the averaged spectrum.

const twiddles = new Map<number, { cos: Float64Array; sin: Float64Array }>();

/** In-place complex FFT of (re, im); the length must be a power of two. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  let t = twiddles.get(n);
  if (t === undefined) {
    t = { cos: new Float64Array(n / 2), sin: new Float64Array(n / 2) };
    for (let k = 0; k < n / 2; k++) {
      t.cos[k] = Math.cos((-2 * Math.PI * k) / n);
      t.sin[k] = Math.sin((-2 * Math.PI * k) / n);
    }
    twiddles.set(n, t);
  }
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const stride = n / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = t.cos[k * stride]!;
        const wi = t.sin[k * stride]!;
        const a = i + k;
        const b = a + len / 2;
        const xr = re[b]! * wr - im[b]! * wi;
        const xi = re[b]! * wi + im[b]! * wr;
        re[b] = re[a]! - xr;
        im[b] = im[a]! - xi;
        re[a]! += xr;
        im[a]! += xi;
      }
    }
  }
}

function hann(n: number): Float64Array {
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
  return w;
}

/**
 * Welch's averaged power spectrum of both channels together (Hann window, 50 % overlap):
 * `power[k]` at frequency k·fs/n. Relative units: only ratios are used.
 */
export function welch(left: Float64Array, right: Float64Array, n: number): Float64Array {
  const w = hann(n);
  const power = new Float64Array(n / 2 + 1);
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (const ch of [left, right]) {
    for (let start = 0; start + n <= ch.length; start += n / 2) {
      for (let i = 0; i < n; i++) re[i] = ch[start + i]! * w[i]!;
      im.fill(0);
      fft(re, im);
      for (let k = 0; k <= n / 2; k++) power[k]! += re[k]! * re[k]! + im[k]! * im[k]!;
    }
  }
  return power;
}

// ---------------------------------------------------------------------------------------
// The measurements of one render.

export interface PitchReading {
  /** The frequency the patch asks for (note + cents of its one voice). */
  expectedHz: number;
  /** Centroid (±10 %) of the strongest peak within ±1.5 semitones of the expected pitch. */
  measuredHz: number | null;
  /** measuredHz against expectedHz, in cents. */
  cents: number | null;
  /** Share of the power from a quarter of the expected pitch up that sits in that peak. */
  prominence: number;
  /** Where the strongest peak of the whole spectrum is, in cents from the expected pitch. */
  strongestCents: number | null;
}

export interface Measures {
  seconds: number;
  /** Largest |sample| of either channel. */
  peak: number;
  /** Samples (both channels) above the Output box's soft-clip knee, 0.9 (spec §4.4). */
  overKnee: number;
  /** Samples (both channels) at or above full scale (1.0). */
  overFull: number;
  /** Samples that are not finite numbers (the Output box should make them 0). */
  nonFinite: number;
  /** Integrated loudness, LUFS (BS.1770-4); null for silence. */
  lufs: number | null;
  /** Loudness range, LU (EBU Tech 3342). */
  lra: number;
  /** Largest of the two channels' mean, as a sample value. */
  dc: number;
  /** Seconds to the first 50 ms window above −60 dBFS (null: never). */
  firstSound: number | null;
  /** Share of 50 ms windows below −60 dBFS RMS (0…1). */
  silentShare: number;
  /** Longest run of silent 50 ms windows after the first sound, seconds. */
  longestSilence: number;
  /** Click events (see `clicks`), and the times of the first few. */
  clicks: number;
  clickTimes: number[];
  /** RMS of left over right, dB (0 = balanced). */
  balanceDb: number;
  /** Pearson correlation of left and right (1 = mono, 0 = wide, < 0 = out of phase). */
  correlation: number;
  /** Spectral centroid, Hz. */
  centroidHz: number;
  /** Share of the power above 16 kHz (0…1). */
  above16k: number;
  /** Loudness of the last third minus the first third, LU (< 0: dies away). */
  trendLu: number | null;
  pitch: PitchReading | null;
  /** Momentary loudness every 100 ms (LUFS; −∞ as null in JSON). */
  curve: number[];
}

/** The click detector's constants (ADR 0036, "Clicks"). */
export const CLICK = {
  /** A kink counts when it is this many times the local RMS of the kinks around it, */
  ratio: 8,
  /** …and at least this big (about −46 dBFS): a kink in near-silence is not a click. */
  floor: 0.005,
  /** …and this many times every kink two and three samples away (it stands alone). */
  isolation: 4,
  /** Half-width of the local window, samples (±10 ms). */
  half: 480,
  /** Kinks closer than this (samples, 20 ms) are one event. */
  merge: 960,
};

/**
 * Clicks: samples where the waveform breaks, found on the second difference
 * c[n] = x[n+1] − 2·x[n] + x[n−1] (the "kink" at n). A smooth signal of frequency f and
 * amplitude A has kinks of about A·(2πf/fs)², all alike, and a steep but smooth stretch
 * (a Rikitake reversal, a fast attack) spreads its kinks over several samples; a
 * discontinuity of height s puts a kink of about s on one or two samples. A click is a kink
 * more than `CLICK.ratio` times the RMS of the kinks in the ±10 ms around it (its own
 * ±2 samples left out), more than `CLICK.isolation` times every kink 2 and 3 samples away,
 * and above an absolute floor. Both channels; events closer than
 * 20 ms are one event. (A first version on the first difference flagged every fast
 * reversal of Rikitake at high pitch: smooth, not a click.)
 */
export function clicks(left: Float64Array, right: Float64Array, fs: number): number[] {
  const hits: number[] = [];
  for (const x of [left, right]) {
    const n = x.length;
    const c = new Float64Array(n);
    for (let i = 1; i < n - 1; i++) c[i] = x[i + 1]! - 2 * x[i]! + x[i - 1]!;
    // prefix sums of c², for the local RMS of any window in O(1)
    const cum = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) cum[i + 1] = cum[i]! + c[i]! * c[i]!;
    for (let i = 1; i < n - 1; i++) {
      const k = Math.abs(c[i]!);
      if (k < CLICK.floor) continue;
      const lo = Math.max(0, i - CLICK.half);
      const hi = Math.min(n - 1, i + CLICK.half);
      const own = cum[Math.min(n, i + 3)]! - cum[Math.max(0, i - 2)]!;
      const near = cum[hi + 1]! - cum[lo]! - own;
      const rms = Math.sqrt(Math.max(0, near) / Math.max(1, hi - lo - 4));
      if (k <= CLICK.ratio * rms) continue;
      // isolated: a break is one or two samples wide (a step puts +s and −s on two
      // neighbours); a sharp but smooth turn has big kinks two and three samples away too
      let around = 0;
      for (const j of [i - 3, i - 2, i + 2, i + 3]) {
        if (j >= 0 && j < n) around = Math.max(around, Math.abs(c[j]!));
      }
      if (k > CLICK.isolation * around) hits.push(i);
    }
  }
  hits.sort((a, b) => a - b);
  const events: number[] = [];
  for (const h of hits) {
    if (events.length === 0 || h - events[events.length - 1]! > CLICK.merge) events.push(h);
  }
  return events.map((i) => i / fs);
}

/** The pitch of a patch with one voice, read from the averaged spectrum (see PitchReading). */
export function readPitch(power: Float64Array, n: number, fs: number, expectedHz: number) {
  const df = fs / n;
  const bin = (f: number) => Math.max(1, Math.min(power.length - 1, Math.round(f / df)));
  let total = 0;
  for (let k = bin(0.25 * expectedHz); k < power.length; k++) total += power[k]!;
  const peakIn = (fLo: number, fHi: number) => {
    let best = bin(fLo);
    for (let k = bin(fLo); k <= bin(fHi); k++) if (power[k]! > power[best]!) best = k;
    return best;
  };
  /**
   * The power-weighted centroid of ±10 % around bin k (the lab's "peak centroid", the
   * estimator the catalog's tuning uses: docs/math/tuning.md §2), and the power within
   * ±3 % (the lab's "prominence").
   */
  const centroid = (k: number) => {
    const f = k * df;
    let p = 0;
    let pf = 0;
    for (let j = bin(f * 0.9); j <= bin(f * 1.1); j++) {
      p += power[j]!;
      pf += power[j]! * j * df;
    }
    let near = 0;
    for (let j = bin(f * 0.97); j <= bin(f * 1.03); j++) near += power[j]!;
    return { hz: p > 0 ? pf / p : f, power: near };
  };
  const semis = 2 ** (1.5 / 12);
  const near = centroid(peakIn(expectedHz / semis, expectedHz * semis));
  const strongest = centroid(peakIn(0.25 * expectedHz, Math.min(fs / 2.2, 16 * expectedHz)));
  const cents = (hz: number) => 1200 * Math.log2(hz / expectedHz);
  return {
    expectedHz,
    measuredHz: total > 0 ? near.hz : null,
    cents: total > 0 ? cents(near.hz) : null,
    prominence: total > 0 ? near.power / total : 0,
    strongestCents: total > 0 ? cents(strongest.hz) : null,
  } satisfies PitchReading;
}

const dbfs = (rms: number) => (rms > 0 ? 20 * Math.log10(rms) : Number.NEGATIVE_INFINITY);

/** Every measurement of one render. `expectedHz`: the note of the patch's one voice. */
export function measure(
  left: Float64Array,
  right: Float64Array,
  fs: number,
  expectedHz: number | null = null,
): Measures {
  const n = left.length;
  let peak = 0;
  let overKnee = 0;
  let overFull = 0;
  let nonFinite = 0;
  let sumL = 0;
  let sumR = 0;
  let sLL = 0;
  let sRR = 0;
  let sLR = 0;
  for (let i = 0; i < n; i++) {
    const l = left[i]!;
    const r = right[i]!;
    for (const v of [l, r]) {
      if (!Number.isFinite(v)) {
        nonFinite++;
        continue;
      }
      const a = Math.abs(v);
      if (a > peak) peak = a;
      if (a > 0.9) overKnee++;
      if (a >= 1) overFull++;
    }
    sumL += l;
    sumR += r;
    sLL += l * l;
    sRR += r * r;
    sLR += l * r;
  }
  const mL = sumL / n;
  const mR = sumR / n;
  const varL = sLL / n - mL * mL;
  const varR = sRR / n - mR * mR;
  const cov = sLR / n - mL * mR;
  const correlation = varL > 0 && varR > 0 ? cov / Math.sqrt(varL * varR) : varL === varR ? 1 : 0;
  const balanceDb = sLL > 0 && sRR > 0 ? 10 * Math.log10(sLL / sRR) : 0;

  // Silence, on 50 ms windows of the RMS of both channels.
  const win = Math.round(0.05 * fs);
  const nWin = Math.floor(n / win);
  let firstSound: number | null = null;
  let silent = 0;
  let run = 0;
  let longest = 0;
  for (let w = 0; w < nWin; w++) {
    let s = 0;
    for (let i = w * win; i < (w + 1) * win; i++) s += left[i]! * left[i]! + right[i]! * right[i]!;
    const quiet = dbfs(Math.sqrt(s / (2 * win))) < -60;
    if (quiet) silent++;
    if (!quiet && firstSound === null) firstSound = (w * win) / fs;
    if (firstSound !== null) {
      run = quiet ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
  }

  const e = stepEnergies(left, right, fs);
  const integrated = gatedLoudness(e);
  const third = Math.floor(e.length / 3);
  const first = gatedLoudness(e, 0, third);
  const last = gatedLoudness(e, e.length - third);
  const trendLu =
    Number.isFinite(first) && Number.isFinite(last)
      ? last - first
      : Number.isFinite(first) || Number.isFinite(last)
        ? (Number.isFinite(last) ? 1 : -1) * 60 // sound in only one of the two thirds
        : null;

  const N = 1 << 15;
  const power = welch(left, right, N);
  let pTot = 0;
  let pF = 0;
  let pHigh = 0;
  for (let k = 1; k < power.length; k++) {
    const f = (k * fs) / N;
    pTot += power[k]!;
    pF += power[k]! * f;
    if (f > 16_000) pHigh += power[k]!;
  }

  const clickTimes = clicks(left, right, fs);
  return {
    seconds: n / fs,
    peak,
    overKnee,
    overFull,
    nonFinite,
    lufs: Number.isFinite(integrated) ? integrated : null,
    lra: loudnessRange(e),
    dc: Math.max(Math.abs(mL), Math.abs(mR)),
    firstSound,
    silentShare: nWin > 0 ? silent / nWin : 1,
    longestSilence: (longest * win) / fs,
    clicks: clickTimes.length,
    clickTimes: clickTimes.slice(0, 5),
    balanceDb,
    correlation,
    centroidHz: pTot > 0 ? pF / pTot : 0,
    above16k: pTot > 0 ? pHigh / pTot : 0,
    trendLu,
    pitch: expectedHz === null || pTot === 0 ? null : readPitch(power, N, fs, expectedHz),
    curve: momentary(e),
  };
}

/**
 * A coarse spectrogram for the pictures: one column every `hop` seconds (a 4096-point
 * Hann FFT of left + right), the power summed into `bands` log-spaced bands from 40 Hz to
 * 20 kHz, in dB.
 */
export function spectrogram(
  left: Float64Array,
  right: Float64Array,
  fs: number,
  hop: number,
  bands: number,
): { db: Float32Array; cols: number; bands: number; edgesHz: number[] } {
  const N = 4096;
  const w = hann(N);
  const step = Math.round(hop * fs);
  const cols = Math.max(0, Math.floor((left.length - N) / step) + 1);
  const edgesHz = Array.from({ length: bands + 1 }, (_, b) => 40 * 500 ** (b / bands));
  const db = new Float32Array(cols * bands);
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  for (let c = 0; c < cols; c++) {
    for (let i = 0; i < N; i++) re[i] = 0.5 * (left[c * step + i]! + right[c * step + i]!) * w[i]!;
    im.fill(0);
    fft(re, im);
    for (let b = 0; b < bands; b++) {
      const k0 = Math.max(1, Math.round((edgesHz[b]! * N) / fs));
      const k1 = Math.max(k0 + 1, Math.round((edgesHz[b + 1]! * N) / fs));
      let p = 0;
      for (let k = k0; k < k1 && k <= N / 2; k++) p += re[k]! * re[k]! + im[k]! * im[k]!;
      // normalized so a full-scale sine is about 0 dB in its band
      db[c * bands + b] = 10 * Math.log10(p / (N * N * 0.0625) + 1e-12);
    }
  }
  return { db, cols, bands, edgesHz };
}
