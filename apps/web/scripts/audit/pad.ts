/// <reference types="node" />
/**
 * The pad, measured (ADR 0053, point 11): plays the pad of a preset offline, with the engine
 * of the page and the settings of `pad/plan.ts` sent live as the page sends them, and says how
 * loud each place is and how different it sounds.
 *
 *   npm run pad -- <presetId> [<presetId> ...] [--seconds 10]     compact JSON
 *   npm run pad -- --all [--jobs 3]       every preset, and docs/studies/pad-audit.md
 *                                         (jobs: how many processes share the work)
 *
 * The exit code is 1 when something breaks a rule. One preset takes about 10 s of computing
 * (a big patch 20 s), all of them about 10 minutes, and longer on a busy computer: for --all
 * use `caffeinate -is`.
 *
 * WHAT IS PLAYED
 *
 * Each place is a render of its own: 1 s at home, the move (a tap: the knobs glide for 45 ms),
 * 1 s that is not measured while the old sound rings out, and then `--seconds` of sound that
 * is. The places are home, the four edges (one axis at its end, the other at home), the four
 * corners, each switch at home, and all switches together at the two loudest corners.
 *
 * Along an axis of notes every note is tried too, with the switches off and with all of them
 * on: a reverb makes some steady notes several LU louder than their neighbours. That is one
 * render in which the finger jumps from note to note; a note that seems loud there is measured
 * like the other places and appears among them ("note 3 of 7 from the left").
 *
 * On a pad with keys the finger plays at every place: a held note, a slide over two more keys
 * and back, a tap, a rest (`playKeys`). A patch that waits for keys on a pad without keys gets
 * the audit's phrase, and a verdict.
 *
 * The sweep is a finger that crosses the whole pad in 4 s, 60 positions a second, through the
 * page's glide. Clicks are counted by the audit's detector (measure.ts, `clicks`: a sample
 * where the waveform breaks, 8 times sharper than the 20 ms around it). `clicksAtRest` is how
 * many the most clicking place makes by itself in the same time (a square wave "clicks"); more
 * than that plus 2 is a verdict: 3 clicks where nothing clicks at rest. Steps of 0.01 added to a
 * Lorenz, a Rossler and a Chua voice were all found; a noisy or very bright sound can hide one.
 *
 * READING A REPORT: `overHome` is in LU, `took` in seconds of waiting. A place's `change` is its
 * difference from home: an edge far under 1 says that this half of the axis does nothing, even
 * when the axis as a whole passes (no rule, but worth mending).
 *
 * THE DIFFERENCE, one number for two sounds
 *
 * Eight parts, each divided by the amount that is clearly heard when nothing else changes
 * (`UNITS`), then added as the sides of a right triangle (root of the sum of squares):
 *
 *   loudnessLu      2.5 LU    integrated loudness
 *   colourDb        3 dB      tune.ts's distance between third-octave spectra, after making
 *                             both equally loud
 *   onsetsOctaves   1 octave  onsets per second (the level rises 6 dB in 60 ms), as a ratio:
 *                             1 = twice as many
 *   pulseDb         2 dB      how much the level moves (standard deviation of 25 ms windows)
 *   motionOctaves   0.5       how fast the colour moves (from one tenth of a second to the next)
 *   tone            0.25      periodicity10 of tune.ts: 1 = a steady tone, lower = chaos
 *   width           0.15      share of the power that is not the same in both ears
 *   semitones       2         how far the lines of the spectrum have moved, all together
 *
 * `parts` in the report lists the ones that matter, in their own units. 1 or more in total is
 * CLEARLY HEARD (`CLEAR`).
 *
 * CALIBRATION (2027-01-01, automatic pads, 10 s)
 *
 *   must be under 1:  the same render twice 0; another orbit of the same patch (new seeds; 120
 *                     pairs from 40 presets) 0.37 in the middle, 0.80 at the 95th percentile,
 *                     1.6 at most (noise_or_chaos; twins, which is about its seeds); 10 cents
 *                     0.1–0.6 on steady voices.
 *   on the border:    one semitone 0.6–1.1; 3 dB softer 1.2; tonality 0.5 → 0 1.25.
 *   must be over 1:   three semitones 2.3–3.2; an octave 7–8; a filter closed from 0.5 to 0.3
 *                     1.5–3.6, and over its whole way (0.3 to 0.95) 1.9–2.8 in two presets;
 *                     a reverb taken away 1.5–4.2; raw to pure 7.7 in the middle.
 *
 * With 5 s instead of 10 the 95th percentile of "another orbit" is 1.2, over the threshold:
 * that is why 10 s is the default. Some patches wander more than others, so `wander` gives
 * the preset's own number (home against home with new seeds), and an axis or switch must also
 * be 1.5 times that.
 *
 * WHAT IT CANNOT HEAR
 *
 * Whether a place is beautiful, in tune with the rest, or what the word on the axis says. A
 * difference that comes slower than 10 s (a long modulator). The order of the notes: another
 * melody with the same notes at the same pace is "the same". Small changes in the high
 * frequencies: opening a filter over a voice with nothing up there is under 0.6, and it is
 * about that much to the ear. And it can be fooled by chance near 1: between 0.8 and 1.3,
 * listen.
 */

import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  Catalog,
  type CatalogDocument,
  Engine,
  normalizePatch,
  type ParamValue,
  type PatchDocument,
} from "@chaotic-sound/engine";
import { phraseEvents } from "../../src/booth/phrase.ts";
import { glideStep } from "../../src/pad/glide.ts";
import {
  type Axis,
  homePoint,
  isOn,
  type KnobDefault,
  noteAt,
  ownValue,
  type PadSpec,
  type Point,
  padFor,
  settingsAt,
} from "../../src/pad/plan.ts";
import {
  AUDIT_RATE,
  clicks,
  gatedLoudness,
  KNEE,
  kWeight,
  stepEnergies,
  welch,
} from "./measure.ts";
import { collectPatches, waitsForKeys } from "./render.ts";
import { round3, spectralDistanceDb, thirdOctavesDb, tone } from "./tune.ts";

const FS = AUDIT_RATE;
/** The page moves the knobs once per animation frame: 60 times a second. */
const FRAME = FS / 60;

// ---------------------------------------------------------------------------------------
// The hand: the page's player (src/pad/player.ts) without a page.

/** What a render needs to know about a preset and its pad. */
export interface Played {
  doc: PatchDocument;
  pad: PadSpec;
  catalog: Catalog;
  knobDefault: KnobDefault;
  /** The patch waits for keys and the pad has none: the audit's phrase plays them. */
  phrase: boolean;
}

/**
 * The same steps as player.ts, on an engine that renders offline: note steps are sent when
 * the finger moves, knobs follow it with the glide, and a setting is sent only when it
 * changes. (player.ts itself cannot be used here: it needs the page's stores and its audio.)
 */
class Hand {
  private readonly engine: Engine;
  private readonly p: Played;
  private readonly sent = new Map<string, ParamValue>();
  private at: Point;
  private knobs: Point;
  private held: { box: string; note: number } | null = null;

  constructor(engine: Engine, p: Played) {
    this.engine = engine;
    this.p = p;
    this.at = homePoint(p.pad);
    this.knobs = this.at;
  }

  private tell(box: string, param: string, value: ParamValue): void {
    const key = `${box}.${param}`;
    const before = this.sent.get(key) ?? ownValue(this.p.doc, box, param, this.p.knobDefault);
    if (before === value) return;
    this.sent.set(key, value);
    this.engine.setParam(box, param, value);
  }

  private settings() {
    const { doc, pad, knobDefault } = this.p;
    return {
      // The notes of the place under the finger, and the knobs of the place they have reached.
      notes: settingsAt(doc, pad, this.at, knobDefault).filter((s) => s.param === "note"),
      knobs: settingsAt(doc, pad, this.knobs, knobDefault).filter((s) => s.param !== "note"),
    };
  }

  /** Move the finger. With `touching`, the key under it sounds (if the pad has keys). */
  moveTo(at: Point, touching: boolean): void {
    this.at = at;
    for (const s of this.settings().notes) this.tell(s.box, s.param, s.value);
    const key = touching ? noteAt(this.p.pad, at) : null;
    if (key === null || (this.held?.box === key.box && this.held.note === key.note)) return;
    // The new note first, then the old one goes: legato, as play/held.ts does.
    this.engine.noteOn(key.box, key.note);
    if (this.held !== null) this.engine.noteOff(this.held.box, this.held.note);
    this.held = key;
  }

  lift(): void {
    if (this.held !== null) this.engine.noteOff(this.held.box, this.held.note);
    this.held = null;
  }

  press(lit: readonly boolean[]): void {
    this.p.pad.switches.forEach((sw, i) => {
      for (const t of sw.sets) this.tell(t.box, t.param, lit[i] ? t.on : t.off);
    });
  }

  /** One animation frame (1/60 s) has passed. */
  tick(): void {
    this.knobs = glideStep(this.knobs, this.at, 1000 / 60);
    for (const s of this.settings().knobs) this.tell(s.box, s.param, s.value);
  }
}

// ---------------------------------------------------------------------------------------
// Renders.

export interface Stereo {
  left: Float64Array;
  right: Float64Array;
}

/** A finger on the pad at time `t` (seconds from the first move), or null: no finger. */
type Path = (t: number) => Point | null;

/** Seconds at home before the pad moves, as a visitor hears the preset first. */
const HOME_S = 1;
/** Seconds after the move that are not measured: the old sound rings out. */
const SETTLE_S = 1;

export function renderHand(
  p: Played,
  opts: {
    path: Path;
    /** Which switches are on at time `t` (from the first move, as for the path). */
    lit: (t: number) => readonly boolean[];
    seconds: number;
    /** Seconds before the first move. */
    moveAt?: number;
  },
): Stereo {
  const engine = new Engine({ maxFrames: FRAME });
  engine.load(p.doc, p.catalog, FS);
  for (const b of p.doc.blocks) {
    const ui = b.ui as { muted?: unknown } | undefined;
    if (ui?.muted === true && b.type !== "output") engine.setMuted(b.id, true);
  }
  const hand = new Hand(engine, p);
  const frames = Math.round(opts.seconds * 60);
  const left = new Float64Array(frames * FRAME);
  const right = new Float64Array(frames * FRAME);
  const keyboards = p.doc.blocks.filter((b) => b.type === "keyboard").map((b) => b.id);
  const phrase = p.phrase ? phraseEvents(opts.seconds) : [];
  let next = 0;
  const moveAt = Math.round((opts.moveAt ?? HOME_S) * 60);
  for (let f = 0; f < frames; f++) {
    while (next < phrase.length && phrase[next]!.at <= f / 60) {
      const e = phrase[next++]!;
      for (const id of keyboards) engine[e.type](id, e.note);
    }
    if (f >= moveAt) {
      const t = (f - moveAt) / 60;
      hand.press(opts.lit(t));
      const at = opts.path(t);
      if (at === null) hand.lift();
      else hand.moveTo(at, true);
      hand.tick();
    }
    const a = f * FRAME;
    engine.process(FRAME, left.subarray(a, a + FRAME), right.subarray(a, a + FRAME));
  }
  return { left, right };
}

const hasKeys = (axis: Axis): boolean => axis.moves.some((m) => m.kind === "keys");

/** The seconds of one round of `playKeys`. */
const ROUND_S = 2.5;

/**
 * A finger that plays the keys around `at`: a note held for 0.7 s, a slide over two more
 * cells toward the middle of the pad and back (0.15 s each), up at 1.5 s; then a tap on the
 * first key, and a rest. On a pad without keys the finger just stays.
 */
export function playKeys(pad: PadSpec, at: Point): Path {
  const along = hasKeys(pad.x) ? "x" : hasKeys(pad.y) ? "y" : null;
  if (along === null) return () => at;
  const move = pad[along].moves.find((m) => m.kind === "keys")!;
  const cell = 1 / (move.kind === "keys" ? move.notes.length : 1);
  // From the middle of the cell, so that the finger is never on a border.
  const first = Math.min(1 - cell / 2, (Math.floor(at[along] / cell) + 0.5) * cell);
  const inward = first < 0.5 ? cell : -cell;
  return (t) => {
    const s = t % ROUND_S;
    const on = (cells: number): Point => ({ ...at, [along]: first + cells * inward });
    if (s < 0.7) return on(0);
    if (s < 0.85) return on(1);
    if (s < 1.0) return on(2);
    if (s < 1.15) return on(1);
    if (s < 1.5) return on(0);
    if (s >= 1.7 && s < 2.0) return on(0);
    return null;
  };
}

/** Cut a stretch (seconds) out of a render. */
export const cut = (r: Stereo, from: number, to: number): Stereo => ({
  left: r.left.subarray(Math.round(from * FS), Math.round(to * FS)),
  right: r.right.subarray(Math.round(from * FS), Math.round(to * FS)),
});

/** The patch with another orbit: every box that starts from a seed gets a new one. */
export function reseeded(doc: PatchDocument, k: number): PatchDocument {
  const seeded = new Set(["dynamical", "chaos", "noise"]);
  return {
    ...doc,
    blocks: doc.blocks.map((b, i) =>
      seeded.has(b.type) ? { ...b, params: { ...b.params, seed: 7919 * k + 31 * i } } : b,
    ),
  };
}

// ---------------------------------------------------------------------------------------
// What a stretch sounds like, in numbers.

export interface Sound {
  /** Integrated loudness; −∞ for silence. */
  lufs: number;
  peak: number;
  dc: number;
  clicks: number;
  /** Power per third of an octave, dB. */
  bands: number[];
  /** The spectrum's lines without its overall shape, every quarter of a semitone. */
  lines: Float64Array;
  onsetsPerS: number;
  /** Standard deviation of the level of 25 ms windows, dB. */
  pulseDb: number;
  /** See `motion`. */
  motionDb: number;
  /** periodicity10 of tune.ts: 1 = a steady tone, lower = chaos or noise. */
  tone: number;
  /** Share of the power that differs between the ears: 0 = mono, 0.5 = two separate sounds. */
  width: number;
}

const SPECTRUM_N = 1 << 15;
/** Steps of the fine spectrum per octave (a quarter of a semitone). */
const LINES_PER_OCTAVE = 48;

/**
 * The fine spectrum from 40 Hz to 10 kHz on a logarithmic axis, in dB, minus its own average
 * over an octave. What is left are the lines (harmonics): a note that moves shifts them, and
 * a filter, which bends the overall shape, does not.
 */
function spectrumLines(power: Float64Array): Float64Array {
  const df = FS / SPECTRUM_N;
  const sum = new Float64Array(power.length + 1);
  for (let k = 0; k < power.length; k++) sum[k + 1] = sum[k]! + power[k]!;
  const upTo = (hz: number): number => {
    const k = hz / df + 0.5;
    const i = Math.floor(k);
    return sum[i]! + (k - i) * (sum[i + 1]! - sum[i]!);
  };
  const n = Math.floor(8 * LINES_PER_OCTAVE);
  const db = new Float64Array(n);
  const half = 2 ** (0.5 / LINES_PER_OCTAVE);
  for (let i = 0; i < n; i++) {
    const f = 40 * 2 ** (i / LINES_PER_OCTAVE);
    db[i] = 10 * Math.log10((upTo(f * half) - upTo(f / half)) / (f * (half - 1 / half)) + 1e-20);
  }
  const floor = Math.max(...db) - 50;
  for (let i = 0; i < n; i++) db[i] = Math.max(db[i]!, floor);
  const w = LINES_PER_OCTAVE / 2;
  return db.map((v, i) => {
    const part = db.subarray(Math.max(0, i - w), Math.min(n, i + w + 1));
    return v - part.reduce((a, b) => a + b, 0) / part.length;
  });
}

/** Loudness of 25 ms windows every 10 ms (dB, K-weighted), floored 35 dB under the loudest. */
function envelopeDb(r: Stereo): Float64Array {
  const hop = 0.01 * FS;
  const win = 0.025 * FS;
  const l = kWeight(r.left);
  const q = kWeight(r.right);
  const sum = new Float64Array(l.length + 1);
  for (let i = 0; i < l.length; i++) sum[i + 1] = sum[i]! + l[i]! ** 2 + q[i]! ** 2;
  const n = Math.max(0, Math.floor((l.length - win) / hop) + 1);
  const db = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    db[k] = 10 * Math.log10((sum[k * hop + win]! - sum[k * hop]!) / win + 1e-12);
  }
  const sorted = [...db].sort((a, b) => a - b);
  const top = sorted[Math.floor(0.98 * (n - 1))] ?? -120;
  return db.map((v) => Math.max(v, top - 35));
}

/** An onset: the level rises by this much (dB) within 60 ms, … */
const ONSET_DB = 6;
/** …at least this long (in steps of 10 ms) after the one before. */
const ONSET_GAP = 9;

function onsets(db: Float64Array): number {
  let count = 0;
  let last = -ONSET_GAP;
  for (let k = 1; k < db.length; k++) {
    if (k - last < ONSET_GAP) continue;
    let low = db[k]!;
    for (let j = Math.max(0, k - 6); j < k; j++) low = Math.min(low, db[j]!);
    if (db[k]! - low >= ONSET_DB) {
      count++;
      last = k;
    }
  }
  return count;
}

/**
 * How restless the colour is: the mean distance (dB) between the band spectra of successive
 * tenths of a second. A held tone is under 1; a melody or a chaotic voice 3 and more.
 */
function motion(r: Stereo): number {
  const hop = 0.1 * FS;
  const size = 4096;
  const spectra: number[][] = [];
  for (let a = 0; a + size <= r.left.length; a += hop) {
    const power = welch(r.left.subarray(a, a + size), r.right.subarray(a, a + size), size);
    spectra.push(thirdOctavesDb(power, size, FS));
  }
  // A gap between notes is no colour: floored well under the loudest band of the stretch.
  const floor = Math.max(...spectra.map((s) => Math.max(...s))) - 40;
  const floored = spectra.map((s) => s.map((v) => Math.max(v, floor)));
  let sum = 0;
  for (let k = 1; k < floored.length; k++) {
    sum += spectralDistanceDb(floored[k - 1]!, floored[k]!);
  }
  return sum / Math.max(1, floored.length - 1);
}

const peakOf = (r: Stereo): number =>
  r.left.reduce((m, v, i) => Math.max(m, Math.abs(v), Math.abs(r.right[i]!)), 0);

export function hear(r: Stereo): Sound {
  const n = r.left.length;
  let sumL = 0;
  let sumR = 0;
  let middle = 0;
  let side = 0;
  for (let i = 0; i < n; i++) {
    middle += (r.left[i]! + r.right[i]!) ** 2;
    side += (r.left[i]! - r.right[i]!) ** 2;
    sumL += r.left[i]!;
    sumR += r.right[i]!;
  }
  const power = welch(r.left, r.right, SPECTRUM_N);
  const env = envelopeDb(r);
  const mean = env.reduce((a, b) => a + b, 0) / env.length;
  return {
    lufs: gatedLoudness(stepEnergies(r.left, r.right, FS)),
    peak: peakOf(r),
    dc: Math.max(Math.abs(sumL / n), Math.abs(sumR / n)),
    clicks: clicks(r.left, r.right, FS).length,
    bands: thirdOctavesDb(power, SPECTRUM_N, FS),
    lines: spectrumLines(power),
    onsetsPerS: onsets(env) / (n / FS),
    pulseDb: Math.sqrt(env.reduce((a, b) => a + (b - mean) ** 2, 0) / env.length),
    motionDb: motion(r),
    tone: tone(r.left, r.right, FS).periodicity10,
    width: middle + side > 0 ? side / (middle + side) : 0,
  };
}

// ---------------------------------------------------------------------------------------
// How different two sounds are.

/** Correlation of two line spectra when the second is moved down by `shift` steps. */
function match(a: Float64Array, b: Float64Array, shift: number): number {
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = Math.max(0, -shift); i < a.length && i + shift < b.length; i++) {
    const x = a[i]!;
    const y = b[i + shift]!;
    ab += x * y;
    aa += x * x;
    bb += y * y;
  }
  return aa > 0 && bb > 0 ? ab / Math.sqrt(aa * bb) : 0;
}

/** The move must line the two spectra up this well (a correlation), … */
const PITCH_MATCH = 0.5;
/** …and this much better than no move at all. */
const PITCH_GAIN = 0.15;

/**
 * How far, in semitones, the lines of spectrum `b` have moved against those of `a`: the shift
 * (up to two and a half octaves) that lines them up best, or 0 when no shift does.
 */
export function pitchMove(a: Float64Array, b: Float64Array): number {
  const still = match(a, b, 0);
  let best = 0;
  let top = still;
  const reach = 2.5 * LINES_PER_OCTAVE;
  for (let shift = -reach; shift <= reach; shift++) {
    const c = match(a, b, shift);
    if (c > top) {
      top = c;
      best = shift;
    }
  }
  return top >= PITCH_MATCH && top - still >= PITCH_GAIN ? (12 * best) / LINES_PER_OCTAVE : 0;
}

export interface Difference {
  /** The one number (see the header): 1 and more is clearly heard. */
  total: number;
  /** Which parts make it, each in its own unit (see UNITS), the largest first. */
  parts: Partial<Record<keyof typeof UNITS, number>>;
}

/** How much of each part is clearly heard when nothing else changes (see the header). */
export const UNITS = {
  loudnessLu: 2.5,
  colourDb: 3,
  onsetsOctaves: 1,
  pulseDb: 2,
  motionOctaves: 0.5,
  tone: 0.25,
  width: 0.15,
  semitones: 2,
} as const;

/** From this total on, a difference is clearly heard. */
export const CLEAR = 1;

/** For ratios: halving and doubling count the same. `rest` keeps "none" from being infinite. */
const octaves = (a: number, b: number, rest: number): number =>
  Math.abs(Math.log2((b + rest) / (a + rest)));

export function difference(a: Sound, b: Sound): Difference {
  const silent = (x: Sound): boolean => x.lufs < SILENT;
  if (silent(a) || silent(b)) {
    const total = silent(a) && silent(b) ? 0 : 99;
    return { total, parts: total > 0 ? { loudnessLu: 99 } : {} };
  }
  const louder = b.lufs - a.lufs;
  const all: Record<keyof typeof UNITS, number> = {
    loudnessLu: Math.abs(louder),
    // At the same loudness, so that a change of level is not counted twice.
    colourDb: spectralDistanceDb(
      a.bands,
      b.bands.map((v) => v - louder),
    ),
    onsetsOctaves: octaves(a.onsetsPerS, b.onsetsPerS, 1),
    pulseDb: Math.abs(b.pulseDb - a.pulseDb),
    motionOctaves: octaves(a.motionDb, b.motionDb, 0.3),
    tone: Math.abs(b.tone - a.tone) || 0,
    width: Math.abs(b.width - a.width),
    semitones: Math.abs(pitchMove(a.lines, b.lines)),
  };
  const names = Object.keys(UNITS) as (keyof typeof UNITS)[];
  const share = (n: keyof typeof UNITS): number => all[n] / UNITS[n];
  const total = Math.sqrt(names.reduce((sum, n) => sum + share(n) ** 2, 0));
  const parts = names
    .filter((n) => share(n) >= 0.3)
    .sort((m, n) => share(n) - share(m))
    .map((n) => [n, all[n]]);
  return { total, parts: Object.fromEntries(parts) };
}

// ---------------------------------------------------------------------------------------
// One preset.

/** A preset ready to be played, or null when nothing in it can be moved. */
export function prepare(
  patch: PatchDocument,
  written: PadSpec | undefined,
  document: CatalogDocument,
): Played | null {
  const catalog = new Catalog(document);
  const knobDefault: KnobDefault = (system, onRoute) =>
    catalog.get(system).forRange(onRoute ? "route" : "chaos").uDefault;
  const doc = normalizePatch(patch);
  const pad = padFor(doc, written, knobDefault);
  if (pad === null) return null;
  const phrase = !hasKeys(pad.x) && !hasKeys(pad.y) && waitsForKeys(doc, document);
  return { doc, pad, catalog, knobDefault, phrase };
}

/** The switches as the patch has them. */
export const atHome = (p: Played): boolean[] =>
  p.pad.switches.map((s) => isOn(p.doc, s, p.knobDefault));

/** Render a place of the pad (after a second at home) and cut out the part to measure. */
function renderPlace(p: Played, at: Point, lit: readonly boolean[], seconds: number): Stereo {
  const all = HOME_S + SETTLE_S + seconds;
  const r = renderHand(p, { path: playKeys(p.pad, at), lit: () => lit, seconds: all });
  return cut(r, HOME_S + SETTLE_S, all);
}

/** Below this (LUFS) a place counts as silent. */
const SILENT = -50;
/** What the rules allow (ADR 0053, point 11), in LU against home and in LUFS. */
export const RULES = {
  underHomeLu: 9,
  overHomeLu: 4,
  loudestLufs: -11,
  dc: 0.01,
  /** The last third of a place may not be this much quieter than the whole (it dies away). */
  tailLu: 20,
} as const;

const SWEEP_S = 4;
/**
 * A finger that crosses the whole pad in four seconds, without leaving the glass: from corner
 * to corner along both diagonals, the top edge and the bottom edge.
 */
const SWEEP: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
  { x: 1, y: 0 },
  { x: 0, y: 0 },
];
function sweepPath(t: number): Point {
  const legs = SWEEP.length - 1;
  const s = Math.min(t / SWEEP_S, 1) * legs;
  const leg = Math.min(legs - 1, Math.floor(s));
  const [a, b] = [SWEEP[leg]!, SWEEP[leg + 1]!];
  const along = s - leg;
  return { x: a.x + along * (b.x - a.x), y: a.y + along * (b.y - a.y) };
}

export interface Place {
  lufs: number | null;
  /** LU over (+) or under (−) home. */
  overHome: number | null;
  peak: number;
  dc: number;
  /** How different it sounds from home (Difference.total). */
  change: number;
  clicks: number;
}

export interface PadReport {
  preset: string;
  pad: { x: string; y: string; switches: string[]; written: boolean };
  /** Who plays the keys: the finger, the audit's phrase, or nobody (the patch has no keys). */
  keys: "finger" | "phrase" | "none";
  seconds: number;
  places: Record<string, Place>;
  /** The difference between two orbits of the preset at home: what chance alone does. */
  wander: Difference;
  /** From one end of the axis to the other. */
  axes: { x: Difference; y: Difference };
  /** From off to on, at home. */
  switches: Record<string, Difference>;
  sweep: { clicks: number; clicksAtRest: number; peak: number };
  verdicts: string[];
  /** Wall-clock seconds of all this. */
  took: number;
}

/** Measure the pad of one preset. Null: nothing in the patch can be moved. */
export function measurePad(
  preset: string,
  patch: PatchDocument,
  written: PadSpec | undefined,
  document: CatalogDocument,
  seconds = 10,
): PadReport | null {
  const t0 = performance.now();
  const p = prepare(patch, written, document);
  if (p === null) return null;
  const { pad } = p;
  const home = homePoint(pad);
  const off = atHome(p);

  const sounds = new Map<string, Sound>();
  const tails = new Map<string, number>();
  const listen = (name: string, at: Point, lit: readonly boolean[]): Sound => {
    const r = renderPlace(p, at, lit, seconds);
    const s = hear(r);
    sounds.set(name, s);
    tails.set(
      name,
      gatedLoudness(stepEnergies(r.left, r.right, FS), Math.floor((20 * seconds) / 3)),
    );
    return s;
  };

  const atRest = listen("home", home, off);
  const sides = [
    ["left", 0],
    ["right", 1],
  ] as const;
  const heights = [
    ["bottom", 0],
    ["top", 1],
  ] as const;
  const x = sides.map(([name, at]) => listen(name, { ...home, x: at }, off));
  const y = heights.map(([name, at]) => listen(name, { ...home, y: at }, off));
  const corners = sides.flatMap(([h, cx]) =>
    heights.map(([v, cy]) => {
      const name = `${h} ${v}`;
      const at = { x: cx, y: cy };
      return { name, at, lufs: listen(name, at, off).lufs };
    }),
  );
  const switches: Record<string, Difference> = {};
  pad.switches.forEach((sw, i) => {
    const lit = off.map((v, k) => (k === i ? !v : v));
    switches[sw.word] = difference(atRest, listen(`home + ${sw.word}`, home, lit));
  });
  if (pad.switches.length > 0) {
    const loudest = [...corners].sort((a, b) => b.lufs - a.lufs).slice(0, 2);
    const words = pad.switches.map((s) => s.word).join(" + ");
    for (const c of loudest) {
      listen(
        `${c.name} + ${words}`,
        c.at,
        off.map(() => true),
      );
    }
  }
  const notes = noteStops(p);
  if (notes.length > 0) {
    const [rest, ...quick] = quickLevels(p, [{ name: "home", at: home, lit: off }, ...notes]);
    notes.forEach((n, i) => {
      const q = quick[i]!;
      const loud = q.lufs > rest!.lufs + NOTE_SUSPECT_LU || q.peak > 0.95 * KNEE;
      if (loud || q.lufs < SILENT) listen(n.name, n.at, n.lit);
    });
  }
  const other = hear(renderPlace({ ...p, doc: reseeded(p.doc, 1) }, home, off, seconds));
  const swept = cut(
    renderHand(p, { path: sweepPath, lit: () => off, seconds: HOME_S + SWEEP_S }),
    HOME_S,
    HOME_S + SWEEP_S,
  );
  const restingClicks = Math.max(...[...sounds.values()].map((s) => s.clicks));

  const places: Record<string, Place> = {};
  for (const [name, s] of sounds) {
    places[name] = {
      lufs: s.lufs,
      overHome: s.lufs - atRest.lufs,
      peak: s.peak,
      dc: s.dc,
      change: difference(atRest, s).total,
      clicks: s.clicks,
    };
  }
  const report: PadReport = {
    preset,
    pad: {
      x: `${pad.x.low} … ${pad.x.high}`,
      y: `${pad.y.low} … ${pad.y.high}`,
      switches: pad.switches.map((s) => s.word),
      written: written !== undefined,
    },
    keys: p.phrase ? "phrase" : hasKeys(pad.x) || hasKeys(pad.y) ? "finger" : "none",
    seconds,
    places,
    wander: difference(atRest, other),
    axes: { x: difference(x[0]!, x[1]!), y: difference(y[0]!, y[1]!) },
    switches,
    sweep: {
      clicks: clicks(swept.left, swept.right, FS).length,
      // As many as the most clicking place would make in the same time.
      clicksAtRest: (restingClicks * SWEEP_S) / seconds,
      peak: peakOf(swept),
    },
    verdicts: [],
    took: 0,
  };
  report.verdicts = verdictsOf(report, tails);
  report.took = (performance.now() - t0) / 1000;
  return report;
}

/** The rules of ADR 0053, point 11, as sentences: one for each that is broken. */
function verdictsOf(r: PadReport, tails: ReadonlyMap<string, number>): string[] {
  const out: string[] = [];
  const lu = (v: number): string => `${Math.abs(v).toFixed(1)} LU`;
  const diesAtHome = tails.get("home")! < (r.places.home!.lufs ?? SILENT) - RULES.tailLu;
  for (const [name, p] of Object.entries(r.places)) {
    const lufs = p.lufs ?? Number.NEGATIVE_INFINITY;
    const over = p.overHome ?? 0;
    if (p.peak > KNEE) out.push(`${name}: clips (peak ${p.peak.toFixed(2)}, the limit is ${KNEE})`);
    if (p.dc > RULES.dc) out.push(`${name}: carries DC (${p.dc.toFixed(3)})`);
    if (lufs < SILENT) {
      out.push(`${name}: silent`);
      continue;
    }
    if (tails.get(name)! < lufs - RULES.tailLu && !diesAtHome) out.push(`${name}: dies away`);
    if (lufs > RULES.loudestLufs) {
      out.push(`${name}: too loud (${lufs.toFixed(1)} LUFS, the limit is ${RULES.loudestLufs})`);
    }
    if (over < -RULES.underHomeLu) out.push(`${name}: ${lu(over)} under home`);
    if (over > RULES.overHomeLu) out.push(`${name}: ${lu(over)} over home`);
  }
  const heard = (what: string, d: Difference): void => {
    if (d.total < CLEAR) {
      out.push(`${what}: not clearly heard (difference ${d.total.toFixed(2)}, needs ${CLEAR})`);
    } else if (d.total < WANDER_MARGIN * r.wander.total) {
      out.push(
        `${what}: hard to tell from the sound's own wandering (difference ${d.total.toFixed(2)}, ` +
          `two orbits at home differ by ${r.wander.total.toFixed(2)})`,
      );
    }
  };
  heard(`the axis from left to right (${r.pad.x})`, r.axes.x);
  heard(`the axis from bottom to top (${r.pad.y})`, r.axes.y);
  for (const [word, d] of Object.entries(r.switches)) heard(`the switch "${word}"`, d);
  if (r.sweep.clicks > r.sweep.clicksAtRest + SWEEP_SPARE) {
    out.push(
      `sweep: ${r.sweep.clicks} clicks in ${SWEEP_S} s, against ` +
        `${r.sweep.clicksAtRest.toFixed(1)} where the finger rests`,
    );
  }
  if (r.sweep.peak > KNEE) out.push(`sweep: clips (peak ${r.sweep.peak.toFixed(2)})`);
  if (r.keys === "phrase") out.push("the patch waits for keys, and the pad has none to play");
  return out;
}

/** An axis must be this many times as different as two orbits of the same patch. */
const WANDER_MARGIN = 1.5;
/** Clicks in the sweep that are forgiven (the detector can be wrong once or twice). */
const SWEEP_SPARE = 2;

// ---------------------------------------------------------------------------------------
// The fast guard (test/padSound.test.ts).

/** Seconds the finger stays at each place of the guard's render, and how many are skipped. */
const GUARD_STAY_S = 1.6;
const GUARD_SKIP_S = 0.3;
/** More than the 4 LU of `npm run pad`, because the guard measures so little sound. */
const GUARD_OVER_LU = 5;
/** Seconds of the second look at a place that seemed wrong. */
const GUARD_AGAIN_S = 6;

/** One place to try: where the finger is and which switches are lit. */
export interface Stop {
  name: string;
  at: Point;
  lit: readonly boolean[];
}

const levelOf = (r: Stereo): { lufs: number; peak: number } => ({
  lufs: gatedLoudness(stepEnergies(r.left, r.right, FS)),
  peak: peakOf(r),
});

/** The level of many places, from one render in which the finger jumps from one to the next. */
export function quickLevels(p: Played, stops: readonly Stop[]): { lufs: number; peak: number }[] {
  const paths = stops.map((s) => playKeys(p.pad, s.at));
  const stopAt = (t: number): number => Math.min(stops.length - 1, Math.floor(t / GUARD_STAY_S));
  const r = renderHand(p, {
    path: (t) => paths[stopAt(t)]!(t - stopAt(t) * GUARD_STAY_S),
    lit: (t) => stops[stopAt(t)]!.lit,
    seconds: stops.length * GUARD_STAY_S,
    moveAt: 0,
  });
  return stops.map((_, i) =>
    levelOf(cut(r, i * GUARD_STAY_S + GUARD_SKIP_S, (i + 1) * GUARD_STAY_S)),
  );
}

/** Every note of the axes that have notes, with the switches off and with all of them on. */
export function noteStops(p: Played): Stop[] {
  const home = homePoint(p.pad);
  const off = atHome(p);
  const on = off.map(() => true);
  const states = p.pad.switches.length > 0 ? [off, on] : [off];
  const words = p.pad.switches.map((s) => s.word).join(" + ");
  return (["x", "y"] as const).flatMap((axis) => {
    const move = p.pad[axis].moves.find((m) => m.kind !== "knob");
    if (move === undefined) return [];
    const count = move.kind === "keys" ? move.notes.length : move.steps.length;
    const from = axis === "x" ? "from the left" : "from the bottom";
    return states.flatMap((lit) =>
      Array.from({ length: count }, (_, i) => ({
        name: `note ${i + 1} of ${count} ${from}${lit === on ? ` + ${words}` : ""}`,
        at: { ...home, [axis]: (i + 0.5) / count },
        lit,
      })),
    );
  });
}

/** A note this many LU over home in the quick render gets a full measurement. */
const NOTE_SUSPECT_LU = RULES.overHomeLu - 1;

/**
 * What is wrong at home, at the corners and with each switch of a pad, as sentences: silence,
 * clipping, or more than 5 LU over home. One render in which the finger jumps from place to
 * place; whatever looks wrong there is rendered again, alone and longer, before it counts.
 */
export function guardPad(
  patch: PatchDocument,
  written: PadSpec | undefined,
  document: CatalogDocument,
): string[] {
  const p = prepare(patch, written, document);
  if (p === null) return ["nothing in this patch can be moved"];
  const home = homePoint(p.pad);
  const off = atHome(p);
  const stops: Stop[] = [
    { name: "home", at: home, lit: off },
    { name: "left bottom", at: { x: 0, y: 0 }, lit: off },
    { name: "right bottom", at: { x: 1, y: 0 }, lit: off },
    { name: "right top", at: { x: 1, y: 1 }, lit: off },
    { name: "left top", at: { x: 0, y: 1 }, lit: off },
    ...p.pad.switches.map((sw, i) => ({
      name: `home + ${sw.word}`,
      at: home,
      lit: off.map((v, k) => (k === i ? !v : v)),
    })),
  ];
  const quick = quickLevels(p, stops);
  const fault = (here: { lufs: number; peak: number }, atRest: number): string | null => {
    if (here.lufs < SILENT) return "silent";
    if (here.peak > KNEE) return `clips (peak ${here.peak.toFixed(2)})`;
    const over = here.lufs - atRest;
    return over > GUARD_OVER_LU ? `${over.toFixed(1)} LU over home` : null;
  };
  const suspects = stops.filter((_, i) => fault(quick[i]!, quick[0]!.lufs) !== null);
  if (suspects.length === 0) return [];
  const atRest = levelOf(renderPlace(p, home, off, GUARD_AGAIN_S)).lufs;
  return suspects.flatMap((s) => {
    const f = fault(levelOf(renderPlace(p, s.at, s.lit, GUARD_AGAIN_S)), atRest);
    return f === null ? [] : [`${s.name}: ${f}`];
  });
}

// ---------------------------------------------------------------------------------------
// The command line (only when this file is run, not when a test imports it).

/** One line per place, axis and switch, so that a report fits on a screen. */
function print(r: PadReport): string {
  const { places, axes, switches, verdicts, ...head } = round3(r);
  const line = (k: string, v: unknown): string => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`;
  const block = (name: string, rows: object): string => {
    const lines = Object.entries(rows).map(([k, v]) => line(k, v));
    return `  "${name}": ${lines.length > 0 ? `{\n${lines.join(",\n")}\n  }` : "{}"}`;
  };
  return `{\n${[
    ...Object.entries(head).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`),
    block("places", places),
    block("axes", axes),
    block("switches", switches),
    `  "verdicts": [${verdicts.map((v) => `\n    ${JSON.stringify(v)}`).join(",")}${verdicts.length > 0 ? "\n  " : ""}]`,
  ].join(",\n")}\n}`;
}

/** docs/studies/pad-audit.md: a table of every preset, and what broke a rule. */
export function study(reports: readonly PadReport[], seconds: number): string {
  const n1 = (v: number | null): string =>
    v === null || !Number.isFinite(v) ? "silent" : v.toFixed(1).replace("-", "−");
  const rows = reports.map((r) => {
    const all = Object.entries(r.places);
    const over = all.map(([, p]) => p.overHome ?? Number.NEGATIVE_INFINITY);
    const switches = Object.entries(r.switches).map(([w, d]) => `${w} ${n1(d.total)}`);
    return [
      `\`${r.preset}\`${r.pad.written ? "" : " (auto)"}`,
      `${r.pad.x} ${n1(r.axes.x.total)}`,
      `${r.pad.y} ${n1(r.axes.y.total)}`,
      switches.join(", ") || "none",
      n1(r.wander.total),
      n1(r.places.home?.lufs ?? null),
      `${n1(Math.min(...over))} / ${n1(Math.max(...over))}`,
      Math.max(...all.map(([, p]) => p.peak)).toFixed(2),
      `${r.sweep.clicks} / ${r.sweep.clicksAtRest.toFixed(1)}`,
      String(r.verdicts.length),
    ].join(" | ");
  });
  const broken = reports.filter((r) => r.verdicts.length > 0);
  const lists = broken.map(
    (r) => `### ${r.preset}\n\n${r.verdicts.map((v) => `- ${v}`).join("\n")}\n`,
  );
  return `# The pads, measured

Written by \`npm run pad -- --all\` (ADR 0053, point 11); do not edit by hand. Each place of each
pad was rendered offline and measured for ${seconds} s. What the numbers mean and how they were
calibrated is in the header of \`apps/web/scripts/audit/pad.ts\`.

- The number after an axis or a switch is how different its two ends sound: 1 and more is
  clearly heard. **Chance** is the same number for two orbits of the preset at home.
- **Against home** is the quietest and the loudest place, in LU.
- **Sweep** is the clicks while a finger crosses the whole pad in ${SWEEP_S} s, and the clicks of
  the most clicking place at rest in the same time.

${broken.length} of ${reports.length} presets break a rule.

| Preset | Left to right | Bottom to top | Switches | Chance | Home (LUFS) | Against home (LU) | Peak | Sweep clicks | Verdicts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
${rows.map((r) => `| ${r} |`).join("\n")}

## What breaks a rule

${lists.join("\n") || "Nothing.\n"}`;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      seconds: { type: "string", default: "10" },
      all: { type: "boolean", default: false },
      jobs: { type: "string", default: "1" },
      lines: { type: "boolean", default: false }, // one report per line: what --jobs reads
    },
  });
  // Here, not at the top: a test that imports this file brings its own catalog and presets.
  const { REPO_ROOT, readCatalog } = await import("@chaotic-sound/engine/node");
  const { PRESET_META } = await import("../../src/presets/meta.ts");
  const { PAD_SPECS } = await import("../../src/pad/specs/index.ts");
  const files = new Map(
    collectPatches(REPO_ROOT)
      .filter((p) => p.group !== "lesson")
      .map((p) => [p.name, p.patch]),
  );
  const known = PRESET_META.map((m) => m.file).filter((id) => files.has(id));
  const wanted = values.all ? known : positionals;
  const unknown = wanted.filter((id) => !files.has(id));
  const seconds = Number(values.seconds);
  if (wanted.length === 0 || unknown.length > 0 || !(seconds >= 4)) {
    if (unknown.length > 0) console.error(`no preset called ${unknown.join(", ")}`);
    console.error("usage: npm run pad -- <presetId> [<presetId> ...] [--seconds 10 (at least 4)]");
    console.error("       npm run pad -- --all [--jobs 3]");
    console.error(`presets: ${known.join(" ")}`);
    process.exit(2);
  }
  const reports: PadReport[] = [];
  const jobs = Math.max(1, Number(values.jobs) || 1);
  if (jobs > 1) {
    // Each process takes every n-th preset and answers with one report per line.
    const parts = Array.from({ length: jobs }, (_, k) => wanted.filter((_, i) => i % jobs === k));
    const outputs = await Promise.all(
      parts
        .filter((ids) => ids.length > 0)
        .map(async (ids) => {
          const args = [process.argv[1]!, ...ids, "--lines", "--seconds", values.seconds];
          const child = spawn(process.execPath, args, { stdio: ["ignore", "pipe", "inherit"] });
          let text = "";
          for await (const chunk of child.stdout) text += chunk;
          return text;
        }),
    );
    const lines = outputs.flatMap((text) => text.split("\n").filter((l) => l !== ""));
    const found = new Map(lines.map((l) => JSON.parse(l) as PadReport).map((r) => [r.preset, r]));
    for (const id of wanted) {
      const r = found.get(id);
      if (r !== undefined) reports.push(r);
      else console.error(`${id}: no report`);
    }
    if (reports.length < wanted.length) process.exit(1);
  } else {
    const document = readCatalog();
    for (const id of wanted) {
      const r = measurePad(id, files.get(id)!, PAD_SPECS[id], document, seconds);
      if (r !== null) reports.push(r);
      else console.error(`${id}: nothing in this patch can be moved`);
      if (r !== null && values.lines) console.log(JSON.stringify(r));
    }
  }
  if (!values.lines) {
    for (const r of reports) {
      console.log(values.all ? `${r.preset}: ${r.verdicts.join("; ") || "fine"}` : print(r));
    }
  }
  const broken = reports.some((r) => r.verdicts.length > 0);
  if (broken || reports.length < wanted.length) process.exitCode = 1;
  if (values.all) {
    writeFileSync(join(REPO_ROOT, "docs/studies/pad-audit.md"), study(reports, seconds));
  }
}
