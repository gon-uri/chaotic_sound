/**
 * The audit's flags (ADR 0036, "Flags"): a flag means "listen to this". The thresholds were
 * tuned on the first full run (2026-12-18, 56 patches) so that a flag is rare: a rule that
 * fired on a dozen healthy patches was raised or dropped. Each flag says what the numbers
 * suspect and, where the numbers settle it, what to do.
 */

import { KNEE, LOUDNESS_WINDOW, type Measures } from "./measure.ts";
import type { Group } from "./render.ts";

export interface Flag {
  /** Short code, also the booth's badge: "clips", "quiet", … */
  code: string;
  /** How much it pushes the patch up the listening list. */
  weight: number;
  /** One sentence: what the numbers suspect. */
  text: string;
}

export interface FlagInput {
  group: Group;
  waitsForKeys: boolean;
  m: Measures;
  deterministic: boolean;
  safetyResets: number;
  /** Render time over audio time, in Node. */
  realtime: number;
}

/** The thresholds, in one place (the report prints them). */
export const THRESHOLDS = {
  /** Any patch below this is "very quiet", whatever its group (LUFS). */
  veryQuiet: -24,
  /** First sound later than this (s), for a patch that does not wait for keys. */
  lateStart: 1,
  /** A silence longer than this (s) after the first sound. */
  gap: 3,
  /** Level change from the first to the last third (LU). */
  trend: 10,
  /** Loudness range (LU) above which the level swings a lot. */
  lra: 15,
  /** Pitch error (cents) of a one-voice patch whose peak is clear (prominence ≥ 0.3). */
  cents: 25,
  prominence: 0.3,
  /** Left/right imbalance (dB). */
  balance: 3,
  /** DC offset (sample value; 0.01 is −40 dBFS). */
  dc: 0.01,
  /** Share of power above 16 kHz (aliasing or hiss). */
  above16k: 0.01,
  /** Render time over real time in Node (a phone is several times slower). */
  realtime: 0.25,
} as const;

const f1 = (x: number) => x.toFixed(1);

export function flagsOf(x: FlagInput): Flag[] {
  const { m, group } = x;
  const out: Flag[] = [];
  const add = (code: string, weight: number, text: string) => out.push({ code, weight, text });
  const T = THRESHOLDS;
  const W = LOUDNESS_WINDOW;

  if (m.lufs === null) add("silent", 10, "No sound at all in 30 s.");
  if (m.nonFinite > 0) add("nan", 10, `${m.nonFinite} samples are not numbers.`);
  if (x.safetyResets > 0) {
    add("resets", 8, `The engine reset a box ${x.safetyResets} times (its orbit blew up).`);
  }
  if (!x.deterministic) {
    add("nondeterministic", 10, "Two renders differ (chunk 512 against 128): an engine fault.");
  }
  if (m.overKnee > 0) {
    const db = 20 * Math.log10(m.peak / (KNEE * 0.95));
    add(
      "clips",
      6,
      `Peak ${m.peak.toFixed(3)}: ${m.overKnee} samples pass the Output's soft-clip knee (0.9). ` +
        `Turn the Output volume down by about ${f1(db)} dB.`,
    );
  }
  if (m.clicks > 0) {
    add(
      "clicks",
      5,
      `${m.clicks} click${m.clicks > 1 ? "s" : ""} (a break in the waveform), first at ` +
        `${m.clickTimes.map((t) => `${t.toFixed(2)} s`).join(", ")}.`,
    );
  }
  if (m.lufs !== null) {
    if (m.lufs < T.veryQuiet) {
      add(
        "quiet",
        4 + Math.min(4, (T.veryQuiet - m.lufs) / 4),
        `Very quiet: ${f1(m.lufs)} LUFS, ${f1(W.target - m.lufs)} LU under the presets' target.`,
      );
    } else if (group === "preset" && m.lufs < W.low) {
      add("quiet", 3, `${f1(m.lufs)} LUFS, under the presets' window (${W.low} … ${W.high}).`);
    } else if (group === "preset" && m.lufs > W.high) {
      add("loud", 3, `${f1(m.lufs)} LUFS, over the presets' window (${W.low} … ${W.high}).`);
    }
  }
  if (!x.waitsForKeys && m.firstSound !== null && m.firstSound > T.lateStart) {
    add("late start", 4, `The first sound comes after ${f1(m.firstSound)} s of silence.`);
  }
  // A long silence also makes the level "die" and "swing": one flag says it all.
  const gap = m.longestSilence > T.gap;
  if (gap) {
    const stops = m.trendLu !== null && m.trendLu <= -T.trend;
    add(
      "gaps",
      3,
      `A silence of ${f1(m.longestSilence)} s after the sound started` +
        (stops ? ": it stops (a one-shot), and a visitor who keeps listening hears nothing." : "."),
    );
  }
  if (!gap && m.trendLu !== null && Math.abs(m.trendLu) > T.trend) {
    add(
      m.trendLu < 0 ? "dies" : "swells",
      3,
      m.trendLu < 0
        ? `The last third is ${f1(-m.trendLu)} LU quieter than the first: it dies away.`
        : `The last third is ${f1(m.trendLu)} LU louder than the first: it swells.`,
    );
  }
  if (!gap && m.lra > T.lra) {
    add("swings", 2, `Loudness range ${f1(m.lra)} LU: the level swings widely.`);
  }
  const p = m.pitch;
  if (
    p !== null &&
    p.cents !== null &&
    p.prominence >= T.prominence &&
    Math.abs(p.cents) > T.cents
  ) {
    add(
      "out of tune",
      4,
      `It asks for ${p.expectedHz.toFixed(1)} Hz and its peak is at ${p.measuredHz?.toFixed(1)} Hz ` +
        `(${p.cents > 0 ? "+" : ""}${p.cents.toFixed(0)} cents).`,
    );
  }
  if (Math.abs(m.balanceDb) > T.balance) {
    add(
      "lopsided",
      2,
      `The ${m.balanceDb > 0 ? "left" : "right"} channel is ${f1(Math.abs(m.balanceDb))} dB louder.`,
    );
  }
  if (m.correlation < 0) {
    add("phase", 4, `Left and right are out of phase (correlation ${m.correlation.toFixed(2)}).`);
  }
  if (m.dc > T.dc) add("dc", 4, `DC offset ${m.dc.toFixed(3)}.`);
  if (m.above16k > T.above16k) {
    add("hiss", 2, `${(100 * m.above16k).toFixed(1)} % of the power is above 16 kHz.`);
  }
  if (x.realtime > T.realtime) {
    add("slow", 2, `Renders at ${(100 * x.realtime).toFixed(0)} % of real time in Node.`);
  }
  return out;
}
