/**
 * The arithmetic behind the faces of the playing boxes (pure, tested in test/playing.test.ts):
 * the envelope's picture, the Chaos box's section hints, and the readouts and parsers of
 * their knobs. Times and notes come from the engine's own formulas (`envelopeSeconds`,
 * `glideSeconds`, `glideControl`, …), so a readout is what the engine does.
 */

import {
  CHAOS_PERIOD_MAX,
  CHAOS_PERIOD_MIN,
  ENVELOPE_ATTACK,
  ENVELOPE_DECAY,
  ENVELOPE_RELEASE,
  envelopeSeconds,
  glideControl,
  glideSeconds,
  noteToMidi,
} from "@chaotic-sound/engine";
import { formatShortTime, parsePercent, parseTime } from "./format.ts";
import { midiToNote } from "./notes.ts";

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

// -- Envelope ---------------------------------------------------------------------------------

export interface EnvelopeKnobs {
  readonly attack: number;
  readonly decay: number;
  readonly sustain: number;
  readonly release: number;
}

/** One part of the envelope's picture: where it sits across the screen (0 … 1). */
export interface EnvelopeSegment {
  readonly stage: "attack" | "decay" | "sustain" | "release";
  readonly x0: number;
  readonly x1: number;
  /** Its time in seconds (the sustain has none: it lasts as long as the gate). */
  readonly seconds: number | null;
}

export interface EnvelopeShape {
  /** Points (x across in [0, 1], y = level in [0, 1]), left to right. */
  readonly points: readonly (readonly [number, number])[];
  readonly segments: readonly EnvelopeSegment[];
}

/**
 * The width of a timed segment grows with its knob, which is already a logarithmic time
 * (1 ms … 10 s): a piecewise time axis on which 1 ms and 10 s both read well.
 */
const segmentWidth = (u: number): number => 0.07 + 0.25 * clamp01(u);
const SUSTAIN_WIDTH = 0.16;

/**
 * The attack, decay and release curves as the engine computes them, in continuous time:
 * attack y = 1.2·(1 − 6^(−t/T_a)) reaches 1 at T_a; decay y = s + (1 − s)·1000^(−t/T_d)
 * is 60 dB closer to the sustain s at T_d; release y = s·1000^(−t/T_r) (spec §4.11).
 * Inside each segment the time runs linearly from 0 to its T.
 */
export function envelopeShape(k: EnvelopeKnobs, pointsPerSegment = 24): EnvelopeShape {
  const s = clamp01(k.sustain);
  const wa = segmentWidth(k.attack);
  const wd = segmentWidth(k.decay);
  const wr = segmentWidth(k.release);
  const total = wa + wd + SUSTAIN_WIDTH + wr;
  const xs = [0, wa, wa + wd, wa + wd + SUSTAIN_WIDTH, total].map((x) => x / total);
  const segments: EnvelopeSegment[] = [
    { stage: "attack", x0: xs[0]!, x1: xs[1]!, seconds: envelopeSeconds(k.attack) },
    { stage: "decay", x0: xs[1]!, x1: xs[2]!, seconds: envelopeSeconds(k.decay) },
    { stage: "sustain", x0: xs[2]!, x1: xs[3]!, seconds: null },
    { stage: "release", x0: xs[3]!, x1: xs[4]!, seconds: envelopeSeconds(k.release) },
  ];
  const curves: ((f: number) => number)[] = [
    (f) => Math.min(1, 1.2 * (1 - 6 ** -f)),
    (f) => s + (1 - s) * 1000 ** -f,
    () => s,
    (f) => s * 1000 ** -f,
  ];
  const points: [number, number][] = [];
  segments.forEach((seg, i) => {
    const n = seg.stage === "sustain" ? 1 : pointsPerSegment;
    for (let j = i === 0 ? 0 : 1; j <= n; j++) {
      const f = j / n;
      points.push([seg.x0 + f * (seg.x1 - seg.x0), curves[i]!(f)]);
    }
  });
  return { points, segments };
}

/**
 * Where the live level sits on the picture: the stage from the probe (1 attack, 2 decay or
 * sustain, 3 release; 0 idle gives null) and the level. Each curve is inverted for its time
 * (attack t/T_a = −log₆(1 − y/1.2), decay −log₁₀₀₀((y − s)/(1 − s)), release −log₁₀₀₀(y/s)).
 * A release that starts above the sustain (a short note) is drawn from the release's start.
 */
export function envelopeDot(
  shape: EnvelopeShape,
  sustain: number,
  stage: number,
  level: number,
): { x: number; y: number } | null {
  const seg = (name: EnvelopeSegment["stage"]) => shape.segments.find((g) => g.stage === name)!;
  const at = (g: EnvelopeSegment, f: number): number =>
    g.x0 + clamp01(Number.isFinite(f) ? f : 0) * (g.x1 - g.x0);
  const s = clamp01(sustain);
  const y = clamp01(level);
  if (stage === ENVELOPE_ATTACK) {
    return { x: at(seg("attack"), -Math.log(1 - y / 1.2) / Math.log(6)), y };
  }
  if (stage === ENVELOPE_DECAY) {
    const rest = s < 1 ? (y - s) / (1 - s) : 0;
    if (rest <= 1e-3) {
      const g = seg("sustain");
      return { x: (g.x0 + g.x1) / 2, y };
    }
    return { x: at(seg("decay"), -Math.log(rest) / Math.log(1000)), y };
  }
  if (stage === ENVELOPE_RELEASE) {
    const start = s > 1e-3 ? s : 1;
    return { x: at(seg("release"), y >= start ? 0 : -Math.log(y / start) / Math.log(1000)), y };
  }
  return null;
}

/** "10 ms", "1.20 s": an envelope time knob's readout. */
export function formatEnvelopeTime(u: number): string {
  return formatShortTime(envelopeSeconds(u));
}

// -- Keyboard glide ---------------------------------------------------------------------------

/** "off", "12 ms", "1.00 s": the glide knob's readout (0 means no glide). */
export function formatGlide(u: number, off: string): string {
  return u <= 0 ? off : formatShortTime(glideSeconds(u));
}

/** "off", "0", "40 ms", "0.2 s" → the glide knob, or null. Below 2 ms there is no glide. */
export function parseGlide(text: string, off: string): number | null {
  const s = text.trim().toLowerCase();
  if (s === off.toLowerCase() || s === "0" || s === "none") return 0;
  const seconds = parseTime(text, 2.0001); // a bare "40" means milliseconds
  if (seconds === null) return null;
  return seconds < 0.002 ? 0 : Number(clamp01(glideControl(seconds)).toFixed(4));
}

// -- Chaos ------------------------------------------------------------------------------------

/** "10 ms", "400 ms", "1.00 s", "6.00 s", "10 min": the period of one loop. */
export function formatPeriod(seconds: number): string {
  return formatShortTime(seconds);
}

/** "0.4", "400 ms", "6 s", "2 min" → seconds in [0.01, 600], or null. A bare number is seconds. */
export function parsePeriod(text: string): number | null {
  const s = parseTime(text);
  if (s === null) return null;
  return Math.max(CHAOS_PERIOD_MIN, Math.min(CHAOS_PERIOD_MAX, s));
}

/**
 * What each section of each system does, measured by the study `docs/studies/chaos-box.md`
 * (section 2): rises of the gate per 10 loops, and the spread of the intervals between rises
 * (coefficient of variation: 0 is a clock). At the default parameter and threshold 0.5.
 */
export const SECTION_TABLE: Readonly<
  Record<string, Readonly<Record<"x" | "y" | "z", readonly [rises: number, cv: number]>>>
> = {
  lorenz: { x: [2.5, 0.43], y: [3.7, 0.54], z: [9.7, 0.18] },
  rossler: { x: [10.0, 0.09], y: [10.0, 0.12], z: [5.5, 0.49] },
  chua: { x: [1.7, 0.21], y: [10.0, 0.08], z: [4.5, 0.55] },
  rikitake: { x: [2.0, 0.82], y: [5.6, 1.04], z: [10.3, 0.08] },
  duffing: { x: [2.6, 0.43], y: [7.9, 0.36], z: [10.0, 0.0] },
  // ADR 0029 (same study, CHAOS_SYSTEMS=…): Aizawa's x and y turn at the exact rate d.
  moorespiegel: { x: [9.8, 0.13], y: [10.0, 0.08], z: [29.0, 0.18] },
  aizawa: { x: [10.0, 0.0], y: [10.0, 0.0], z: [2.5, 0.05] },
  rucklidge: { x: [6.3, 0.25], y: [3.6, 0.31], z: [9.9, 0.19] },
  sprottjerk: { x: [10.0, 0.05], y: [10.0, 0.04], z: [10.0, 0.02] },
  // ADR 0038 (same study, CHAOS_SYSTEMS=hindmarshrose): a loop is a burst; x and y rise once
  // per spike, z (the slow current) about once per burst, exactly once near threshold 0.3.
  hindmarshrose: { x: [49.0, 0.84], y: [60.6, 0.79], z: [11.2, 0.23] },
};

/**
 * A word a section's hint adds for some systems (ADR 0038): the neuron's z fires once per
 * burst at a threshold near 0.3 (0.96–1.01 rises per burst, docs/studies/bursting.md Q5).
 */
export const SECTION_NOTES: Readonly<
  Record<string, Readonly<Partial<Record<"x" | "y" | "z", "oncePerBurst">>>>
> = {
  hindmarshrose: { z: "oncePerBurst" },
};

export type SectionKind = "exact" | "clock" | "loose" | "trigger" | "wild";

/** The kind of a section from the spread of its intervals. */
export function sectionKind(cv: number): SectionKind {
  if (cv === 0) return "exact";
  if (cv <= 0.2) return "clock";
  if (cv <= 0.3) return "loose";
  if (cv <= 0.8) return "trigger";
  return "wild";
}

export interface SectionFacts {
  readonly kind: SectionKind;
  /** Loops between two rises, on average (1 = one rise per loop). */
  readonly loops: number;
  /** The same in seconds at the box's period. */
  readonly seconds: number;
}

/** The facts of a section of a system at a period, or null for a system the study lacks. */
export function sectionFacts(
  system: string,
  section: "x" | "y" | "z",
  periodS: number,
): SectionFacts | null {
  const row = SECTION_TABLE[system]?.[section];
  if (row === undefined) return null;
  const [rises, cv] = row;
  const loops = 10 / rises;
  return { kind: sectionKind(cv), loops, seconds: loops * periodS };
}

/**
 * "one rise per loop", "about one rise every 4 loops", "about one rise every 1.3 loops", and
 * for a section that rises more than once a loop (Moore–Spiegel's z), `several`: "about 3
 * rises per loop" (`count` is then the rises per loop).
 */
export function loopsText(loops: number): { count: string; perLoop: boolean; several?: boolean } {
  if (loops > 0.9 && loops < 1.1) return { count: "1", perLoop: true };
  if (loops <= 0.9) {
    const rises = 1 / loops;
    return {
      count: rises < 1.95 ? rises.toFixed(1) : String(Math.round(rises)),
      perLoop: false,
      several: true,
    };
  }
  return { count: loops < 1.95 ? loops.toFixed(1) : String(Math.round(loops)), perLoop: false };
}

// -- Quantizer --------------------------------------------------------------------------------

/** The MIDI number a pitch-range knob (`low`, `high`) points at, as the engine computes it. */
export function knobMidi(u: number, midiMin: number, midiMax: number): number {
  return midiMin + u * (midiMax - midiMin);
}

/** "A2", "≈ C#3": the note a pitch-range knob points at (≈ when it falls between notes). */
export function formatKnobNote(u: number, midiMin: number, midiMax: number): string {
  const m = knobMidi(u, midiMin, midiMax);
  const near = Math.round(m);
  return `${Math.abs(m - near) > 0.05 ? "≈ " : ""}${midiToNote(near)}`;
}

/** "A2", "c#3", "Bb2", "50 %", "0.5" → the knob in [0, 1], or null. */
export function parseKnobNote(text: string, midiMin: number, midiMax: number): number | null {
  const s = text.replace("≈", "").trim();
  if (/^[a-g]/i.test(s)) {
    try {
      const m = noteToMidi(s.charAt(0).toUpperCase() + s.slice(1));
      return Number(clamp01((m - midiMin) / (midiMax - midiMin)).toFixed(4));
    } catch {
      return null;
    }
  }
  return parsePercent(s);
}

/** Pitch classes (0 = C … 11 = B) of a scale on a root, sorted. */
export function scalePitchClasses(steps: readonly number[], root: number): number[] {
  return [...new Set(steps.map((s) => (((s + root) % 12) + 12) % 12))].sort((a, b) => a - b);
}
