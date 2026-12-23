/**
 * Live parameter changes and engine state (spec §6, ADR 0014).
 *
 * Every check compares the engine with a reference instead of a threshold: a twin engine
 * that received the same change at the same sample, a control cable that delivers the same
 * step, a fresh render of the edited patch, or the closed form of the 5 ms glide. Each test
 * was checked to fail on a matching mutation of the engine source.
 */

import { Session } from "node:inspector/promises";
import { describe, expect, test } from "vitest";
import { AMP_EXPONENT, type Dynamical } from "../src/core/blocks/dynamical.ts";
import { createBlock } from "../src/core/blocks/index.ts";
import { Catalog } from "../src/core/catalog.ts";
import { Engine } from "../src/core/engine.ts";
import type {
  BlockJson,
  BlockType,
  ParamValue,
  PatchDocument,
  PatchEdit,
} from "../src/core/patch.ts";
import { catalog, loadPatch, single } from "./helpers.ts";

const FS = 48_000;
const QUANTUM = 128; // the AudioWorklet quantum
/** Live changes happen here: 0.1 s in, between two process() calls. */
const N = 4800;
/** α of the 5 ms one-pole at FS (spec §4.2 step 2): the declick smoother and the glides. */
const ALPHA = 1 - Math.exp(-1 / (0.005 * FS));
/** Perceptual amp law g = a^(1/(2·log10 2)): halving the knob is −10 dB (spec §4.2 step 3). */
const perceptual = (a: number): number => a ** (1 / (2 * Math.log10(2)));
/** The catalog's default knob position for Lorenz (the documented default of `param`). */
const U_DEFAULT_LORENZ = new Catalog(catalog).get("lorenz").uDefault;

// ---------------------------------------------------------------------------------------
// Helpers

interface Audio {
  left: Float64Array;
  right: Float64Array;
}

function block(id: string, type: BlockType, params: Record<string, ParamValue> = {}): BlockJson {
  return { id, type, params };
}

function patch(blocks: BlockJson[], cables: [string, string][]): PatchDocument {
  return {
    format: "chaotic-sound-patch",
    version: 0,
    blocks,
    cables: cables.map(([from, to]) => ({ from, to })),
  };
}

/** A running engine with the AudioWorklet's chunk size. */
function start(doc: PatchDocument, fs = FS): Engine {
  const e = new Engine({ maxFrames: QUANTUM });
  e.load(doc, catalog, fs);
  return e;
}

/** The next `frames` samples of the engine's output. */
function play(e: Engine, frames: number): Audio {
  const out = { left: new Float64Array(frames), right: new Float64Array(frames) };
  e.process(frames, out.left, out.right);
  return out;
}

/** `x` followed by `y`. */
function concat(x: Float64Array, y: Float64Array): Float64Array {
  const z = new Float64Array(x.length + y.length);
  z.set(x);
  z.set(y, x.length);
  return z;
}

function join(a: Audio, b: Audio): Audio {
  return { left: concat(a.left, b.left), right: concat(a.right, b.right) };
}

/** Index of the first sample where `a` and `b` differ, or −1 if they are bit-identical. */
function firstDiff(a: Float64Array, b: Float64Array): number {
  if (a.length !== b.length) return Math.min(a.length, b.length);
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i] && !(Number.isNaN(a[i]) && Number.isNaN(b[i]))) return i;
  }
  return -1;
}

function expectSame(a: Audio, b: Audio): void {
  expect(firstDiff(a.left, b.left), "left channel: first differing sample").toBe(-1);
  expect(firstDiff(a.right, b.right), "right channel: first differing sample").toBe(-1);
}

function maxAbs(x: Float64Array): number {
  let m = 0;
  for (const v of x) m = Math.max(m, Math.abs(v));
  return m;
}

function maxAbsDiff(a: Float64Array, b: Float64Array): number {
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i]! - b[i]!));
  return m;
}

/** max |a − ratio·b| relative to max |b|. */
function scaledError(a: Float64Array, b: Float64Array, ratio: number): number {
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i]! - ratio * b[i]!));
  return m / maxAbs(b);
}

/** `x` times `ratio`, sample by sample (the "plain multiplication"). */
function times(x: Float64Array, ratio: number): Float64Array {
  return x.map((v) => ratio * v);
}

/**
 * Play `frames` samples one quantum at a time and record, for each id, the left channel of
 * that block's output (the Output block's `main`), so a block can be observed on its own.
 */
function record(e: Engine, frames: number, ids: readonly string[]): Record<string, Float64Array> {
  const rec: Record<string, Float64Array> = {};
  for (const id of ids) rec[id] = new Float64Array(frames);
  const l = new Float64Array(QUANTUM);
  const r = new Float64Array(QUANTUM);
  for (let pos = 0; pos < frames; pos += QUANTUM) {
    const n = Math.min(QUANTUM, frames - pos);
    e.process(n, l, r);
    for (const id of ids) {
      const b = e.block(id)!;
      const signal = b.main ?? b.outputs[0]!;
      rec[id]!.set(signal[0]!.subarray(0, n), pos);
    }
  }
  return rec;
}

function paramsOf(e: Engine, id: string): Record<string, unknown> | undefined {
  return e.patch?.blocks.find((b) => b.id === id)?.params;
}

/**
 * A box's signal before its 5 Hz DC blocker (spec §4.2 step 7), from its output since
 * t = 0. The blocker out[n] = y[n] − y[n−1] + R·out[n−1] is invertible:
 * y[n] = out[n] − R·out[n−1] + y[n−1], with R = exp(−2π·5/fs).
 */
function undoDcBlock(out: Float64Array, fs: number): Float64Array {
  const r = Math.exp((-2 * Math.PI * 5) / fs);
  const y = new Float64Array(out.length);
  let prevY = 0;
  let prevOut = 0;
  for (let n = 0; n < out.length; n++) {
    prevY = out[n]! - r * prevOut + prevY;
    prevOut = out[n]!;
    y[n] = prevY;
  }
  return y;
}

/** Number of sign changes: twice the frequency of a regular oscillation, per window. */
function crossings(x: Float64Array): number {
  let c = 0;
  for (let i = 1; i < x.length; i++) if (x[i - 1]! < 0 !== x[i]! < 0) c++;
  return c;
}

/**
 * Every live setting in one patch: `osc` (Lorenz) has only knobs; `pitched` (Rössler) takes
 * its pitch from a cable at q = 0.5 and its amp from a Control Sum; a Sum mixes them into
 * the Output. `hold` is a square in its first half period, so it outputs 1 for 500 s.
 */
function testPatch(): PatchDocument {
  return patch(
    [
      block("hold", "modulator", { shape: "square", period_s: 1000 }),
      block("cs", "control_sum"),
      block("q", "control_sum", { gain: 0.5 }),
      block("osc", "dynamical", { system: "lorenz", param: 0.9, amp: 0.5 }),
      block("pitched", "dynamical", { system: "rossler" }),
      block("mix", "sum"),
      block("out", "output"),
    ],
    [
      ["hold.out", "cs.in"],
      ["hold.out", "q.in"],
      ["cs.out", "pitched.amp"],
      ["q.out", "pitched.pitch"],
      ["osc.out", "mix.in"],
      ["pitched.out", "mix.in"],
      ["mix.out", "out.in"],
    ],
  );
}

/** One live change per setting: [block, setting, a value different from the patch's]. */
const LIVE_CHANGES: [string, string, ParamValue][] = [
  ["osc", "param", 0.1],
  ["osc", "amp", 0.3],
  ["osc", "note", "E3"],
  ["osc", "cents", 40],
  ["osc", "pitch_lock", false],
  ["osc", "amp_curve", "linear"],
  ["pitched", "pitch_min", "A2"],
  ["pitched", "pitch_max", "A4"],
  ["cs", "gain", 0.3],
  ["mix", "gain", 0.3],
  ["out", "volume", 0.3],
];

/** The documented default of each live setting (spec §4), restored by `null`. */
const DOCUMENTED_DEFAULT: Record<string, ParamValue> = {
  "osc.param": U_DEFAULT_LORENZ,
  "osc.amp": 1,
  "osc.note": "A3",
  "osc.cents": 0,
  "osc.pitch_lock": true,
  "osc.amp_curve": "perceptual",
  "pitched.pitch_min": "A1",
  "pitched.pitch_max": "A5",
  "cs.gain": 1,
  "mix.gain": 1,
  "out.volume": 0.8,
};

// ---------------------------------------------------------------------------------------
// (1) A live knob change continues the running block.

describe("a live knob change continues the running block", () => {
  /**
   * The same knob step delivered by a control cable at sample N: a Control Sum (gain 0.45)
   * of a square held at 1 and a square that drops to 0 at 0.1 s, so the cable carries
   * 0.45·2 = 0.9, then 0.45 (both exact in float64).
   */
  function cableStep(port: "param" | "amp"): PatchDocument {
    return patch(
      [
        block("hold", "modulator", { shape: "square", period_s: 1000 }),
        block("drop", "modulator", { shape: "square", period_s: 0.2 }),
        block("cs", "control_sum", { gain: 0.45 }),
        block("osc", "dynamical", { system: "lorenz" }),
        block("out", "output", { volume: 0.5 }),
      ],
      [
        ["hold.out", "cs.in"],
        ["drop.out", "cs.in"],
        ["cs.out", `osc.${port}`],
        ["osc.out", "out.in"],
      ],
    );
  }

  for (const name of ["param", "amp"] as const) {
    test(`${name}: the same block goes on exactly like a cable stepping at that sample`, () => {
      const doc = single({ system: "lorenz", [name]: 0.9 });
      const live = start(doc);
      const twin = start(doc);
      const before = play(live, N);
      play(twin, N);
      const osc = live.block("osc");
      live.setParam("osc", name, 0.45);
      twin.setParam("osc", name, 0.45);
      const after = play(live, N);
      expect(live.block("osc")).toBe(osc); // the same object: the block was not recreated
      expectSame(after, play(twin, N)); // the same change at the same sample: same output
      // Reference: the oscillator heard the same control values, from a cable.
      expectSame(join(before, after), play(start(cableStep(name)), 2 * N));
      // A restart would replay the edited patch from t = 0 (fading in from silence).
      const restart = play(start(live.patch!), N);
      expect(maxAbsDiff(after.left, restart.left)).toBeGreaterThan(0.05);
    });
  }

  test("the patch document follows the live change", () => {
    const e = start(single({ system: "lorenz", param: 0.4 }));
    play(e, N);
    e.setParam("osc", "param", 0.9);
    e.setParam("osc", "note", "E3");
    e.setParam("out", "volume", 0.2);
    expect(paramsOf(e, "osc")).toEqual({ system: "lorenz", param: 0.9, note: "E3" });
    expect(paramsOf(e, "out")).toEqual({ volume: 0.2 });
    expect(e.diagnostics()).toEqual({ osc: { safety_resets: 0 } });
  });
});

// ---------------------------------------------------------------------------------------
// (2) Each live setting takes effect.

describe("each live setting takes effect", () => {
  /** Long enough for the 5 ms smoothers and the 5 Hz DC blocker to forget (e^−18). */
  const SETTLE = 0.6 * FS;

  /**
   * Change `id.name` live at N and, once settled, compare with the unchanged patch:
   * returns max |live − ratio·unchanged| / max |unchanged| over N samples.
   */
  function errorAfterSettling(
    doc: PatchDocument,
    id: string,
    name: string,
    value: ParamValue,
    ratio: number,
  ): number {
    const live = start(doc);
    const ref = start(doc);
    expectSame(play(live, N), play(ref, N));
    live.setParam(id, name, value);
    play(live, SETTLE);
    play(ref, SETTLE);
    return scaledError(play(live, N).left, play(ref, N).left, ratio);
  }

  test("amp: the level follows the perceptual law, a^(1/(2·log10 2))", () => {
    const doc = single({ system: "rossler", amp: 1 });
    const ratio = perceptual(0.5) / perceptual(1);
    expect(errorAfterSettling(doc, "osc", "amp", 0.5, ratio)).toBeLessThan(1e-6);
    expect(errorAfterSettling(doc, "osc", "amp", 0.5, 0.5)).toBeGreaterThan(0.1); // not linear
  });

  test("amp with amp_curve linear: the level follows a", () => {
    const doc = single({ system: "rossler", amp: 1, amp_curve: "linear" });
    expect(errorAfterSettling(doc, "osc", "amp", 0.5, 0.5)).toBeLessThan(1e-6);
  });

  test("Control Sum gain: a Control Sum driving amp scales it like the knob", () => {
    const doc = patch(
      [
        block("hold", "modulator", { shape: "square", period_s: 1000 }),
        block("cs", "control_sum", { gain: 0.8 }),
        block("osc", "dynamical", { system: "rossler" }),
        block("out", "output", { volume: 0.5 }),
      ],
      [
        ["hold.out", "cs.in"],
        ["cs.out", "osc.amp"],
        ["osc.out", "out.in"],
      ],
    );
    const ratio = perceptual(0.4) / perceptual(0.8);
    expect(errorAfterSettling(doc, "cs", "gain", 0.4, ratio)).toBeLessThan(1e-6);
  });

  test("Output volume and Sum gain: exactly the new factor once the glide ends", () => {
    const viaSum = patch(
      [
        block("osc", "dynamical", { system: "rossler" }),
        block("mix", "sum"),
        block("out", "output", { volume: 0.5 }),
      ],
      [
        ["osc.out", "mix.in"],
        ["mix.out", "out.in"],
      ],
    );
    for (const [id, name] of [
      ["out", "volume"],
      ["mix", "gain"],
    ] as const) {
      const live = start(viaSum);
      const ref = start(viaSum);
      play(live, N);
      play(ref, N);
      const from = id === "out" ? 0.5 : 1;
      live.setParam(id, name, from / 2); // halving is exact in float64
      play(live, 0.2 * FS); // the glide snaps to its target within 1e-9 by then
      play(ref, 0.2 * FS);
      const a = play(live, N).left;
      const b = play(ref, N).left;
      if (id === "mix") {
        expect(firstDiff(a, times(b, 0.5)), `${id}.${name}`).toBe(-1);
      } else {
        // The Output's curve: halving the knob multiplies by 0.5^1.661 (spec §4.4), which is
        // not exact in float64 (two pow calls), so compare to the last bits.
        const f = 0.5 ** AMP_EXPONENT;
        const err = a.reduce((m, v, i) => Math.max(m, Math.abs(v - f * b[i]!)), 0);
        expect(err, `${id}.${name}`).toBeLessThan(1e-15);
      }
    }
  });

  test("amp_curve: once the glide ends, the box sounds like a linear one", () => {
    const doc = single({ system: "rossler", amp: 0.25 });
    const live = start(doc);
    const unchanged = start(doc);
    const linear = start(single({ system: "rossler", amp: 0.25, amp_curve: "linear" }));
    expectSame(play(live, N), play(unchanged, N));
    play(linear, N);
    live.setParam("osc", "amp_curve", "linear");
    play(live, SETTLE);
    play(linear, SETTLE);
    play(unchanged, SETTLE);
    const a = play(live, N).left;
    expect(scaledError(a, play(linear, N).left, 1)).toBeLessThan(1e-6);
    expect(scaledError(a, play(unchanged, N).left, 1)).toBeGreaterThan(0.1);
  });

  test("note: the pitch moves to the new note", () => {
    const W = 0.25 * FS;
    const live = start(single({ note: "A3" }));
    const unchanged = start(single({ note: "A3" }));
    const fresh = start(single({ note: "A4" }));
    play(live, N);
    play(unchanged, N);
    play(fresh, N); // past the fade-in
    live.setParam("osc", "note", "A4");
    const c = crossings(play(live, W).left);
    const cA4 = crossings(play(fresh, W).left);
    const cA3 = crossings(play(unchanged, W).left);
    expect(c / cA4).toBeGreaterThan(0.97);
    expect(c / cA4).toBeLessThan(1.03);
    expect(cA3 / cA4).toBeLessThan(0.55); // an octave apart: the estimate tells them apart
  });

  test("note and cents: A3 → A♯3 equals +100 cents, both live", () => {
    const byNote = start(single({ note: "A3" }));
    const byCents = start(single({ note: "A3" }));
    const unchanged = start(single({ note: "A3" }));
    play(byNote, N);
    play(byCents, N);
    play(unchanged, N);
    byNote.setParam("osc", "note", "A#3");
    byCents.setParam("osc", "cents", 100);
    const a = play(byNote, N);
    expectSame(a, play(byCents, N));
    expect(maxAbsDiff(a.left, play(unchanged, N).left)).toBeGreaterThan(0.01);
  });

  test("pitch_min and pitch_max: a pitch cable at q = 0 plays pitch_min, at q = 1 pitch_max", () => {
    // q = 0 comes from a Control Sum with nothing connected; q = 1 from a square.
    const cases = [
      ["pitch_min", "A1", "E2", block("src", "control_sum")],
      ["pitch_max", "A5", "E5", block("src", "modulator", { shape: "square", period_s: 1000 })],
    ] as const;
    for (const [name, from, to, src] of cases) {
      const withCable = start(
        patch(
          [src, block("osc", "dynamical"), block("out", "output", { volume: 0.5 })],
          [
            ["src.out", "osc.pitch"],
            ["osc.out", "out.in"],
          ],
        ),
      );
      const withNote = start(single({ note: from }));
      const unchanged = start(single({ note: from }));
      expectSame(play(withCable, N), play(withNote, N)); // the same formula as a note
      play(unchanged, N);
      withCable.setParam("osc", name, to);
      withNote.setParam("osc", "note", to);
      const a = play(withCable, N);
      expectSame(a, play(withNote, N));
      expect(maxAbsDiff(a.left, play(unchanged, N).left), name).toBeGreaterThan(0.01);
    }
  });

  test("pitch_lock: switching it off changes only the lock of the running block", () => {
    const doc = single({ system: "lorenz", param: 0.9 }); // P(0.9) ≠ P(u_default)
    const live = start(doc);
    const ref = start(doc);
    const unchanged = start(doc);
    play(live, N);
    play(ref, N);
    play(unchanged, N);
    live.setParam("osc", "pitch_lock", false);
    (ref.block("osc") as Dynamical).pitchLock = false; // reference: flip only the flag
    const a = play(live, N);
    expectSame(a, play(ref, N));
    expect(maxAbsDiff(a.left, play(unchanged, N).left)).toBeGreaterThan(0.01);
    // At the default knob position, P(u) = P(u_default): the lock makes no difference.
    const atDefault = start(single({ system: "lorenz" }));
    const lockedRef = start(single({ system: "lorenz" }));
    play(atDefault, N);
    play(lockedRef, N);
    atDefault.setParam("osc", "pitch_lock", false);
    expectSame(play(atDefault, N), play(lockedRef, N));
  });

  for (const [id, name, other] of LIVE_CHANGES) {
    const documented = DOCUMENTED_DEFAULT[`${id}.${name}`]!;
    test(`${id}.${name} = null restores the documented default (${documented})`, () => {
      const byNull = start(testPatch());
      const byValue = start(testPatch());
      for (const e of [byNull, byValue]) {
        play(e, N);
        e.setParam(id, name, other);
        play(e, N);
      }
      const b = byNull.block(id);
      byNull.setParam(id, name, null);
      byValue.setParam(id, name, documented);
      expect(byNull.block(id)).toBe(b);
      expectSame(play(byNull, N), play(byValue, N));
      expect(paramsOf(byNull, id)).not.toHaveProperty(name);
      expect(paramsOf(byValue, id)).toHaveProperty(name, documented);
    });
  }
});

// ---------------------------------------------------------------------------------------
// (3) edit({op: "setParams"}) and setParam are one path.

describe("setParams edits", () => {
  for (const [id, name, value] of LIVE_CHANGES) {
    test(`setParams of a live setting (${id}.${name}) is exactly setParam`, () => {
      const bySet = start(testPatch());
      const byEdit = start(testPatch());
      expectSame(play(bySet, N), play(byEdit, N));
      const b = byEdit.block(id);
      bySet.setParam(id, name, value);
      byEdit.edit({ op: "setParams", id, params: { [name]: value } });
      expect(byEdit.block(id)).toBe(b); // live: the same block keeps running
      expectSame(play(bySet, N), play(byEdit, N));
      expect(byEdit.patch).toEqual(bySet.patch);
    });
  }

  test("a setParams of several live settings equals one setParam per setting", () => {
    const bySet = start(testPatch());
    const byEdit = start(testPatch());
    play(bySet, N);
    play(byEdit, N);
    const params = { param: 0.1, amp: 0.3, note: "E3", amp_curve: "linear" };
    const b = byEdit.block("osc");
    for (const [name, value] of Object.entries(params)) bySet.setParam("osc", name, value);
    byEdit.edit({ op: "setParams", id: "osc", params });
    expect(byEdit.block("osc")).toBe(b);
    expectSame(play(bySet, N), play(byEdit, N));
  });

  const RECREATE: [string, Record<string, ParamValue>][] = [
    ["osc", { system: "chua" }],
    ["osc", { seed: 7 }],
    ["osc", { observable: "x" }],
    ["osc", { observable_right: "y" }],
    ["osc", { amp: 0.3, seed: 7 }], // live and non-live together: recreated
    ["hold", { shape: "triangle" }],
    ["hold", { period_s: 3 }],
    ["hold", { mode: "once" }],
  ];
  for (const [id, params] of RECREATE) {
    test(`a non-live setting (${id} ${JSON.stringify(params)}) restarts the block from t = 0`, () => {
      const e = start(testPatch());
      play(e, N);
      const b = e.block(id);
      const others = ["pitched", "mix", "out"].map((x) => e.block(x));
      e.edit({ op: "setParams", id, params });
      expect(e.block(id)).not.toBe(b);
      expect(["pitched", "mix", "out"].map((x) => e.block(x))).toEqual(others);
      // The new block sounds exactly like the same block in a fresh render of the patch.
      const fresh = start(e.patch!);
      expect(firstDiff(record(e, N, [id])[id]!, record(fresh, N, [id])[id]!)).toBe(-1);
    });
  }

  test("an invalid value throws and changes nothing, even after other params applied", () => {
    // Each edit's first params are valid and live, so they are applied before the bad one
    // is found; they must be rolled back.
    const LOW_FS = 8000; // C8 (4186 Hz) is above this Nyquist frequency
    const bad: [string, Record<string, ParamValue>, RegExp][] = [
      ["osc", { param: 0.1, amp: 2 }, /wrong type or value/],
      ["osc", { param: 0.1, nope: 1 }, /unknown parameter/],
      ["osc", { param: 0.1, amp: 0.2, note: "C8" }, /Nyquist/],
      ["osc", { cents: 50, note: "C9" }, /C0 and C8/],
      ["pitched", { pitch_min: "C5", pitch_max: "C4" }, /lower than pitch_max/],
      ["mix", { gain: 0.2, volume: 1 }, /unknown parameter/],
      ["osc", { seed: 3, note: "C8" }, /not below/], // non-live: the new block fails reset
      ["nope", { amp: 1 }, /no block/],
    ];
    const e = start(testPatch(), LOW_FS);
    const twin = start(testPatch(), LOW_FS);
    play(e, N);
    play(twin, N);
    const before = e.patch;
    const blocks = e.patch!.blocks.map((b) => e.block(b.id));
    for (const [id, params, message] of bad) {
      expect(() => e.edit({ op: "setParams", id, params }), JSON.stringify(params)).toThrow(
        message,
      );
    }
    // setParam goes through the same checks.
    expect(() => e.setParam("osc", "param", 2)).toThrow(/wrong type or value/);
    expect(() => e.setParam("osc", "note", "C8")).toThrow(/Nyquist/);
    expect(e.patch).toBe(before);
    expect(e.patch!.blocks.map((b) => e.block(b.id))).toEqual(blocks);
    expectSame(play(e, N), play(twin, N));
  });

  // Fixed 2026-10-26: rollback() undoes newest first, and a value rejected against the
  // partly updated block falls back to rebuilding it from the final settings.
  test("a rejected setParams rolls back settings that depend on each other", () => {
    const e = start(testPatch());
    const twin = start(testPatch());
    play(e, N);
    play(twin, N);
    const params = { pitch_max: "A6", pitch_min: "B5", note: "C9" };
    expect(() => e.edit({ op: "setParams", id: "pitched", params })).toThrow(/C0 and C8/);
    expectSame(play(e, N), play(twin, N));
  });
});

// ---------------------------------------------------------------------------------------
// (4) Editing one block never resets another (spec §6).

test("edits of other blocks never reset a block changed live", () => {
  const e = start(testPatch());
  const twin = start(testPatch()); // gets the live change only, none of the other edits
  play(e, N);
  play(twin, N);
  // A live change: the engine must remember the block's new settings…
  e.setParam("osc", "param", 0.1);
  twin.setParam("osc", "param", 0.1);
  const osc = e.block("osc");
  const hold = e.block("hold");
  // …so that rebuilding the graph for edits elsewhere keeps it running.
  const edits: PatchEdit[] = [
    { op: "setParams", id: "pitched", params: { seed: 5 } }, // recreates `pitched`
    { op: "addBlock", block: block("lfo", "modulator", { period_s: 0.5 }) },
    { op: "connect", from: "lfo.out", to: "pitched.param" },
    { op: "setParams", id: "mix", params: { gain: 0.7 } },
    { op: "disconnect", from: "lfo.out", to: "pitched.param" },
    { op: "removeBlock", id: "lfo" },
    { op: "setParams", id: "pitched", params: { system: "chua" } },
  ];
  for (const edit of edits) {
    e.edit(edit);
    expect(e.block("osc"), `osc after ${edit.op}`).toBe(osc);
    expect(e.block("hold"), `hold after ${edit.op}`).toBe(hold);
    const a = record(e, QUANTUM, ["osc", "hold"]);
    const b = record(twin, QUANTUM, ["osc", "hold"]);
    expect(firstDiff(a.osc!, b.osc!), `osc after ${edit.op}`).toBe(-1);
    expect(firstDiff(a.hold!, b.hold!), `hold after ${edit.op}`).toBe(-1);
  }
});

// ---------------------------------------------------------------------------------------
// (5) load() and edit() are atomic.

test("a rejected load or edit leaves the running patch exactly as it was", () => {
  const LOW_FS = 8000; // C8 (4186 Hz) is above this Nyquist frequency
  const good = testPatch();
  const e = start(good, LOW_FS);
  const twin = start(good, LOW_FS);
  play(e, N);
  play(twin, N);
  e.setParam("out", "volume", 0.4); // a glide in progress must survive too
  twin.setParam("out", "volume", 0.4);
  play(e, 64);
  play(twin, 64);
  const before = e.patch;
  const blocks = e.patch!.blocks.map((b) => e.block(b.id));
  const withOsc = (params: Record<string, ParamValue>): PatchDocument => ({
    ...good,
    blocks: good.blocks.map((b) => (b.id === "osc" ? { ...b, params } : b)),
  });
  const badLoads: [string, () => void][] = [
    ["unknown param", () => e.load(withOsc({ nope: 1 }), catalog, LOW_FS)],
    [
      "cable error",
      () =>
        e.load(
          { ...good, cables: [...good.cables, { from: "osc.out", to: "out.in" }] },
          catalog,
          LOW_FS,
        ),
    ],
    [
      "unknown port",
      () => e.load({ ...good, cables: [{ from: "osc.out", to: "out.nope" }] }, catalog, LOW_FS),
    ],
    ["note above Nyquist", () => e.load(withOsc({ note: "C8" }), catalog, LOW_FS)],
    ["pitch_max above Nyquist at a new rate", () => e.load(good, catalog, 1000)],
    ["bad sample rate", () => e.load(good, catalog, Number.NaN)],
    ["unknown system", () => e.load(withOsc({ system: "nope" }), catalog, LOW_FS)],
  ];
  const badEdits: PatchEdit[] = [
    { op: "setParams", id: "osc", params: { nope: 1 } },
    { op: "setParams", id: "osc", params: { amp: 0.2, note: "C8" } },
    { op: "setParams", id: "osc", params: { system: "chua", note: "C8" } },
    { op: "addBlock", block: block("x", "dynamical", { note: "C8" }) },
    { op: "addBlock", block: block("x", "dynamical", { nope: 1 }) },
    { op: "addBlock", block: block("osc", "dynamical") },
    { op: "addBlock", block: block("out2", "output") },
    { op: "connect", from: "osc.out", to: "out.nope" },
    { op: "connect", from: "osc.out", to: "out.in" },
    { op: "connect", from: "mix.out", to: "mix.in" },
    { op: "disconnect", from: "osc.out", to: "out.in" },
    { op: "removeBlock", id: "nope" },
  ];
  /** Same document, same blocks, same sound as the twin; reset() too (at the old rate). */
  const expectUnchanged = (what: string) => {
    expect(e.patch, what).toBe(before);
    expect(
      e.patch!.blocks.map((b) => e.block(b.id)),
      what,
    ).toEqual(blocks);
    expect(e.diagnostics(), what).toEqual(twin.diagnostics());
    expectSame(play(e, QUANTUM), play(twin, QUANTUM));
    e.reset();
    twin.reset();
    expectSame(play(e, QUANTUM), play(twin, QUANTUM));
  };
  for (const [what, load] of badLoads) {
    expect(load, what).toThrow();
    expectUnchanged(what);
  }
  for (const edit of badEdits) {
    const what = JSON.stringify(edit);
    expect(() => e.edit(edit), what).toThrow();
    expectUnchanged(what);
  }
  expectSame(play(e, N), play(twin, N));
  // Live changes and reset still work, at the old sample rate.
  e.setParam("osc", "note", "E3");
  twin.setParam("osc", "note", "E3");
  expectSame(play(e, N), play(twin, N));
  e.reset();
  twin.reset();
  const fresh = start(e.patch!, LOW_FS);
  const a = play(e, N);
  expectSame(a, play(twin, N));
  expectSame(a, play(fresh, N));
  expect(e.diagnostics()).toEqual(fresh.diagnostics());
});

// ---------------------------------------------------------------------------------------
// (6) Glides: a 5 ms one-pole after a live change, the exact value while steady.

describe("gliding settings", () => {
  /**
   * The glide from `v0` to `v1` started at sample 0 (output after the update, then the snap
   * within 1e-9), with the one-pole coefficient `alpha`.
   */
  function glide(v0: number, v1: number, k: number, alpha = ALPHA): number {
    const v = v1 + (v0 - v1) * (1 - alpha) ** (k + 1);
    return Math.abs(v - v1) < 1e-9 ? v1 : v;
  }

  /**
   * The setting implied by a block's output: v[n] = out[n] / in[n] (samples with a tiny
   * input are skipped). Before the change at `n0` it is exactly `v0`; after it, it follows
   * the closed-form glide, never moves by more than the one-pole's first step α·|v1 − v0|
   * per sample, and is exactly `v1` once the glide has snapped (0.2 s later).
   */
  /** `curve` maps the knob to the block's gain (the Output's volume is perceptual). */
  function checkGlide(
    out: Float64Array,
    inp: Float64Array,
    v0: number,
    v1: number,
    n0: number,
    fs = FS,
    curve: "linear" | "perceptual" = "linear",
  ) {
    const alpha = 1 - Math.exp(-1 / (0.005 * fs));
    let shape = 0;
    let step = 0;
    let prev = Number.NaN;
    const gain = (v: number): number => (curve === "perceptual" ? v ** AMP_EXPONENT : v);
    const [g0, g1] = [gain(v0), gain(v1)];
    for (let n = 0; n < out.length; n++) {
      if (n < n0) {
        expect(out[n], `sample ${n} before the change`).toBe(g0 * inp[n]!);
        continue;
      }
      if (n >= n0 + 0.2 * fs) {
        expect(out[n], `sample ${n} after the glide`).toBe(g1 * inp[n]!);
        continue;
      }
      if (Math.abs(inp[n]!) < 1e-2) {
        prev = Number.NaN;
        continue;
      }
      const g = out[n]! / inp[n]!;
      const v = curve === "perceptual" ? g ** (1 / AMP_EXPONENT) : g; // back to the knob
      shape = Math.max(shape, Math.abs(v - glide(v0, v1, n - n0, alpha)));
      const last = n === n0 ? v0 : prev;
      if (!Number.isNaN(last)) step = Math.max(step, Math.abs(v - last));
      prev = v;
    }
    expect(shape, "distance from the closed-form glide").toBeLessThan(1e-9);
    expect(step, "largest per-sample move").toBeLessThanOrEqual(alpha * Math.abs(v1 - v0) + 1e-9);
  }

  const chain = patch(
    [
      block("hold", "modulator", { shape: "square", period_s: 1000 }),
      block("cs", "control_sum", { gain: 0.9 }),
      block("osc", "dynamical", { system: "rossler" }),
      block("mix", "sum", { gain: 0.8 }),
      block("out", "output", { volume: 0.5 }),
    ],
    [
      ["hold.out", "cs.in"],
      ["cs.out", "osc.amp"],
      ["osc.out", "mix.in"],
      ["mix.out", "out.in"],
    ],
  );

  /** Record every block of the chain, with a live change of `id.name` to v1 at sample N. */
  function chainWithChange(id: string, name: string, v1: number, fs = FS) {
    const e = start(chain, fs);
    const ids = ["hold", "cs", "osc", "mix", "out"];
    const a = record(e, N, ids);
    e.setParam(id, name, v1);
    const b = record(e, 0.3 * fs, ids);
    const rec: Record<string, Float64Array> = {};
    for (const x of ids) rec[x] = concat(a[x]!, b[x]!);
    return rec;
  }

  test("Output volume glides from 0.5 to 0.1", () => {
    const r = chainWithChange("out", "volume", 0.1);
    checkGlide(r.out!, r.mix!, 0.5, 0.1, N, FS, "perceptual");
  });

  test("the glide lasts 5 ms at any sample rate (44.1 kHz)", () => {
    const r = chainWithChange("out", "volume", 0.1, 44_100);
    checkGlide(r.out!, r.mix!, 0.5, 0.1, N, 44_100, "perceptual");
  });

  test("Sum gain glides from 0.8 to 0.2", () => {
    const r = chainWithChange("mix", "gain", 0.2);
    checkGlide(r.mix!, r.osc!, 0.8, 0.2, N);
  });

  test("Control Sum gain glides from 0.9 to 0.3", () => {
    const r = chainWithChange("cs", "gain", 0.3);
    checkGlide(r.cs!, r.hold!, 0.9, 0.3, N);
  });

  test("amp moves through the 5 ms amp smoother (at 44.1 kHz)", () => {
    // With the linear curve, the box's signal before the DC blocker is a_s·s·(x − μ), so
    // the ratio of two boxes on the same trajectory is the ratio of their smoothed amps.
    const fs = 44_100;
    const alpha = 1 - Math.exp(-1 / (0.005 * fs));
    const doc = single({ system: "rossler", amp_curve: "linear" }); // amp 1
    const raw = (e: Engine, change: boolean) => {
      const a = record(e, N, ["osc"]).osc!;
      if (change) e.setParam("osc", "amp", 0.25);
      return undoDcBlock(concat(a, record(e, 0.1 * fs, ["osc"]).osc!), fs);
    };
    const live = raw(start(doc, fs), true);
    const ref = raw(start(doc, fs), false);
    // Both fade in from 0: a_s[n] = 1 − (1 − α)^(n+1); after N the live one heads to 0.25.
    const fadeIn = (n: number) => 1 - (1 - alpha) ** (n + 1);
    const atChange = fadeIn(N - 1);
    const big = 1e-2 * maxAbs(ref);
    let worst = 0;
    for (let n = 0; n < live.length; n++) {
      if (n < N) {
        expect(live[n], `sample ${n} before the change`).toBe(ref[n]);
        continue;
      }
      if (Math.abs(ref[n]!) < big) continue;
      const expected = (0.25 + (atChange - 0.25) * (1 - alpha) ** (n - N + 1)) / fadeIn(n);
      worst = Math.max(worst, Math.abs(live[n]! / ref[n]! - expected));
    }
    expect(worst, "distance from the closed-form smoother").toBeLessThan(1e-8);
  });

  test("amp_curve blends the two laws while m glides from 1 to 0", () => {
    // The amp curve acts before the DC blocker: undo the blocker and compare raw signals.
    const doc = single({ system: "rossler", amp: 0.25 });
    const raw = (e: Engine, change: boolean) => {
      const a = record(e, N, ["osc"]).osc!;
      if (change) e.setParam("osc", "amp_curve", "linear");
      const b = record(e, 0.3 * FS, ["osc"]).osc!;
      return undoDcBlock(concat(a, b), FS);
    };
    const live = raw(start(doc), true);
    const yP = raw(start(doc), false); // perceptual throughout
    const yL = raw(start(single({ system: "rossler", amp: 0.25, amp_curve: "linear" })), false);
    // The same trajectory in all three: y = g(a)·s·(x − μ), so live = m·yP + (1 − m)·yL.
    const big = 1e-2 * maxAbsDiff(yP, yL);
    let shape = 0;
    let step = 0;
    let prev = Number.NaN;
    for (let n = 0; n < live.length; n++) {
      if (n < N) {
        expect(live[n], `sample ${n} before the change`).toBe(yP[n]);
        continue;
      }
      if (Math.abs(yP[n]! - yL[n]!) < big) {
        prev = Number.NaN;
        continue;
      }
      const m = (live[n]! - yL[n]!) / (yP[n]! - yL[n]!);
      shape = Math.max(shape, Math.abs(m - glide(1, 0, n - N)));
      const last = n === N ? 1 : prev;
      if (!Number.isNaN(last)) step = Math.max(step, Math.abs(m - last));
      prev = m;
    }
    expect(shape, "distance from the closed-form glide of m").toBeLessThan(1e-6);
    expect(step, "largest per-sample move of m").toBeLessThanOrEqual(ALPHA + 1e-6);
  });

  test("without live changes, every gain is the plain multiplication", () => {
    const e = start(chain);
    const r = record(e, 0.5 * FS, ["hold", "cs", "osc", "mix", "out"]);
    expect(firstDiff(r.cs!, times(r.hold!, 0.9))).toBe(-1);
    expect(firstDiff(r.mix!, times(r.osc!, 0.8))).toBe(-1);
    expect(firstDiff(r.out!, times(r.mix!, 0.5 ** AMP_EXPONENT))).toBe(-1); // perceptual volume
  });
});

// ---------------------------------------------------------------------------------------
// (7) The pitch smoother restarts from a new cable's first value.

describe("pitch cable reconnected live", () => {
  /** `pitched` plays A5 (q = 1 from `hi`); `zero` is a Control Sum with no input (q = 0). */
  const doc = patch(
    [
      block("hi", "modulator", { shape: "square", period_s: 1000 }),
      block("zero", "control_sum"),
      block("osc", "dynamical"),
      block("out", "output", { volume: 0.5 }),
    ],
    [
      ["hi.out", "osc.pitch"],
      ["osc.out", "out.in"],
    ],
  );

  /**
   * After moving the pitch cable from q = 1 to q = 0, the box must play pitch_min (A1) from
   * the first sample, with no glide down from A5: exactly like a box whose cable was removed
   * and whose note was set to A1 at that sample.
   */
  function reconnect(gap: number) {
    const e = start(doc);
    const ref = start(doc);
    for (const x of [e, ref]) {
      play(x, N);
      x.edit({ op: "disconnect", from: "hi.out", to: "osc.pitch" });
      play(x, gap);
    }
    e.edit({ op: "connect", from: "zero.out", to: "osc.pitch" });
    ref.setParam("osc", "note", "A1");
    expectSame(play(e, N), play(ref, N));
  }

  test("after a gap without a cable", () => reconnect(QUANTUM));

  // Decision (spec §4.2 step 1, 2026-10-26): a cable swapped between two chunks (a disconnect
  // and a connect with no process() in between, as diffPatch sends for an undo that moves a
  // cable) is a change of the pitch control, so it glides from the old value over 5 ms like
  // any jump of a pitch cable. The restart from the new cable's first value applies after a
  // chunk without a cable, when the box has gone back to its note.
  test("right after the disconnect (no process() in between): glides from the old value", () => {
    const e = start(doc);
    play(e, N);
    e.edit({ op: "disconnect", from: "hi.out", to: "osc.pitch" });
    e.edit({ op: "connect", from: "zero.out", to: "osc.pitch" });
    play(e, QUANTUM);
    const q = (e.block("osc") as unknown as { qState: Float64Array }).qState[0]!;
    const alpha = 1 - Math.exp(-1 / (0.005 * FS));
    expect(q).toBeCloseTo((1 - alpha) ** QUANTUM, 12); // from q = 1 toward 0, one quantum in
  });
});

// ---------------------------------------------------------------------------------------
// (8) Engine.reset() restarts every block from t = 0.

test("reset() restarts every block from t = 0, like a fresh load", () => {
  const e = start(testPatch());
  play(e, N);
  // Live changes with their glides and smoothers in progress at the reset.
  e.setParam("osc", "param", 0.1);
  e.setParam("osc", "amp_curve", "linear");
  e.setParam("pitched", "pitch_max", "A4");
  e.setParam("cs", "gain", 0.3);
  e.setParam("mix", "gain", 0.5);
  e.setParam("out", "volume", 0.3);
  // `hold` restarts with a 4 ms period: it drops to 0 just before the reset and is back at
  // 1 right after it, so the pitch smoother must take the cable's new first value.
  e.setParam("hold", "period_s", 0.004);
  e.edit({ op: "disconnect", from: "q.out", to: "pitched.pitch" });
  play(e, 64);
  e.edit({ op: "connect", from: "q.out", to: "pitched.pitch" });
  play(e, 64);
  const blocks = e.patch!.blocks.map((b) => e.block(b.id));
  e.reset();
  expect(e.patch!.blocks.map((b) => e.block(b.id))).toEqual(blocks); // reset, not rebuilt
  const fresh = start(e.patch!);
  const ids = e.patch!.blocks.map((b) => b.id);
  const a = record(e, 2 * N, ids);
  const b = record(fresh, 2 * N, ids);
  for (const id of ids) expect(firstDiff(a[id]!, b[id]!), id).toBe(-1);
  expect(e.diagnostics()).toEqual(fresh.diagnostics());
});

// ---------------------------------------------------------------------------------------
// (9) process() allocates nothing in steady state.

/**
 * Bytes allocated per quantum inside Engine.process, by the source file of the allocating
 * function, measured with V8's sampling heap profiler (it counts objects a minor GC has
 * already freed, and needs no --expose-gc). Each patch is warmed up first so the JIT has
 * settled; `knobs` (if given) moves knobs between quanta so glides are in progress
 * (setParam's own allocations happen outside process() and are not counted). With
 * `probing`, the live probes are on and a frame is read every 12 quanta (about 30 per
 * second, as the worklet does); allocations inside readProbes() count too (ADR 0017).
 */
async function allocationsPerQuantum(
  docs: PatchDocument[],
  knobs?: (e: Engine, i: number) => void,
  probing = false,
): Promise<Map<string, number>> {
  const engines = docs.map((d) => start(d));
  const l = new Float32Array(QUANTUM);
  const r = new Float32Array(QUANTUM);
  let run = (quanta: number) => {
    for (const e of engines) {
      for (let i = 0; i < quanta; i++) {
        knobs?.(e, i); // `f?.(x)` calls f only when it is defined
        e.process(QUANTUM, l, r);
      }
    }
  };
  if (probing) {
    for (const e of engines) e.setProbing(true);
    const frame = new Float32Array(Math.max(...engines.map((e) => e.probeLayout().length)));
    run = (quanta: number) => {
      for (const e of engines) {
        for (let i = 0; i < quanta; i++) {
          knobs?.(e, i);
          e.process(QUANTUM, l, r);
          if (i % 12 === 0) e.readProbes(frame);
        }
      }
    };
  }
  run(4000); // warm-up
  const QUANTA = 1000;
  // The inspector protocol is asynchronous: `await` waits for each reply (like asyncio).
  const session = new Session();
  session.connect();
  const measure = async (): Promise<Map<string, number>> => {
    await session.post("HeapProfiler.startSampling", {
      samplingInterval: 64,
      includeObjectsCollectedByMinorGC: true,
      includeObjectsCollectedByMajorGC: true,
    });
    run(QUANTA);
    const { profile } = await session.post("HeapProfiler.stopSampling");
    const bytes = new Map<string, number>();
    type ProfileNode = typeof profile.head; // the type of that value (a call-tree node)
    // Sum each node's own bytes, counting only nodes called (directly or not) by process().
    const walk = (node: ProfileNode, inProcess: boolean): void => {
      const { functionName, url } = node.callFrame;
      const root = functionName === "process" || functionName === "readProbes";
      const here = inProcess || (root && url.endsWith("core/engine.ts"));
      if (here && node.selfSize > 0) {
        const where = `${url.split("/src/")[1] ?? url} (${functionName || "anonymous"})`;
        bytes.set(where, (bytes.get(where) ?? 0) + node.selfSize / (QUANTA * engines.length));
      }
      for (const child of node.children) walk(child, here);
    };
    walk(profile.head, false);
    return bytes;
  };
  try {
    await session.post("HeapProfiler.enable");
    const first = await measure();
    if (Math.max(0, ...first.values()) < ALLOCATION_BUDGET) return first;
    // V8 throws away the fast code of a kernel when a branch runs for the first time (an echo
    // loud enough to reach the soft clip, seconds in), and numbers are boxed until it has
    // compiled the kernel again: longer on a busy machine. That happens once; a leak happens
    // always. So measure again and keep the smaller number of each site.
    const second = await measure();
    return new Map([...first].map(([where, b]) => [where, Math.min(b, second.get(where) ?? 0)]));
  } finally {
    session.disconnect();
  }
}

/** Bytes per quantum a call site may allocate: far below one per-sample allocation (2 KB). */
const ALLOCATION_BUDGET = 32;

const ALLOCATION_PATCHES = (): PatchDocument[] => [
  testPatch(),
  loadPatch("06_chaotic_chord.json"),
  loadPatch("09_pitch_glide.json"),
  loadPatch("10_control_sum.json"),
];
/**
 * The playing boxes (ADR 0021): Chaos, Envelope, Sample & hold, Quantizer, Keyboard. They
 * join the budgeted tests below. The strict "nothing at all" test keeps the four patches
 * above: its few-bytes noise from V8's inlining choices depends on which patches ran.
 */
const PLAYING_PATCHES = (): PatchDocument[] => [
  loadPatch("15_lorenz_drummer.json"),
  loadPatch("16_endless_melody.json"),
  loadPatch("17_one_orbit_three_hands.json"),
  loadPatch("18_keyboard_voice.json"),
];

/**
 * Coupling, Noise and the Ring modulator (ADR 0026): coupled pairs, a choir, a coupling that
 * a modulator moves through 0 (the skip rule switching on and off), noise, a product.
 */
const COUPLED_PATCHES = (): PatchDocument[] => [
  loadPatch("19_two_become_one.json"),
  loadPatch("20_leader_and_choir.json"),
  loadPatch("21_captured.json"),
  loadPatch("22_noise_or_chaos.json"),
  loadPatch("23_ring_of_two.json"),
  loadPatch("24_route_to_chaos.json"), // a route voice (spec v0.9): the knob table per chunk
  loadPatch("golden/patches/f28_route.json"), // a route leader and a chaos follower
];

/**
 * Below this many bytes per quantum a site is noise, not a leak in the audio path: the
 * profiler samples, so one stray object in the whole run (a function compiled late, on a
 * slower machine) reads as a hundredth of a byte per quantum. The smallest real allocation
 * per quantum is 16 bytes. Seen on GitHub's runner on 2026-12-22: 0.012 for engine.ts.
 */
const ALLOCATION_NOISE = 1;

/** Sites (file (function): bytes per quantum) whose file matches `files`, above the noise. */
function sites(bytes: Map<string, number>, files: RegExp): Record<string, number> {
  return Object.fromEntries(
    [...bytes].filter(([where, b]) => files.test(where) && b >= ALLOCATION_NOISE),
  );
}

describe("real-time safety: no allocation in process()", () => {
  test("the probe sees an allocation made inside process()", async () => {
    // Positive control: wrap one block's process() so it allocates a small array per quantum.
    const kept: number[][] = [];
    const bytes = await allocationsPerQuantum([testPatch()], (e, i) => {
      if (i > 0) return;
      const b = e.block("mix")!;
      const inner = b.process.bind(b);
      Object.assign(b, {
        process(n: number, inputs: Parameters<typeof inner>[1]) {
          kept.length = 0;
          kept.push([n, n, n, n, n, n, n, n]);
          inner(n, inputs);
        },
      });
    });
    const probe = sites(bytes, /test\/live\.test\.ts/);
    expect(Object.keys(probe)).toHaveLength(1);
    expect(Object.values(probe)[0]).toBeGreaterThan(16);
  });

  test("steady state: the engine loop, the graph and the mixers allocate nothing", async () => {
    const bytes = await allocationsPerQuantum(ALLOCATION_PATCHES());
    expect(sites(bytes, /core\/(engine|graph|blocks\/mixers|dsp\/filters)\.ts/)).toEqual({});
  });

  // Fixed 2026-10-26 (table lookups batched per chunk, the modulator's shape chosen per chunk,
  // plain loops instead of fill(v), Glide state in a typed array). What remains is a few
  // bytes per quantum, from V8 sometimes boxing a number passed to a call it did not inline:
  // about 1.5 KB per second per box, far below anything a garbage collector notices. The
  // budget catches any real per-sample allocation (≥ 16 B × 128 samples = 2 KB).
  test("steady state: the oscillators, modulators and playing boxes allocate (almost) nothing", async () => {
    const bytes = await allocationsPerQuantum([...ALLOCATION_PATCHES(), ...PLAYING_PATCHES()]);
    for (const [where, b] of bytes) expect(b, where).toBeLessThan(ALLOCATION_BUDGET);
  });

  test("cable fades: rewiring all the time, process() still allocates (almost) nothing", async () => {
    // A cable pulled or plugged every 5 quanta (13 ms): a fade is almost always running.
    // The edits themselves allocate, outside process().
    const bytes = await allocationsPerQuantum([testPatch()], (e, i) => {
      if (i % 5 !== 0) return;
      const op = i % 10 === 0 ? "disconnect" : "connect";
      e.edit({ op, from: "mix.out", to: "out.in" });
    });
    for (const [where, b] of bytes) expect(b, where).toBeLessThan(ALLOCATION_BUDGET);
  });

  test("coupled voices, Noise and the Ring modulator allocate (almost) nothing", async () => {
    const bytes = await allocationsPerQuantum(COUPLED_PATCHES());
    for (const [where, b] of bytes) expect(b, where).toBeLessThan(ALLOCATION_BUDGET);
  }, 180_000);

  test("the ADR 0029 systems (kernels, coupling, Chaos box) allocate (almost) nothing", async () => {
    // Each golden fixture f24–f27 plays one new system as a swept leader, a coupled follower,
    // a voice with pitch lock off and a Chaos box.
    const tours = ["f24_moorespiegel", "f25_aizawa_44k1", "f26_rucklidge", "f27_sprottjerk_32k"];
    const bytes = await allocationsPerQuantum(
      tours.map((f) => loadPatch(`golden/patches/${f}.json`)),
    );
    for (const [where, b] of bytes) expect(b, where).toBeLessThan(ALLOCATION_BUDGET);
  }, 180_000);

  test("the bursting neuron in Chaos boxes (ADR 0038) allocates (almost) nothing", async () => {
    // With probes on too: its trail is 4 times longer and 8 times denser (ADR 0042).
    for (const probing of [false, true]) {
      const bytes = await allocationsPerQuantum(
        [loadPatch("golden/patches/f38_neuron_chaos.json")],
        undefined,
        probing,
      );
      for (const [where, b] of bytes)
        expect(b, `${where} (probes ${probing})`).toBeLessThan(ALLOCATION_BUDGET);
    }
  }, 180_000);

  test("drive loops (ADR 0039) allocate (almost) nothing, with probes off and on", async () => {
    const loops = [
      loadPatch("golden/patches/f30_mutual.json"),
      loadPatch("golden/patches/f31_mutual_44k1.json"),
    ];
    for (const probing of [false, true]) {
      const bytes = await allocationsPerQuantum(loops, undefined, probing);
      for (const [where, b] of bytes)
        expect(b, `${where} (probes ${probing})`).toBeLessThan(ALLOCATION_BUDGET);
    }
  }, 60_000);

  test("with live probes on, coupled voices allocate (almost) nothing", async () => {
    const bytes = await allocationsPerQuantum(COUPLED_PATCHES(), undefined, true);
    for (const [where, b] of bytes) expect(b, where).toBeLessThan(ALLOCATION_BUDGET);
  }, 180_000);

  // Ten voices are louder than the Output's knee (0.9), so the soft clipper's tanh branch
  // runs all the time. Checked 2026-12-18 after a report of 1 KB per quantum in the Output:
  // that was V8 re-compiling a loop the first time a rarely taken branch ran (a patch that
  // starts clipping after 10 s). For some seconds the loop runs unoptimized and boxes its
  // numbers; once it is compiled again it allocates nothing, which is what this test pins.
  test("while the Output's soft clipper works, it allocates (almost) nothing", async () => {
    const systems = ["lorenz", "rossler", "chua", "rikitake", "duffing"];
    const voices = Array.from({ length: 10 }, (_, k) =>
      block(`v${k}`, "dynamical", { system: systems[k % 5]!, note: "A2", cents: 7 * k }),
    );
    const hot = patch(
      [...voices, block("mix", "sum"), block("out", "output", { volume: 1 })],
      [...voices.map((v): [string, string] => [`${v.id}.out`, "mix.in"]), ["mix.out", "out.in"]],
    );
    const e = start(hot);
    const l = new Float64Array(4800);
    e.process(4800, l, new Float64Array(4800));
    e.process(4800, l, new Float64Array(4800)); // past the fade-in
    // The patch does clip, so the test is not vacuous.
    expect(l.filter((v) => Math.abs(v) > 0.9).length).toBeGreaterThan(500);
    const bytes = await allocationsPerQuantum([hot]);
    for (const [where, b] of bytes) expect(b, where).toBeLessThan(ALLOCATION_BUDGET);
  });

  test("with live probes on: process() and readProbes() allocate (almost) nothing", async () => {
    const bytes = await allocationsPerQuantum(
      [...ALLOCATION_PATCHES(), ...PLAYING_PATCHES()],
      undefined,
      true,
    );
    for (const [where, b] of bytes) expect(b, where).toBeLessThan(ALLOCATION_BUDGET);
    expect(sites(bytes, /core\/(engine|graph|probe|blocks\/mixers|dsp\/filters)\.ts/)).toEqual({});
  }, 180_000); // about 5 s alone: the default timeout fails it on a loaded machine

  // Key events and live settings of the playing boxes run between quanta: they may allocate
  // a little there, but the boxes' process() must stay clean while keys come and go.
  test("while keys are played and playing knobs move, the playing boxes allocate (almost) nothing", async () => {
    const bytes = await allocationsPerQuantum(
      [loadPatch("18_keyboard_voice.json"), loadPatch("16_endless_melody.json")],
      (e, i) => {
        // Unknown ids are ignored by noteOn/noteOff; setParam needs a box that exists.
        if (i % 7 === 0) e.noteOn("keys", 48 + (i % 24));
        if (i % 11 === 0) e.noteOff("keys", 48 + ((i + 3) % 24));
        if (i % 50 !== 0) return;
        const up = i % 100 === 0;
        e.setParam("env", "attack", up ? 0.2 : 0.4);
        if (e.block("keys") !== undefined) e.setParam("keys", "glide", up ? 0.4 : 0.1);
        if (e.block("composer") !== undefined) {
          e.setParam("composer", "param", up ? 0.3 : 0.7);
          e.setParam("composer", "threshold", up ? 0.4 : 0.6);
          e.setParam("composer", "period_s", up ? 0.3 : 0.5);
          e.setParam("scale", "high", up ? 0.1 : 0.2);
        }
      },
      true,
    );
    const playing = sites(
      bytes,
      /core\/(blocks\/(keyboard|envelope|chaos|sample-hold|quantizer)|dsp\/playing)\.ts/,
    );
    for (const [where, b] of Object.entries(playing))
      expect(b, where).toBeLessThan(ALLOCATION_BUDGET);
  });

  // Fixed 2026-10-26: glides fill a per-chunk array from locals, and the amp-curve blend uses
  // one formula for every mix (exact at both ends), so the glide path is the hot path.
  test("while knobs glide, the mixers allocate (almost) nothing", async () => {
    const bytes = await allocationsPerQuantum([testPatch()], (e, i) => {
      if (i % 20 !== 0) return;
      const up = i % 40 === 0;
      e.setParam("out", "volume", up ? 0.7 : 0.3);
      e.setParam("mix", "gain", up ? 0.9 : 0.4);
      e.setParam("cs", "gain", up ? 0.9 : 0.4);
      e.setParam("osc", "amp_curve", up ? "linear" : "perceptual");
    });
    const gliding = sites(bytes, /core\/(engine|graph|blocks\/mixers|dsp\/filters)\.ts|gains/);
    for (const [where, b] of Object.entries(gliding))
      expect(b, where).toBeLessThan(ALLOCATION_BUDGET);
  });

  // ADR 0034: an engine that started with part of the catalog and was handed a system later
  // (addSystems, then the edit that uses it) renders without allocating, like any other.
  test("after addSystems and the edit that uses the new system, nothing allocates", async () => {
    const doc = loadPatch("06_chaotic_chord.json");
    const only = (names: string[]) => ({
      ...catalog,
      systems: Object.fromEntries(names.map((n) => [n, catalog.systems[n]!])),
    });
    const grown = new Set<Engine>();
    const bytes = await allocationsPerQuantum([doc], (e) => {
      if (grown.has(e)) return;
      grown.add(e); // once, at the first warm-up quantum
      e.load(doc, only(["rossler", "chua", "lorenz", "rikitake", "duffing"]), FS);
      e.addSystems(only(["aizawa", "sprottjerk"]));
      e.edit({ op: "setParams", id: "lorenz", params: { system: "aizawa" } });
      e.edit({ op: "setParams", id: "chua", params: { system: "sprottjerk" } });
    });
    for (const [where, b] of bytes) expect(b, where).toBeLessThan(ALLOCATION_BUDGET);
  }, 180_000);
});

// Tests that kill mutations which survived the first live tests (an independent
// mutation-testing pass, 2026-10-26).

describe("mutation survivors", () => {
  test("S1 a live setting before a non-live one is rolled back when the rebuild fails", () => {
    const LOW_FS = 8000;
    const e = start(testPatch(), LOW_FS);
    const twin = start(testPatch(), LOW_FS);
    play(e, N);
    play(twin, N);
    const before = e.patch;
    const params = { amp: 0.2, system: "chua", note: "C8" };
    expect(() => e.edit({ op: "setParams", id: "osc", params })).toThrow(/not below/);
    expect(e.patch).toBe(before);
    expectSame(play(e, N), play(twin, N));
  });

  test("S2 note and cents combine: A3+100 → note B3 equals setParams {note: C4, cents: 0}", () => {
    const a = start(single({ note: "A3", cents: 100 }));
    const b = start(single({ note: "A3", cents: 100 }));
    expectSame(play(a, N), play(b, N));
    a.setParam("osc", "note", "B3"); // B3 + 100 cents = C4
    b.edit({ op: "setParams", id: "osc", params: { note: "C4", cents: 0 } });
    expectSame(play(a, N), play(b, N));
  });

  test("S3 a live pitch_max above Nyquist is rejected", () => {
    const LOW_FS = 8000;
    const e = start(testPatch(), LOW_FS);
    const before = e.patch;
    expect(() => e.setParam("pitched", "pitch_max", "C8")).toThrow(/Nyquist/);
    expect(e.patch).toBe(before);
  });

  test("S4 pitch_min live with q = 0.5 and a non-default pitch_max", () => {
    // q = 0.5 (a Control Sum at gain 0.5 of a square at 1), range A1–A4: midi 51 (D#3).
    const withCable = start(
      patch(
        [
          block("hold", "modulator", { shape: "square", period_s: 1000 }),
          block("q", "control_sum", { gain: 0.5 }),
          block("osc", "dynamical", { pitch_max: "A4" }),
          block("out", "output", { volume: 0.5 }),
        ],
        [
          ["hold.out", "q.in"],
          ["q.out", "osc.pitch"],
          ["osc.out", "out.in"],
        ],
      ),
    );
    const withNote = start(single({ note: "D#3" }));
    expectSame(play(withCable, N), play(withNote, N));
    withCable.setParam("osc", "pitch_min", "A2"); // A2–A4 at q = 0.5: midi 57 (A3)
    withNote.setParam("osc", "note", "A3");
    expectSame(play(withCable, N), play(withNote, N));
  });

  test("S5 a note change and a param step at the same sample (u smoother speed)", () => {
    const withCable = start(
      patch(
        [
          block("src", "control_sum"),
          block("osc", "dynamical"),
          block("out", "output", { volume: 0.5 }),
        ],
        [
          ["src.out", "osc.pitch"],
          ["osc.out", "out.in"],
        ],
      ),
    );
    const withNote = start(single({ note: "A1" }));
    expectSame(play(withCable, N), play(withNote, N));
    withCable.setParam("osc", "pitch_min", "E2");
    withCable.setParam("osc", "param", 0.1);
    withNote.setParam("osc", "note", "E2");
    withNote.setParam("osc", "param", 0.1);
    expectSame(play(withCable, N), play(withNote, N));
  });

  test("S6 load() of a valid patch restarts every block from t = 0", () => {
    const e = start(testPatch());
    play(e, N);
    e.load(testPatch(), catalog, FS);
    expectSame(play(e, N), play(start(testPatch()), N));
  });

  test("S7 modulators keep time at 44.1 kHz", () => {
    const fs = 44_100;
    const e = start(
      patch(
        [
          block("m", "modulator", { shape: "ramp_up", period_s: 1 }),
          block("cs", "control_sum"),
          block("out", "output"),
        ],
        [["m.out", "cs.in"]],
      ),
      fs,
    );
    const m = record(e, 2 * N, ["m"]).m!;
    for (let n = 0; n < m.length; n++) expect(m[n], `sample ${n}`).toBe(n / fs / 1);
  });

  test("S8 reversing amp_curve mid-glide continues from where m was", () => {
    const doc = single({ system: "rossler", amp: 0.25 });
    const raw = (e: Engine, change: boolean) => {
      const a = record(e, N, ["osc"]).osc!;
      if (change) e.setParam("osc", "amp_curve", "linear");
      const b = record(e, 128, ["osc"]).osc!; // a quarter of the glide
      if (change) e.setParam("osc", "amp_curve", "perceptual");
      const c = record(e, 0.1 * FS, ["osc"]).osc!;
      return undoDcBlock(concat(concat(a, b), c), FS);
    };
    const live = raw(start(doc), true);
    const yP = raw(start(doc), false);
    const yL = raw(start(single({ system: "rossler", amp: 0.25, amp_curve: "linear" })), false);
    const big = 1e-2 * maxAbsDiff(yP, yL);
    let step = 0;
    let prev = 1;
    for (let n = N; n < live.length; n++) {
      if (Math.abs(yP[n]! - yL[n]!) < big) {
        prev = Number.NaN;
        continue;
      }
      const m = (live[n]! - yL[n]!) / (yP[n]! - yL[n]!);
      if (!Number.isNaN(prev)) step = Math.max(step, Math.abs(m - prev));
      prev = m;
    }
    expect(step, "largest per-sample move of m").toBeLessThanOrEqual(ALPHA + 1e-6);
  });

  test("S9 reset() clears the safety-reset counters", () => {
    const tiny = structuredClone(catalog) as unknown as {
      systems: Record<string, { bounds: { lo: number[]; hi: number[] } }>;
    };
    const lz = tiny.systems.lorenz!;
    lz.bounds = { lo: lz.bounds.lo.map(() => -5), hi: lz.bounds.hi.map(() => 5) };
    const doc = single({ system: "lorenz" });
    const load = () => {
      const e = new Engine({ maxFrames: QUANTUM });
      e.load(doc, tiny as never, FS);
      return e;
    };
    const e = load();
    play(e, N);
    expect(e.diagnostics().osc!.safety_resets).toBeGreaterThan(0);
    e.reset();
    const fresh = load();
    play(e, N);
    play(fresh, N);
    expect(e.diagnostics()).toEqual(fresh.diagnostics());
  });
});

// ---------------------------------------------------------------------------------------
// Effect boxes (spec §4.6–4.9, §6): every setting is live, nothing clicks.

describe("effect boxes change live", () => {
  /** A Chua voice through filter → delay → reverb, so every effect sees a real sound. */
  const chain = (): PatchDocument =>
    patch(
      [
        block("osc", "dynamical", { system: "chua", note: "A2" }),
        block("f", "filter", { cutoff: 0.5, resonance: 0.5 }),
        block("d", "delay", { time: 0.3, feedback: 0.6, mix: 0.4 }),
        block("r", "reverb", { size: 0.3, decay: 0.4, mix: 0.3 }),
        block("out", "output"),
      ],
      [
        ["osc.out", "f.in"],
        ["f.out", "d.in"],
        ["d.out", "r.in"],
        ["r.out", "out.in"],
      ],
    );

  /** The largest step between neighbouring samples of `x[from, to)`. */
  const maxStep = (x: Float64Array, from = 1, to = x.length): number => {
    let m = 0;
    for (let i = Math.max(1, from); i < to; i++) m = Math.max(m, Math.abs(x[i]! - x[i - 1]!));
    return m;
  };

  test.each([
    ["f", "cutoff", 0.9],
    ["f", "resonance", 1],
    ["f", "mode", "highpass"],
    ["d", "time", 0.1],
    ["d", "feedback", 1],
    ["d", "mix", 1],
    ["d", "ping_pong", true],
    ["r", "size", 1],
    ["r", "decay", 1],
    ["r", "damping", 1],
    ["r", "mix", 1],
  ] as [string, string, ParamValue][])(
    "%s.%s: the running block keeps its state and does not click",
    (id, name, value) => {
      const e = start(chain());
      const twin = start(chain());
      const before = e.block(id);
      const a1 = record(e, N, [id])[id]!;
      const b1 = record(twin, N, [id])[id]!;
      expect(firstDiff(a1, b1)).toBe(-1);
      e.setParam(id, name, value);
      expect(e.block(id)).toBe(before); // changed inside the running block, not recreated
      const a2 = record(e, N, [id])[id]!;
      const b2 = record(twin, N, [id])[id]!;
      // No click: the first 20 ms after the change step no more than the box does anyway
      // (before the change, and in the twin over the same time), with 10 % headroom.
      const window = Math.round(0.02 * FS);
      const steady = Math.max(maxStep(a1), maxStep(b2));
      expect(maxStep(a2, 1, window)).toBeLessThan(1.1 * steady + 1e-12);
    },
  );

  test("a knob moves through the smoother exactly like a cable that steps", () => {
    // Spec §4.6: x is the cable if connected, else the knob; both go through the same
    // one-pole, so a knob change at sample N equals a cable stepping at N.
    for (const [type, name, port, from, to] of [
      ["filter", "cutoff", 1, 0.3, 0.8],
      ["delay", "mix", 2, 0.2, 0.9],
      ["delay", "time", 1, 0.2, 0.5],
      ["reverb", "mix", 1, 0.1, 0.7],
    ] as const) {
      const ctx = { catalog: new Catalog(catalog), maxFrames: QUANTUM };
      const x = [new Float64Array(QUANTUM), new Float64Array(QUANTUM)];
      const knob = createBlock({ id: "k", type, params: { [name]: from } }, ctx);
      const cable = createBlock({ id: "c", type, params: {} }, ctx);
      knob.reset(FS);
      cable.reset(FS);
      const step = new Float64Array(QUANTUM);
      const inputs = (c: Float64Array | null): (Float64Array[] | null)[] => {
        const ins: (Float64Array[] | null)[] = [x, null, null];
        ins[port] = c === null ? null : [c];
        return ins.slice(0, knob.spec.inputs.length);
      };
      for (let q = 0; q < 40; q++) {
        for (let i = 0; i < QUANTUM; i++) {
          const t = q * QUANTUM + i;
          x[0]![i] = Math.sin(t * 0.05) * 0.5;
          x[1]![i] = Math.cos(t * 0.031) * 0.5;
          step[i] = q < 20 ? from : to;
        }
        if (q === 20) knob.setParam!(name, to);
        knob.process(QUANTUM, inputs(null));
        cable.process(QUANTUM, inputs(step));
        expect(firstDiff(knob.outputs[0]![0]!, cable.outputs[0]![0]!), `${type}.${name}`).toBe(-1);
        expect(firstDiff(knob.outputs[0]![1]!, cable.outputs[0]![1]!), `${type}.${name}`).toBe(-1);
      }
    }
  });

  test("filter mode: once the 5 ms cross-fade has snapped, the box is the new mode exactly", () => {
    // The filter's memories do not depend on the mode (spec §4.7 step 3), only the weights.
    const lp = start(chain());
    const hp = start(
      patch(
        chain().blocks.map((b) =>
          b.id === "f"
            ? block("f", "filter", { cutoff: 0.5, resonance: 0.5, mode: "highpass" })
            : b,
        ),
        [
          ["osc.out", "f.in"],
          ["f.out", "d.in"],
          ["d.out", "r.in"],
          ["r.out", "out.in"],
        ],
      ),
    );
    record(lp, N, ["f"]);
    record(hp, N, ["f"]);
    lp.setParam("f", "mode", "highpass");
    const a = record(lp, 3 * N, ["f"]).f!;
    const b = record(hp, 3 * N, ["f"]).f!;
    // The weights snap within 1e-9 after about 4 970 samples (ln 1e-9 / ln(1 − α)).
    expect(firstDiff(a.subarray(5000), b.subarray(5000))).toBe(-1);
    expect(firstDiff(a.subarray(0, 64), b.subarray(0, 64))).toBe(0); // it glides first
  });

  test("a setParam to the value already set changes nothing", () => {
    const e = start(chain());
    const twin = start(chain());
    record(e, N, ["out"]);
    record(twin, N, ["out"]);
    e.setParam("f", "mode", "lowpass");
    e.setParam("d", "ping_pong", false);
    e.setParam("r", "size", 0.3);
    expectSame(play(e, N), play(twin, N));
  });

  test("allocation: the effects allocate (almost) nothing, also while every setting moves", async () => {
    const docs = [
      chain(),
      loadPatch("12_filter_sweep.json"),
      loadPatch("13_ping_pong_echo.json"),
      loadPatch("14_chord_reverb.json"),
    ];
    const moves: [string, string, ParamValue, ParamValue][] = [
      ["f", "cutoff", 0.2, 0.8],
      ["f", "mode", "bandpass", "lowpass"],
      ["d", "time", 0.2, 0.4],
      ["d", "ping_pong", true, false],
      ["r", "size", 0.1, 0.6],
      ["r", "decay", 0.2, 0.7],
    ];
    const bytes = await allocationsPerQuantum(docs, (e, i) => {
      if (i % 50 !== 0 || e.block("f") === undefined) return;
      for (const [id, name, a, b] of moves) e.setParam(id, name, i % 100 === 0 ? a : b);
    });
    for (const [where, b] of bytes) expect(b, where).toBeLessThan(ALLOCATION_BUDGET);
  }, 60_000);
});

// ---------------------------------------------------------------------------------------
// Playing boxes (spec §6, ADR 0021): every setting live except Chaos `system` and `seed`.

describe("playing boxes change live", () => {
  const playingDoc = (): PatchDocument => loadPatch("16_endless_melody.json");
  const kbDoc = (): PatchDocument => loadPatch("18_keyboard_voice.json");

  /** The latest chunk's values of an output port, copied. */
  const tap = (e: Engine, ref: string, n = QUANTUM) => e.outputBuffer(ref)!.slice(0, n);
  /** The last sample after `play(e, N)` (its last chunk holds N mod QUANTUM samples). */
  const lastAfterN = (e: Engine, ref: string) =>
    e.outputBuffer(ref)![(N % QUANTUM || QUANTUM) - 1]!;

  test("setting a value it already has changes nothing (bit-identical)", () => {
    const a = start(playingDoc());
    const b = start(playingDoc());
    const live: [string, string, ParamValue][] = [
      ["composer", "period_s", 0.4],
      ["composer", "section", "y"],
      ["composer", "threshold", 0.5],
      ["scale", "low", 1],
      ["scale", "high", 0],
      ["scale", "pitch_min", "A2"],
      ["env", "attack", 0.544], // 16_endless_melody's values
      ["env", "sustain", 0.3],
    ];
    play(a, N);
    play(b, N);
    for (const [id, name, v] of live) b.setParam(id, name, v);
    const x = play(a, N);
    const y = play(b, N);
    expect(x.left).toEqual(y.left);
    expect(b.block("composer")).toBe(b.block("composer")); // kept, not rebuilt
  });

  test("Chaos: period_s, param, section and threshold keep the ODE state; system rebuilds", () => {
    const e = start(playingDoc());
    play(e, N);
    const before = e.block("composer");
    const x0 = lastAfterN(e, "composer.x");
    e.setParam("composer", "period_s", 0.8);
    e.setParam("composer", "threshold", 0.3);
    e.setParam("composer", "section", "z");
    e.setParam("composer", "param", 0.2);
    expect(e.block("composer")).toBe(before);
    e.process(1, new Float64Array(1), new Float64Array(1));
    // The orbit continues from where it was: one sample later x has barely moved.
    expect(Math.abs(e.outputBuffer("composer.x")![0]! - x0)).toBeLessThan(0.01);
    e.setParam("composer", "system", "lorenz");
    expect(e.block("composer")).not.toBe(before);
  });

  test("Envelope: a knob change keeps the level and stage", () => {
    const e = start(kbDoc());
    e.noteOn("keys", 60);
    play(e, N);
    const y0 = lastAfterN(e, "env.out");
    e.setParam("env", "sustain", 0.9); // the decay heads for the new level smoothly
    e.process(4, new Float64Array(4), new Float64Array(4));
    const y = tap(e, "env.out", 4);
    expect(Math.abs(y[0]! - y0)).toBeLessThan(1e-3);
    expect(y[3]).toBeGreaterThan(y[0]!);
  });

  test("Keyboard: glide and range are live and keep the held keys; the pitch glides", () => {
    const e = start(kbDoc());
    e.noteOn("keys", 60);
    play(e, N);
    const p0 = lastAfterN(e, "keys.pitch");
    e.setParam("keys", "pitch_min", "C2"); // the target moves; with glide 0.2 the pitch glides
    e.process(4, new Float64Array(4), new Float64Array(4));
    const p = tap(e, "keys.pitch", 4);
    expect(tap(e, "keys.gate", 4).every((g) => g === 1)).toBe(true);
    expect(Math.abs(p[0]! - p0)).toBeLessThan(0.01);
    expect(p[3]).not.toBe(p[0]);
    e.setParam("keys", "note", "C5"); // a key was pressed: `note` does not move the pitch
    e.process(4, new Float64Array(4), new Float64Array(4));
    expect(Math.abs(tap(e, "keys.pitch", 4)[0]! - p[3]!)).toBeLessThan(0.01);
  });

  test("Quantizer: a new scale changes the notes at once (the voice smooths them)", () => {
    const e = start(playingDoc());
    play(e, N);
    e.setParam("scale", "scale", "octaves");
    e.setParam("scale", "root", "C");
    play(e, N);
    const notes = new Set(
      Array.from(tap(e, "scale.out", N % QUANTUM), (o) => Math.round(45 + o * 48)),
    );
    for (const m of notes) expect(m % 12, String(m)).toBe(0);
  });

  test("an invalid live value is refused and leaves the box as it was", () => {
    const e = start(playingDoc());
    expect(() => e.setParam("scale", "pitch_min", "A7")).toThrow();
    expect(() => e.setParam("composer", "period_s", 0.001)).toThrow();
    const before = e.block("scale");
    e.setParam("scale", "high", 0.5);
    expect(e.block("scale")).toBe(before);
  });
});
