/// <reference types="node" />
/**
 * The tuning ear (`npm run tune -- <patch.json>`): renders one patch offline exactly as the
 * audit does (render.ts: the editor's mute switches, the key phrase for a patch that waits
 * for keys) and prints one JSON object of numbers that say what nobody can hear in an
 * automated run: how loud and how harsh it is, whether anything happens over time, how
 * periodic (tone) or chaotic it is, and, for a voice whose pitch a cable moves, what melody
 * it plays.
 *
 * Usage:
 *   node apps/web/scripts/audit/tune.ts <patch.json> [--seconds 40] [--keys]
 *   (or `npm run tune -- <patch.json> …` from the repository root)
 *
 * --keys plays the audit's key phrase (src/booth/phrase.ts) on every Keyboard box even
 * when the patch does not wait for keys. Without it the phrase is played exactly when the
 * audit plays it: a patch with a Keyboard whose first two seconds are silent.
 *
 * HOW TO READ THE NUMBERS
 *
 * level
 *   lufs          integrated loudness (BS.1770-4). The presets' window: −16 ± 2.5.
 *   peakDb        largest |sample|, dBFS.
 *   crestDb       peak over RMS, dB. A sine is 3 dB, a steady drone 6–12, percussion 15+.
 *                 Low crest with high level is a squashed, dense sound.
 *   overKneeShare share of samples above the Output box's soft-clip knee (0.9): those
 *                 samples went through the soft clipper, i.e. were bent (distortion).
 *   lra           loudness range, LU (EBU 3342): 1–3 a steady drone, 5–15 music.
 *
 * harshness (averaged spectrum of the whole render)
 *   centroidHz    the spectrum's centre of mass: higher sounds brighter.
 *   above2kDb     power above 2 kHz relative to the total, dB (−20 dB = 1 % of the power).
 *   above4kDb     the same above 4 kHz (the ear's most sensitive, "crisp" region).
 *   above8kDb     the same above 8 kHz ("fizz", hiss, the bite of distortion).
 *   flatnessDb    geometric over arithmetic mean of the power spectrum, 50 Hz–16 kHz, in
 *                 dB: 0 = white noise, very negative = pure lines (tones). Rises with
 *                 noise and with the broadband smear of chaos or distortion.
 *
 * change (the render cut into 2 s windows)
 *   spectralStepDb    RMS difference in dB between the band spectra (1/3 octave, 40 Hz–
 *                     16 kHz) of consecutive windows: mean and max. Under ~1.5 dB nothing
 *                     changes; 3–6 dB the colour moves; above 8 dB the sound changes a lot.
 *   fromFirstDb       the same distance from each window to the first one: mean and max.
 *   loudnessSpreadLu  standard deviation of the windows' loudness, LU.
 *   secondsToFirstChange  start of the first window that differs clearly from the first
 *                     window (spectral distance > 4 dB or loudness > 3 LU); null: never.
 *                     The answer to "does anything happen?" and "is the first part too long?".
 *
 * tone (how periodic the sound is; per 2 s window and overall = median of the windows)
 *   periodicity    height of the normalised autocorrelation peak at the strongest lag
 *                  between 0.5 ms and 25 ms (40 Hz–2 kHz): about 1 for a clean periodic
 *                  tone, lower for chaos and noise. A pitch-locked chaotic voice can still
 *                  read 0.6–0.9 here: one cycle looks much like the last.
 *   periodicity10  the autocorrelation ten periods later (the period: the first peak at
 *                  least 0.9 as high as the strongest one; within ±5 %): a limit
 *                  cycle keeps ~1, a chaotic voice loses its phase and drops. This is the
 *                  better number to tell "a tone" from "chaos".
 *   periodHz       1 / that period (a rough pitch estimate; it can land an octave off).
 *
 * melody (one entry per Dynamical box whose `pitch` input has a cable)
 *   The control signal at the voice's pitch input is read with an engine tap and turned
 *   into MIDI with the voice's own range (spec §3). Notes start where the gate of the
 *   Envelope that drives the voice's `amp` rises and end where it falls; with no such
 *   Envelope a note is every stretch of constant pitch.
 *   A note sounds on through its release tail while that Envelope is above 0.1 (−20 dB).
 *   A note's pitch is its first steady stretch (within 0.15 semitone for ≥ 30 ms), so a
 *   keyboard's glide is not counted as notes.
 *   notes           [onset s, MIDI, sounding s] for the first 60 notes.
 *   noteCount, notesPerSecond, distinctPitches, rangeSemitones.
 *   intervalsSemitones / intervalsSteps  histogram, as [interval, count] pairs, of the
 *                   moves between successive heard pitches, in semitones and in "scale
 *                   steps" (neighbours in the sorted list of the pitches the voice plays).
 *   pitchChangesWithinNote  how many times the pitch moves to another steady note while a
 *                   note sounds: the scale-run effect. 0 for a keyboard melody.
 *   pitchChangesPerNote     the same per note.
 *   pitchSpreadWithinNote   mean over notes of how far the pitch moves (max − min,
 *                   semitones) while it sounds; catches slides that never settle.
 *   scaleRunShare   share of the heard pitches (onsets and changes within notes) that lie
 *                   in a run of 3 or more consecutive pitches moving one scale step in the
 *                   same direction. A stepwise tune scores high too (the key phrase,
 *                   A C E D C G F E, scores 0.75): read it with the two numbers below.
 *   longestScaleRun the longest such run, in pitches: 3–4 is a tune's stepwise motion,
 *                   6 and more is "a scale exercise".
 *   scaleRunShareOnsets  the same, on note onsets only.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  type BlockJson,
  type CatalogDocument,
  Engine,
  noteToMidi,
  type PatchDocument,
} from "@chaotic-sound/engine";
import { phraseEvents } from "../../src/booth/phrase.ts";
import { AUDIT_RATE, fft, gatedLoudness, KNEE, measure, stepEnergies, welch } from "./measure.ts";
import { waitsForKeys } from "./render.ts";

// ---------------------------------------------------------------------------------------
// Rendering with taps (the same loop as render.ts `renderPatch`, plus engine taps).

export interface TappedRender {
  left: Float64Array;
  right: Float64Array;
  /** Whole signals of the tapped output ports, by "block.port". */
  taps: Map<string, Float64Array>;
}

/**
 * An offline render as the audit makes it (render.ts `renderPatch`: chunks of 512, the
 * editor's mute switches, the key phrase on every Keyboard with `keys`), and the whole
 * signal of each output port in `tapRefs`. The unit test checks that the audio is
 * bit-identical to `renderPatch`.
 */
export function renderTapped(
  patch: PatchDocument,
  catalog: CatalogDocument,
  opts: { seconds: number; sampleRate: number; keys: boolean; tapRefs: readonly string[] },
): TappedRender {
  const fs = opts.sampleRate;
  const frames = Math.round(opts.seconds * fs);
  const blockSize = 512;
  const engine = new Engine({ maxFrames: blockSize });
  engine.load(patch, catalog, fs);
  const blocks = patch.blocks ?? [];
  for (const b of blocks) {
    const ui = b.ui as { muted?: unknown } | undefined;
    if (ui?.muted === true && b.type !== "output") engine.setMuted(b.id, true);
  }
  const keyboards = blocks.filter((b) => b.type === "keyboard").map((b) => b.id);
  const events =
    opts.keys && keyboards.length > 0
      ? phraseEvents(opts.seconds).map((e) => ({ ...e, frame: Math.round(e.at * fs) }))
      : [];
  const left = new Float64Array(frames);
  const right = new Float64Array(frames);
  const taps = new Map<string, Float64Array>();
  const sources = opts.tapRefs.map((ref) => {
    const buffer = engine.outputBuffer(ref);
    if (buffer === null) throw new RangeError(`no output ${ref}`);
    taps.set(ref, new Float64Array(frames));
    return buffer;
  });
  let next = 0;
  let pos = 0;
  while (pos < frames) {
    while (next < events.length && events[next]!.frame <= pos) {
      const e = events[next++]!;
      for (const id of keyboards) {
        if (e.type === "noteOn") engine.noteOn(id, e.note);
        else engine.noteOff(id, e.note);
      }
    }
    let n = Math.min(blockSize, frames - pos);
    if (next < events.length) n = Math.min(n, events[next]!.frame - pos);
    engine.process(n, left.subarray(pos, pos + n), right.subarray(pos, pos + n));
    for (let k = 0; k < opts.tapRefs.length; k++) {
      taps.get(opts.tapRefs[k]!)!.set(sources[k]!.subarray(0, n), pos);
    }
    pos += n;
  }
  return { left, right, taps };
}

// ---------------------------------------------------------------------------------------
// Which signals to tap: the pitch cable of each voice, and the gate of its Envelope.

export interface VoiceTaps {
  voice: string;
  /** The output port whose cable reaches the voice's pitch input. */
  pitchRef: string;
  /** The voice's pitch range, MIDI (spec §3: m = min + q·(max − min)). */
  midiMin: number;
  midiMax: number;
  /** The output port that feeds the gate of the Envelope driving the voice's amp, or null. */
  gateRef: string | null;
  /** That Envelope's output (the note's loudness, for its release tail), or null. */
  envRef: string | null;
}

/** Every Dynamical box whose pitch input has a cable, with the signals to tap. */
export function voiceTaps(patch: PatchDocument): VoiceTaps[] {
  const blocks = patch.blocks ?? [];
  const cables = patch.cables ?? [];
  const byId = new Map<string, BlockJson>(blocks.map((b) => [b.id, b]));
  const source = (to: string) => cables.find((c) => c.to === to)?.from ?? null;
  const out: VoiceTaps[] = [];
  for (const v of blocks) {
    if (v.type !== "dynamical") continue;
    const pitchRef = source(`${v.id}.pitch`);
    if (pitchRef === null) continue;
    const p = v.params ?? {};
    const midiMin = noteToMidi(typeof p.pitch_min === "string" ? p.pitch_min : "A1");
    const midiMax = noteToMidi(typeof p.pitch_max === "string" ? p.pitch_max : "A5");
    // the Envelope that drives the voice's amp (directly)
    const amp = source(`${v.id}.amp`);
    const ampBlock = amp === null ? undefined : byId.get(amp.split(".")[0]!);
    const isEnv = ampBlock?.type === "envelope";
    const gateRef = isEnv ? source(`${ampBlock.id}.gate`) : null;
    const envRef = isEnv && gateRef !== null ? amp : null;
    out.push({ voice: v.id, pitchRef, midiMin, midiMax, gateRef, envRef });
  }
  return out;
}

// ---------------------------------------------------------------------------------------
// Small helpers.

const mono = (left: Float64Array, right: Float64Array) => {
  const m = new Float64Array(left.length);
  for (let i = 0; i < m.length; i++) m[i] = 0.5 * (left[i]! + right[i]!);
  return m;
};
const mean = (xs: readonly number[]) =>
  xs.length === 0 ? Number.NaN : xs.reduce((a, b) => a + b, 0) / xs.length;
const median = (xs: readonly number[]) => {
  const s = xs.filter(Number.isFinite).sort((a, b) => a - b);
  return s.length === 0 ? Number.NaN : s[Math.floor(s.length / 2)]!;
};
const std = (xs: readonly number[]) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};
/** Numbers to 3 significant digits for printing; NaN and ±∞ to null. */
export function round3<T>(x: T): T {
  return JSON.parse(
    JSON.stringify(x, (_k, v) =>
      typeof v === "number" ? (Number.isFinite(v) ? Number(v.toPrecision(3)) : null) : v,
    ),
  ) as T;
}

// ---------------------------------------------------------------------------------------
// Harshness: the averaged spectrum.

export interface Harshness {
  centroidHz: number;
  /** Power above 2, 4 and 8 kHz relative to the total, dB (−20 = 1 %, −40 = 0.01 %). */
  above2kDb: number;
  above4kDb: number;
  above8kDb: number;
  /** Spectral flatness in dB (10·log10): 0 = white noise, −60 and below = pure lines. */
  flatnessDb: number;
}

export function harshness(left: Float64Array, right: Float64Array, fs: number): Harshness {
  const N = 8192;
  const power = welch(left, right, N);
  let tot = 0;
  let pf = 0;
  let p2 = 0;
  let p4 = 0;
  let p8 = 0;
  let logSum = 0;
  let linSum = 0;
  let count = 0;
  for (let k = 1; k < power.length; k++) {
    const f = (k * fs) / N;
    const p = power[k]!;
    tot += p;
    pf += p * f;
    if (f > 2000) p2 += p;
    if (f > 4000) p4 += p;
    if (f > 8000) p8 += p;
    if (f >= 50 && f <= 16_000) {
      // a tiny floor so a digital zero does not make the geometric mean 0
      logSum += Math.log(p + 1e-30);
      linSum += p;
      count++;
    }
  }
  const db = (x: number) => 10 * Math.log10(x);
  return {
    centroidHz: tot > 0 ? pf / tot : 0,
    above2kDb: db(p2 / tot),
    above4kDb: db(p4 / tot),
    above8kDb: db(p8 / tot),
    // the geometric mean, through logs: exp(mean log p) / mean p
    flatnessDb: db(Math.exp(logSum / count) / (linSum / count)),
  };
}

// ---------------------------------------------------------------------------------------
// Change over time: band spectra and loudness of 2 s windows.

/** Third-octave band edges from 40 Hz to 16 kHz. */
const BAND_EDGES = Array.from({ length: 27 }, (_, b) => 40 * 2 ** (b / 3)).filter(
  (f) => f <= 16_500,
);

/** Band powers in dB of one stretch (Welch, 4096 points). */
function bandDb(left: Float64Array, right: Float64Array, fs: number): number[] {
  const N = 4096;
  return thirdOctavesDb(welch(left, right, N), N, fs);
}

/** The power in each third of an octave, in dB, of a spectrum from `welch` with `N` points. */
export function thirdOctavesDb(power: Float64Array, N: number, fs: number): number[] {
  const out: number[] = [];
  for (let b = 0; b + 1 < BAND_EDGES.length; b++) {
    const k0 = Math.max(1, Math.round((BAND_EDGES[b]! * N) / fs));
    const k1 = Math.max(k0 + 1, Math.round((BAND_EDGES[b + 1]! * N) / fs));
    let p = 0;
    for (let k = k0; k < k1; k++) p += power[k]!;
    out.push(10 * Math.log10(p + 1e-20));
  }
  return out;
}

/**
 * RMS of the dB difference between two band spectra, over the bands that matter: those
 * within 50 dB of the loudest band of either (each spectrum is floored there first, so a
 * band that goes from inaudible to more inaudible adds nothing).
 */
export function spectralDistanceDb(a: readonly number[], b: readonly number[]): number {
  const top = Math.max(...a, ...b);
  const floor = top - 50;
  let s = 0;
  let n = 0;
  for (let i = 0; i < a.length; i++) {
    const x = Math.max(a[i]!, floor);
    const y = Math.max(b[i]!, floor);
    if (x === floor && y === floor) continue;
    s += (x - y) ** 2;
    n++;
  }
  return n === 0 ? 0 : Math.sqrt(s / n);
}

export interface Change {
  windowSeconds: number;
  windowLufs: (number | null)[];
  spectralStepDb: { mean: number; max: number };
  fromFirstDb: { mean: number; max: number };
  loudnessSpreadLu: number;
  secondsToFirstChange: number | null;
}

/** Thresholds of "differs clearly from the first window". */
export const CHANGE = { spectralDb: 4, loudnessLu: 3 } as const;

export function change(left: Float64Array, right: Float64Array, fs: number, win = 2): Change {
  const w = Math.round(win * fs);
  const n = Math.floor(left.length / w);
  const spectra: number[][] = [];
  const loud: number[] = [];
  for (let k = 0; k < n; k++) {
    const l = left.subarray(k * w, (k + 1) * w);
    const r = right.subarray(k * w, (k + 1) * w);
    spectra.push(bandDb(l, r, fs));
    loud.push(gatedLoudness(stepEnergies(l, r, fs)));
  }
  const steps: number[] = [];
  for (let k = 1; k < n; k++) steps.push(spectralDistanceDb(spectra[k - 1]!, spectra[k]!));
  const fromFirst: number[] = [];
  for (let k = 1; k < n; k++) fromFirst.push(spectralDistanceDb(spectra[0]!, spectra[k]!));
  const finiteLoud = loud.filter(Number.isFinite);
  let first: number | null = null;
  for (let k = 1; k < n && first === null; k++) {
    const dl =
      Number.isFinite(loud[k]!) && Number.isFinite(loud[0]!)
        ? Math.abs(loud[k]! - loud[0]!)
        : Number.isFinite(loud[k]!) !== Number.isFinite(loud[0]!)
          ? 99 // sound against silence
          : 0;
    if (fromFirst[k - 1]! > CHANGE.spectralDb || dl > CHANGE.loudnessLu) first = k * win;
  }
  return {
    windowSeconds: win,
    windowLufs: loud.map((x) => (Number.isFinite(x) ? x : null)),
    spectralStepDb: { mean: mean(steps), max: Math.max(...steps) },
    fromFirstDb: { mean: mean(fromFirst), max: Math.max(...fromFirst) },
    loudnessSpreadLu: std(finiteLoud),
    secondsToFirstChange: first,
  };
}

// ---------------------------------------------------------------------------------------
// Tone vs chaos: the normalised autocorrelation.

export interface Periodicity {
  periodicity: number;
  periodicity10: number;
  periodHz: number | null;
}

/**
 * The autocorrelation of one stretch (FFT, zero-padded, unbiased: each lag divided by the
 * number of products in it), normalised by its value at lag 0. Returns the strongest peak
 * between `fs/2000` and `fs/40` samples of lag (past the first zero crossing), the period
 * (the first peak at least 0.9 as high), and the largest value within ±5 % of ten periods.
 * NaN for silence.
 */
export function periodicity(x: Float64Array, fs: number): Periodicity {
  const n = x.length;
  let size = 1;
  while (size < 2 * n) size <<= 1;
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  let m = 0;
  for (let i = 0; i < n; i++) m += x[i]!;
  m /= n;
  for (let i = 0; i < n; i++) re[i] = x[i]! - m;
  fft(re, im);
  for (let k = 0; k < size; k++) {
    re[k] = re[k]! * re[k]! + im[k]! * im[k]!;
    im[k] = 0;
  }
  // inverse FFT by conjugation: ifft(X) = conj(fft(conj(X))) / size; X is real here
  fft(re, im);
  const r0 = re[0]! / n;
  if (!(r0 > 1e-14)) return { periodicity: Number.NaN, periodicity10: Number.NaN, periodHz: null };
  const r = (lag: number) => re[lag]! / (n - lag) / r0;
  const lo = Math.round(fs / 2000);
  const hi = Math.round(fs / 40);
  // skip the main lobe around lag 0: start after the first zero crossing (or at lo)
  let start = lo;
  while (start < hi && r(start) > 0) start++;
  if (start >= hi) return { periodicity: 0, periodicity10: 0, periodHz: null };
  let top = start;
  for (let lag = start; lag <= hi; lag++) if (r(lag) > r(top)) top = lag;
  // The period: the first local peak at least 0.9 as high as the strongest one (a periodic
  // signal also peaks at two, three, … periods: the first one is the period).
  let best = top;
  for (let lag = start + 1; lag < top; lag++) {
    if (r(lag) >= 0.9 * r(top) && r(lag) >= r(lag - 1) && r(lag) >= r(lag + 1)) {
      best = lag;
      break;
    }
  }
  let p10 = Number.NEGATIVE_INFINITY;
  const c = 10 * best;
  for (let lag = Math.round(c * 0.95); lag <= Math.round(c * 1.05) && lag < n; lag++) {
    p10 = Math.max(p10, r(lag));
  }
  return { periodicity: r(top), periodicity10: p10, periodHz: fs / best };
}

export interface Tone {
  periodicity: number;
  periodicity10: number;
  periodHz: number | null;
  /** The same three numbers for each 2 s window, in time order. */
  windowPeriodicity: number[];
  windowPeriodicity10: number[];
  windowPeriodHz: (number | null)[];
}

export function tone(left: Float64Array, right: Float64Array, fs: number, win = 2): Tone {
  const x = mono(left, right);
  const w = Math.round(win * fs);
  const windows: Periodicity[] = [];
  for (let k = 0; (k + 1) * w <= x.length; k++) {
    windows.push(periodicity(x.subarray(k * w, (k + 1) * w), fs));
  }
  return {
    periodicity: median(windows.map((p) => p.periodicity)),
    periodicity10: median(windows.map((p) => p.periodicity10)),
    periodHz: median(windows.map((p) => p.periodHz ?? Number.NaN)),
    windowPeriodicity: windows.map((p) => p.periodicity),
    windowPeriodicity10: windows.map((p) => p.periodicity10),
    windowPeriodHz: windows.map((p) => p.periodHz),
  };
}

// ---------------------------------------------------------------------------------------
// Melody: notes from the pitch tap and the gate tap.

export interface Melody {
  voice: string;
  pitchFrom: string;
  gateFrom: string | null;
  noteCount: number;
  notes: [number, number, number][];
  notesPerSecond: number;
  distinctPitches: number;
  rangeSemitones: number;
  /** [interval, count] pairs, smallest interval first. */
  intervalsSemitones: [number, number][];
  intervalsSteps: [number, number][];
  pitchChangesWithinNote: number;
  pitchChangesPerNote: number;
  /** Mean over notes of how far (semitones, max − min) the pitch moves while it sounds. */
  pitchSpreadWithinNote: number;
  scaleRunShare: number;
  /** The longest scale run, in pitches (a keyboard phrase's "G F E" is 3). */
  longestScaleRun: number;
  scaleRunShareOnsets: number;
}

/** A stretch of constant rounded MIDI pitch, in samples. */
interface Stretch {
  start: number;
  end: number;
  midi: number;
}

/** How far (semitones) the pitch may wander and still count as one steady pitch. */
const STEADY_SEMITONES = 0.15;

/**
 * The steady stretches of [from, to): runs of at least `minLen` samples where the pitch
 * stays within STEADY_SEMITONES of the run's first value, each labelled with its nearest
 * MIDI note. The moving part of a glide is no steady stretch, so a keyboard's glide is not
 * counted as notes; a quantizer's steps are (they are exactly constant between jumps).
 */
function steadyStretches(midi: Float64Array, from: number, to: number, minLen: number): Stretch[] {
  const out: Stretch[] = [];
  let s = from;
  for (let i = from + 1; i <= to; i++) {
    if (i === to || Math.abs(midi[i]! - midi[s]!) > STEADY_SEMITONES) {
      if (i - s >= minLen) {
        const m = Math.round(midi[s]!);
        const last = out[out.length - 1];
        if (last !== undefined && last.midi === m && last.end === s) last.end = i;
        else out.push({ start: s, end: i, midi: m });
      }
      s = i;
    }
  }
  return out;
}

/**
 * Scale runs in `seq` (MIDI numbers): stretches of ≥ 3 pitches joined by one-step moves in
 * the same direction. Returns the share of the items inside a run, and the longest run
 * (in pitches; 0 if none).
 */
export function scaleRuns(
  seq: readonly number[],
  stepOf: (a: number, b: number) => number,
): { share: number; longest: number } {
  if (seq.length < 3) return { share: 0, longest: 0 };
  let longest = 0;
  const inRun = new Array<boolean>(seq.length).fill(false);
  // moves[i] = +1 / −1 for a one-step move from seq[i] to seq[i+1], else 0
  const moves = seq.slice(1).map((b, i) => {
    const s = stepOf(seq[i]!, b);
    return s === 1 || s === -1 ? s : 0;
  });
  let i = 0;
  while (i < moves.length) {
    if (moves[i] === 0) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < moves.length && moves[j + 1] === moves[i]) j++;
    // moves i..j are same-direction steps: they join pitches i..j+1
    const pitches = j - i + 2;
    if (pitches >= 3) {
      for (let k = i; k <= j + 1; k++) inRun[k] = true;
      longest = Math.max(longest, pitches);
    }
    i = j + 1;
  }
  return { share: inRun.filter(Boolean).length / seq.length, longest };
}

/** A note keeps sounding after its gate falls while its Envelope is above this (−20 dB). */
export const TAIL_LEVEL = 0.1;

export function melody(
  v: VoiceTaps,
  pitch: Float64Array,
  gate: Float64Array | null,
  fs: number,
  env: Float64Array | null = null,
): Melody {
  const n = pitch.length;
  const midi = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const q = Math.min(1, Math.max(0, pitch[i]!));
    midi[i] = v.midiMin + q * (v.midiMax - v.midiMin);
  }
  const minLen = Math.round(0.03 * fs);
  // the notes: gate high stretches, or (no gate) stable pitch stretches
  const spans: [number, number][] = [];
  if (gate !== null) {
    let on = -1;
    for (let i = 0; i <= n; i++) {
      const high = i < n && gate[i]! >= 0.5;
      if (high && on < 0) on = i;
      if (!high && on >= 0) {
        spans.push([on, i]);
        on = -1;
      }
    }
    // A note sounds on through its release tail (Envelope above TAIL_LEVEL), up to the
    // next onset: pitch moves there are heard too.
    if (env !== null) {
      for (let k = 0; k < spans.length; k++) {
        const limit = k + 1 < spans.length ? spans[k + 1]![0] : n;
        let e = spans[k]![1];
        while (e < limit && env[e]! >= TAIL_LEVEL) e++;
        spans[k]![1] = e;
      }
    }
  } else {
    for (const s of steadyStretches(midi, 0, n, minLen)) spans.push([s.start, s.end]);
  }
  const notes: [number, number, number][] = []; // [onset s, MIDI, sounding s]
  const heard: number[] = []; // onsets and changes within notes, in order
  const onsets: number[] = [];
  const spread: number[] = []; // per note: max − min of the pitch, semitones
  let changes = 0;
  for (const [a, b] of spans) {
    // The note's pitch: its first steady stretch (after a glide or a quantizer's settling);
    // a note with no steady stretch (the pitch slides all the time) takes its first sample.
    const st = steadyStretches(midi, a, b, minLen);
    const m0 = st[0]?.midi ?? Math.round(midi[a]!);
    notes.push([a / fs, m0, (b - a) / fs]);
    onsets.push(m0);
    heard.push(m0);
    let last = m0;
    for (const s of st) {
      if (s.midi !== last) {
        changes++;
        heard.push(s.midi);
        last = s.midi;
      }
    }
    // how far the pitch wanders while the note sounds, from its first steady sample
    let lo = Number.POSITIVE_INFINITY;
    let hi = Number.NEGATIVE_INFINITY;
    for (let i = st[0]?.start ?? a; i < b; i++) {
      lo = Math.min(lo, midi[i]!);
      hi = Math.max(hi, midi[i]!);
    }
    spread.push(hi - lo);
  }
  const distinct = [...new Set(heard)].sort((a, b) => a - b);
  const index = new Map(distinct.map((m, i) => [m, i]));
  const stepOf = (a: number, b: number) => index.get(b)! - index.get(a)!;
  const semis = new Map<number, number>();
  const steps = new Map<number, number>();
  for (let i = 1; i < heard.length; i++) {
    const ds = heard[i]! - heard[i - 1]!;
    const dk = stepOf(heard[i - 1]!, heard[i]!);
    semis.set(ds, (semis.get(ds) ?? 0) + 1);
    steps.set(dk, (steps.get(dk) ?? 0) + 1);
  }
  const runs = scaleRuns(heard, stepOf);
  const sortKeys = (o: Map<number, number>) => [...o.entries()].sort((x, y) => x[0] - y[0]);
  return {
    voice: v.voice,
    pitchFrom: v.pitchRef,
    gateFrom: v.gateRef,
    noteCount: notes.length,
    notes: notes.slice(0, 60),
    notesPerSecond: notes.length / (n / fs),
    distinctPitches: distinct.length,
    rangeSemitones: distinct.length > 0 ? distinct[distinct.length - 1]! - distinct[0]! : 0,
    intervalsSemitones: sortKeys(semis),
    intervalsSteps: sortKeys(steps),
    pitchChangesWithinNote: changes,
    pitchChangesPerNote: notes.length > 0 ? changes / notes.length : 0,
    pitchSpreadWithinNote: mean(spread),
    scaleRunShare: runs.share,
    longestScaleRun: runs.longest,
    scaleRunShareOnsets: scaleRuns(onsets, stepOf).share,
  };
}

// ---------------------------------------------------------------------------------------
// Everything for one patch.

export interface TuneReport {
  patch: string;
  seconds: number;
  keys: boolean;
  level: {
    lufs: number | null;
    peakDb: number;
    crestDb: number;
    overKneeShare: number;
    lra: number;
  };
  harshness: Harshness;
  change: Change;
  tone: Tone;
  melody: Melody[];
}

export function tune(
  name: string,
  patch: PatchDocument,
  catalog: CatalogDocument,
  opts: { seconds: number; keys?: boolean },
): TuneReport {
  const fs = AUDIT_RATE;
  const keys = opts.keys === true || waitsForKeys(patch, catalog);
  const voices = voiceTaps(patch);
  const tapRefs = [
    ...new Set(voices.flatMap((v) => [v.pitchRef, v.gateRef, v.envRef].filter((x) => x !== null))),
  ];
  const tap = (ref: string | null) => (ref === null ? null : r.taps.get(ref)!);
  const r = renderTapped(patch, catalog, { seconds: opts.seconds, sampleRate: fs, keys, tapRefs });
  const m = measure(r.left, r.right, fs);
  let ss = 0;
  for (let i = 0; i < r.left.length; i++) ss += r.left[i]! ** 2 + r.right[i]! ** 2;
  const rms = Math.sqrt(ss / (2 * r.left.length));
  return {
    patch: name,
    seconds: opts.seconds,
    keys,
    level: {
      lufs: m.lufs,
      peakDb: 20 * Math.log10(m.peak),
      crestDb: 20 * Math.log10(m.peak / rms),
      overKneeShare: m.overKnee / (2 * r.left.length),
      lra: m.lra,
    },
    harshness: harshness(r.left, r.right, fs),
    change: change(r.left, r.right, fs),
    tone: tone(r.left, r.right, fs),
    melody: voices.map((v) => melody(v, tap(v.pitchRef)!, tap(v.gateRef), fs, tap(v.envRef))),
  };
}

// The knee is the Output box's; exported here so a reader of the report finds it.
export { KNEE };

/**
 * JSON with objects on several lines and short arrays (of numbers, or of arrays of
 * numbers: the notes, the windows) on one line each, so the report fits on a screen.
 */
export function pretty(x: unknown, indent = ""): string {
  const flat = (y: unknown): boolean =>
    y === null || typeof y !== "object" || (Array.isArray(y) && y.every(flat));
  if (Array.isArray(x) && x.every(flat)) return JSON.stringify(x);
  if (x === null || typeof x !== "object") return JSON.stringify(x);
  const inner = `${indent}  `;
  if (Array.isArray(x))
    return `[\n${x.map((y) => inner + pretty(y, inner)).join(",\n")}\n${indent}]`;
  const entries = Object.entries(x).filter(([, v]) => v !== undefined);
  return `{\n${entries.map(([k, v]) => `${inner}${JSON.stringify(k)}: ${pretty(v, inner)}`).join(",\n")}\n${indent}}`;
}

// ---------------------------------------------------------------------------------------
// The command line (only when this file is run, not when a test imports it).

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      seconds: { type: "string", default: "40" },
      keys: { type: "boolean", default: false },
    },
  });
  const file = positionals[0];
  if (file === undefined) {
    console.error(
      "usage: node apps/web/scripts/audit/tune.ts <patch.json> [--seconds 40] [--keys]",
    );
    process.exit(2);
  }
  const { readCatalog } = await import("@chaotic-sound/engine/node");
  const patch = JSON.parse(readFileSync(file, "utf8")) as PatchDocument;
  const report = tune(file, patch, readCatalog(), {
    seconds: Number(values.seconds),
    keys: values.keys,
  });
  console.log(pretty(round3(report)));
}
