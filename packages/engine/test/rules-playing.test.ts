/**
 * The playing boxes (spec §3 gates, §4.10–4.14, §6 key events; ADR 0021): Keyboard,
 * Envelope, Chaos, Sample & hold and Quantizer. Ports of `lab/tests/test_playing.py`; the
 * golden fixtures f15–f19 check the same rules against the reference bit for bit.
 */

import { describe, expect, test } from "vitest";
import { type KeyEvent, renderOffline } from "../src/adapters/offline.ts";
import { Chaos } from "../src/core/blocks/chaos.ts";
import { Envelope } from "../src/core/blocks/envelope.ts";
import type { BlockRuntime, PortSignal } from "../src/core/blocks/index.ts";
import { Keyboard } from "../src/core/blocks/keyboard.ts";
import { Quantizer } from "../src/core/blocks/quantizer.ts";
import { SampleHold } from "../src/core/blocks/sample-hold.ts";
import { Catalog } from "../src/core/catalog.ts";
import {
  CHAOS_HYSTERESIS,
  chaosOutput,
  chaosPhaseOutput,
  chaosSlewCoefficient,
  chaosValue,
  ENVELOPE_ATTACK,
  ENVELOPE_DECAY,
  ENVELOPE_IDLE,
  ENVELOPE_RELEASE,
  envelopeAttackCoefficient,
  envelopeControl,
  envelopeFallCoefficient,
  envelopeSeconds,
  glideControl,
  glideSeconds,
  keyboardPitch,
  quantizeMidi,
  SCALE_NAMES,
  SCALES,
  schmittGate,
} from "../src/core/dsp/playing.ts";
import { SYSTEMS as ALL_SYSTEMS, getSystem } from "../src/core/dsp/systems.ts";
import { Engine } from "../src/core/engine.ts";
import type { BlockJson, ParamValue, PatchDocument } from "../src/core/patch.ts";
import { PatchError } from "../src/core/patch.ts";
import { catalog } from "./helpers.ts";
import { firstDifference, patch } from "./rules-helpers.ts";

const FS = 48_000;
const CATALOG = new Catalog(catalog);
const ctx = (maxFrames = 4096) => ({ catalog: CATALOG, maxFrames });

/** Run a lone block for `n` samples in one chunk; inputs by port index (null: no cable). */
function run(b: BlockRuntime, n: number, inputs: (Float64Array | null)[] = []): Float64Array[] {
  b.process(
    n,
    inputs.map((x): PortSignal | null => (x === null ? null : [x])),
  );
  return b.outputs.map((o) => o[0]!.slice(0, n));
}

/** Pitch control of MIDI note m in the default range A1 … A5. */
const q = (m: number, lo = 33, hi = 81) => (m - lo) / (hi - lo);

/** A Keyboard box `kb` alone; `play` renders it with key events and returns its outputs. */
function keyboardPatch(params: Record<string, ParamValue> = {}): PatchDocument {
  return patch([
    { id: "kb", type: "keyboard", params } as BlockJson,
    { id: "out", type: "output" },
  ]);
}

function play(
  doc: PatchDocument,
  n: number,
  script: [number, "noteOn" | "noteOff", number][],
  { fs = FS, blockSize = 512 } = {},
): { pitch: Float64Array; gate: Float64Array } {
  const events: KeyEvent[] = script.map(([frame, type, note]) => ({
    frame,
    type,
    blockId: "kb",
    note,
  }));
  const r = renderOffline(doc, catalog, {
    frames: n,
    sampleRate: fs,
    blockSize,
    events,
    taps: ["kb.pitch", "kb.gate"],
  });
  return { pitch: r.taps.get("kb.pitch")!, gate: r.taps.get("kb.gate")! };
}

/** Indices of the nonzero values. */
const nonzero = (x: ArrayLike<number>) => Array.from(x).flatMap((v, i) => (v !== 0 ? [i] : []));
const range = (a: number, b: number) => Array.from({ length: b - a }, (_, k) => a + k);

describe("§3 gates", () => {
  test("a gate is high at 0.5 exactly and rises on the first sample when it starts high", () => {
    const gate = Float64Array.of(0.6, 0.6, 0, 0.4999999999999999, 0.5, 0.5, 0.2, 1);
    const x = Float64Array.from(range(0, 8), (i) => i / 10);
    const sh = new SampleHold("sh", {}, ctx());
    sh.reset(FS);
    expect(Array.from(run(sh, 8, [x, gate])[0]!)).toEqual([0, 0, 0, 0, 0.4, 0.4, 0.4, 0.7]);
  });
});

describe("§4.10 Keyboard", () => {
  test("without events it plays its note with the gate low", () => {
    const t = play(keyboardPatch({ note: "E4" }), 1000, []);
    expect(t.pitch.every((v) => v === q(64))).toBe(true);
    expect(t.gate.every((v) => v === 0)).toBe(true);
  });

  test("the last key wins; a release falls back to the newest held key without a rise", () => {
    const t = play(keyboardPatch(), 80, [
      [10, "noteOn", 57],
      [20, "noteOn", 60],
      [30, "noteOn", 64],
      [40, "noteOff", 64],
      [50, "noteOff", 57],
      [60, "noteOff", 60],
    ]);
    // retrigger dips at 20 and 30; check the pitch and the legato part separately
    expect([t.pitch[9], t.pitch[20], t.pitch[30], t.pitch[40], t.pitch[50], t.pitch[79]]).toEqual([
      q(57),
      q(60),
      q(64),
      q(60),
      q(60),
      q(60),
    ]);
    expect(nonzero(t.gate)).toEqual(range(10, 60).filter((i) => i !== 20 && i !== 30));
    const legato = play(keyboardPatch({ retrigger: false }), 80, [
      [10, "noteOn", 57],
      [20, "noteOn", 60],
      [40, "noteOff", 60],
      [60, "noteOff", 57],
    ]);
    expect(nonzero(legato.gate)).toEqual(range(10, 60));
  });

  test("retrigger: one sample low, whatever the chunk size", () => {
    const script: [number, "noteOn" | "noteOff", number][] = [
      [10, "noteOn", 57],
      [20, "noteOn", 60],
      [30, "noteOff", 60],
      [40, "noteOn", 62],
    ];
    for (const blockSize of [1, 3, 20, 512]) {
      const gate = play(keyboardPatch(), 60, script, { blockSize }).gate;
      expect(nonzero(gate), `chunks of ${blockSize}`).toEqual(
        range(10, 60).filter((i) => i !== 20 && i !== 40),
      );
    }
  });

  test("glide is a one-pole with T_g = 0.002·500^u; the first key jumps", () => {
    expect(glideSeconds(0)).toBe(0);
    expect(glideSeconds(1)).toBe(0.002 * 500);
    expect(glideControl(glideSeconds(0.37))).toBeCloseTo(0.37, 14);
    const u = 0.4;
    const t = play(keyboardPatch({ glide: u }), 200, [
      [0, "noteOn", 57],
      [100, "noteOn", 69],
    ]);
    expect(t.pitch[0]).toBe(q(57)); // the first key after the reset jumps
    const alpha = 1 - Math.exp(-1 / (glideSeconds(u) * FS));
    let y = q(57);
    for (let i = 100; i < 200; i++) {
      y += alpha * (q(69) - y);
      expect(t.pitch[i]).toBe(y);
    }
  });

  test("the scripted sequence matches the reference (same values as lab/tests/test_playing.py)", () => {
    const t = play(
      keyboardPatch({ glide: 0.5, pitch_min: "C2", pitch_max: "C6" }),
      40,
      [
        [3, "noteOn", 60],
        [10, "noteOn", 67],
        [20, "noteOff", 67],
        [25, "noteOff", 60],
        [30, "noteOn", 72],
      ],
      { fs: 1000, blockSize: 4 },
    );
    const expected: Record<number, number> = {
      2: 0.4375,
      3: 0.5,
      10: 0.5032247443658973,
      19: 0.5292206995679323,
      20: 0.5285745558904515,
      29: 0.5233657330542909,
      30: 0.5283771907145361,
      39: 0.5687765570055077,
    };
    for (const [i, v] of Object.entries(expected)) {
      expect(Math.abs(t.pitch[Number(i)]! - v), `pitch[${i}]`).toBeLessThanOrEqual(1e-15);
    }
    expect(nonzero(t.gate)).toEqual([...range(3, 10), ...range(11, 25), ...range(30, 40)]);
  });

  test("keys outside the range clip; glide 0 jumps", () => {
    expect(keyboardPitch(20, 33, 81)).toBe(0);
    expect(keyboardPitch(100, 33, 81)).toBe(1);
    const t = play(keyboardPatch(), 20, [
      [0, "noteOn", 100],
      [10, "noteOn", 10],
    ]);
    expect([t.pitch[0], t.pitch[9], t.pitch[10]]).toEqual([1, 1, 0]);
  });

  test("a 17th held key forgets the oldest", () => {
    const kb = new Keyboard("kb", {}, ctx());
    kb.reset(FS);
    for (let m = 40; m < 57; m++) kb.noteOn(m); // 17 keys: 40 is forgotten
    for (let m = 56; m > 40; m--) kb.noteOff(m);
    let [pitch, gate] = run(kb, 4);
    expect(gate![3]).toBe(0); // every remembered key is released
    expect(pitch![3]).toBe(q(41));
    kb.noteOff(40); // not held any more: ignored
    [pitch, gate] = run(kb, 4);
    expect([pitch![3], gate![3]]).toEqual([q(41), 0]);
  });

  test("invalid key numbers are ignored; an integer written as a float is a key", () => {
    for (const note of [-1, 128, 60.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const kb = new Keyboard("kb", {}, ctx());
      kb.reset(FS);
      kb.noteOn(note);
      const [pitch, gate] = run(kb, 4);
      expect([pitch![0], gate![0]], String(note)).toEqual([q(57), 0]);
    }
    const t = play(keyboardPatch(), 4, [[0, "noteOn", 60.0]]);
    expect(t.pitch[0]).toBe(q(60));
  });

  test("the engine forwards key events; unknown ids and boxes without keys ignore them", () => {
    const e = new Engine({ maxFrames: 128 });
    e.load(keyboardPatch(), catalog, FS);
    e.noteOn("nobody", 61);
    e.noteOn("out", 62);
    e.noteOn("kb", 60);
    const l = new Float64Array(4);
    e.process(4, l, new Float64Array(4));
    expect(e.outputBuffer("kb.pitch")![0]).toBe(q(60));
    e.noteOff("kb", 60);
    e.process(4, l, new Float64Array(4));
    expect(e.outputBuffer("kb.gate")![0]).toBe(0);
  });

  test("reset, a load and a rebuild forget held keys; a live edit keeps them", () => {
    const e = new Engine({ maxFrames: 128 });
    const out = () => {
      const l = new Float64Array(4);
      e.process(4, l, new Float64Array(4));
      return [e.outputBuffer("kb.pitch")![3]!, e.outputBuffer("kb.gate")![3]!];
    };
    e.load(keyboardPatch({ glide: 0.2 }), catalog, FS);
    e.noteOn("kb", 60);
    out();
    e.setParam("kb", "retrigger", false); // live: keeps the key
    expect(out()[1]).toBe(1);
    e.reset();
    expect(out()).toEqual([q(57), 0]);
    e.noteOn("kb", 60);
    e.load(keyboardPatch({ glide: 0.2 }), catalog, FS);
    expect(out()).toEqual([q(57), 0]);
  });
});

describe("§4.11 Envelope", () => {
  test("times and coefficients follow the spec; the inverse mapping round-trips", () => {
    expect(envelopeSeconds(0)).toBe(0.001);
    expect(envelopeSeconds(1)).toBe(10);
    expect(envelopeSeconds(0.25)).toBe(0.001 * 10000 ** 0.25);
    expect(envelopeControl(envelopeSeconds(0.6))).toBeCloseTo(0.6, 14);
    expect(envelopeAttackCoefficient(0.25, FS)).toBe(
      1 - Math.exp(-Math.log(6) / (0.001 * 10000 ** 0.25 * FS)),
    );
    expect(envelopeFallCoefficient(0.6, FS)).toBe(
      1 - Math.exp(-Math.log(1000) / (0.001 * 10000 ** 0.6 * FS)),
    );
  });

  test("the attack reaches 1 after the attack time, then decays to the sustain", () => {
    for (const u of [0, 0.25, 0.5]) {
      const nAttack = envelopeSeconds(u) * FS;
      const n = Math.floor(nAttack) + 50;
      const env = new Envelope("e", { attack: u, sustain: 1 }, ctx(n));
      env.reset(FS);
      const [y] = run(env, n, [new Float64Array(n).fill(1)]);
      const first = y!.findIndex((v) => v >= 1);
      expect(Math.abs(first + 1 - nAttack), `u = ${u}`).toBeLessThanOrEqual(1);
      expect(Math.max(...y!)).toBe(1);
    }
  });

  test("decay and release lose 60 dB in their time; idle after the release", () => {
    const n = 48_000;
    const gate = new Float64Array(n);
    gate.fill(1, 0, 24_000);
    const env = new Envelope("e", { attack: 0, decay: 0.3, sustain: 0.5, release: 0.3 }, ctx(n));
    env.reset(FS);
    const [y] = run(env, n, [gate]);
    const t = Math.round(envelopeSeconds(0.3) * FS); // 15.8 ms
    const decayStart = y!.findIndex((v) => v === 1) + 1;
    expect(Math.abs(y![decayStart + t]! - 0.5)).toBeLessThan(0.5 * 1.01e-3);
    expect(y![24_000 + t]! / y![23_999]!).toBeLessThan(1.01e-3);
    expect(y![n - 1]).toBe(0); // flushed to zero
    const frame = new Float64Array(3);
    env.readProbe(frame, 0);
    expect(frame[2]).toBe(ENVELOPE_IDLE);
  });

  test("stages: attack, decay, release, idle; a rise restarts the attack from the level", () => {
    const env = new Envelope("e", { attack: 0.3, decay: 0.3, sustain: 0.4, release: 0.5 }, ctx());
    env.reset(FS);
    const stage = () => {
      const f = new Float64Array(3);
      env.readProbe(f, 0);
      return f[2];
    };
    const ones = new Float64Array(2000).fill(1);
    const zeros = new Float64Array(2000);
    run(env, 10, [ones]);
    expect(stage()).toBe(ENVELOPE_ATTACK);
    run(env, 2000, [ones]);
    expect(stage()).toBe(ENVELOPE_DECAY);
    const [y] = run(env, 100, [zeros]);
    expect(stage()).toBe(ENVELOPE_RELEASE);
    const level = y![99]!;
    const [z] = run(env, 2, [ones]);
    expect(stage()).toBe(ENVELOPE_ATTACK);
    expect(z![0]).toBeGreaterThan(level); // from the current level, not from 0
    expect(z![0]).toBeLessThan(level + 0.1);
  });

  test("without a gate cable it stays at 0", () => {
    const env = new Envelope("e", {}, ctx());
    env.reset(FS);
    expect(run(env, 100, [null])[0]!.every((v) => v === 0)).toBe(true);
  });
});

describe("§4.12 Chaos", () => {
  const SYSTEMS = ALL_SYSTEMS.map((s) => s.name);

  test.each(SYSTEMS)("%s: outputs follow the catalog scaling (chaosOutput agrees)", (name) => {
    const ch = new Chaos("c", { system: name, period_s: 0.05 }, ctx());
    ch.reset(FS);
    const outs = run(ch, 4096, [null]);
    const sys = getSystem(name);
    const e = CATALOG.get(name);
    const u = e.uDefault;
    // The state is not exposed: recover it from the output inside (0, 1) and map it back.
    for (let j = 0; j < 3; j++) {
      const v = sys.variables[j]!;
      for (const o of outs[j]!) {
        expect(o).toBeGreaterThanOrEqual(0);
        expect(o).toBeLessThanOrEqual(1);
        if (sys.phaseIndices.includes(j)) {
          expect(chaosPhaseOutput(o * 2 * Math.PI)).toBeCloseTo(o, 14);
        } else if (o > 0 && o < 1) {
          const t = e.tables(v);
          const mu = e.at(t.mean, u);
          const pk = e.at(t.peak, u);
          expect(chaosOutput(chaosValue(o, mu, pk), mu, pk)).toBeCloseTo(o, 12);
        }
      }
    }
    // The gate is the Schmitt gate of the section output (x by default).
    const gate = new Float64Array(4096);
    schmittGate(outs[0]!, 0.5, new Float64Array(1), gate, 4096);
    expect(firstDifference(gate, outs[3]!)).toBe(-1);
  });

  test("the phase output is a ramp clipped to [0, 1]; the scaling clips", () => {
    expect(chaosPhaseOutput(Math.PI)).toBe(0.5);
    expect(chaosPhaseOutput(-1)).toBe(0);
    expect(chaosOutput(10, 0, 1)).toBe(1);
    expect(chaosOutput(-10, 0, 1)).toBe(0);
    expect(chaosOutput(0.5, 0, 1)).toBe(0.75);
  });

  test("the parameter smoother: τ = min(max(0.005, 2T), 0.25)", () => {
    expect(chaosSlewCoefficient(0.001, FS)).toBe(1 - Math.exp(-1 / (0.005 * FS)));
    expect(chaosSlewCoefficient(0.05, FS)).toBe(1 - Math.exp(-1 / (0.1 * FS)));
    expect(chaosSlewCoefficient(100, FS)).toBe(1 - Math.exp(-1 / (0.25 * FS)));
  });

  test("the Schmitt gate: one edge per crossing, falls only below θ − 0.01", () => {
    const s = Float64Array.of(0.4, 0.5, 0.495, 0.5, 0.491, 0.4899, 0.5, 0.2);
    const out = new Float64Array(8);
    schmittGate(s, 0.5, new Float64Array(1), out, 8);
    expect(Array.from(out)).toEqual([0, 1, 1, 1, 1, 0, 1, 0]);
    expect(CHAOS_HYSTERESIS).toBe(0.01);
  });

  test("a loop takes period_s: halving it plays the same orbit twice as fast", () => {
    const slow = new Chaos("c", { period_s: 0.2 }, ctx(9600));
    const fast = new Chaos("c", { period_s: 0.1 }, ctx(9600));
    slow.reset(FS);
    fast.reset(FS);
    const a = run(slow, 9600, [null])[0]!;
    const b = run(fast, 4800, [null])[0]!;
    // Same Δτ over 2 samples vs 1 is not bit-identical (RK4 sub-steps), but close early on.
    for (let i = 0; i < 2400; i++) expect(Math.abs(a[2 * i + 1]! - b[i]!)).toBeLessThan(1e-3);
  });

  test("seeding is the Dynamical box's; an explicit seed changes the orbit", () => {
    const a = new Chaos("c", {}, ctx());
    const b = new Chaos("c", { seed: 5 }, ctx());
    expect(a.seed).not.toBe(b.seed);
    expect(firstDifference(a.initialState(), b.initialState())).toBe(0);
  });

  test("a system without x, y, z is refused (every v1 system has them)", () => {
    for (const name of SYSTEMS) expect(() => new Chaos("c", { system: name }, ctx())).not.toThrow();
    expect(() => new Chaos("c", { system: "nope" }, ctx())).toThrow(PatchError);
  });
});

describe("§4.13 Sample & hold", () => {
  test("without a gate it follows; with one it takes the first sample, then each rise", () => {
    const sh = new SampleHold("sh", {}, ctx());
    sh.reset(FS);
    const x = Float64Array.of(0.1, 0.2, 0.3, 0.4);
    expect(Array.from(run(sh, 4, [x, null])[0]!)).toEqual([0.1, 0.2, 0.3, 0.4]);
    sh.reset(FS);
    const g = Float64Array.of(0, 0, 1, 1);
    expect(Array.from(run(sh, 4, [x, g])[0]!)).toEqual([0.1, 0.1, 0.3, 0.3]);
    expect(Array.from(run(sh, 4, [null, null])[0]!)).toEqual([0, 0, 0, 0]);
  });

  test("the result does not depend on the chunks", () => {
    const n = 1000;
    const x = Float64Array.from(range(0, n), (i) => Math.sin(i / 7) * 0.5 + 0.5);
    const g = Float64Array.from(range(0, n), (i) => ((i * 13) % 37 < 10 ? 1 : 0));
    const whole = new SampleHold("sh", {}, ctx(n));
    whole.reset(FS);
    const ref = run(whole, n, [x, g])[0]!;
    const chunked = new SampleHold("sh", {}, ctx(n));
    chunked.reset(FS);
    const out = new Float64Array(n);
    for (let pos = 0; pos < n; pos += 7) {
      const k = Math.min(7, n - pos);
      out.set(run(chunked, k, [x.slice(pos, pos + k), g.slice(pos, pos + k)])[0]!, pos);
    }
    expect(firstDifference(out, ref)).toBe(-1);
  });
});

describe("§4.14 Quantizer", () => {
  test("the defaults cover A2 … A4 in A minor pentatonic", () => {
    const qz = new Quantizer("q", {}, ctx());
    qz.reset(FS);
    const x = Float64Array.from(range(0, 1001), (i) => i / 1000);
    const out = run(qz, 1001, [x])[0]!;
    const notes = new Set(Array.from(out, (o) => Math.round(33 + o * 48)));
    expect([...notes].sort((a, b) => a - b)).toEqual([45, 48, 50, 52, 55, 57, 60, 62, 64, 67, 69]);
  });

  test("a tie goes to the lower note; low above high turns the melody upside down", () => {
    expect(quantizeMidi(46.5, "pentatonic_minor", "A", 33, 81)).toBe(45);
    expect(quantizeMidi(46.5 + 1e-12, "pentatonic_minor", "A", 33, 81)).toBe(48);
    const qz = new Quantizer("q", { low: 1, high: 0 }, ctx());
    qz.reset(FS);
    expect(Array.from(run(qz, 2, [Float64Array.of(0, 1)])[0]!)).toEqual([1, 0]);
  });

  test.each(SCALE_NAMES)("%s uses only its notes; the block agrees with quantizeMidi", (scale) => {
    const qz = new Quantizer("q", { scale, root: "D", low: 0, high: 1 }, ctx());
    qz.reset(FS);
    const x = Float64Array.from(range(0, 481), (i) => i / 480);
    const out = run(qz, 481, [x])[0]!;
    const steps: readonly number[] = SCALES[scale];
    out.forEach((o, i) => {
      const note = 33 + o * 48;
      expect(Number.isInteger(Math.round(note))).toBe(true);
      expect(steps.includes((((Math.round(note) - 2) % 12) + 12) % 12)).toBe(true);
      expect(Math.round(note)).toBe(quantizeMidi(33 + x[i]! * 48, scale, "D", 33, 81));
    });
  });

  test("a range with no note of the scale allows every semitone", () => {
    // C octaves over D3 … A3: no C inside, so every semitone is allowed.
    expect(quantizeMidi(52.4, "octaves", "C", 50, 57)).toBe(52);
    expect(quantizeMidi(55.6, "octaves", "C", 50, 57)).toBe(56);
  });

  test("invalid ranges are refused", () => {
    expect(() => new Quantizer("q", { pitch_min: "A5", pitch_max: "A1" }, ctx())).toThrow(
      PatchError,
    );
    expect(() => new Keyboard("k", { pitch_max: "C9" }, ctx())).toThrow(PatchError);
  });
});

test("a playing patch does not depend on the chunk size (also with key events)", () => {
  const doc = patch(
    [
      { id: "ch", type: "chaos", params: { period_s: 0.05, section: "y" } },
      { id: "sh", type: "sample_hold" },
      { id: "q", type: "quantizer", params: { scale: "dorian" } },
      { id: "env", type: "envelope", params: { attack: 0.1, decay: 0.2 } },
      { id: "kb", type: "keyboard", params: { glide: 0.3 } },
      { id: "v", type: "dynamical", params: { system: "lorenz" } },
      { id: "w", type: "dynamical", params: { system: "duffing" } },
      { id: "mix", type: "sum" },
      { id: "out", type: "output" },
    ],
    [
      ["ch.x", "sh.in"],
      ["ch.gate", "sh.gate"],
      ["sh.out", "q.in"],
      ["q.out", "v.pitch"],
      ["ch.gate", "env.gate"],
      ["env.out", "v.amp"],
      ["kb.pitch", "w.pitch"],
      ["kb.gate", "w.amp"],
      ["v.out", "mix.in"],
      ["w.out", "mix.in"],
      ["mix.out", "out.in"],
    ],
  );
  const events: KeyEvent[] = [
    { frame: 100, type: "noteOn", blockId: "kb", note: 60 },
    { frame: 3000, type: "noteOn", blockId: "kb", note: 64 },
    { frame: 5000, type: "noteOff", blockId: "kb", note: 64 },
  ];
  const a = renderOffline(doc, catalog, { frames: 9600, blockSize: 512, events });
  const b = renderOffline(doc, catalog, { frames: 9600, blockSize: 37, events });
  expect(firstDifference(a.left, b.left)).toBe(-1);
  expect(firstDifference(a.right, b.right)).toBe(-1);
});
