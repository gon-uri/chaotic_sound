/** The Stage's pure logic: layout, which boxes are on stage, normalization and focus. */

import { defaultParam, type PatchDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { Bounds, pickAxes } from "../src/stage/bounds.ts";
import {
  bestColumns,
  CELL,
  fitDistance,
  layoutWithRing,
  ringLayout,
  ringOf,
  stageLayout,
} from "../src/stage/layout.ts";
import { smoothCount, smoothTrail } from "../src/stage/smooth.ts";
import { nextFocus } from "../src/stage/stageStore.ts";
import { labelParts, soundingNote, stageVoices } from "../src/stage/voices.ts";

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

describe("rings", () => {
  const cable = (leader: string, follower: string, mutual?: true) => ({
    leader,
    follower,
    ...(mutual && { mutual }),
  });

  test("a loop of 3 to 5 is a ring, in the loop's order", () => {
    expect(ringOf([cable("a", "c"), cable("c", "b"), cable("b", "a")])).toEqual(["a", "c", "b"]);
    expect(ringOf([cable("a", "b"), cable("b", "c")])).toEqual([]); // a chain
    expect(ringOf([cable("a", "b", true)])).toEqual([]); // a pair
    const six = ["a", "b", "c", "d", "e", "f"];
    expect(ringOf(six.map((v, i) => cable(v, six[(i + 1) % 6]!)))).toEqual([]);
  });

  test("the orbits of a ring do not cover each other", () => {
    for (const n of [3, 4, 5]) {
      const { cells } = ringLayout(n);
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const dx = Math.abs(cells[i]!.x - cells[j]!.x);
          const dy = Math.abs(cells[i]!.y - cells[j]!.y);
          expect(Math.max(dx, dy)).toBeGreaterThan(2); // an orbit is 1.9 wide
        }
      }
    }
  });

  test("other voices stand beside the ring; without a ring nothing changes", () => {
    const ids = ["a", "x", "b", "c", "y"];
    const l = layoutWithRing(ids, ["a", "b", "c"], 16 / 9);
    const right = Math.max(...[0, 2, 3].map((i) => l.cells[i]!.x));
    for (const i of [1, 4]) expect(l.cells[i]!.x).toBeGreaterThan(right + 2);
    expect(layoutWithRing(ids, [], 16 / 9)).toEqual(stageLayout(5, 16 / 9));
  });
});

describe("the smooth trail", () => {
  test("passes through every point and stays on a circle", () => {
    const n = 33; // one turn of 32 steps, as the engine sends it
    const p = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) {
      p.set([Math.cos((2 * Math.PI * i) / 32), Math.sin((2 * Math.PI * i) / 32), 0], 3 * i);
    }
    const out = new Float32Array(3 * smoothCount(n, 3));
    expect(smoothTrail(p, n, 3, -1, out)).toBe(smoothCount(n, 3));
    for (let i = 0; i < n; i++) expect(out[9 * i]).toBeCloseTo(p[3 * i]!, 6);
    for (let i = 3; i < smoothCount(n, 3) - 3; i++) {
      expect(Math.abs(Math.hypot(out[3 * i]!, out[3 * i + 1]!) - 1)).toBeLessThan(1e-3);
    }
  });

  test("a phase that jumps from 2π to 0 is not bent into a swing", () => {
    const p = new Float32Array([5.9, 0, 0, 6.2, 0, 0, 0.2, 0, 0, 0.5, 0, 0]);
    const out = new Float32Array(3 * smoothCount(4, 4));
    const n = smoothTrail(p, 4, 4, 0, out);
    for (let i = 0; i < n; i++) {
      const x = out[3 * i]!;
      expect(x > 5.8 && x < 6.3 ? "end" : x > 0.1 && x < 0.6 ? "start" : x).toMatch(/end|start/);
    }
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
    expect(labelParts(v[2]!, (s) => s)).toEqual({ name: "some_future_box", note: null, id: "x" });
    expect(labelParts(v[0]!, (s) => s.toUpperCase())).toEqual({
      name: "LORENZ",
      note: "C3",
      id: "a",
    });
  });

  test("the label says the note that sounds, and the set note when it is that one", () => {
    expect(soundingNote("A3", undefined)).toBe("A3"); // stopped
    expect(soundingNote("A3", 220)).toBe("A3");
    expect(soundingNote("A3", 261.63)).toBe("C4"); // a cable moves the pitch
    expect(soundingNote("Bb3", 233.08)).toBe("Bb3"); // the visitor's own spelling
    expect(soundingNote("A3", 220 * 2 ** (50 / 1200))).toBe("A3"); // 50 cents sharp
    expect(soundingNote("A3", Number.NaN)).toBe("A3");
    expect(soundingNote(null, 220)).toBeNull(); // a box without a note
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

test("a slow orbit keeps the size of its whole attractor", () => {
  const b = new Bounds();
  b.keepSeed([-10, -10, -10], [10, 10, 10]);
  for (let i = 0; i < 200; i++) {
    b.include(new Float32Array([1, 1, 1, 2, 2, 2]), 2); // a short arc, for 20 seconds
    b.step(0.1);
  }
  expect(b.half[0]).toBeCloseTo(10);
  expect(b.centre[0]).toBeCloseTo(0);
});

describe("focus", () => {
  test("steps through all, each voice, and back to all", () => {
    expect(nextFocus(-1, 1, 3)).toBe(0);
    expect(nextFocus(2, 1, 3)).toBe(-1);
    expect(nextFocus(-1, -1, 3)).toBe(2);
    expect(nextFocus(-1, 1, 1)).toBe(-1); // a single voice has nothing to cycle
  });
});
