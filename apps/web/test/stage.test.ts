/** The Stage's pure logic: layout, which boxes are on stage, normalization and focus. */

import { defaultParam, type PatchDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { Bounds, pickAxes } from "../src/stage/bounds.ts";
import { bestColumns, CELL, fitDistance, stageLayout } from "../src/stage/layout.ts";
import { nextFocus } from "../src/stage/stageStore.ts";
import { stageVoices, voiceLabel } from "../src/stage/voices.ts";

describe("layout", () => {
  test("16 orbits on a 16:9 screen make a 6 × 3 grid", () => {
    expect(bestColumns(16, 16 / 9)).toBe(6);
    const l = stageLayout(16, 16 / 9);
    expect(l.cols).toBe(6);
    expect(l.rows).toBe(3);
  });

  test("1 to 16 orbits never overlap and stay centred", () => {
    for (const aspect of [0.6, 1, 4 / 3, 16 / 9, 2.4]) {
      for (let n = 1; n <= 16; n++) {
        const { cells } = stageLayout(n, aspect);
        expect(cells).toHaveLength(n);
        for (let i = 0; i < n; i++) {
          for (let j = i + 1; j < n; j++) {
            const d = Math.hypot(cells[i]!.x - cells[j]!.x, cells[i]!.y - cells[j]!.y);
            expect(d).toBeGreaterThanOrEqual(CELL - 1e-9);
          }
        }
        const meanX = cells.reduce((s, c) => s + c.x, 0) / n;
        expect(Math.abs(meanX)).toBeLessThan(CELL / 2 + 1e-9);
      }
    }
  });

  test("a wider grid needs the camera further back", () => {
    expect(fitDistance(12, 3, 16 / 9, 38)).toBeGreaterThan(fitDistance(3, 3, 16 / 9, 38));
  });
});

describe("voices", () => {
  const doc = {
    format: "chaotic-sound-patch",
    version: 0,
    blocks: [
      { id: "lfo", type: "modulator", params: {} },
      { id: "a", type: "dynamical", params: { system: "lorenz", note: "C3", param: 0.2 } },
      { id: "b", type: "dynamical", params: {} },
      { id: "x", type: "some_future_box", params: {} },
      { id: "out", type: "output", params: {} },
    ],
    cables: [],
  } as unknown as PatchDocument;
  const isSystem = (n: string): boolean => ["lorenz", "rossler"].includes(n);
  const defaults = (type: string, name: string): unknown =>
    type === "dynamical" ? defaultParam("dynamical", name) : undefined;

  test("boxes that name a known system are shown before anything plays", () => {
    const v = stageVoices(doc, () => false, isSystem, defaults);
    expect(v.map((x) => x.id)).toEqual(["a", "b"]);
    expect(v[0]).toMatchObject({ system: "lorenz", note: "C3", u: 0.2 });
    expect(v[1]!.system).toBe("rossler"); // the default system
  });

  test("any box with a trail appears, whatever its type", () => {
    const v = stageVoices(doc, (id) => id === "x", isSystem, defaults);
    expect(v.map((x) => x.id)).toEqual(["a", "b", "x"]);
    expect(voiceLabel(v[2]!, (s) => s)).toBe("some_future_box · x");
    expect(voiceLabel(v[0]!, (s) => s.toUpperCase())).toBe("LORENZ · C3 · a");
  });
});

describe("bounds", () => {
  test("pickAxes picks variables and flattens a missing depth", () => {
    const src = [1, 2, 3, 4, 5, 6]; // two 3-D points
    const out = new Float32Array(6);
    expect(pickAxes(src, 3, 2, { across: 0, up: 2, depth: 1 }, out)).toBe(2);
    expect([...out]).toEqual([1, 3, 2, 4, 6, 5]);
    pickAxes(src, 3, 2, { across: 0, up: 1, depth: -1 }, out);
    expect([...out]).toEqual([1, 2, 0, 4, 5, 0]);
  });

  test("the box grows fast and shrinks slowly", () => {
    const b = new Bounds();
    b.include(new Float32Array([-10, -10, -10, 10, 10, 10]), 2);
    expect(b.ready).toBe(true);
    expect(b.half[0]).toBeCloseTo(10);
    // Smaller points for a while: the box shrinks, but not at once.
    for (let i = 0; i < 10; i++) {
      b.include(new Float32Array([-1, -1, -1, 1, 1, 1]), 2);
      b.step(0.1);
    }
    expect(b.half[0]).toBeGreaterThan(1.5); // still remembers the big points (one window)
    for (let i = 0; i < 200; i++) {
      b.include(new Float32Array([-1, -1, -1, 1, 1, 1]), 2);
      b.step(0.1);
    }
    expect(b.half[0]).toBeCloseTo(1, 1);
    // A big point again: it grows back within a second.
    for (let i = 0; i < 10; i++) {
      b.include(new Float32Array([-10, -10, -10, 10, 10, 10]), 2);
      b.step(0.1);
    }
    expect(b.half[0]).toBeGreaterThan(9);
  });
});

describe("focus", () => {
  test("steps through all, each voice, and back to all", () => {
    expect(nextFocus(-1, 1, 3)).toBe(0);
    expect(nextFocus(2, 1, 3)).toBe(-1);
    expect(nextFocus(-1, -1, 3)).toBe(2);
    expect(nextFocus(-1, 1, 1)).toBe(-1); // a single voice has nothing to cycle
  });
});
