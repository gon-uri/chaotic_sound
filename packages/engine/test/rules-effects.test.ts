/**
 * The effect boxes Filter, Delay and Reverb (spec §4.6–4.9, ADR 0018): one spec rule per
 * test. The blocks are driven directly with test signals (an impulse, a burst, noise), so
 * each rule is checked against its closed form. The golden tests check the same boxes
 * against the Python reference.
 */

import { describe, expect, test } from "vitest";
import type { BlockRuntime, PortSignal } from "../src/core/blocks/block.ts";
import { Delay } from "../src/core/blocks/delay.ts";
import { Filter } from "../src/core/blocks/filter.ts";
import { Reverb } from "../src/core/blocks/reverb.ts";
import {
  delayBufferLength,
  delayControl,
  delayEchoGain,
  delaySeconds,
  diffuserLengths,
  filterCutoffControl,
  filterCutoffHz,
  filterGain,
  filterQ,
  filterResonanceControl,
  ReverbState,
  reverbControl,
  reverbFdn,
  reverbHighRatio,
  reverbLengths,
  reverbLineSeconds,
  reverbSeconds,
} from "../src/core/dsp/effects.ts";
import { Mulberry32 } from "../src/core/dsp/rng.ts";
import type { ParamValue } from "../src/core/patch.ts";
import { firstDifference, patch, render } from "./rules-helpers.ts";

const FS = 48_000;

interface Stereo {
  left: Float64Array;
  right: Float64Array;
}

type Make = (maxFrames: number) => BlockRuntime;

const filter =
  (p: Record<string, ParamValue> = {}): Make =>
  (m) =>
    new Filter("f", p, { catalog: undefined as never, maxFrames: m }); // no catalog needed
const delay =
  (p: Record<string, ParamValue> = {}): Make =>
  (m) =>
    new Delay("d", p, { catalog: undefined as never, maxFrames: m });
const reverb =
  (p: Record<string, ParamValue> = {}): Make =>
  (m) =>
    new Reverb("r", p, { catalog: undefined as never, maxFrames: m });

/**
 * Feed `x` through a fresh block, `chunk` samples at a time. `controls[k]` is the signal of
 * the block's control input k + 1 (the ports after `in`), or null.
 */
function run(
  make: Make,
  x: Stereo,
  { chunk = 512, controls = [] as (Float64Array | null)[], fs = FS } = {},
): Stereo & { block: BlockRuntime } {
  const block = make(chunk);
  block.reset(fs);
  const n = x.left.length;
  const out = { left: new Float64Array(n), right: new Float64Array(n), block };
  for (let pos = 0; pos < n; pos += chunk) {
    const m = Math.min(chunk, n - pos);
    const inputs: (PortSignal | null)[] = [
      [x.left.subarray(pos, pos + m), x.right.subarray(pos, pos + m)],
    ];
    for (const c of controls) inputs.push(c === null ? null : [c.subarray(pos, pos + m)]);
    block.process(m, inputs);
    const [l, r] = block.outputs[0]!;
    out.left.set(l!.subarray(0, m), pos);
    out.right.set(r!.subarray(0, m), pos);
  }
  return out;
}

function impulse(n: number, left = 1, right = 1): Stereo {
  const x = { left: new Float64Array(n), right: new Float64Array(n) };
  x.left[0] = left;
  x.right[0] = right;
  return x;
}

/** Gaussian noise (Box–Muller on mulberry32), clipped to ±limit. */
function noise(n: number, level = 0.5, limit = 1, seed = 1): Stereo {
  const rng = new Mulberry32(seed);
  const draw = () => Math.max(-limit, Math.min(limit, level * rng.normal()));
  const x = { left: new Float64Array(n), right: new Float64Array(n) };
  for (let i = 0; i < n; i++) {
    x.left[i] = draw();
    x.right[i] = draw();
  }
  return x;
}

/** A Hann-windowed sine burst of `seconds` at frequency `f`, on both channels. */
function burst(n: number, f: number, seconds: number): Stereo {
  const m = Math.round(seconds * FS);
  const x = { left: new Float64Array(n), right: new Float64Array(n) };
  for (let i = 0; i < m; i++) {
    const v =
      Math.sin((2 * Math.PI * f * i) / FS) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (m - 1)));
    x.left[i] = x.right[i] = v;
  }
  return x;
}

/** |H(f)| of an impulse response by direct evaluation of its DTFT. */
function gainAt(h: Float64Array, f: number, fs = FS): number {
  let re = 0;
  let im = 0;
  const w = (2 * Math.PI * f) / fs;
  for (let n = 0; n < h.length; n++) {
    re += h[n]! * Math.cos(w * n);
    im -= h[n]! * Math.sin(w * n);
  }
  return Math.hypot(re, im);
}

function energy(x: Float64Array, from = 0, to = x.length): number {
  let s = 0;
  for (let i = from; i < to; i++) s += x[i]! ** 2;
  return s;
}

function rms(x: Float64Array, from = 0, to = x.length): number {
  return Math.sqrt(energy(x, from, to) / (to - from));
}

function maxAbs(x: Float64Array): number {
  let m = 0;
  for (const v of x) m = Math.max(m, Math.abs(v));
  return m;
}

// ---------------------------------------------------------------------------------------

describe("Filter (spec §4.7)", () => {
  test.each([
    ["lowpass", 0.6, 0.3],
    ["bandpass", 0.2, 1],
    ["highpass", 0.95, 0],
    ["lowpass", 0.35, 0.8],
  ] as const)(
    "%s at cutoff %f, resonance %f: the analytic response (`filterGain`)",
    (mode, cutoff, resonance) => {
      // `filterGain` is the prototype 1/D, s/D or s²/D through the prewarped bilinear
      // transform, times the level compensation. The displays draw it, so it is pinned here.
      const h = run(filter({ mode, cutoff, resonance }), impulse(1 << 16), { chunk: 4096 }).left;
      for (const f of [30, 100, 300, 1000, 3000, 10_000, 20_000]) {
        // 2^16 samples hold the response down to e^-25 at Q = 12, 80 Hz; round-off ~1e-13.
        expect(gainAt(h, f)).toBeCloseTo(filterGain(mode, f, cutoff, resonance, FS), 9);
      }
    },
  );

  test("the control mappings and their inverses (for the knob readouts)", () => {
    expect(filterCutoffHz(0, FS)).toBe(20);
    expect(filterCutoffHz(1, FS)).toBeCloseTo(20_000, 9);
    expect(filterCutoffHz(1, 40_000)).toBe(18_000);
    expect(filterQ(0)).toBe(0.5);
    expect(filterQ(1)).toBeCloseTo(12, 12);
    expect(delaySeconds(0)).toBe(0.01);
    expect(delaySeconds(1)).toBeCloseTo(3, 12);
    expect(delayEchoGain(1)).toBe(0.9);
    expect(reverbSeconds(0)).toBe(0.3);
    expect(reverbSeconds(1)).toBeCloseTo(30, 12);
    expect(reverbHighRatio(0)).toBe(1);
    expect(reverbHighRatio(1)).toBeCloseTo(0.1, 12);
    expect(reverbLineSeconds(0, 0)).toBeCloseTo(0.02, 12);
    expect(reverbLineSeconds(1, 7)).toBeCloseTo(0.16, 12);
    for (const u of [0, 0.25, 0.6, 1]) {
      expect(filterCutoffControl(filterCutoffHz(u, 192_000))).toBeCloseTo(u, 12);
      expect(delayControl(delaySeconds(u))).toBeCloseTo(u, 12);
      expect(filterResonanceControl(filterQ(u))).toBeCloseTo(u, 12);
      expect(reverbControl(reverbSeconds(u))).toBeCloseTo(u, 12);
    }
  });

  test("the cutoff is 20·1000^u Hz, at most 0.45·fs: −3 dB there at Q = 1/√2", () => {
    const r = Math.log(Math.SQRT2) / Math.log(24); // Q = 1/√2, so c = 1
    for (const [u, fc, fs] of [
      [0, 20, FS],
      [0.5, 20 * Math.sqrt(1000), FS],
      [1, 20_000, FS],
      [1, 18_000, 40_000],
    ] as const) {
      const h = run(filter({ cutoff: u, resonance: r }), impulse(1 << 17), {
        chunk: 4096,
        fs,
      }).left;
      expect(gainAt(h, fc, fs)).toBeCloseTo(Math.SQRT1_2, 6);
    }
  });

  test("level compensation: the peak never exceeds 2.92 (+9.3 dB)", () => {
    let worst = 0;
    for (const mode of ["lowpass", "bandpass", "highpass"])
      for (const cutoff of [0.1, 0.5]) {
        const h = run(filter({ mode, cutoff, resonance: 1 }), impulse(1 << 15), {
          chunk: 4096,
        }).left;
        const fc = 20 * 1000 ** cutoff;
        for (let f = 0.9 * fc; f < 1.1 * fc; f += fc / 400) worst = Math.max(worst, gainAt(h, f));
      }
    expect(worst).toBeGreaterThan(2.9);
    expect(worst).toBeLessThanOrEqual(2.92);
  });
});

describe("Delay (spec §4.8)", () => {
  test("time 0 is 10 ms = 480 samples, an exact read", () => {
    const y = run(delay({ time: 0, feedback: 0, mix: 1 }), impulse(2000, 0.8, -0.5));
    expect(y.left[480]).toBe(0.8);
    expect(y.right[480]).toBe(-0.5);
    expect(energy(y.left) + energy(y.right)).toBe(0.8 ** 2 + 0.5 ** 2);
  });

  test("mix 0 is the dry input exactly; the soft clip leaves the line below 1", () => {
    const x = noise(4000, 0.5, 0.85);
    const y = run(delay({ mix: 0 }), x);
    expect(firstDifference(y.left, x.left)).toBe(-1);
    expect(firstDifference(y.right, x.right)).toBe(-1);
  });

  test.each([0.25, 0.5, 1])("echoes decay by 0.9·feedback per pass (feedback %f)", (fb) => {
    const u = 0.4;
    const period = Math.round(0.01 * 300 ** u * FS);
    const y = run(delay({ time: u, feedback: fb, mix: 1 }), burst(6 * period, 100, 0.05)).left;
    for (let k = 1; k < 5; k++) {
      const ratio = Math.sqrt(
        energy(y, (k + 1) * period, (k + 2) * period) / energy(y, k * period, (k + 1) * period),
      );
      // The 4 kHz one-pole and the cubic read pass 100 Hz within 0.04 %.
      expect(ratio).toBeCloseTo(0.9 * fb, 3);
    }
  });

  test("ping-pong: echoes alternate left and right, the mono sum enters the left line", () => {
    const period = 480;
    const y = run(
      delay({ time: 0, feedback: 1, mix: 1, ping_pong: true }),
      burst(8 * period, 1000, 0.005),
    );
    for (let k = 1; k < 7; k++) {
      const l = energy(y.left, k * period, (k + 1) * period);
      const r = energy(y.right, k * period, (k + 1) * period);
      expect(k % 2 === 1 ? r : l).toBe(0);
      expect(k % 2 === 1 ? l : r).toBeGreaterThan(0);
    }
  });

  test("a time jump bends the pitch (at most an octave down) and never clicks", () => {
    const n = 2 * FS;
    const x = { left: new Float64Array(n), right: new Float64Array(n) };
    const time = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      x.left[i] = x.right[i] = Math.sin((2 * Math.PI * 1000 * i) / FS);
      time[i] = i < FS / 2 ? 0.2 : 0.6;
    }
    const y = run(delay({ feedback: 0, mix: 1 }), x, { controls: [time, null] }).left;
    // A sine of amplitude 1 at 1 kHz moves at most 0.131 per sample: a click is far more.
    let step = 0;
    for (let i = 1001; i < n; i++) step = Math.max(step, Math.abs(y[i]! - y[i - 1]!));
    expect(step).toBeLessThan(0.132);
    // Zero crossings inside the slew: the read head slows to no less than half speed.
    const crossings: number[] = [];
    for (let i = FS / 2 + 201; i < FS / 2 + 4000; i++)
      if (y[i - 1]! < 0 !== y[i]! < 0) crossings.push(i);
    const f = FS / (2 * ((crossings.at(-1)! - crossings[0]!) / (crossings.length - 1)));
    expect(f).toBeGreaterThanOrEqual(500);
    expect(f).toBeLessThan(990);
  });

  test("full feedback on a resonating drone stays below 1 (the soft clip)", () => {
    const n = 3 * FS;
    const x = { left: new Float64Array(n), right: new Float64Array(n) };
    for (let i = 0; i < n; i++) x.left[i] = x.right[i] = Math.sin((2 * Math.PI * 100 * i) / FS);
    const y = run(delay({ time: 0, feedback: 1, mix: 1 }), x);
    expect(maxAbs(y.left)).toBeLessThan(1);
    const z = run(delay({ time: 0.123, feedback: 1, mix: 1 }), noise(n, 1));
    expect(maxAbs(z.left)).toBeLessThan(1.25); // the cubic's overshoot
    expect(delayBufferLength(FS)).toBeGreaterThanOrEqual(3 * FS + 4);
  });
});

describe("Reverb (spec §4.9)", () => {
  test("line lengths: seconds turned into mutually prime sample counts", () => {
    const n = new Float64Array(8);
    expect([...reverbLengths(0.5, FS, n)]).toEqual([
      1920, 2123, 2341, 2587, 2857, 3151, 3479, 3847,
    ]);
    expect(diffuserLengths(FS)).toEqual([230, 173, 610, 446]);
    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
    for (const fs of [8000, 22_050, 44_100, 96_000, 192_000])
      for (let size = 0; size <= 1; size += 0.05) {
        reverbLengths(size, fs, n);
        for (let i = 0; i < 8; i++) for (let j = 0; j < i; j++) expect(gcd(n[i]!, n[j]!)).toBe(1);
      }
  });

  /** T60 from the Schroeder energy decay curve, fitted from −5 to −35 dB. */
  function t30(h: Float64Array): number {
    const edc = new Float64Array(h.length);
    let acc = 0;
    for (let i = h.length - 1; i >= 0; i--) edc[i] = acc += h[i]! ** 2;
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < h.length; i++) {
      const db = 10 * Math.log10(edc[i]! / edc[0]!);
      if (db < -5 && db > -35) {
        xs.push(i / FS);
        ys.push(db);
      }
    }
    const mx = xs.reduce((a, b) => a + b) / xs.length;
    const my = ys.reduce((a, b) => a + b) / ys.length;
    let sxy = 0;
    let sxx = 0;
    for (let i = 0; i < xs.length; i++) {
      sxy += (xs[i]! - mx) * (ys[i]! - my);
      sxx += (xs[i]! - mx) ** 2;
    }
    return -60 / (sxy / sxx);
  }

  test.each([
    [0, 0.2],
    [0.5, 0.5],
  ])("size %f, decay %f: the tail decays at T60 = 0.3·100^decay (within 3 %)", (size, decay) => {
    const t60 = 0.3 * 100 ** decay;
    const n = Math.round(FS * Math.max(3, 0.8 * t60));
    const h = run(reverb({ size, decay, damping: 0, mix: 1 }), impulse(n), { chunk: 4096 });
    expect(Math.abs(t30(h.left) / t60 - 1)).toBeLessThan(0.03);
    expect(Math.abs(t30(h.right) / t60 - 1)).toBeLessThan(0.03);
  });

  test("a sustained sound's tail is as loud as the sound, whatever the decay (within 1 dB)", () => {
    const x = noise(6 * FS); // a 30 s tail needs about 3 s to build up
    for (const decay of [0, 0.5, 1]) {
      const y = run(reverb({ decay, damping: 0, mix: 1 }), x, { chunk: 4096 });
      const db = 20 * Math.log10(rms(y.left, 3 * FS) / rms(x.left));
      expect(Math.abs(db)).toBeLessThan(1);
    }
  });

  test("echo density: sparse in the first 20 ms, Gaussian-like from 200 ms", () => {
    const h = run(reverb({ damping: 0, mix: 1 }), impulse(FS / 2), { chunk: 4096 }).left;
    const ned = (start: number): number => {
      const a = Math.round(start * FS);
      const b = a + Math.round(0.02 * FS);
      const sd = rms(h, a, b); // the tail has zero mean
      let over = 0;
      for (let i = a; i < b; i++) if (Math.abs(h[i]!) > sd) over++;
      return over / (b - a) / 0.3173105078629141; // erfc(1/√2)
    };
    expect(ned(0)).toBeLessThan(0.3);
    let sum = 0;
    for (let k = 0; k < 10; k++) sum += ned(0.2 + 0.02 * k);
    expect(sum / 10).toBeGreaterThan(0.9);
  });

  test("a live size change cross-fades over 50 ms; one requested during a fade waits", () => {
    const st = new ReverbState(FS, 0.5);
    const z = new Float64Array(FS);
    const knob = (v: number) => new Float64Array(FS).fill(v);
    const [dec, dmp, mix] = [knob(0.5), knob(0.4), knob(0.3)];
    const out = new Float64Array(FS);
    const first = [...reverbLengths(0, FS, new Float64Array(8))];
    const second = [...reverbLengths(1, FS, new Float64Array(8))];
    reverbFdn(z, z, dec, dmp, mix, FS, st, out, out, 100);
    st.requestSize(0, FS);
    reverbFdn(z, z, dec, dmp, mix, FS, st, out, out, 1200); // half of the 2400-sample fade
    st.requestSize(1, FS);
    expect([...st.lengths]).not.toEqual(first);
    reverbFdn(z, z, dec, dmp, mix, FS, st, out, out, 1200); // the first fade ends here
    expect([...st.lengths]).toEqual(first);
    reverbFdn(z, z, dec, dmp, mix, FS, st, out, out, 2400);
    expect([...st.lengths]).toEqual(second);
  });
});

describe("common rules (spec §4.6)", () => {
  const boxes: [string, Make, number][] = [
    ["filter", filter({ mode: "bandpass", resonance: 0.8 }), 0], // control input: cutoff
    ["delay", delay({ time: 0.05, feedback: 0.8, ping_pong: true }), 0], // time
    ["reverb", reverb({ size: 0, decay: 0.7 }), 0], // mix
  ];

  test.each(boxes)("%s: the output does not depend on the chunk size", (_, make, port) => {
    const n = FS / 5;
    const x = noise(n);
    const control = new Float64Array(n);
    for (let i = 0; i < n; i++) control[i] = 0.5 + 0.5 * Math.sin((2 * Math.PI * 7 * i) / FS);
    const controls = port === 0 ? [control, null] : [null, control];
    const ref = run(make, x, { chunk: 4096, controls });
    for (const chunk of [1, 37, 128]) {
      const y = run(make, x, { chunk, controls });
      expect(firstDifference(y.left, ref.left)).toBe(-1);
      expect(firstDifference(y.right, ref.right)).toBe(-1);
    }
  });

  test.each(boxes)("%s: a non-finite input sample reads as 0", (_, make) => {
    const x = noise(4096);
    const clean = { left: x.left.slice(), right: x.right.slice() };
    x.left[100] = Number.NaN;
    x.right[200] = Number.POSITIVE_INFINITY;
    x.left[300] = Number.NEGATIVE_INFINITY;
    clean.left[100] = clean.right[200] = clean.left[300] = 0;
    const y = run(make, x);
    const z = run(make, clean);
    expect(firstDifference(y.left, z.left)).toBe(-1);
    expect(firstDifference(y.right, z.right)).toBe(-1);
    expect(y.block.diagnostics()).toEqual({ safety_resets: 0 });
  });

  test.each(boxes)(
    "%s: overflowing input is cleared and counted, then it plays again",
    (name, make) => {
      const x = noise(16 * 512);
      for (let i = 0; i < 6 * 512; i++) {
        x.left[i] = Math.sign(x.left[i]!) * 1.7e308;
        x.right[i] = Math.sign(x.right[i]!) * 1.7e308;
      }
      const y = run(make, x);
      const resets = y.block.diagnostics().safety_resets!;
      if (name === "delay")
        expect(resets).toBe(0); // the soft clip bounds its lines
      else expect(resets).toBeGreaterThanOrEqual(1);
      for (let i = 14 * 512; i < 16 * 512; i++) expect(Number.isFinite(y.left[i]!)).toBe(true);
    },
  );

  test("an unconnected input is silence, and the boxes work in a patch", () => {
    const doc = patch(
      [
        { id: "lfo", type: "modulator", params: { shape: "triangle", period_s: 0.5 } },
        { id: "osc", type: "dynamical", params: { system: "chua", note: "E2" } },
        { id: "f", type: "filter", params: { resonance: 0.6 } },
        { id: "d", type: "delay", params: { ping_pong: true } },
        { id: "r", type: "reverb" },
        { id: "idle", type: "reverb" },
        { id: "mix", type: "sum" },
        { id: "out", type: "output" },
      ],
      [
        ["lfo.out", "f.cutoff"],
        ["lfo.out", "r.mix"],
        ["osc.out", "f.in"],
        ["f.out", "d.in"],
        ["d.out", "r.in"],
        ["r.out", "mix.in"],
        ["idle.out", "mix.in"],
        ["mix.out", "out.in"],
      ],
    );
    const a = render(doc, FS / 2);
    expect(rms(a.left)).toBeGreaterThan(0.01);
    expect(a.diagnostics).toEqual({
      osc: { safety_resets: 0 },
      f: { safety_resets: 0 },
      d: { safety_resets: 0 },
      r: { safety_resets: 0 },
      idle: { safety_resets: 0 },
    });
    for (const make of [filter(), delay(), reverb()]) {
      const b = make(512);
      b.reset(FS);
      b.process(512, [null, null, null]); // nothing connected
      const [l, r] = b.outputs[0]!;
      expect(maxAbs(l!) + maxAbs(r!)).toBe(0);
    }
  });
});
