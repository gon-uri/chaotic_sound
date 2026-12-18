/**
 * Drive loops and the phase probe (spec v0.9 §4.2 step 6 "Drive loops", §6; ADR 0039): one
 * rule per test. The golden fixtures f30–f31 check the loops against the Python reference;
 * these check block-size independence, the order, mutes, live edits and the phase probe
 * (`ratio`, `coherence`, `phase`) against crossings measured here from rendered signals.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { Engine } from "../src/core/engine.ts";
import { orderUnits } from "../src/core/graph.ts";
import { MUTUAL_TONGUES, mutualTongue, TONGUE_DETUNE_CENTS } from "../src/core/mutual.ts";
import type { BlockJson, PatchDocument } from "../src/core/patch.ts";
import { catalog, EXAMPLES, loadPatch } from "./helpers.ts";
import { firstDifference, patch, render } from "./rules-helpers.ts";

const FS = 48_000;
const QUANTUM = 128;

/** Voices `a` and `b` (Dynamical, `params` each), both into a Sum; `cables` added. */
function two(
  a: Record<string, unknown>,
  b: Record<string, unknown>,
  cables: [string, string][],
): PatchDocument {
  const voice = (id: string, params: Record<string, unknown>): BlockJson => ({
    id,
    type: "dynamical",
    params: params as Record<string, never>,
  });
  return patch(
    [
      voice("a", a),
      voice("b", b),
      { id: "mix", type: "sum", params: { gain: 0.4 } },
      { id: "out", type: "output" },
    ],
    [...cables, ["a.out", "mix.in"], ["b.out", "mix.in"], ["mix.out", "out.in"]],
  );
}

const LOOP: [string, string][] = [
  ["a.sync", "b.drive"],
  ["b.sync", "a.drive"],
];

/** Render `seconds` with probes on; return the taps and the last probe values per block. */
function run(
  doc: PatchDocument,
  seconds: number,
  taps: string[] = [],
  setup: (e: Engine) => void = () => {},
): { taps: Float64Array[]; probes: Record<string, Record<string, number>>; audio: Float64Array } {
  const e = new Engine({ maxFrames: QUANTUM });
  e.setProbing(true);
  e.load(doc, catalog, FS);
  setup(e);
  const frames = Math.round(seconds * FS);
  const out = taps.map(() => new Float64Array(frames));
  const audio = new Float64Array(frames);
  const l = new Float64Array(QUANTUM);
  const r = new Float64Array(QUANTUM);
  const frame = new Float64Array(e.probeLayout().length);
  for (let pos = 0; pos < frames; pos += QUANTUM) {
    const n = Math.min(QUANTUM, frames - pos);
    e.process(n, l, r);
    audio.set(l.subarray(0, n), pos);
    taps.forEach((t, k) => {
      out[k]!.set(e.outputBuffer(t)!.subarray(0, n), pos);
    });
    if (pos % 2048 === 0) e.readProbes(frame); // the worklet reads every few quanta
  }
  e.readProbes(frame);
  const probes: Record<string, Record<string, number>> = {};
  for (const s of e.probeLayout().blocks) {
    probes[s.id] = Object.fromEntries(s.names.map((name, k) => [name, frame[s.offset + k]!]));
  }
  return { taps: out, probes, audio };
}

describe("drive loops (spec v0.9 §4.2 step 6, §6)", () => {
  test("a loop is one unit of the order, at its first member; without loops nothing moves", () => {
    const doc = loadPatch("golden/patches/f30_mutual.json");
    expect(orderUnits(doc)).toEqual([
      ["h1", "h2"],
      ["lz", "ro"],
      ["c1", "c2", "c3"],
      ["mix"],
      ["out"],
    ]);
    const plain = two({}, {}, [["a.sync", "b.drive"]]);
    expect(orderUnits(plain)).toEqual([["a"], ["b"], ["mix"], ["out"]]);
  });

  test("only Dynamical boxes joined sync → drive may close a cycle", () => {
    const self = two({}, {}, [["a.sync", "a.drive"]]);
    expect(() => orderUnits(self)).toThrow();
    // a → b → (a Sum) → a: a cycle through a Sum is feedback, refused.
    const throughSum = patch(
      [
        { id: "a", type: "dynamical" },
        { id: "b", type: "dynamical" },
        { id: "s", type: "sum" },
        { id: "out", type: "output" },
      ],
      [
        ["a.sync", "b.drive"],
        ["b.sync", "s.in"],
        ["s.out", "a.drive"],
        ["a.out", "out.in"],
      ],
    );
    expect(() => new Engine({ maxFrames: QUANTUM }).load(throughSum, catalog, FS)).toThrow(/cycle/);
  });

  test.each([1, 7, 100, 1001, 4096])(
    "chunks of %i give the same audio as chunks of 128",
    (block) => {
      for (const f of ["f30_mutual", "f31_mutual_44k1"]) {
        const doc = loadPatch(`golden/patches/${f}.json`);
        const frames = block === 1 ? 4_000 : 20_000;
        const ref = render(doc, frames, { blockSize: 128 });
        const got = render(doc, frames, { blockSize: block });
        expect(firstDifference(got.left, ref.left), f).toBe(-1);
        expect(firstDifference(got.right, ref.right), f).toBe(-1);
      }
    },
  );

  // Equal sub-step counts (same system and note): the loop's N is each member's own n_sub.
  // With different counts a member takes the loop's N smaller steps (spec), so it differs
  // from a lone voice by RK4's own error (about 1e-13 here), as in the reference.
  test("with both knobs at 0 a loop sounds exactly like two lone voices", () => {
    const loop = two({ coupling: 0 }, { cents: 3, coupling: 0 }, LOOP);
    const alone = two({ coupling: 0 }, { cents: 3, coupling: 0 }, []);
    const a = render(loop, 20_000);
    const b = render(alone, 20_000);
    // == (not Object.is): adding ε·(v★ − v) = ±0 may turn a +0 into −0, nothing else.
    expect(a.left.findIndex((v, i) => v !== b.left[i])).toBe(-1);
    expect(a.left.some((v) => v !== 0)).toBe(true);
  });

  test("a muted member keeps driving: the other member's signals do not change", () => {
    const doc = two(
      { range: "route", coupling: 0.3 },
      { range: "route", cents: 30, coupling: 0.3 },
      LOOP,
    );
    const taps = ["a.sync", "b.sync", "b.out"];
    const on = run(doc, 0.5, taps);
    const muted = run(doc, 0.5, taps, (e) => e.setMuted("a", true));
    for (let k = 0; k < taps.length; k++) {
      expect(firstDifference(muted.taps[k]!, on.taps[k]!), taps[k]).toBe(-1);
    }
  });

  test("closing a loop live keeps every state; it takes effect from the next chunk", () => {
    const open = two({ coupling: 0.3 }, { cents: 30, coupling: 0.3 }, [["a.sync", "b.drive"]]);
    const e = new Engine({ maxFrames: QUANTUM });
    e.load(open, catalog, FS);
    const twin = new Engine({ maxFrames: QUANTUM });
    twin.load(open, catalog, FS);
    const l = new Float64Array(QUANTUM);
    const r = new Float64Array(QUANTUM);
    for (let q = 0; q < 50; q++) {
      e.process(QUANTUM, l, r);
      twin.process(QUANTUM, l, r);
    }
    e.edit({ op: "connect", from: "b.sync", to: "a.drive" });
    e.process(QUANTUM, l, r);
    twin.process(QUANTUM, l, r);
    // b is driven the same way in both; a is now pulled by b, so a departs from its twin.
    const aNow = e.outputBuffer("a.sync")!;
    const aTwin = twin.outputBuffer("a.sync")!;
    expect(aNow[0]).not.toBe(aTwin[0]); // the pull acts from the first sample of the chunk
    expect(Math.abs(aNow[0]! - aTwin[0]!)).toBeLessThan(1e-3); // but the state was kept
  });
});

// -- the phase probe -------------------------------------------------------------------

/**
 * Upward crossings of `v` through 0 (fractional sample index), armed below `-arm`: the
 * crossings of a Chua voice's y through μ, read from its `sync` (s·(y − μ), constant knob).
 */
function crossings(v: Float64Array, arm: number): number[] {
  const t: number[] = [];
  let armed = false;
  for (let i = 1; i < v.length; i++) {
    if (v[i]! <= -arm) armed = true;
    if (armed && v[i - 1]! < 0 && 0 <= v[i]!) {
      t.push(i - 1 + (0 - v[i - 1]!) / (v[i]! - v[i - 1]!));
      armed = false;
    }
  }
  return t;
}

/** The phase probe, computed the slow way from two crossing lists over [start, end). */
function reference(own: number[], lead: number[], start: number) {
  const o = own.filter((t) => t >= start);
  const l = lead.filter((t) => t >= start);
  const f = (x: number[]) => (x.length - 1) / (x[x.length - 1]! - x[0]!);
  const ratio = f(o) / f(l);
  let best = [1, 1];
  for (let p = 1; p <= 4; p++)
    for (let q = 1; q <= 4; q++)
      if (Math.abs(ratio - p / q) < Math.abs(ratio - best[0]! / best[1]!)) best = [p, q];
  let re = 0;
  let im = 0;
  let used = 0;
  for (const t of o) {
    const j = l.findLastIndex((x) => x <= t);
    if (j < 0 || j + 1 >= l.length) continue;
    const phi = (t - l[j]!) / (l[j + 1]! - l[j]!);
    re += Math.cos(2 * Math.PI * best[0]! * phi);
    im += Math.sin(2 * Math.PI * best[0]! * phi);
    used++;
  }
  return { ratio, coherence: Math.hypot(re / used, im / used) };
}

describe("the phase probe (ADR 0039)", () => {
  // Chua couples through y, its loop variable: its sync crosses 0 where y crosses μ.
  const chua = { system: "chua", couple: "y" };

  test.each([
    [
      "one-way, in step",
      { ...chua },
      { ...chua, cents: 20, coupling: 0.5 },
      [["a.sync", "b.drive"]],
    ],
    ["one-way, free", { ...chua }, { ...chua, note: "C#4", coupling: 0 }, [["a.sync", "b.drive"]]],
    ["mutual, in step", { ...chua, coupling: 0.3 }, { ...chua, cents: 20, coupling: 0.3 }, LOOP],
  ] as const)(
    "%s: ratio and coherence match crossings measured from the signals",
    (_, a, b, cables) => {
      const seconds = 2;
      const got = run(two(a, b, cables as unknown as [string, string][]), seconds, [
        "a.sync",
        "b.sync",
      ]);
      // Arm well below the mean; the probe arms at μ − 0.1·σ: the same crossings for Chua's y.
      const [ta, tb] = got.taps.map((s) => crossings(s!, 0.02));
      const ref = reference(tb!, ta!, seconds * FS - 0.5 * FS);
      const p = got.probes.b!;
      expect(p.ratio).toBeCloseTo(ref.ratio, 9);
      expect(p.coherence).toBeCloseTo(ref.coherence, 9);
    },
  );

  test("levels: in step reads coherence ≥ 0.9 and ratio 1; free reads low coherence", () => {
    const locked = run(
      two({ range: "route" }, { range: "route", cents: 20, coupling: 0.5 }, [
        ["a.sync", "b.drive"],
      ]),
      2,
    ).probes.b!;
    expect(locked.coherence).toBeGreaterThan(0.9);
    expect(Math.abs(1200 * Math.log2(locked.ratio!))).toBeLessThan(3);
    const mutual = run(
      two({ range: "route", coupling: 0.3 }, { range: "route", cents: 30, coupling: 0.3 }, LOOP),
      2,
    ).probes;
    for (const id of ["a", "b"]) {
      expect(mutual[id]!.coherence, id).toBeGreaterThan(0.9);
      expect(Math.abs(1200 * Math.log2(mutual[id]!.ratio!)), id).toBeLessThan(3);
    }
    const free = run(two({}, { note: "C#4", coupling: 0 }, [["a.sync", "b.drive"]]), 2).probes.b!;
    expect(free.coherence).toBeLessThan(0.5);
    expect(1200 * Math.log2(free.ratio!)).toBeCloseTo(400, -1); // within ±5 cents of C#4/A3
  });

  test("without a drive from a voice's sync the phase probe reads NaN", () => {
    const p = run(two({}, {}, []), 0.5).probes;
    expect(p.a!.ratio).toBeNaN();
    expect(p.b!.coherence).toBeNaN();
    const lfo = patch(
      [
        { id: "lfo", type: "noise" },
        { id: "b", type: "dynamical" },
        { id: "out", type: "output" },
      ],
      [
        ["lfo.out", "b.drive"],
        ["b.out", "out.in"],
      ],
    );
    expect(run(lfo, 0.5).probes.b!.phase).toBeNaN();
  });

  test("the probe only reads: audio is bit-identical with probes on or off", () => {
    const doc = loadPatch("golden/patches/f30_mutual.json");
    const on = run(doc, 0.5).audio;
    const e = new Engine({ maxFrames: QUANTUM });
    e.load(doc, catalog, FS);
    const off = new Float64Array(on.length);
    const l = new Float64Array(QUANTUM);
    const r = new Float64Array(QUANTUM);
    for (let pos = 0; pos < on.length; pos += QUANTUM) {
      const n = Math.min(QUANTUM, on.length - pos);
      e.process(n, l, r);
      off.set(l.subarray(0, n), pos);
    }
    expect(firstDifference(on, off)).toBe(-1);
  });
});

describe("the tongue table (core/mutual.ts)", () => {
  test("equals the study's docs/studies/mutual-tongues.json", () => {
    const path = resolve(EXAMPLES, "..", "docs", "studies", "mutual-tongues.json");
    const json = JSON.parse(readFileSync(path, "utf8"));
    expect(TONGUE_DETUNE_CENTS).toEqual(json.detune_cents);
    const fromJson = Object.fromEntries(
      Object.values(json.systems).map((v) => {
        const s = v as {
          system: string;
          range: string;
          lock_from_c: Record<string, number | null>;
          step_from_c: Record<string, number | null>;
          silent_from_c: Record<string, number | null>;
          safety_resets: number;
        };
        const row = (m: Record<string, number | null>) =>
          TONGUE_DETUNE_CENTS.map((d) => m[String(d)]);
        return [
          `${s.system}:${s.range}`,
          {
            lockFrom: row(s.lock_from_c),
            stepFrom: row(s.step_from_c),
            silentFrom: row(s.silent_from_c),
            resets: s.safety_resets > 0,
          },
        ];
      }),
    );
    expect(MUTUAL_TONGUES).toEqual(fromJson);
  });

  test("mutualTongue reads the nearest detuning at or above", () => {
    expect(mutualTongue("rossler", "route", 15)).toEqual({
      lockFrom: 0.075,
      silentFrom: null,
      resets: false,
    });
    expect(mutualTongue("rossler", "route", -50)!.lockFrom).toBe(0.1);
    expect(mutualTongue("rossler", "chaos", 2000)!.silentFrom).toBe(0.25);
    expect(mutualTongue("aizawa", "chaos", 20)!.lockFrom).toBeNull();
    expect(mutualTongue("lorenz", "route", 0)).toBeNull();
  });
});
