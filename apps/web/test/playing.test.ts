/**
 * The faces of the playing boxes (ui/playing.ts): the envelope's picture and its live dot,
 * the Chaos box's section hints, and the readouts and parsers of their knobs.
 */

import {
  ENVELOPE_ATTACK,
  ENVELOPE_DECAY,
  ENVELOPE_IDLE,
  ENVELOPE_RELEASE,
  envelopeSeconds,
  glideSeconds,
  SCALES,
  SYSTEMS,
} from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { t } from "../src/strings.ts";
import {
  envelopeDot,
  envelopeShape,
  formatEnvelopeTime,
  formatGlide,
  formatKnobNote,
  formatPeriod,
  loopsText,
  parseGlide,
  parseKnobNote,
  parsePeriod,
  SECTION_TABLE,
  scalePitchClasses,
  sectionFacts,
  sectionKind,
} from "../src/ui/playing.ts";

const KNOBS = { attack: 0.25, decay: 0.6, sustain: 0.6, release: 0.65 };

describe("the envelope's picture", () => {
  const shape = envelopeShape(KNOBS);
  const seg = (name: string) => shape.segments.find((s) => s.stage === name)!;

  test("four segments fill the screen from left to right", () => {
    expect(shape.segments.map((s) => s.stage)).toEqual(["attack", "decay", "sustain", "release"]);
    expect(seg("attack").x0).toBe(0);
    expect(seg("release").x1).toBeCloseTo(1, 12);
    for (let i = 1; i < 4; i++) expect(shape.segments[i]!.x0).toBe(shape.segments[i - 1]!.x1);
    const xs = shape.points.map((p) => p[0]);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
  });

  test("the times are the engine's", () => {
    expect(seg("attack").seconds).toBe(envelopeSeconds(0.25));
    expect(seg("release").seconds).toBe(envelopeSeconds(0.65));
    expect(seg("sustain").seconds).toBeNull();
  });

  test("attack reaches 1, decay settles 60 dB from the sustain, release 60 dB from 0", () => {
    const at = (x: number) => shape.points.find((p) => Math.abs(p[0] - x) < 1e-12)![1];
    expect(shape.points[0]).toEqual([0, 0]);
    expect(at(seg("attack").x1)).toBeCloseTo(1, 12);
    expect(at(seg("decay").x1)).toBeCloseTo(0.6 + 0.4 / 1000, 12);
    expect(at(seg("sustain").x1)).toBe(0.6);
    expect(at(seg("release").x1)).toBeCloseTo(0.6 / 1000, 12);
    for (const [, y] of shape.points) expect(y).toBeGreaterThanOrEqual(0);
    for (const [, y] of shape.points) expect(y).toBeLessThanOrEqual(1);
  });

  test("a longer time is a wider segment (a logarithmic axis: 1 ms and 10 s both show)", () => {
    const fast = envelopeShape({ ...KNOBS, attack: 0 });
    const slow = envelopeShape({ ...KNOBS, attack: 1 });
    const w = (s: ReturnType<typeof envelopeShape>) => s.segments[0]!.x1 - s.segments[0]!.x0;
    expect(w(fast)).toBeGreaterThan(0.04);
    expect(w(slow)).toBeGreaterThan(w(fast) * 3);
  });

  test("the live dot rides the curve", () => {
    expect(envelopeDot(shape, 0.6, ENVELOPE_IDLE, 0)).toBeNull();
    // Attack: the dot moves right as the level rises, and sits inside the attack segment.
    const a1 = envelopeDot(shape, 0.6, ENVELOPE_ATTACK, 0.2)!;
    const a2 = envelopeDot(shape, 0.6, ENVELOPE_ATTACK, 0.9)!;
    expect(a1.x).toBeGreaterThan(seg("attack").x0);
    expect(a2.x).toBeGreaterThan(a1.x);
    expect(a2.x).toBeLessThanOrEqual(seg("attack").x1);
    expect(a2.y).toBe(0.9);
    // Decay: on the way down it is in the decay segment; at the sustain level, in the middle.
    const d = envelopeDot(shape, 0.6, ENVELOPE_DECAY, 0.8)!;
    expect(d.x).toBeGreaterThan(seg("decay").x0);
    expect(d.x).toBeLessThan(seg("decay").x1);
    const held = envelopeDot(shape, 0.6, ENVELOPE_DECAY, 0.6)!;
    expect(held.x).toBeCloseTo((seg("sustain").x0 + seg("sustain").x1) / 2, 12);
    // Release: further right as the level falls.
    const r1 = envelopeDot(shape, 0.6, ENVELOPE_RELEASE, 0.5)!;
    const r2 = envelopeDot(shape, 0.6, ENVELOPE_RELEASE, 0.01)!;
    expect(r1.x).toBeGreaterThanOrEqual(seg("release").x0);
    expect(r2.x).toBeGreaterThan(r1.x);
    expect(r2.x).toBeLessThanOrEqual(seg("release").x1);
    // A release from above the sustain starts at the start of the release.
    expect(envelopeDot(shape, 0.6, ENVELOPE_RELEASE, 0.9)!.x).toBe(seg("release").x0);
    // Sustain 0 and sustain 1 do not divide by zero.
    expect(Number.isFinite(envelopeDot(shape, 1, ENVELOPE_DECAY, 1)!.x)).toBe(true);
    expect(Number.isFinite(envelopeDot(shape, 0, ENVELOPE_RELEASE, 0.2)!.x)).toBe(true);
  });

  test("envelope time readouts", () => {
    expect(formatEnvelopeTime(0)).toBe("1 ms");
    expect(formatEnvelopeTime(0.25)).toBe("10 ms");
    expect(formatEnvelopeTime(0.75)).toBe("1.00 s");
    expect(formatEnvelopeTime(1)).toBe("10.0 s");
  });
});

describe("glide", () => {
  test("readout: off at 0, else the engine's time", () => {
    expect(formatGlide(0, "off")).toBe("off");
    expect(formatGlide(1, "off")).toBe("1.00 s");
    expect(formatGlide(0.2, "off")).toBe(`${Math.round(glideSeconds(0.2) * 1000)} ms`);
  });

  test("typed values: off, ms, s, and a bare number in ms", () => {
    expect(parseGlide("off", "off")).toBe(0);
    expect(parseGlide("0", "off")).toBe(0);
    expect(parseGlide("1 ms", "off")).toBe(0); // below 2 ms: no glide
    expect(glideSeconds(parseGlide("40 ms", "off")!)).toBeCloseTo(0.04, 4);
    expect(glideSeconds(parseGlide("40", "off")!)).toBeCloseTo(0.04, 4);
    expect(parseGlide("1 s", "off")).toBe(1);
    expect(parseGlide("5 s", "off")).toBe(1); // clamped
    expect(parseGlide("fast", "off")).toBeNull();
  });
});

describe("the Chaos box", () => {
  test("period readout and typed values (seconds, ms, minutes), clamped to 10 ms … 600 s", () => {
    expect(formatPeriod(0.01)).toBe("10 ms");
    expect(formatPeriod(0.4)).toBe("400 ms");
    expect(formatPeriod(1)).toBe("1.00 s");
    expect(formatPeriod(600)).toBe("10 min");
    expect(parsePeriod("0.4")).toBe(0.4);
    expect(parsePeriod("400 ms")).toBe(0.4);
    expect(parsePeriod("2 min")).toBe(120);
    expect(parsePeriod("1 ms")).toBe(0.01);
    expect(parsePeriod("1000")).toBe(600);
    expect(parsePeriod("soon")).toBeNull();
  });

  test("the section table covers every system and section of the study", () => {
    for (const s of SYSTEMS.map((d) => d.name)) {
      for (const v of ["x", "y", "z"] as const) expect(SECTION_TABLE[s]?.[v], s).toBeDefined();
    }
  });

  test("clocks and triggers, as the study names them", () => {
    expect(sectionKind(0)).toBe("exact");
    expect(sectionFacts("rossler", "x", 1)!.kind).toBe("clock");
    expect(sectionFacts("lorenz", "z", 1)!.kind).toBe("clock");
    expect(sectionFacts("lorenz", "x", 1)!.kind).toBe("trigger");
    expect(sectionFacts("rikitake", "x", 1)!.kind).toBe("wild");
    expect(sectionFacts("duffing", "z", 1)!.kind).toBe("exact");
    expect(sectionFacts("aizawa", "x", 1)!.kind).toBe("exact");
    expect(sectionFacts("no-such-system", "x", 1)).toBeNull();
  });

  test("how often: loops and seconds between rises", () => {
    const lorenz = sectionFacts("lorenz", "x", 0.1)!;
    expect(lorenz.loops).toBe(4);
    expect(lorenz.seconds).toBeCloseTo(0.4, 12);
    expect(loopsText(lorenz.loops)).toEqual({ count: "4", perLoop: false });
    expect(loopsText(sectionFacts("rossler", "x", 1)!.loops)).toEqual({
      count: "1",
      perLoop: true,
    });
    expect(loopsText(sectionFacts("duffing", "y", 1)!.loops)).toEqual({
      count: "1.3",
      perLoop: false,
    });
    // Moore–Spiegel's z rises 29 times in 10 loops: said as rises per loop, not "every 0.3 loops".
    expect(loopsText(sectionFacts("moorespiegel", "z", 1)!.loops)).toEqual({
      count: "3",
      perLoop: false,
      several: true,
    });
    expect(t.sectionRises("3", "0.34 s")).toBe("about 3 rises per loop (0.34 s)");
  });
});

describe("the Quantizer", () => {
  test("low and high read as notes of the pitch range", () => {
    expect(formatKnobNote(0.25, 33, 81)).toBe("A2");
    expect(formatKnobNote(0.75, 33, 81)).toBe("A4");
    expect(formatKnobNote(0.26, 33, 81)).toBe("≈ A2");
    expect(formatKnobNote(0.28, 33, 81)).toBe("≈ A#2");
    expect(parseKnobNote("A2", 33, 81)).toBe(0.25);
    expect(parseKnobNote("a4", 33, 81)).toBe(0.75);
    expect(parseKnobNote("Bb2", 33, 81)).toBeCloseTo(13 / 48, 4);
    expect(parseKnobNote("C9", 33, 81)).toBe(1); // clamped
    expect(parseKnobNote("50 %", 33, 81)).toBe(0.5);
    expect(parseKnobNote("H2", 33, 81)).toBeNull();
  });

  test("the lit notes of a scale on its root", () => {
    expect(scalePitchClasses(SCALES.pentatonic_minor, 9)).toEqual([0, 2, 4, 7, 9]); // A C D E G
    expect(scalePitchClasses(SCALES.major, 0)).toEqual([0, 2, 4, 5, 7, 9, 11]);
    expect(scalePitchClasses(SCALES.octaves, 3)).toEqual([3]);
  });
});
