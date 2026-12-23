/** Pure logic of the instrument UI: knob arithmetic, notes, cables, projections, formats. */

import { attractorPoints, SYSTEMS } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { catalog } from "../src/store/catalog.ts";
import { cableLowestY, cablePath } from "../src/ui/cable.ts";
import {
  formatCutoff,
  formatElapsed,
  formatPercent,
  formatSeconds,
  formatShortTime,
  parseHz,
  parsePercent,
  parseTime,
} from "../src/ui/format.ts";
import {
  angleOf,
  arcPath,
  dragNorm,
  keyNorm,
  linearScale,
  logScale,
  wheelNorm,
} from "../src/ui/knobMath.ts";
import { clampMidi, formatHz, hzOf, midiToNote, safeMidi } from "../src/ui/notes.ts";
import { normalizer, project, projectedExtent, viewOf } from "../src/ui/projection.ts";

describe("knob arithmetic", () => {
  test("a linear [0, 1] scale round-trips and keeps four decimals", () => {
    const s = linearScale(0, 1);
    expect(s.toNorm(0.25)).toBe(0.25);
    expect(s.fromNorm(0.123456)).toBe(0.1235);
    expect(s.fromNorm(-1)).toBe(0);
    expect(s.fromNorm(2)).toBe(1);
  });

  test("a stepped scale (cents) snaps to whole steps", () => {
    const s = linearScale(-100, 100, 1);
    expect(s.fromNorm(0.5)).toBe(0);
    expect(s.fromNorm(0.5031)).toBe(1);
    expect(s.toNorm(-100)).toBe(0);
  });

  test("a log scale gives equal ratios for equal turns", () => {
    const s = logScale(0.05, 600);
    expect(s.fromNorm(0)).toBeCloseTo(0.05, 10);
    expect(s.fromNorm(1)).toBeCloseTo(600, 6);
    const a = s.fromNorm(0.2);
    const b = s.fromNorm(0.4);
    const c = s.fromNorm(0.6);
    expect(b / a).toBeCloseTo(c / b, 2);
    expect(s.toNorm(s.fromNorm(0.37))).toBeCloseTo(0.37, 3);
  });

  test("dragging: 200 px is the full range, Shift is ten times finer", () => {
    expect(dragNorm(0, 200, false)).toBe(1);
    expect(dragNorm(0.5, -100, false)).toBe(0);
    expect(dragNorm(0.5, 100, true)).toBeCloseTo(0.55, 10);
    expect(dragNorm(0.9, 1000, false)).toBe(1);
  });

  test("keys and wheel", () => {
    expect(keyNorm(0.5, "ArrowUp", false)).toBeCloseTo(0.51, 10);
    expect(keyNorm(0.5, "ArrowLeft", true)).toBeCloseTo(0.499, 10);
    expect(keyNorm(0.5, "PageUp", false)).toBeCloseTo(0.6, 10);
    expect(keyNorm(0.5, "Home", false)).toBe(0);
    expect(keyNorm(0.5, "End", false)).toBe(1);
    expect(keyNorm(0.5, "a", false)).toBeNull();
    expect(wheelNorm(0.5, -10, false)).toBeCloseTo(0.52, 10);
    expect(wheelNorm(0.5, 10, true)).toBeCloseTo(0.498, 10);
  });

  test("the pointer sweeps 270 degrees and arcs are valid SVG paths", () => {
    expect(angleOf(0)).toBe(-135);
    expect(angleOf(0.5)).toBe(0);
    expect(angleOf(1)).toBe(135);
    expect(arcPath(22, 22, 16, 0.3, 0.3)).toBe("");
    expect(arcPath(22, 22, 16, 0, 1)).toMatch(/^M[\d.]+ [\d.]+A16 16 0 1 1 [\d.]+ [\d.]+$/);
    expect(arcPath(22, 22, 16, 0.5, 0.6)).toContain(" 0 0 1 ");
  });
});

describe("notes", () => {
  test("MIDI ↔ names with sharps", () => {
    expect(midiToNote(57)).toBe("A3");
    expect(midiToNote(61)).toBe("C#4");
    expect(midiToNote(12)).toBe("C0");
    expect(safeMidi("Bb2", 0)).toBe(46);
    expect(safeMidi("H9", 57)).toBe(57);
    expect(safeMidi(undefined, 57)).toBe(57);
    expect(clampMidi(5)).toBe(12);
    expect(clampMidi(200)).toBe(108);
  });

  test("frequencies", () => {
    expect(hzOf(69)).toBe(440);
    expect(hzOf(57, 100)).toBeCloseTo(233.08, 2);
    expect(formatHz(220)).toBe("220.0 Hz");
    expect(formatHz(55)).toBe("55.00 Hz");
    expect(formatHz(1760)).toBe("1.76 kHz");
  });
});

describe("cables", () => {
  test("a cable runs from its output to its input and sags below both ends", () => {
    const d = cablePath(0, 0, 300, 40);
    expect(d.startsWith("M0.0,0.0 C")).toBe(true);
    expect(d.endsWith(" 300.0,40.0")).toBe(true);
    expect(cableLowestY(0, 0, 300, 40)).toBeGreaterThan(40);
    expect(cableLowestY(0, 100, 300, 0)).toBeGreaterThan(100);
  });

  test("longer cables sag more", () => {
    const short = cableLowestY(0, 0, 150, 0);
    const long = cableLowestY(0, 0, 600, 0);
    expect(long).toBeGreaterThan(short);
  });
});

describe("phase-portrait projection", () => {
  test("every system has a view, and its portrait fits the screen at any sway", () => {
    for (const sys of SYSTEMS) {
      const view = viewOf(sys.name);
      const u = catalog.get(sys.name).uDefault;
      const a = attractorPoints(catalog, sys.name, u, 600, 24, 10);
      const norm = normalizer(a.points, a.dim, a.count);
      const [ex, ey] = projectedExtent(a.points, a.dim, a.count, norm, view);
      expect(ex).toBeGreaterThan(0.3);
      expect(ey).toBeGreaterThan(0.3);
      const out = new Float32Array(2 * a.count);
      for (const sway of [-view.sway, 0, view.sway]) {
        project(a.points, a.dim, a.count, norm, view, sway, out);
        for (let i = 0; i < a.count; i++) {
          expect(Math.abs(out[2 * i]!)).toBeLessThanOrEqual(ex + 1e-5);
          expect(Math.abs(out[2 * i + 1]!)).toBeLessThanOrEqual(ey + 1e-5);
        }
      }
    }
  });

  test("Duffing never rotates (its third variable is the phase of the drive)", () => {
    expect(viewOf("duffing").sway).toBe(0);
  });

  test("normalizing maps each variable to [-1, 1]", () => {
    const pts = Float64Array.from([0, 10, 2, 30, 4, 20]);
    const n = normalizer(pts, 2, 3);
    expect([...n.centre]).toEqual([2, 20]);
    expect([...n.half]).toEqual([2, 10]);
  });
});

describe("readouts", () => {
  test("elapsed time", () => {
    expect(formatElapsed(0)).toBe("0:00.0");
    expect(formatElapsed(5.26)).toBe("0:05.2");
    expect(formatElapsed(59.96)).toBe("0:59.9");
    expect(formatElapsed(65.3)).toBe("1:05.3");
  });

  test("durations", () => {
    expect(formatSeconds(0.05)).toBe("0.05 s");
    expect(formatSeconds(8)).toBe("8.00 s");
    expect(formatSeconds(12.5)).toBe("12.5 s");
    expect(formatSeconds(150)).toBe("2.5 min");
  });

  test("frequencies (the Filter's cutoff)", () => {
    expect(formatCutoff(20)).toBe("20.0 Hz");
    expect(formatCutoff(632.4)).toBe("632 Hz");
    expect(formatCutoff(1262)).toBe("1.26 kHz");
    expect(formatCutoff(12_600)).toBe("12.6 kHz");
    expect(parseHz("800")).toBe(800);
    expect(parseHz(" 800 Hz")).toBe(800);
    expect(parseHz("1.2k")).toBe(1200);
    expect(parseHz("1,2 kHz")).toBe(1200);
    expect(parseHz("loud")).toBeNull();
    expect(parseHz("0")).toBeNull();
  });

  test("short times (the Delay's time, the Reverb's decay)", () => {
    expect(formatShortTime(0.01)).toBe("10 ms");
    expect(formatShortTime(0.2304)).toBe("230 ms");
    expect(formatShortTime(0.9996)).toBe("1.00 s");
    expect(formatShortTime(3)).toBe("3.00 s");
    expect(parseTime("230 ms")).toBeCloseTo(0.23, 12);
    expect(parseTime("0.23 s")).toBe(0.23);
    expect(parseTime("2 min")).toBe(120);
    expect(parseTime("1.5")).toBe(1.5);
    expect(parseTime("230", 3.0001)).toBeCloseTo(0.23, 12); // a bare number of an echo: ms
    expect(parseTime("3", 3.0001)).toBe(3);
    expect(parseTime("soon")).toBeNull();
  });

  test("percentages (mix, feedback, size, damping)", () => {
    expect(formatPercent(0.4)).toBe("40 %");
    expect(parsePercent("40")).toBe(0.4);
    expect(parsePercent("40 %")).toBe(0.4);
    expect(parsePercent("0.4")).toBe(0.4);
    expect(parsePercent("0.5 %")).toBe(0.005);
    expect(parsePercent("250")).toBe(1);
    expect(parsePercent("much")).toBeNull();
    // An emptied field is no number (JavaScript reads "" as 0): the knob stays.
    expect(parsePercent("")).toBeNull();
    expect(parsePercent(" % ")).toBeNull();
  });
});
