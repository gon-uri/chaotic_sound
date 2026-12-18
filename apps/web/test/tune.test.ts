/**
 * The tuning ear (scripts/audit/tune.ts): its numbers on signals whose answer is known
 * (a sine, white noise, a sound that changes at 4 s, a melody that runs up a scale while
 * a note is held), and its render against the audit's.
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { renderPatch } from "../scripts/audit/render.ts";
import {
  change,
  harshness,
  melody,
  periodicity,
  renderTapped,
  scaleRuns,
  type VoiceTaps,
  voiceTaps,
} from "../scripts/audit/tune.ts";
import roadOnTheKeys from "../src/presets/patches/road_on_the_keys.json";
import { catalogDocument } from "../src/store/catalog.ts";

const FS = 48_000;

const sine = (hz: number, seconds: number, amp = 0.3) =>
  Float64Array.from(
    { length: Math.round(seconds * FS) },
    (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / FS),
  );

/** White noise from a fixed linear congruential generator (the same every run). */
function noise(seconds: number, amp = 0.3): Float64Array {
  let s = 12345;
  return Float64Array.from({ length: Math.round(seconds * FS) }, () => {
    s = (1103515245 * s + 12345) % 2 ** 31;
    return amp * (2 * (s / 2 ** 31) - 1);
  });
}

describe("tone vs chaos", () => {
  test("a sine is periodic, ten periods on too", () => {
    const p = periodicity(sine(220, 2), FS);
    expect(p.periodicity).toBeGreaterThan(0.99);
    expect(p.periodicity10).toBeGreaterThan(0.99);
    expect(p.periodHz).toBeCloseTo(220, -1);
  });

  test("white noise is not", () => {
    const p = periodicity(noise(2), FS);
    expect(p.periodicity).toBeLessThan(0.1);
    expect(p.periodicity10).toBeLessThan(0.1);
  });
});

describe("harshness", () => {
  test("white noise is flat and bright, a low sine is neither", () => {
    const n = noise(4);
    const hn = harshness(n, n, FS);
    expect(hn.flatnessDb).toBeGreaterThan(-6);
    expect(hn.above8kDb).toBeGreaterThan(-6);
    const s = sine(220, 4);
    const hs = harshness(s, s, FS);
    expect(hs.flatnessDb).toBeLessThan(-40);
    expect(hs.above4kDb).toBeLessThan(-40);
    expect(hs.centroidHz).toBeCloseTo(220, -1);
  });
});

describe("change over time", () => {
  test("a steady sine never changes", () => {
    const s = sine(220, 10);
    const c = change(s, s, FS);
    expect(c.secondsToFirstChange).toBeNull();
    expect(c.spectralStepDb.max).toBeLessThan(0.5);
  });

  test("a sound that becomes another at 4 s changes at 4 s", () => {
    const x = new Float64Array(10 * FS);
    x.set(sine(220, 4), 0);
    x.set(sine(2000, 6), 4 * FS);
    const c = change(x, x, FS);
    expect(c.secondsToFirstChange).toBe(4);
    expect(c.spectralStepDb.max).toBeGreaterThan(8);
  });
});

describe("melody", () => {
  const v: VoiceTaps = {
    voice: "v",
    pitchRef: "p.out",
    midiMin: 33,
    midiMax: 81,
    gateRef: "g.gate",
    envRef: null,
  };
  const q = (midi: number) => (midi - v.midiMin) / (v.midiMax - v.midiMin);

  test("a scale run while one note is held is counted as changes within the note", () => {
    // one note held 1 s, the pitch running up A minor pentatonic every 0.1 s
    const scale = [57, 60, 62, 64, 67, 69, 72, 74, 76, 79];
    const pitch = new Float64Array(FS);
    const gate = new Float64Array(FS).fill(1);
    for (let i = 0; i < FS; i++) pitch[i] = q(scale[Math.floor(i / (0.1 * FS))]!);
    const m = melody(v, pitch, gate, FS);
    expect(m.noteCount).toBe(1);
    expect(m.pitchChangesWithinNote).toBe(9);
    expect(m.scaleRunShare).toBe(1);
    expect(m.longestScaleRun).toBe(10);
    expect(m.rangeSemitones).toBe(22);
  });

  test("separate notes with a gap: no changes within a note", () => {
    const notes = [57, 64, 60, 62];
    const pitch = new Float64Array(2 * FS);
    const gate = new Float64Array(2 * FS);
    notes.forEach((n, k) => {
      for (let i = k * 0.5 * FS; i < (k + 1) * 0.5 * FS; i++) {
        pitch[i] = q(n);
        gate[i] = i < (k * 0.5 + 0.4) * FS ? 1 : 0;
      }
    });
    const m = melody(v, pitch, gate, FS);
    expect(m.notes.map((n) => n[1])).toEqual(notes);
    expect(m.pitchChangesWithinNote).toBe(0);
    expect(m.notesPerSecond).toBe(2);
    expect(m.intervalsSemitones).toEqual([
      [-4, 1],
      [2, 1],
      [7, 1],
    ]);
  });

  test("scale runs: share and longest", () => {
    const stepOf = (a: number, b: number) => Math.sign(b - a) * (Math.abs(b - a) <= 2 ? 1 : 2);
    expect(scaleRuns([60, 62, 64, 65, 72], stepOf)).toEqual({ share: 0.8, longest: 4 });
    expect(scaleRuns([60, 67, 60, 67], stepOf)).toEqual({ share: 0, longest: 0 });
  });
});

describe("the render", () => {
  test("is the audit's render, bit for bit, and taps the keyboard's pitch and gate", () => {
    const patch = roadOnTheKeys as unknown as PatchDocument;
    const taps = voiceTaps(patch);
    expect(taps).toEqual([
      {
        voice: "voice",
        pitchRef: "keys.pitch",
        midiMin: 46,
        midiMax: 70,
        gateRef: "keys.gate",
        envRef: "env.out",
      },
    ]);
    const opts = { seconds: 3, sampleRate: FS, keys: true };
    const a = renderPatch(patch, catalogDocument, opts);
    const b = renderTapped(patch, catalogDocument, {
      ...opts,
      tapRefs: ["keys.pitch", "keys.gate", "env.out"],
    });
    expect(Buffer.from(b.left.buffer).equals(Buffer.from(a.left.buffer))).toBe(true);
    expect(Buffer.from(b.right.buffer).equals(Buffer.from(a.right.buffer))).toBe(true);
    const m = melody(
      taps[0]!,
      b.taps.get("keys.pitch")!,
      b.taps.get("keys.gate")!,
      FS,
      b.taps.get("env.out")!,
    );
    // the key phrase: A3 C4 E4 D4 C4 G4 F4 (E4 starts at 3.25 s, after the end)
    expect(m.notes.map((n) => n[1])).toEqual([57, 60, 64, 62, 60, 67, 65]);
    expect(m.pitchChangesWithinNote).toBe(0);
  });
});
