/**
 * Keeping step (ADR 0041): the state machine of the faces, the fractions and intervals as a
 * musician reads them, the pendulums' offset, the tongue hints and who keeps step with whom.
 * The measured behaviour on a real pair is in lessons.experiments.test.ts ("Huygens' clocks").
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { edgeAt } from "../src/lessons/widgets/Tongue.tsx";
import {
  centsBetween,
  fractionText,
  NO_STEP,
  nearestFraction,
  nearestNote,
  partnerOf,
  SILENT_HOLD_MS,
  STEP_HOLD_MS,
  type StepMachine,
  type StepReading,
  stepUpdate,
  swingOffset,
  tongueHint,
  wrapTurns,
} from "../src/ui/mutual.ts";

const FRAME = 1000 / 30;

/** Feed the same reading for `ms`, frame by frame. */
function hold(m: StepMachine, r: StepReading, ms: number): StepMachine {
  let s = m;
  for (let t = 0; t < ms; t += FRAME) s = stepUpdate(s, r, FRAME);
  return s;
}

const reading = (over: Partial<StepReading>): StepReading => ({
  ratio: 1,
  coherence: 1,
  syncError: 0.3,
  loopHz: 220,
  ...over,
});

describe("the state machine", () => {
  test("nothing to say while stopped", () => {
    const r = { ratio: undefined, coherence: undefined, syncError: undefined, loopHz: undefined };
    expect(stepUpdate(NO_STEP, r, FRAME).state).toBe("none");
  });

  test("in step needs the entry levels to hold; it is left below 0.8", () => {
    let m = hold(NO_STEP, reading({ coherence: 0.95 }), STEP_HOLD_MS - 2 * FRAME);
    expect(m.state).toBe("free"); // not yet: the start of two equal voices reads in step
    m = hold(m, reading({ coherence: 0.95 }), 3 * FRAME);
    expect(m.state).toBe("inStep");
    m = hold(m, reading({ coherence: 0.85 }), 1000);
    expect(m.state).toBe("inStep"); // hysteresis
    m = stepUpdate(m, reading({ coherence: 0.7 }), FRAME);
    expect(m.state).toBe("free");
  });

  test("the ratio must be within 3 cents of a simple fraction", () => {
    const sharp = 2 ** (5 / 1200);
    expect(hold(NO_STEP, reading({ ratio: sharp }), 1000).state).toBe("free");
    expect(hold(NO_STEP, reading({ ratio: 1.5 * 2 ** (2 / 1200) }), 1000).state).toBe("inStep");
  });

  test("copying needs both: in step and the copy lamp (Aizawa's small error is not enough)", () => {
    expect(hold(NO_STEP, reading({ syncError: 0.005 }), 1000).state).toBe("copying");
    expect(hold(NO_STEP, reading({ syncError: 0.005, coherence: 0.2 }), 1000).state).toBe("free");
  });

  test("a drive from a box that is not a voice: the copy lamp alone", () => {
    const r = reading({ ratio: Number.NaN, coherence: Number.NaN, syncError: 0.005 });
    expect(hold(NO_STEP, r, 1000).state).toBe("copying");
    expect(hold(NO_STEP, { ...r, syncError: 0.5 }, 1000).state).toBe("free");
  });

  test("a voice that stops looping is silent after a hold, and comes back", () => {
    let m = hold(NO_STEP, reading({}), 1000);
    const dead = reading({ loopHz: Number.NaN, ratio: Number.NaN, coherence: Number.NaN });
    m = hold(m, dead, SILENT_HOLD_MS - 2 * FRAME);
    expect(m.state).toBe("inStep"); // a moment's gap keeps the state
    m = hold(m, dead, 3 * FRAME);
    expect(m.state).toBe("silent");
    m = hold(m, reading({ coherence: 0.1 }), 100);
    expect(m.state).toBe("free");
  });
});

describe("intervals as a musician reads them", () => {
  test("fractions in lowest terms", () => {
    expect(fractionText(1)).toBe("1:1");
    expect(fractionText(1.5)).toBe("3:2");
    expect(fractionText(2.001)).toBe("2:1");
    expect(fractionText(0.5)).toBe("1:2");
    expect(nearestFraction(2 ** (23 / 1200)).cents).toBeCloseTo(23, 9);
    expect(nearestFraction(1.5 * 2 ** (-4 / 1200)).cents).toBeCloseTo(-4, 9);
  });

  test("notes and cents", () => {
    expect(nearestNote(220)).toEqual({ midi: 57, cents: 0 });
    expect(nearestNote(220 * 2 ** (8 / 1200))).toEqual({ midi: 57, cents: 8 });
    expect(nearestNote(220 * 2 ** (-60 / 1200))).toEqual({ midi: 56, cents: 40 });
    expect(centsBetween(220, 440)).toBeCloseTo(1200, 9);
  });
});

describe("the pendulums", () => {
  test("free, the partner drifts at the beat rate; in step it eases to the phase; silent it stays", () => {
    // 5 cents sharp of the partner at 220 Hz: this voice gains 0.63 turns a second.
    const r = { ratio: 2 ** (5 / 1200), phase: 0.1, loopHz: 220 };
    const beat = 220 * (1 - 2 ** (-5 / 1200));
    expect(swingOffset(0, "free", r, 0.1)).toBeCloseTo(wrapTurns(-beat * 0.1), 9);
    // Capped so the eye can follow.
    const far = { ...r, ratio: 2 ** (300 / 1200) };
    expect(swingOffset(0, "free", far, 0.1)).toBeCloseTo(-0.15, 9);
    let o = 0.4;
    for (let i = 0; i < 60; i++) o = swingOffset(o, "inStep", r, 1 / 30);
    expect(o).toBeCloseTo(0.1, 2);
    expect(swingOffset(0.3, "silent", r, 1)).toBe(0.3);
  });
});

describe("the tongue hints (MUTUAL_TONGUES)", () => {
  test("free: more coupling, too far apart, or death first", () => {
    // Rössler's route cycle locks from 0.075 at 20 cents.
    expect(tongueHint("rossler", "route", 15, 0.03, 0.03, "free")).toEqual({
      kind: "more",
      percent: 8,
    });
    expect(tongueHint("rossler", "route", 15, 0.1, 0.1, "free")).toBeNull();
    // 400 cents in chaos: they stop (0.25) before they lock (0.3).
    expect(tongueHint("rossler", "chaos", 400, 0.1, 0.1, "free")).toEqual({
      kind: "deathFirst",
      percent: 25,
    });
    // Aizawa never keeps step apart.
    expect(tongueHint("aizawa", "chaos", 50, 0.5, 0.5, "free")).toEqual({ kind: "tooFar" });
    expect(tongueHint("rossler", "route", 15, 0.03, 0.03, "inStep")).toBeNull();
    expect(tongueHint("hindmarshrose", "chaos", 15, 0.03, 0.03, "free")).toBeNull();
  });

  test("silent: below which knob they sound again", () => {
    expect(tongueHint("rossler", "chaos", 500, 0.4, 0.4, "silent")).toEqual({
      kind: "lessForSound",
      percent: 25,
    });
  });

  test("the widget's edge joins the measured detunings with straight lines", () => {
    const levels = [0.025, 0.025, 0.05, 0.075, 0.075, 0.1, 0.15, 0.2, 0.3, 0.5];
    expect(edgeAt(levels, 15)).toBeCloseTo(0.0625, 9);
    expect(edgeAt(levels, 0)).toBe(0.025);
    expect(edgeAt([0.05, null, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1], 3)).toBeNull();
  });
});

describe("who keeps step with whom", () => {
  const voice = (id: string, params: Record<string, unknown> = {}) => ({
    id,
    type: "dynamical" as const,
    params: params as Record<string, never>,
  });
  const doc = (blocks: PatchDocument["blocks"], cables: [string, string][]): PatchDocument => ({
    format: "chaotic-sound-patch",
    version: 0,
    blocks: [...blocks, { id: "out", type: "output" }],
    cables: cables.map(([from, to]) => ({ from, to })),
  });

  test("a pair, a ring, one way, and a drive that is not a voice", () => {
    const pair = doc(
      [voice("a", { range: "route" }), voice("b", { range: "route" })],
      [
        ["a.sync", "b.drive"],
        ["b.sync", "a.drive"],
      ],
    );
    expect(partnerOf(pair, "a")).toEqual({
      id: "b",
      pair: true,
      loop: true,
      system: "rossler",
      range: "route",
    });
    const ring = doc(
      [voice("a"), voice("b"), voice("c")],
      [
        ["a.sync", "b.drive"],
        ["b.sync", "c.drive"],
        ["c.sync", "a.drive"],
      ],
    );
    expect(partnerOf(ring, "a")).toMatchObject({ id: "c", pair: false, loop: true });
    const oneWay = doc([voice("a"), voice("b", { system: "lorenz" })], [["a.sync", "b.drive"]]);
    expect(partnerOf(oneWay, "b")).toMatchObject({
      id: "a",
      pair: false,
      loop: false,
      system: null,
    });
    expect(partnerOf(oneWay, "a")).toBeNull();
    const noise = doc([voice("a"), { id: "n", type: "noise" }], [["n.out", "a.drive"]]);
    expect(partnerOf(noise, "a")).toBeNull();
  });

  test("a system without a route plays chaos, so its tongue is the chaos one", () => {
    const pair = doc(
      [voice("a", { system: "lorenz", range: "route" }), voice("b", { system: "lorenz" })],
      [
        ["a.sync", "b.drive"],
        ["b.sync", "a.drive"],
      ],
    );
    expect(partnerOf(pair, "a")).toMatchObject({ system: "lorenz", range: "chaos" });
  });
});
