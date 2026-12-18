/**
 * Keeping step (ADR 0039, ADR 0041): what a driven voice's face says about its partner.
 * Pure functions, tested in test/mutual.test.ts. Only lazy parts of the app use them (the
 * open Drive row, the Stage, the lesson "Huygens' clocks"), so they are not part of the
 * first load.
 *
 * The phase probe of a voice whose `drive` comes from another voice's `sync` reports `ratio`
 * (its loop rate over its partner's), `coherence` (0 to 1) and `phase` (in turns) over the
 * last 0.5 s, and every voice reports `loop_hz` (the loop rate it really plays). From them,
 * with the levels of docs/studies/mutual-coupling.md §f, one of four states:
 *
 * - **free**: the two loops slide past each other (you hear them beat);
 * - **in step**: coherence ≥ 0.9 (enter; leave below 0.8) and the ratio within 3 cents of
 *   a simple fraction (1:1, 2:1, 3:2, …): the phases hold a fixed angle, the beating stops;
 * - **copying**: in step and the lock lamp of ADR 0031 lit (`sync_error` ≤ 0.03 held for
 *   250 ms): the same orbit, not just the same rhythm. Both are needed: Aizawa reads a small
 *   `sync_error` while its rotation runs free (coherence about 0.2);
 * - **silent**: the voice has stopped looping (fewer than 3 loops in 0.5 s, `loop_hz` NaN)
 *   while it plays: amplitude death, both voices pulled to a standstill (study, "Amplitude
 *   death"). It ends when the knobs come down.
 *
 * And `none` when there is nothing to judge (not playing, or no voice drives this one).
 */

import { mutualTongue, type PatchDocument, splitRef } from "@chaotic-sound/engine";
import { systemFacts } from "../store/catalog.ts";
import { type LockState, lockStep, UNLOCKED } from "./lock.ts";

export type StepState = "none" | "free" | "inStep" | "copying" | "silent";

/** Coherence to enter "in step", and below which it is left (study §f). */
export const STEP_ON = 0.9;
export const STEP_OFF = 0.8;
/** How close (cents) the ratio must be to a simple fraction to count as in step. */
export const STEP_CENTS = 3;
/**
 * How long (ms) the entry levels must hold before the face says "in step": two voices that
 * start from the same state read in step for the first tenth of a second, until their
 * phases have had time to slide (measured on the lesson "Huygens' clocks").
 */
export const STEP_HOLD_MS = 300;
/** How long (ms) a voice must have stopped looping before the face says "silent". */
export const SILENT_HOLD_MS = 400;

/** What the face reads from the probes, one frame (undefined: no such value). */
export interface StepReading {
  readonly ratio: number | undefined;
  readonly coherence: number | undefined;
  readonly syncError: number | undefined;
  readonly loopHz: number | undefined;
}

/**
 * The reading of one probe frame of a voice (`values`: its probe, undefined when it is not
 * playing). The probe frame leaves out NaN values (the worklet protocol), so a value missing
 * from a voice that plays is NaN here: "no loops" is not "not playing".
 */
export function readingOf(values: Readonly<Record<string, number>> | undefined): StepReading {
  if (values === undefined) {
    return { ratio: undefined, coherence: undefined, syncError: undefined, loopHz: undefined };
  }
  return {
    ratio: values.ratio ?? Number.NaN,
    coherence: values.coherence ?? Number.NaN,
    syncError: values.sync_error ?? Number.NaN,
    loopHz: values.loop_hz ?? Number.NaN,
  };
}

export interface StepMachine {
  readonly state: StepState;
  /** In step (with the hysteresis of STEP_ON / STEP_OFF). */
  readonly inStep: boolean;
  /** The copy lamp of ADR 0031. */
  readonly lock: LockState;
  /** How long the voice has not been looping (ms). */
  readonly stoppedMs: number;
  /** How long the entry levels have held while not yet in step (ms). */
  readonly enterMs: number;
}

export const NO_STEP: StepMachine = {
  state: "none",
  inStep: false,
  lock: UNLOCKED,
  stoppedMs: 0,
  enterMs: 0,
};

/** The simplest fraction p/q (p, q ≤ 4) nearest to `ratio`, and how far off, in cents. */
export function nearestFraction(ratio: number): { p: number; q: number; cents: number } {
  let best = { p: 1, q: 1, cents: 1200 * Math.log2(ratio) };
  for (let p = 1; p <= 4; p++) {
    for (let q = 1; q <= 4; q++) {
      const cents = 1200 * Math.log2(ratio / (p / q));
      if (Math.abs(cents) < Math.abs(best.cents) - 1e-9) best = { p, q, cents };
    }
  }
  // 2/2, 4/2 … are never nearer than 1/1, 2/1: the strict "<" keeps the lowest terms.
  return best;
}

const finite = (v: number | undefined): v is number => v !== undefined && Number.isFinite(v);

/**
 * One step of the state machine: `r` is the latest probe frame of the voice (all undefined
 * when not playing), `dtMs` the time since the previous step.
 */
export function stepUpdate(m: StepMachine, r: StepReading, dtMs: number): StepMachine {
  // Not playing (no probe at all): nothing to say.
  if (r.loopHz === undefined && r.ratio === undefined) return NO_STEP;
  const dt = Math.max(0, dtMs);
  const stoppedMs = finite(r.loopHz) ? 0 : m.stoppedMs + dt;
  if (stoppedMs >= SILENT_HOLD_MS) {
    return { state: "silent", inStep: false, lock: UNLOCKED, stoppedMs, enterMs: 0 };
  }
  if (!finite(r.ratio) || !finite(r.coherence)) {
    // Just stopped looping: keep what was shown until it counts as silent.
    if (stoppedMs > 0 && m.state !== "none") return { ...m, stoppedMs };
    // No phase to compare (a drive from a box that is not a voice, or the first half
    // second): the copy lamp alone, as before ADR 0041.
    if (!finite(r.syncError)) return { ...NO_STEP, stoppedMs };
    const lock = lockStep(m.lock, r.syncError, dt);
    return { state: lock.locked ? "copying" : "free", inStep: false, lock, stoppedMs, enterMs: 0 };
  }
  const off = Math.abs(nearestFraction(r.ratio).cents);
  const close = off <= STEP_CENTS;
  const enterMs = !m.inStep && close && r.coherence >= STEP_ON ? m.enterMs + dt : 0;
  const inStep = m.inStep ? close && r.coherence >= STEP_OFF : enterMs >= STEP_HOLD_MS;
  const lock = lockStep(m.lock, r.syncError, dt);
  const state: StepState = inStep ? (lock.locked ? "copying" : "inStep") : "free";
  return { state, inStep, lock, stoppedMs, enterMs: inStep ? 0 : enterMs };
}

/** "1:1", "3:2": the fraction a voice keeps step at (this voice's loops : its partner's). */
export function fractionText(ratio: number): string {
  const f = nearestFraction(ratio);
  return `${f.p}:${f.q}`;
}

/** Cents from `hz` to the nearest equal-tempered note: { midi, cents } (cents in ±50). */
export function nearestNote(hz: number): { midi: number; cents: number } {
  const m = 69 + 12 * Math.log2(hz / 440);
  const midi = Math.round(m);
  return { midi, cents: Math.round(100 * (m - midi)) };
}

/** The interval between two frequencies, in cents (b above a: positive). */
export function centsBetween(a: number, b: number): number {
  return 1200 * Math.log2(b / a);
}

/**
 * How the partner's pendulum sits against this voice's, for the picture (turns): free, it
 * slides at the beat rate (the difference of the two loop rates, at most `maxBeatHz` so the
 * eye can follow); in step, it eases toward the measured phase (the probe's `phase`, where
 * the partner is when this voice completes a loop); silent or not playing, it stays.
 */
export function swingOffset(
  prev: number,
  state: StepState,
  r: { ratio: number | undefined; phase: number | undefined; loopHz: number | undefined },
  dtS: number,
  maxBeatHz = 1.5,
): number {
  if (state === "free" && finite(r.ratio) && finite(r.loopHz)) {
    const f = nearestFraction(r.ratio);
    // This voice's rate minus the partner's (at the fraction): the beat.
    let beat = r.loopHz * (1 - f.p / f.q / r.ratio);
    beat = Math.max(-maxBeatHz, Math.min(maxBeatHz, beat));
    return wrapTurns(prev - beat * dtS);
  }
  if ((state === "inStep" || state === "copying") && finite(r.phase)) {
    const target = r.phase;
    const k = 1 - Math.exp(-dtS / 0.25); // a quarter-second ease
    return wrapTurns(prev + k * wrapTurns(target - prev));
  }
  return prev;
}

/** An angle in turns, into (−0.5, 0.5]. */
export function wrapTurns(x: number): number {
  const w = x - Math.round(x);
  return w === -0.5 ? 0.5 : w;
}

// -- The hint from the tongue table ---------------------------------------------------------

/** What the face can say from MUTUAL_TONGUES (null: nothing useful). */
export type TongueHint =
  | { kind: "more"; percent: number }
  | { kind: "tooFar" }
  | { kind: "deathFirst"; percent: number }
  | { kind: "lessForSound"; percent: number };

/**
 * The hint for two voices of `system` in `range`, `cents` apart, pulling each other with
 * the knobs `c` (this voice) and `cPartner`. The table was measured with equal knobs at
 * A3 (docs/studies/mutual-coupling.md a); with unequal knobs it is read at their mean, an
 * approximation the face words as "about".
 * - while free: "more coupling, from about N %", or "too far apart for this system", or
 *   "too far apart: a stronger pull stops both before they keep step";
 * - while silent: "below N % they sound again".
 */
export function tongueHint(
  system: string,
  range: string,
  cents: number,
  c: number,
  cPartner: number,
  state: StepState,
): TongueHint | null {
  const t = mutualTongue(system, range, cents);
  if (t === null) return null;
  const mean = (c + cPartner) / 2;
  const pct = (v: number): number => Math.round(100 * v);
  if (state === "silent") {
    return t.silentFrom !== null ? { kind: "lessForSound", percent: pct(t.silentFrom) } : null;
  }
  if (state !== "free") return null;
  if (t.lockFrom === null) {
    return t.silentFrom !== null
      ? { kind: "deathFirst", percent: pct(t.silentFrom) }
      : { kind: "tooFar" };
  }
  if (t.silentFrom !== null && t.silentFrom <= t.lockFrom) {
    return { kind: "deathFirst", percent: pct(t.silentFrom) };
  }
  if (mean < t.lockFrom) return { kind: "more", percent: pct(t.lockFrom) };
  return null;
}

// -- Who keeps step with whom ---------------------------------------------------------------

/** The voice a voice keeps step with, from the patch (null: no voice drives it). */
export interface Partner {
  /** The voice whose `sync` feeds this voice's `drive`. */
  readonly id: string;
  /** That voice is driven back by this one (a pair, ADR 0039). */
  readonly pair: boolean;
  /** This voice is one of a loop (a pair or a ring of three or more). */
  readonly loop: boolean;
  /** Both run the same system in the same range: the tongue table applies (if a pair). */
  readonly system: string | null;
  readonly range: string;
}

const isVoice = (doc: PatchDocument, id: string): boolean =>
  doc.blocks.some((b) => b.id === id && b.type === "dynamical");

/** The voice feeding `id`'s drive through its `sync` output, or null. */
function leaderOf(doc: PatchDocument, id: string): string | null {
  const c = doc.cables.find((x) => x.to === `${id}.drive`);
  if (c === undefined) return null;
  const [box, port] = splitRef(c.from);
  return port === "sync" && isVoice(doc, box) ? box : null;
}

/** A voice's system and the range it really plays (a system without a route plays chaos). */
function voiceRange(doc: PatchDocument, id: string): { system: string; range: string } {
  const p = doc.blocks.find((b) => b.id === id)?.params ?? {};
  const system = typeof p.system === "string" ? p.system : "rossler";
  let route = p.range === "route";
  try {
    route &&= systemFacts(system).hasRoute;
  } catch {
    route = false; // an unknown system: the engine refuses the patch anyway
  }
  return { system, range: route ? "route" : "chaos" };
}

export function partnerOf(doc: PatchDocument, id: string): Partner | null {
  const lead = leaderOf(doc, id);
  if (lead === null) return null;
  // Follow the leaders back: a loop comes back to this voice.
  let loop = false;
  const seen = new Set<string>([id]);
  for (let at: string | null = lead; at !== null; at = leaderOf(doc, at)) {
    if (at === id) {
      loop = true;
      break;
    }
    if (seen.has(at)) break;
    seen.add(at);
  }
  const pair = leaderOf(doc, lead) === id;
  const mine = voiceRange(doc, id);
  const theirs = voiceRange(doc, lead);
  const same = mine.system === theirs.system && mine.range === theirs.range;
  return {
    id: lead,
    pair,
    loop,
    system: same ? mine.system : null,
    range: mine.range,
  };
}
