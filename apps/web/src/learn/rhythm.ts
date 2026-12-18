/**
 * The rhythm of a bursting neuron at one knob position (ADR 0042): a long run of the orbit,
 * its bursts (learn/neuron.ts), and two histograms, the time from one burst to the next and
 * the spikes in each burst. A metronome would draw one bar in each; the neuron's chaos
 * spreads them. Shown in the exhibit's "Its rhythm" panel and in the lesson "A neuron that
 * keeps time" (widget `burstRhythm`).
 *
 * The run is computed with the engine's own kernel (the code that makes the sound), on the
 * main thread: 150 periods take about 20 ms.
 */

import { type Catalog, integrateOrbit } from "@chaotic-sound/engine";
import type { Tokens } from "./look.ts";
import { findBursts, meanAndCv, onsetIntervals } from "./neuron.ts";

export interface Rhythm {
  /** Time from one burst onset to the next, in periods P. */
  readonly intervals: number[];
  /** Spikes of each complete burst. */
  readonly counts: number[];
  /** Mean of the intervals (in P) and their coefficient of variation. */
  readonly mean: number;
  readonly cv: number;
}

/**
 * Points per period of a neuron's offline runs. Fine on purpose: with steps near the
 * catalog's h_max (0.093, what 256 points per period give) the bottom of the knob falls
 * into a regular orbit (bursts of 5 or 6 spikes) that a playing box, whose steps are a
 * hundred times finer, never shows; from 1024 points per period (steps of 0.08) the run
 * agrees with the box (ADR 0042).
 */
export const RUN_PER_PERIOD = 1024;

/** The bursts of `periods` periods at knob position u (after 20 periods of transient). */
export function rhythmOf(catalog: Catalog, system: string, u: number, periods = 150): Rhythm {
  const spp = RUN_PER_PERIOD;
  const orbit = integrateOrbit(catalog, system, u, {
    count: spp * periods,
    samplesPerPeriod: spp,
    transientPeriods: 20,
  });
  const b = findBursts(orbit.points, orbit.count, { stride: orbit.dim });
  const intervals = onsetIntervals(b.onsets).map((n) => n / spp);
  const { mean, cv } = meanAndCv(intervals);
  return { intervals, counts: b.counts, mean, cv };
}

/** Bin edges for the interval histogram: [0.4, 2.0] periods in steps of 0.05. */
export const INTERVAL_RANGE = { lo: 0.4, hi: 2.0, bins: 32 } as const;
/** Spike counts drawn: 1 to 14. */
export const COUNT_RANGE = { lo: 1, hi: 14 } as const;

/**
 * Draw the two histograms side by side on a canvas already sized (`g` scaled to CSS pixels):
 * left the burst-to-burst time (in seconds when `secondsPerP` is given, else in P), with a
 * tick at one period, the metronome's bar; right the spikes per burst.
 */
export function drawRhythm(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  r: Rhythm,
  tokens: Tokens,
  words: { time: string; spikes: string },
  secondsPerP: number | null,
): void {
  const gap = 12;
  const leftW = Math.round((w - gap) * 0.62);
  const rightX = leftW + gap;
  const rightW = w - rightX;
  const bottom = 14;
  const ph = h - bottom - 2;
  g.font = `9px ${tokens.fontUi}`;

  // Left: the intervals.
  const { lo, hi, bins } = INTERVAL_RANGE;
  const counts = new Array<number>(bins).fill(0);
  for (const v of r.intervals) {
    const k = Math.min(bins - 1, Math.max(0, Math.floor(((v - lo) / (hi - lo)) * bins)));
    counts[k] = counts[k]! + 1;
  }
  bars(g, 0, leftW, ph, counts, tokens.control, tokens);
  // The metronome: one period.
  const x1 = Math.round(((1 - lo) / (hi - lo)) * leftW) + 0.5;
  g.strokeStyle = tokens.ink;
  g.setLineDash([3, 3]);
  g.beginPath();
  g.moveTo(x1, 0);
  g.lineTo(x1, ph);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = tokens.muted;
  g.textBaseline = "top";
  const unit = (p: number): string =>
    secondsPerP === null ? `${p} P` : `${Number((p * secondsPerP).toPrecision(2))} s`;
  g.textAlign = "left";
  g.fillText(unit(lo), 0, ph + 3);
  g.textAlign = "center";
  g.fillStyle = tokens.ink;
  g.fillText(unit(1), x1, ph + 3);
  g.fillStyle = tokens.muted;
  g.textAlign = "right";
  g.fillText(unit(hi), leftW, ph + 3);
  g.textAlign = "left";
  g.textBaseline = "top";
  g.fillText(words.time, 2, 1);

  // Right: the spikes per burst.
  const n = COUNT_RANGE.hi - COUNT_RANGE.lo + 1;
  const spb = new Array<number>(n).fill(0);
  for (const c of r.counts) {
    const k = Math.min(n - 1, Math.max(0, c - COUNT_RANGE.lo));
    spb[k] = spb[k]! + 1;
  }
  bars(g, rightX, rightW, ph, spb, tokens.ink, tokens);
  g.fillStyle = tokens.muted;
  g.textBaseline = "top";
  g.textAlign = "left";
  g.fillText(String(COUNT_RANGE.lo), rightX, ph + 3);
  g.textAlign = "right";
  g.fillText(String(COUNT_RANGE.hi), w, ph + 3);
  g.textAlign = "left";
  g.fillText(words.spikes, rightX + 2, 1);
}

/** A bar chart of `counts` across [x, x + width], scaled to its tallest bar. */
function bars(
  g: CanvasRenderingContext2D,
  x: number,
  width: number,
  height: number,
  counts: readonly number[],
  colour: string,
  tokens: Tokens,
): void {
  g.strokeStyle = tokens.screenGrid;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x, height + 0.5);
  g.lineTo(x + width, height + 0.5);
  g.stroke();
  const top = Math.max(1, ...counts);
  const bw = width / counts.length;
  g.fillStyle = colour;
  g.globalAlpha = tokens.glow ? 0.85 : 0.75;
  counts.forEach((c, k) => {
    if (c === 0) return;
    const bh = Math.max(1.5, (c / top) * (height - 12));
    g.fillRect(x + k * bw + 0.5, height - bh, Math.max(1, bw - 1), bh);
  });
  g.globalAlpha = 1;
}
