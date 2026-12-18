/**
 * The experiments the lessons ask for really work, with the numbers they use. Each test runs
 * a lesson's own patch in the engine, offline, and measures what the learner should hear.
 * The numbers quoted in the lesson files' comments come from here.
 */

import {
  Catalog,
  type CatalogDocument,
  Engine,
  orbitDiagramColumn,
  type PatchDocument,
} from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import catalogJson from "../../../catalog/systems.json";
import { LESSONS } from "../src/lessons/content/index.ts";

const catalog = new Catalog(catalogJson as unknown as CatalogDocument);

/** Run a patch for `seconds` at `fs`, calling `each(i)` for every sample of every chunk. */
function render(
  patch: PatchDocument,
  seconds: number,
  fs: number,
  taps: string[],
  each: (t: number, values: number[]) => void,
): void {
  const chunk = 1000;
  const engine = new Engine({ maxFrames: chunk });
  engine.load(patch, catalog, fs);
  const left = new Float64Array(chunk);
  const right = new Float64Array(chunk);
  const bufs = taps.map((ref) => engine.outputBuffer(ref)!);
  const values = taps.map(() => 0);
  for (let n = 0; n < seconds * fs; n += chunk) {
    engine.process(chunk, left, right);
    for (let i = 0; i < chunk; i++) {
      for (let k = 0; k < bufs.length; k++) values[k] = bufs[k]![i]!;
      each((n + i) / fs, values);
    }
  }
}

function withParams(
  patch: PatchDocument,
  box: string,
  params: Record<string, unknown>,
): PatchDocument {
  const doc = structuredClone(patch);
  const b = doc.blocks.find((x) => x.id === box)!;
  b.params = { ...b.params, ...(params as Record<string, never>) };
  return doc;
}

/** When the twins' x outputs first differ by at least each level (seconds). */
function parting(patch: PatchDocument, levels: number[], fs = 48_000): (number | null)[] {
  const first: (number | null)[] = levels.map(() => null);
  render(patch, 16, fs, ["twin_a.x", "twin_b.x"], (t, [a, b]) => {
    const d = Math.abs(a! - b!);
    levels.forEach((l, k) => {
      if (first[k] === null && d >= l) first[k] = t;
    });
  });
  return first;
}

describe("lesson 1: the twins part after about eight seconds", () => {
  const patch = LESSONS["what-is-chaos"]!.patch;

  test("together for six seconds, apart by ten", { timeout: 30_000 }, () => {
    // 0.001 of the pitch range (A2–A4, 24 semitones) is 2.4 cents; 0.05 is 1.2 semitones.
    const [close, apart, far] = parting(patch, [0.001, 0.05, 0.3]);
    expect(close).toBeGreaterThan(5);
    expect(apart).toBeGreaterThan(6);
    expect(apart).toBeLessThan(11);
    expect(far).toBeLessThan(12);
  });

  test("another seed for twin B (the step's button) parts them at another moment", {
    timeout: 30_000,
  }, () => {
    const step = LESSONS["what-is-chaos"]!.steps.find((s) => s.id === "another")!;
    const set = step.button!.actions.find((a) => a.do === "set")!;
    expect(set).toMatchObject({ box: "twin_b", name: "seed" });
    const seed = (set as { value: number }).value;
    const [before] = parting(patch, [0.05]);
    const [after] = parting(withParams(patch, "twin_b", { seed }), [0.05]);
    expect(after).toBeLessThan(15);
    expect(Math.abs(after! - before!)).toBeGreaterThan(2);
  });
});

/** Rises of a Chaos box's gate, and the Sample & hold's value at each. */
function gates(patch: PatchDocument, seconds: number): { times: number[]; held: number[] } {
  const times: number[] = [];
  const held: number[] = [];
  let prev = 0;
  render(patch, seconds, 4000, ["composer.gate", "hold.out"], (t, [g, h]) => {
    if (g! > 0.5 && prev <= 0.5) {
      times.push(t);
      held.push(h!);
    }
    prev = g!;
  });
  return { times, held };
}

function cv(times: number[]): number {
  const iv = times.slice(1).map((t, i) => t - times[i]!);
  const m = iv.reduce((a, b) => a + b, 0) / iv.length;
  return Math.sqrt(iv.reduce((a, b) => a + (b - m) ** 2, 0) / iv.length) / m;
}

describe("lesson 3: a section you can hear", () => {
  const start = LESSONS.section!.patch;
  const wired = (params: Record<string, unknown>): PatchDocument => {
    const doc = withParams(start, "composer", params);
    doc.cables.push({ from: "composer.x", to: "hold.in" });
    return doc;
  };

  test("at 50% the gate is a clock; at 70% it stumbles", { timeout: 30_000 }, () => {
    const clock = gates(start, 120);
    expect(clock.times.length).toBeGreaterThan(115);
    expect(cv(clock.times)).toBeLessThan(0.15);
    const stumbling = gates(withParams(start, "composer", { threshold: 0.7 }), 120);
    expect(cv(stumbling.times)).toBeGreaterThan(0.3);
  });

  test("x sampled at its own section is always the threshold", { timeout: 30_000 }, () => {
    const { held } = gates(wired({ threshold: 0.7 }), 60);
    expect(Math.max(...held) - Math.min(...held)).toBeLessThan(0.01);
  });

  test("x sampled at the y section varies, and each value decides the next", {
    timeout: 30_000,
  }, () => {
    const { held } = gates(wired({ threshold: 0.5, section: "y" }), 300);
    expect(Math.max(...held) - Math.min(...held)).toBeGreaterThan(0.25);
    // A thin curve: neighbours in x_n have neighbours in x_{n+1}. Sort the pairs by x_n and
    // compare the jumps between consecutive x_{n+1} with the spread of all x_{n+1}.
    const pairs = held.slice(0, -1).map((x, i) => [x, held[i + 1]!] as const);
    pairs.sort((a, b) => a[0] - b[0]);
    let jump = 0;
    for (let i = 1; i < pairs.length; i++) jump += Math.abs(pairs[i]![1] - pairs[i - 1]![1]);
    jump /= pairs.length - 1;
    const mean = held.reduce((a, b) => a + b, 0) / held.length;
    const spread = held.reduce((a, b) => a + Math.abs(b - mean), 0) / held.length;
    // Random values would jump about as much as their spread; a curve, much less.
    expect(jump).toBeLessThan(0.35 * spread);
  });
});

/** Distinct maxima of Rössler's x at knob position u (after a transient): 3 in the window. */
function loopsAt(u: number): number {
  const e = catalog.get("rossler");
  const col = orbitDiagramColumn(catalog, "rossler", e.pMin + u * (e.pMax - e.pMin), "x", 300, 400);
  const v = [...col.maxima].sort((a, b) => a - b);
  let k = 0;
  let last = Number.NEGATIVE_INFINITY;
  for (const x of v) {
    if (x - last > 2e-3 * Math.max(1, Math.abs(x))) {
      k++;
      last = x;
    }
  }
  return k;
}

describe("lesson 4: Rössler's period-3 window", () => {
  const lesson = LESSONS.order!;
  const find = lesson.steps.find((s) => s.id === "find")!.until as { above: number; below: number };

  test("the knob starts in chaos, just below the window", () => {
    const u0 = lesson.patch.blocks.find((b) => b.id === "voice")!.params!.param as number;
    expect(loopsAt(u0)).toBeGreaterThan(30);
    expect(find.above - u0).toBeLessThan(0.05); // a few arrow presses (1% each)
  });

  test("the whole target range is periodic, and wide enough to land on", () => {
    expect(find.below - find.above).toBeGreaterThanOrEqual(0.05);
    for (let u = find.above; u <= find.below + 1e-9; u += 0.004) {
      expect(loopsAt(u), `u = ${u.toFixed(3)}`).toBeLessThanOrEqual(12);
    }
    expect(loopsAt(0.23)).toBe(3);
  });

  test("past the next step's level the chaos is back", () => {
    const level = (lesson.steps.find((s) => s.id === "double")!.until as { above: number }).above;
    expect(loopsAt(level)).toBeGreaterThan(30);
  });
});
