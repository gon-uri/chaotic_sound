/**
 * Coupling, Noise and the Ring modulator (spec §4.2 step 6, §4.15, §4.16, §6; ADR 0026): one
 * spec rule per test. The golden tests (f20–f23) check the same boxes against the Python
 * reference; these check the rules themselves, mostly against an uncoupled twin.
 */

import { describe, expect, test } from "vitest";
import { COUPLING_C, couplingPullsPerLoop, DRIVE_LIMIT } from "../src/core/blocks/dynamical.ts";
import { Noise } from "../src/core/blocks/noise.ts";
import { NOISE_RMS, pinkCoefficients, pinkStep } from "../src/core/dsp/noise.ts";
import { Mulberry32 } from "../src/core/dsp/rng.ts";
import { systemsFor } from "../src/core/dsp/systems.ts";
import { Engine } from "../src/core/engine.ts";
import type { BlockJson, PatchDocument } from "../src/core/patch.ts";
import { catalog } from "./helpers.ts";
import { firstDifference, patch, render } from "./rules-helpers.ts";

const FS = 48_000;
const SYSTEMS = systemsFor("dynamical"); // the voices: a Dynamical box refuses the others
/**
 * The coupling knob at which an identical follower locks. The default 0.5 (κ = 5) is above the
 * threshold of every system but Moore–Spiegel, whose y needs κ ≈ 8–10 (c ≈ 0.7,
 * docs/studies/coupling.md, ADR 0029).
 */
const LOCK_COUPLING: Readonly<Record<string, number>> = { moorespiegel: 0.8 };

/** Leader `a` → follower `b` (both `system` at A3, different seeds), each into a Sum. */
function pair(
  system: string,
  follower: Record<string, unknown> = {},
  extra: { blocks?: BlockJson[]; cables?: [string, string][]; drive?: boolean } = {},
): PatchDocument {
  const cables: [string, string][] = [
    ["a.out", "mix.in"],
    ["b.out", "mix.in"],
    ["mix.out", "out.in"],
    ...(extra.cables ?? []),
  ];
  if (extra.drive !== false) cables.unshift(["a.sync", "b.drive"]);
  return patch(
    [
      ...(extra.blocks ?? []),
      { id: "a", type: "dynamical", params: { system } },
      {
        id: "b",
        type: "dynamical",
        params: { system, ...follower } as unknown as Record<string, never>,
      },
      { id: "mix", type: "sum", params: { gain: 0.5 } },
      { id: "out", type: "output" },
    ],
    cables,
  );
}

/** Mean of |a − b| over [from, to) (samples). */
function meanAbsDiff(a: Float64Array, b: Float64Array, from: number, to: number): number {
  let s = 0;
  for (let i = from; i < to; i++) s += Math.abs(a[i]! - b[i]!);
  return s / (to - from);
}

describe("coupling (spec §4.2 step 6)", () => {
  test("constants: C = 20 pulls per loop at coupling 1, the drive clip at 1.2·π", () => {
    expect(COUPLING_C).toBe(20);
    expect(DRIVE_LIMIT).toBe(1.2);
    expect(couplingPullsPerLoop(0.5)).toBe(5);
    expect(couplingPullsPerLoop(1)).toBe(20);
  });

  test.each(SYSTEMS)("%s: an identical follower locks at the default coupling", (system) => {
    const taps = ["a.sync", "b.sync"];
    const c = LOCK_COUPLING[system];
    const locked = renderTaps(pair(system, c === undefined ? {} : { coupling: c }), 3 * FS, taps);
    const apart = renderTaps(pair(system, {}, { drive: false }), 3 * FS, taps);
    const end = 3 * FS;
    // sync is s_v·(v − μ): about ±0.8 at the peaks. Free twins differ by ~0.3 on average;
    // locked ones by the residual of a per-sample-held drive (≲ 0.01 at A3).
    // Aizawa's free twins differ less on their sync (z): 0.073, measured (ADR 0029).
    expect(meanAbsDiff(apart[0]!, apart[1]!, 2 * FS, end)).toBeGreaterThan(
      system === "aizawa" ? 0.05 : 0.1,
    );
    expect(meanAbsDiff(locked[0]!, locked[1]!, 2 * FS, end)).toBeLessThan(0.01);
  });

  test("without a drive cable the follower is bit-identical to a v0.7 voice", () => {
    const solo = renderTaps(pair("lorenz", { coupling: 1 }, { drive: false }), FS, ["b.out"]);
    const plain = renderTaps(pair("lorenz", {}, { drive: false }), FS, ["b.out"]);
    expect(firstDifference(solo[0]!, plain[0]!)).toBe(-1);
  });

  test("a drive cable at coupling 0 changes nothing (the skip rule)", () => {
    const coupled = renderTaps(pair("chua", { coupling: 0 }), FS, ["b.out"]);
    const free = renderTaps(pair("chua", {}, { drive: false }), FS, ["b.out"]);
    expect(firstDifference(coupled[0]!, free[0]!)).toBe(-1);
  });

  test("sync carries the couple variable, normalized, also when the box is muted", () => {
    const doc = pair("rossler", { couple: "x" });
    const e = new Engine({ maxFrames: 128 });
    e.load(doc, catalog, FS);
    const twin = new Engine({ maxFrames: 128 });
    twin.load(doc, catalog, FS);
    e.setMuted("a", true);
    const l = new Float64Array(128);
    const r = new Float64Array(128);
    let peak = 0;
    for (let q = 0; q < 200; q++) {
      e.process(128, l, r);
      twin.process(128, l, r);
      const s = e.outputBuffer("a.sync")!;
      const t = twin.outputBuffer("a.sync")!;
      expect(firstDifference(s.subarray(0, 128), t.subarray(0, 128))).toBe(-1);
      const fb = e.outputBuffer("b.out")!;
      const tb = twin.outputBuffer("b.out")!;
      expect(firstDifference(fb.subarray(0, 128), tb.subarray(0, 128))).toBe(-1);
      for (let i = 0; i < 128; i++) peak = Math.max(peak, Math.abs(s[i]!));
    }
    // Level-normalized like a voice before amp: peaks near 0.8, never far beyond.
    expect(peak).toBeGreaterThan(0.3);
    expect(peak).toBeLessThan(1.2);
  });

  test("coupling and couple are live settings", () => {
    const e = new Engine({ maxFrames: 128 });
    e.load(pair("lorenz", { coupling: 0 }), catalog, FS);
    const before = e.block("b");
    e.setParam("b", "coupling", 0.9);
    e.setParam("b", "couple", "x");
    expect(e.block("b")).toBe(before); // the same box: no rebuild
    expect(() => e.setParam("b", "couple", "w")).toThrow();
  });

  test("a loud, wild drive never resets the follower (v★ is clipped)", () => {
    const doc = pair(
      "rossler",
      { couple: "x", coupling: 1 },
      {
        drive: false,
        blocks: [{ id: "n", type: "noise", params: { amp: 1 } }],
        cables: [["n.out", "b.drive"]],
      },
    );
    const r = render(doc, 2 * FS);
    expect(r.diagnostics.b?.safety_resets ?? 0).toBe(0);
  });

  test("probes: coupling, sync_error and drive", () => {
    const e = new Engine({ maxFrames: 128 });
    e.setProbing(true);
    e.load(pair("lorenz"), catalog, FS);
    const layout = e.probeLayout();
    const slot = (id: string) => layout.blocks.find((b) => b.id === id)!;
    const f = new Float64Array(layout.length);
    const l = new Float64Array(128);
    const r = new Float64Array(128);
    const read = (id: string, name: string) => f[slot(id).offset + slot(id).names.indexOf(name)]!;
    for (let q = 0; q < 1500; q++) e.process(128, l, r); // 4 s: locked
    e.readProbes(f);
    expect(read("b", "coupling")).toBeCloseTo(0.5, 12);
    expect(read("b", "sync_error")).toBeLessThan(0.02);
    expect(read("b", "drive")).toBeGreaterThan(0.3);
    expect(read("a", "coupling")).toBe(0); // no drive cable
    expect(Number.isNaN(read("a", "sync_error"))).toBe(true);
  });
});

/** Render `frames` samples and return the signals of `taps` ("block.port", left channel). */
function renderTaps(doc: PatchDocument, frames: number, taps: string[]): Float64Array[] {
  const e = new Engine({ maxFrames: 512 });
  e.load(doc, catalog, FS);
  const out = taps.map(() => new Float64Array(frames));
  const l = new Float64Array(512);
  const r = new Float64Array(512);
  for (let pos = 0; pos < frames; pos += 512) {
    const n = Math.min(512, frames - pos);
    e.process(n, l, r);
    taps.forEach((t, k) => {
      out[k]!.set(e.outputBuffer(t)!.subarray(0, n), pos);
    });
  }
  return out;
}

describe("Noise (spec §4.15)", () => {
  function run(params: Record<string, number>, frames: number): Noise {
    const b = new Noise("n", params, { catalog: undefined as never, maxFrames: frames });
    b.reset(FS);
    b.process(frames, [null, null]);
    return b;
  }

  test("rand is every second mulberry32 draw of the seed", () => {
    const b = run({ seed: 42 }, 64);
    const rng = new Mulberry32(42);
    const rand = b.outputs[1]![0]!;
    for (let i = 0; i < 64; i++) {
      expect(rand[i]).toBe(rng.uniform());
      rng.uniform(); // V: the pink filter's own draw
    }
  });

  test.each([0, 0.5, 1])("level at amp 1 is NOISE_RMS (color %s)", (color) => {
    const b = run({ color, amp: 1, seed: 3 }, 4 * FS);
    const x = b.outputs[0]![0]!;
    let s = 0;
    for (let i = FS; i < 4 * FS; i++) s += x[i]! * x[i]!;
    // 3 s of noise: the RMS estimate is within ±2% (pink's low end varies most).
    expect(Math.sqrt(s / (3 * FS)) / NOISE_RMS).toBeCloseTo(1, 1);
  });

  test("the pink cascade has unit energy and −3 dB per octave between 100 Hz and 5 kHz", () => {
    const coef = pinkCoefficients(FS);
    const state = new Float64Array(12);
    const h = new Float64Array(FS);
    let e = 0;
    for (let i = 0; i < FS; i++) {
      h[i] = coef[12]! * pinkStep(i === 0 ? 1 : 0, coef, state);
      e += h[i]! * h[i]!;
    }
    expect(e).toBeCloseTo(1, 12);
    const gainDb = (f: number) => {
      let re = 0;
      let im = 0;
      for (let i = 0; i < FS; i++) {
        re += h[i]! * Math.cos((2 * Math.PI * f * i) / FS);
        im -= h[i]! * Math.sin((2 * Math.PI * f * i) / FS);
      }
      return 10 * Math.log10(re * re + im * im);
    };
    const slope = (gainDb(6400) - gainDb(100)) / 6; // six octaves
    expect(slope).toBeGreaterThan(-3.3);
    expect(slope).toBeLessThan(-2.7);
  });
});

describe("Ring modulator (spec §4.16)", () => {
  test("mix 1 gives 4·a·b; mix 0 gives a; one input missing reads as 0", () => {
    const doc = (mix: number, cables: [string, string][]) =>
      patch(
        [
          { id: "a", type: "dynamical", params: { system: "lorenz" } },
          { id: "b", type: "dynamical", params: { system: "duffing", note: "E4" } },
          { id: "ring", type: "ringmod", params: { mix } },
          { id: "out", type: "output" },
        ],
        [...cables, ["ring.out", "out.in"]],
      );
    const both: [string, string][] = [
      ["a.out", "ring.a"],
      ["b.out", "ring.b"],
    ];
    const [a, b, prod] = renderTaps(doc(1, both), 4096, ["a.out", "b.out", "ring.out"]);
    for (let i = 0; i < 4096; i++) expect(prod![i]).toBe(4 * a![i]! * b![i]!);
    const [a0, dry] = renderTaps(doc(0, both), 4096, ["a.out", "ring.out"]);
    for (let i = 0; i < 4096; i++) expect(dry![i]).toBe(a0![i]);
    const [lone] = renderTaps(doc(1, [["a.out", "ring.a"]]), 4096, ["ring.out"]);
    for (let i = 0; i < 4096; i++) expect(lone![i]! === 0).toBe(true); // ±0
  });
});
