/**
 * Live probes (ADR 0017): `Engine.setProbing`, `probeLayout`, `readProbes`, the block hooks,
 * and the worklet side (`ProbeSender`, `decodeProbeFrame`).
 *
 * Every value is compared with the real signal it reports: the engine's output samples, a
 * block's output buffer, the closed form of a smoother, or the integrator's own states.
 */

import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { ProbeSender } from "../src/adapters/worklet/probe-sender.ts";
import { decodeProbeFrame, type FromWorklet } from "../src/adapters/worklet/protocol.ts";
import {
  BURST_TRAIL_CAPACITY,
  BURST_TRAIL_PER_PERIOD,
  type Chaos,
} from "../src/core/blocks/chaos.ts";
import type { Dynamical } from "../src/core/blocks/dynamical.ts";
import { Catalog } from "../src/core/catalog.ts";
import { noteToHz } from "../src/core/dsp/pitch.ts";
import { Engine } from "../src/core/engine.ts";
import type { BlockJson, PatchDocument } from "../src/core/patch.ts";
import { TRAIL_CAPACITY, Trail, trailStride } from "../src/core/probe.ts";
import type { ProbeLayout, ProbeSlot } from "../src/ports.ts";
import { catalog, EXAMPLES, loadPatch, single } from "./helpers.ts";

const FS = 48_000;
const QUANTUM = 128;
const ALPHA = 1 - Math.exp(-1 / (0.005 * FS)); // the 5 ms declick smoother

function doc(blocks: BlockJson[], cables: [string, string][]): PatchDocument {
  return {
    format: "chaotic-sound-patch",
    version: 0,
    blocks,
    cables: cables.map(([from, to]) => ({ from, to })),
  };
}

/** A patch with every block type that reports a probe. */
function allTypes(): PatchDocument {
  return doc(
    [
      { id: "lfo", type: "modulator", params: { shape: "sine", period_s: 0.5 } },
      { id: "cs", type: "control_sum", params: { gain: 0.8 } },
      { id: "osc", type: "dynamical", params: { system: "lorenz", amp: 0.6 } },
      { id: "ross", type: "dynamical", params: { system: "rossler", note: "E3" } },
      { id: "mix", type: "sum", params: { gain: 0.7 } },
      { id: "out", type: "output", params: { volume: 0.9 } },
    ],
    [
      ["lfo.out", "cs.in"],
      ["cs.out", "osc.param"],
      ["osc.out", "mix.in"],
      ["ross.out", "mix.in"],
      ["mix.out", "out.in"],
    ],
  );
}

function start(d: PatchDocument, probing = true, fs = FS): Engine {
  const e = new Engine({ maxFrames: QUANTUM });
  e.setProbing(probing);
  e.load(d, catalog, fs);
  return e;
}

function slot(layout: ProbeLayout, id: string): ProbeSlot {
  const s = layout.blocks.find((b) => b.id === id);
  if (s === undefined) throw new Error(`no probe slot for ${id}`);
  return s;
}

/** Read a frame (Float64, full precision) and return the named values of block `id`. */
function values(e: Engine, id: string, frame?: Float64Array): Record<string, number> {
  const layout = e.probeLayout();
  const f = frame ?? new Float64Array(layout.length);
  if (frame === undefined) e.readProbes(f);
  const s = slot(layout, id);
  return Object.fromEntries(s.names.map((name, k) => [name, f[s.offset + k]!]));
}

/** The trail of block `id` in `frame`, as a list of points. */
function trailOf(layout: ProbeLayout, frame: Float64Array, id: string): number[][] {
  const s = slot(layout, id);
  const count = frame[s.trailOffset]!;
  const points: number[][] = [];
  for (let p = 0; p < count; p++) {
    const at = s.trailOffset + 1 + p * s.trailDim;
    points.push(Array.from(frame.subarray(at, at + s.trailDim)));
  }
  return points;
}

function readFrame(e: Engine): Float64Array {
  const f = new Float64Array(e.probeLayout().length);
  e.readProbes(f);
  return f;
}

/** The private trajectory buffer of a dynamical block (state after each sample of a chunk). */
function traj(e: Engine, id: string): Float64Array {
  // `as unknown as T`: a cast through `unknown`, to read a private field in a test.
  return (e.block(id) as unknown as { traj: Float64Array }).traj;
}

// ---------------------------------------------------------------------------------------

/** The probe names of a voice (ADR 0017, 0026, the phase probe of ADR 0039, ADR 0041). */
const VOICE_NAMES = [
  "param",
  "amp",
  "tonality",
  "hz",
  "level",
  "coupling",
  "sync_error",
  "drive",
  "ratio",
  "coherence",
  "phase",
  "loop_hz",
];

describe("layout", () => {
  test("one slot per probed block, in patch order, with contiguous offsets", () => {
    const e = start(allTypes());
    const layout = e.probeLayout();
    expect(layout.blocks.map((b) => b.id)).toEqual(["lfo", "cs", "osc", "ross", "mix", "out"]);
    const names = Object.fromEntries(layout.blocks.map((b) => [b.id, b.names]));
    expect(names).toEqual({
      lfo: ["out"],
      cs: ["out"],
      osc: VOICE_NAMES,
      ross: VOICE_NAMES,
      mix: ["level"],
      out: ["level_l", "level_r"],
    });
    let offset = 0;
    for (const s of layout.blocks) {
      expect(s.offset).toBe(offset);
      offset += s.names.length;
      if (s.trailDim > 0) {
        expect(s.trailOffset).toBe(s.offset + s.names.length);
        expect(s.trailCapacity).toBe(TRAIL_CAPACITY);
        offset += 1 + s.trailDim * s.trailCapacity;
      } else {
        expect(s.trailOffset).toBe(-1);
      }
    }
    expect(layout.length).toBe(offset);
    expect(slot(layout, "osc").trailDim).toBe(3);
    // Plain data: it survives JSON (and so postMessage).
    expect(JSON.parse(JSON.stringify(layout))).toEqual(layout);
  });

  test("an engine without a patch has an empty layout", () => {
    const e = new Engine();
    expect(e.probeLayout()).toEqual({ version: 0, length: 0, blocks: [] });
    expect(e.readProbes(new Float32Array(0))).toBe(0);
  });

  test("a short buffer is refused", () => {
    const e = start(allTypes());
    expect(() => e.readProbes(new Float32Array(e.probeLayout().length - 1))).toThrow(RangeError);
  });
});

describe("audio is untouched", () => {
  const PATCHES = readdirSync(resolve(EXAMPLES, "patches"))
    .filter((f) => f.endsWith(".json"))
    .sort();

  test.each(PATCHES)("%s: bit-identical with probes on, off and toggled", (name) => {
    const d = loadPatch(name);
    const off = start(d, false);
    const on = start(d, true);
    const toggled = start(d, false);
    const frame = new Float32Array(on.probeLayout().length);
    const SECONDS = 0.5;
    const quanta = Math.ceil((SECONDS * FS) / QUANTUM);
    const a = { l: new Float64Array(QUANTUM), r: new Float64Array(QUANTUM) };
    const b = { l: new Float64Array(QUANTUM), r: new Float64Array(QUANTUM) };
    const c = { l: new Float64Array(QUANTUM), r: new Float64Array(QUANTUM) };
    for (let q = 0; q < quanta; q++) {
      off.process(QUANTUM, a.l, a.r);
      on.process(QUANTUM, b.l, b.r);
      toggled.process(QUANTUM, c.l, c.r);
      if (q % 12 === 0) on.readProbes(frame);
      if (q % 50 === 0) toggled.setProbing(q % 100 === 0);
      if (q % 7 === 0) toggled.readProbes(frame);
      for (let i = 0; i < QUANTUM; i++) {
        if (a.l[i] !== b.l[i] || a.r[i] !== b.r[i] || a.l[i] !== c.l[i] || a.r[i] !== c.r[i]) {
          throw new Error(`${name}: sample ${q * QUANTUM + i} differs`);
        }
      }
    }
    expect(on.diagnostics()).toEqual(off.diagnostics());
  });
});

describe("values match the real signals", () => {
  test("modulator and control_sum `out` is the last sample of the latest chunk", () => {
    const e = start(allTypes());
    const l = new Float64Array(QUANTUM);
    const r = new Float64Array(QUANTUM);
    for (const n of [QUANTUM, 17, 1, QUANTUM]) {
      e.process(n, l, r);
      const lfo = e.block("lfo")!.outputs[0]![0]!;
      const cs = e.block("cs")!.outputs[0]![0]!;
      expect(values(e, "lfo").out).toBe(lfo[n - 1]);
      expect(values(e, "cs").out).toBe(cs[n - 1]);
    }
  });

  test("levels are peaks of |signal| since the last read, then restart", () => {
    const e = start(allTypes());
    const l = new Float64Array(QUANTUM);
    const r = new Float64Array(QUANTUM);
    e.process(QUANTUM, l, r); // fade-in
    values(e, "out"); // restart the meters
    let peak = { l: 0, r: 0, mix: 0, osc: 0 };
    for (let q = 0; q < 40; q++) {
      e.process(QUANTUM, l, r);
      const mix = e.block("mix")!.outputs[0]!;
      const osc = e.block("osc")!.outputs[0]!;
      for (let i = 0; i < QUANTUM; i++) {
        peak = {
          l: Math.max(peak.l, Math.abs(l[i]!)),
          r: Math.max(peak.r, Math.abs(r[i]!)),
          mix: Math.max(peak.mix, Math.abs(mix[0]![i]!), Math.abs(mix[1]![i]!)),
          osc: Math.max(peak.osc, Math.abs(osc[0]![i]!), Math.abs(osc[1]![i]!)),
        };
      }
    }
    const frame = readFrame(e);
    expect(values(e, "out", frame)).toEqual({ level_l: peak.l, level_r: peak.r });
    expect(values(e, "mix", frame).level).toBe(peak.mix);
    expect(values(e, "osc", frame).level).toBe(peak.osc);
    expect(peak.l).toBeGreaterThan(0.01);
    // Read again with nothing rendered in between: the meters restarted.
    const again = readFrame(e);
    expect(values(e, "out", again)).toEqual({ level_l: 0, level_r: 0 });
    expect(values(e, "osc", again).level).toBe(0);
  });

  test("dynamical amp and tonality are the smoothed values (closed form of the 5 ms smoother)", () => {
    const e = start(single({ system: "lorenz", amp: 0.7, tonality: 0.4 }));
    const l = new Float64Array(QUANTUM);
    const r = new Float64Array(QUANTUM);
    let n = 0;
    for (let q = 0; q < 5; q++) {
      e.process(QUANTUM, l, r);
      n += QUANTUM;
      const v = values(e, "osc");
      // amp starts at 0 and follows a one-pole: a_n = 0.7·(1 − (1 − α)^n).
      expect(v.amp).toBeCloseTo(0.7 * (1 - (1 - ALPHA) ** n), 12);
      // tonality starts at its first value: it stays there exactly.
      expect(v.tonality).toBe(0.4);
      expect(v.param).toBe(new Catalog(catalog).get("lorenz").uDefault);
      expect(v.hz).toBe(noteToHz("A3", 0)); // the default note, pitch lock on
    }
  });

  test("dynamical param follows its cable through the parameter smoother", () => {
    const e = start(allTypes());
    const f = noteToHz("A3", 0); // osc plays the default note
    const tau = Math.max(0.005, 2 / f);
    const alphaU = 1 - Math.exp(-1 / (tau * FS));
    const l = new Float64Array(QUANTUM);
    const r = new Float64Array(QUANTUM);
    let u = Number.NaN;
    const seen: number[] = [];
    for (let q = 0; q < 200; q++) {
      e.process(QUANTUM, l, r);
      const cable = e.block("cs")!.outputs[0]![0]!;
      for (let i = 0; i < QUANTUM; i++) {
        if (Number.isNaN(u)) u = cable[i]!; // the smoother starts at the first value
        u += alphaU * (cable[i]! - u);
      }
      if (q % 25 === 24) {
        const param = values(e, "osc").param!;
        expect(param).toBeCloseTo(u, 12);
        seen.push(param);
      }
    }
    // It moved: the modulator sweeps it (sine, 0.5 s).
    expect(Math.max(...seen) - Math.min(...seen)).toBeGreaterThan(0.1);
  });

  test("hz without pitch lock is f·P(u_default)/P(u); with a pitch cable it follows", () => {
    const entry = new Catalog(catalog).get("lorenz");
    const e = start(single({ system: "lorenz", note: "A4", pitch_lock: false, param: 0.2 }));
    const l = new Float64Array(QUANTUM);
    const r = new Float64Array(QUANTUM);
    e.process(QUANTUM, l, r);
    const expected = (440 * entry.period(entry.uDefault)) / entry.period(0.2);
    expect(values(e, "osc").hz).toBeCloseTo(expected, 9);

    const glide = doc(
      [
        { id: "m", type: "modulator", params: { shape: "ramp_up", period_s: 1, mode: "once" } },
        { id: "osc", type: "dynamical", params: { system: "rossler" } },
        { id: "out", type: "output" },
      ],
      [
        ["m.out", "osc.pitch"],
        ["osc.out", "out.in"],
      ],
    );
    const g = start(glide);
    let last = 0;
    for (let q = 0; q < 200; q++) {
      g.process(QUANTUM, l, r);
      const hz = values(g, "osc").hz!;
      expect(hz).toBeGreaterThanOrEqual(last); // rising with the ramp
      last = hz;
    }
    expect(last).toBeGreaterThan(noteToHz("A1", 0) * 1.2);
  });

  test("values are NaN before the first chunk and after a reset; levels are 0", () => {
    const e = start(allTypes());
    const v = values(e, "osc");
    expect(Number.isNaN(v.param)).toBe(true);
    expect(Number.isNaN(v.hz)).toBe(true);
    expect(v.level).toBe(0);
    expect(Number.isNaN(values(e, "lfo").out)).toBe(true);
    e.process(QUANTUM, new Float64Array(QUANTUM), new Float64Array(QUANTUM));
    expect(Number.isNaN(values(e, "lfo").out)).toBe(false);
    e.reset();
    expect(Number.isNaN(values(e, "lfo").out)).toBe(true);
  });
});

describe("loop_hz (ADR 0041)", () => {
  /** Run `seconds` in quanta and return the last frame's values of `id`. */
  function runFor(e: Engine, id: string, seconds: number): Record<string, number> {
    const l = new Float64Array(QUANTUM);
    const r = new Float64Array(QUANTUM);
    for (let n = 0; n < seconds * FS; n += QUANTUM) e.process(QUANTUM, l, r);
    return values(e, id);
  }

  test("a free voice on its route's cycle plays its note; a pulled pair plays one pitch", () => {
    const free = start(
      doc(
        [
          { id: "v", type: "dynamical", params: { range: "route", param: 0, note: "A3" } },
          { id: "out", type: "output" },
        ],
        [["v.out", "out.in"]],
      ),
    );
    expect(values(free, "v").loop_hz).toBeNaN(); // nothing rendered yet
    const hz = runFor(free, "v", 1).loop_hz!;
    expect(Math.abs(1200 * Math.log2(hz / noteToHz("A3")))).toBeLessThan(2);
    // Two route cycles 20 cents apart, pulling each other at c = 0.3: one common pitch,
    // between the two notes (docs/studies/mutual-coupling.md b).
    const pair = start(
      doc(
        [
          { id: "a", type: "dynamical", params: { range: "route", param: 0, coupling: 0.3 } },
          {
            id: "b",
            type: "dynamical",
            params: { range: "route", param: 0, cents: 20, coupling: 0.3 },
          },
          { id: "out", type: "output" },
        ],
        [
          ["a.sync", "b.drive"],
          ["b.sync", "a.drive"],
          ["a.out", "out.in"],
        ],
      ),
    );
    const a = runFor(pair, "a", 2).loop_hz!;
    const b = values(pair, "b").loop_hz;
    expect(Math.abs(1200 * Math.log2(a / b!))).toBeLessThan(1);
    const cents = 1200 * Math.log2(a / noteToHz("A3"));
    expect(cents).toBeGreaterThan(2);
    expect(cents).toBeLessThan(18);
  });
});

describe("effect boxes", () => {
  /** A voice through Filter → Delay → Reverb, with a modulator on the cutoff and the time. */
  function chain(): PatchDocument {
    return doc(
      [
        { id: "lfo", type: "modulator", params: { shape: "sine", period_s: 0.05 } },
        { id: "osc", type: "dynamical", params: { system: "lorenz" } },
        { id: "flt", type: "filter", params: { resonance: 0.7 } },
        { id: "dly", type: "delay", params: { time: 0.2, mix: 0.4 } },
        { id: "rev", type: "reverb", params: { mix: 0.25 } },
        { id: "out", type: "output" },
      ],
      [
        ["lfo.out", "flt.cutoff"],
        ["lfo.out", "dly.time"],
        ["osc.out", "flt.in"],
        ["flt.out", "dly.in"],
        ["dly.out", "rev.in"],
        ["rev.out", "out.in"],
      ],
    );
  }

  test("values are NaN before the first chunk and after a reset; levels are 0", () => {
    const e = start(chain());
    for (const round of [0, 1]) {
      expect(values(e, "flt")).toEqual({ cutoff: Number.NaN, resonance: Number.NaN, level: 0 });
      expect(values(e, "dly")).toEqual({
        time: Number.NaN,
        seconds: Number.NaN,
        mix: Number.NaN,
        level: 0,
      });
      expect(values(e, "rev")).toEqual({ mix: Number.NaN, level: 0 });
      if (round === 0) {
        e.process(QUANTUM, new Float64Array(QUANTUM), new Float64Array(QUANTUM));
        expect(Number.isNaN(values(e, "flt").cutoff)).toBe(false);
        e.reset();
      }
    }
  });

  test("controls are the smoothed values at the end of the chunk; levels are peaks", () => {
    const e = start(chain());
    const l = new Float64Array(QUANTUM);
    const r = new Float64Array(QUANTUM);
    let cutoff = Number.NaN; // the 5 ms smoother of the cable, started at its first value
    let seconds = Number.NaN; // the tape slew of the delay length, in samples
    const beta = 1 - Math.exp(-1 / (0.1 * FS));
    const peak = { flt: 0, dly: 0, rev: 0 };
    for (const n of [QUANTUM, 17, 1, QUANTUM, QUANTUM]) {
      e.process(n, l, r);
      const lfo = e.block("lfo")!.outputs[0]![0]!;
      for (let i = 0; i < n; i++) {
        const u = lfo[i]!;
        cutoff = Number.isNaN(cutoff) ? u : cutoff + ALPHA * (u - cutoff);
        const target = 0.01 * 300 ** u * FS;
        if (Number.isNaN(seconds)) seconds = target;
        seconds += Math.max(-0.5, Math.min(0.5, beta * (target - seconds)));
      }
      for (const id of ["flt", "dly", "rev"] as const) {
        const [a, b] = e.block(id)!.outputs[0]!;
        for (let i = 0; i < n; i++) {
          peak[id] = Math.max(peak[id], Math.abs(a![i]!), Math.abs(b![i]!));
        }
      }
      const frame = readFrame(e);
      const flt = values(e, "flt", frame);
      expect(flt.cutoff).toBeCloseTo(cutoff, 12);
      expect(flt.resonance).toBe(0.7);
      expect(flt.level).toBe(peak.flt);
      const dly = values(e, "dly", frame);
      expect(dly.time).toBe(lfo[n - 1]);
      expect(dly.seconds).toBeCloseTo(seconds / FS, 12);
      expect(dly.mix).toBe(0.4);
      expect(dly.level).toBe(peak.dly);
      expect(values(e, "rev", frame)).toEqual({ mix: 0.25, level: peak.rev });
      peak.flt = peak.dly = peak.rev = 0; // a read restarts the meters
    }
    expect(values(e, "flt").level).toBe(0); // nothing rendered since the last read
  });
});

describe("trail", () => {
  /**
   * Render `frames` samples in chunks of `chunk`, recording the full trajectory of `id`
   * (state after each sample); returns it with the initial state in front (index s = state
   * at time s/fs).
   */
  function trajectory(e: Engine, id: string, frames: number, chunk: number): number[][] {
    const dim = (e.block(id) as Dynamical).system.variables.length;
    const states: number[][] = [Array.from((e.block(id) as Dynamical).initialState())];
    const l = new Float64Array(QUANTUM);
    const r = new Float64Array(QUANTUM);
    for (let pos = 0; pos < frames; pos += chunk) {
      const n = Math.min(chunk, frames - pos);
      e.process(n, l, r);
      const t = traj(e, id);
      for (let i = 0; i < n; i++) states.push(Array.from(t.subarray(i * dim, (i + 1) * dim)));
    }
    return states;
  }

  test.each([
    ["C2", 128],
    ["A3", 128],
    ["A3", 37],
    ["A5", 128],
    ["C7", 64],
  ])(
    "note %s, chunks of %i: the trail is x(k·stride), oldest first, the last 256",
    (note, chunk) => {
      const e = start(single({ system: "lorenz", note }));
      const frames = 30_000;
      const states = trajectory(e, "osc", frames, chunk);
      const stride = trailStride(FS, noteToHz(note, 0));
      const expected: number[][] = [];
      for (let s = 0; s <= frames; s += stride) expected.push(states[s]!);
      const got = trailOf(e.probeLayout(), readFrame(e), "osc");
      expect(got).toEqual(expected.slice(-TRAIL_CAPACITY));
    },
  );

  test.each(["C1", "A2", "A3", "E4", "A5"])("note %s: about 32 points per oscillation", (note) => {
    const hz = noteToHz(note, 0);
    const pointsPerPeriod = FS / (trailStride(FS, hz) * hz);
    expect(pointsPerPeriod).toBeGreaterThan(24);
    expect(pointsPerPeriod).toBeLessThan(40);
    expect(trailStride(FS, noteToHz("C8", 0))).toBe(1); // at least 1
    expect(trailStride(FS, Number.NaN)).toBe(1);
  });

  test("the first point is the initial state; probing switched on later starts empty", () => {
    const e = start(single({ system: "lorenz" }));
    const x0 = Array.from((e.block("osc") as Dynamical).initialState());
    expect(trailOf(e.probeLayout(), readFrame(e), "osc")).toEqual([x0]);

    const late = start(single({ system: "lorenz" }), false);
    late.process(QUANTUM, new Float64Array(QUANTUM), new Float64Array(QUANTUM));
    expect(trailOf(late.probeLayout(), readFrame(late), "osc")).toEqual([]); // off: nothing kept
    late.setProbing(true);
    expect(trailOf(late.probeLayout(), readFrame(late), "osc")).toEqual([]);
    late.process(QUANTUM, new Float64Array(QUANTUM), new Float64Array(QUANTUM));
    const t = traj(late, "osc");
    const got = trailOf(late.probeLayout(), readFrame(late), "osc");
    expect(got[0]).toEqual(Array.from(t.subarray(0, 3))); // the first sample after switching on
  });

  test("Trail keeps the newest `capacity` points, oldest first", () => {
    const trail = new Trail(2, 4);
    const src = new Float64Array([1, 10, 2, 20, 3, 30, 4, 40, 5, 50, 6, 60]);
    const out = new Float64Array(1 + 8);
    trail.write(out, 0);
    expect(out[0]).toBe(0);
    for (let p = 0; p < 6; p++) trail.push(src, 2 * p);
    trail.write(out, 0);
    expect(Array.from(out)).toEqual([4, 3, 30, 4, 40, 5, 50, 6, 60]);
    trail.clear();
    trail.capture(src, 6, 2); // samples 0, 2, 4
    trail.write(out, 0);
    expect(Array.from(out.subarray(0, 7))).toEqual([3, 1, 10, 3, 30, 5, 50]);
  });
});

describe("load, edit, reset", () => {
  const l = new Float64Array(QUANTUM);
  const r = new Float64Array(QUANTUM);
  const run = (e: Engine, quanta: number) => {
    for (let q = 0; q < quanta; q++) e.process(QUANTUM, l, r);
  };

  test("probing survives a load; the layout version changes only with the layout", () => {
    const e = start(allTypes());
    const v1 = e.probeLayout().version;
    e.load(allTypes(), catalog, FS);
    expect(e.probeLayout().version).toBe(v1); // same layout
    expect(trailOf(e.probeLayout(), readFrame(e), "osc")).toHaveLength(1); // fresh: x0
    e.edit({ op: "removeBlock", id: "ross" });
    const layout = e.probeLayout();
    expect(layout.version).toBe(v1 + 1);
    expect(layout.blocks.map((b) => b.id)).toEqual(["lfo", "cs", "osc", "mix", "out"]);
    expect(layout.length).toBeLessThan(e.probeLayout().length + 1);
    // A cable change keeps the layout.
    e.edit({ op: "disconnect", from: "cs.out", to: "osc.param" });
    expect(e.probeLayout().version).toBe(v1 + 1);
  });

  test("a recreated block starts a fresh trail; untouched blocks keep theirs", () => {
    const e = start(allTypes());
    run(e, 100);
    const before = trailOf(e.probeLayout(), readFrame(e), "ross");
    expect(before).toHaveLength(TRAIL_CAPACITY);
    // `system` is not live: the block is recreated (same dimension, same layout).
    e.setParam("osc", "system", "chua");
    const frame = readFrame(e);
    const osc = trailOf(e.probeLayout(), frame, "osc");
    expect(osc).toEqual([Array.from((e.block("osc") as Dynamical).initialState())]);
    expect(trailOf(e.probeLayout(), frame, "ross")).toEqual(before);
    // A live knob keeps the trail.
    run(e, 10);
    const n = trailOf(e.probeLayout(), readFrame(e), "osc").length;
    e.setParam("osc", "amp", 0.2);
    expect(trailOf(e.probeLayout(), readFrame(e), "osc")).toHaveLength(n);
  });

  test("reset restarts every trail at the initial state and clears the meters", () => {
    const e = start(allTypes());
    run(e, 50);
    e.reset();
    const frame = readFrame(e);
    for (const id of ["osc", "ross"]) {
      const x0 = Array.from((e.block(id) as Dynamical).initialState());
      expect(trailOf(e.probeLayout(), frame, id)).toEqual([x0]);
    }
    expect(values(e, "out", frame)).toEqual({ level_l: 0, level_r: 0 });
  });

  test("probing off: no trail is kept and the levels stay 0", () => {
    const e = start(allTypes(), false);
    run(e, 50);
    const frame = readFrame(e);
    expect(trailOf(e.probeLayout(), frame, "osc")).toEqual([]);
    expect(values(e, "out", frame)).toEqual({ level_l: 0, level_r: 0 });
  });
});

describe("worklet protocol", () => {
  test("decodeProbeFrame round trip (Float32 frame)", () => {
    const e = start(allTypes());
    const l = new Float64Array(QUANTUM);
    const r = new Float64Array(QUANTUM);
    for (let q = 0; q < 30; q++) e.process(QUANTUM, l, r);
    const layout = e.probeLayout();
    const f64 = new Float64Array(layout.length);
    const f32 = new Float32Array(layout.length);
    // Two reads restart the meters in between: read the full-precision frame second time
    // from an identical twin instead.
    const twin = start(allTypes());
    for (let q = 0; q < 30; q++) twin.process(QUANTUM, l, r);
    expect(e.readProbes(f32)).toBe(layout.version);
    twin.readProbes(f64);
    const decoded = decodeProbeFrame(layout, f32);
    expect([...decoded.keys()]).toEqual(layout.blocks.map((b) => b.id));
    for (const s of layout.blocks) {
      const d = decoded.get(s.id)!;
      expect(d.dim).toBe(s.trailDim);
      s.names.forEach((name, k) => {
        const v = f64[s.offset + k]!;
        // float32 rounding; NaN values (sync_error without a drive) are left out
        if (Number.isNaN(v)) expect(d.values[name]).toBeUndefined();
        else expect(d.values[name]).toBe(Math.fround(v));
      });
      if (s.trailDim === 0) {
        expect(d.trail).toBeNull();
      } else {
        const points = trailOf(layout, f64, s.id);
        expect(d.trail).toHaveLength(points.length * s.trailDim);
        expect(Array.from(d.trail!)).toEqual(points.flat().map(Math.fround));
        expect(d.trail!.buffer).not.toBe(f32.buffer); // a copy: the frame can go back
      }
    }
  });

  test("NaN values (not available yet) are left out", () => {
    const e = start(allTypes());
    const layout = e.probeLayout();
    const f = new Float32Array(layout.length);
    e.readProbes(f);
    const decoded = decodeProbeFrame(layout, f);
    expect(decoded.get("osc")!.values).toEqual({ level: 0, drive: 0 });
    expect(decoded.get("lfo")!.values).toEqual({});
  });

  /** A ProbeSender on an engine, collecting what it posts. */
  function sender(d: PatchDocument) {
    const e = new Engine({ maxFrames: QUANTUM });
    e.load(d, catalog, FS);
    const posted: { msg: FromWorklet; transfer: ArrayBuffer[] }[] = [];
    const s = new ProbeSender(
      e,
      (msg, transfer) => posted.push({ msg, transfer: transfer ?? [] }),
      FS,
    );
    const l = new Float32Array(QUANTUM);
    const r = new Float32Array(QUANTUM);
    const play = (quanta: number) => {
      for (let q = 0; q < quanta; q++) {
        e.process(QUANTUM, l, r);
        s.tick(QUANTUM);
      }
    };
    return { e, s, posted, play };
  }

  test("off by default; when on: the layout once, then ~30 frames per second, transferred", () => {
    const { s, posted, play } = sender(allTypes());
    play(375); // 1 s
    expect(posted).toEqual([]);
    s.configure(true);
    play(375);
    const layouts = posted.filter((p) => p.msg.type === "probeLayout");
    const frames = posted.filter((p) => p.msg.type === "probeFrame");
    expect(layouts).toHaveLength(1);
    expect(posted[0]!.msg.type).toBe("probeLayout");
    expect(frames.length).toBeGreaterThanOrEqual(29);
    expect(frames.length).toBeLessThanOrEqual(31);
    for (const f of frames) {
      const m = f.msg as Extract<FromWorklet, { type: "probeFrame" }>;
      expect(f.transfer).toEqual([m.frame.buffer]);
    }
    s.configure(true, 10);
    posted.length = 0;
    play(375);
    expect(posted.filter((p) => p.msg.type === "probeFrame").length).toBeLessThanOrEqual(11);
    s.configure(false);
    posted.length = 0;
    play(375);
    expect(posted).toEqual([]);
  });

  test("returned buffers are reused; a layout change drops buffers of the old size", () => {
    const { e, s, posted, play } = sender(allTypes());
    s.configure(true);
    for (let k = 0; k < 100; k++) {
      play(13);
      // The UI decodes each frame and sends its buffer back.
      for (const p of posted.splice(0)) if (p.msg.type === "probeFrame") s.recycle(p.msg.frame);
    }
    // About 100 frames, but at most two in flight at once (13 quanta can hold two frames).
    expect(s.allocated).toBeLessThanOrEqual(2);
    const before = s.allocated;
    e.edit({ op: "removeBlock", id: "ross" });
    play(13); // one or two frames
    const after = posted.splice(0);
    expect(after.map((p) => p.msg.type).slice(0, 2)).toEqual(["probeLayout", "probeFrame"]);
    expect(after.slice(1).every((p) => p.msg.type === "probeFrame")).toBe(true);
    expect(s.allocated - before).toBe(after.length - 1); // the old-size buffers were dropped
    const m = after[1]!.msg as Extract<FromWorklet, { type: "probeFrame" }>;
    expect(m.frame.length).toBe(e.probeLayout().length);
    expect(m.version).toBe(e.probeLayout().version);
  });
});

describe("playing boxes (ADR 0021)", () => {
  function playing(): PatchDocument {
    return doc(
      [
        { id: "kb", type: "keyboard", params: { glide: 0.2 } },
        { id: "env", type: "envelope" },
        { id: "ch", type: "chaos", params: { period_s: 0.05, threshold: 0.4 } },
        { id: "sh", type: "sample_hold" },
        { id: "q", type: "quantizer" },
        { id: "v", type: "dynamical" },
        { id: "out", type: "output" },
      ],
      [
        ["kb.gate", "env.gate"],
        ["ch.x", "sh.in"],
        ["ch.gate", "sh.gate"],
        ["sh.out", "q.in"],
        ["q.out", "v.pitch"],
        ["env.out", "v.amp"],
        ["v.out", "out.in"],
      ],
    );
  }

  test("names and trails", () => {
    const layout = start(playing()).probeLayout();
    expect(slot(layout, "kb").names).toEqual(["pitch", "gate", "note"]);
    expect(slot(layout, "env").names).toEqual(["out", "gate", "stage"]);
    expect(slot(layout, "ch").names).toEqual(["x", "y", "z", "gate", "param", "threshold"]);
    expect(slot(layout, "sh").names).toEqual(["in", "out", "gate"]);
    expect(slot(layout, "q").names).toEqual(["in", "out", "note"]);
    expect([slot(layout, "ch").trailDim, slot(layout, "ch").trailCapacity]).toEqual([
      3,
      TRAIL_CAPACITY,
    ]);
    expect(slot(layout, "kb").trailDim).toBe(0);
  });

  test("values are the outputs at the end of the latest chunk", () => {
    const e = start(playing());
    const before = values(e, "kb");
    expect(Number.isNaN(before.pitch!)).toBe(true);
    expect(before.note).toBe(57); // the `note` setting (A3) before any key
    e.noteOn("kb", 64);
    const l = new Float64Array(QUANTUM);
    e.process(QUANTUM, l, new Float64Array(QUANTUM));
    const last = (ref: string) => e.outputBuffer(ref)![QUANTUM - 1]!;
    expect(values(e, "kb")).toEqual({ pitch: last("kb.pitch"), gate: 1, note: 64 });
    const env = values(e, "env");
    expect([env.out, env.gate, env.stage]).toEqual([last("env.out"), 1, 1]); // attack
    const ch = values(e, "ch");
    expect([ch.x, ch.y, ch.z, ch.gate, ch.threshold]).toEqual([
      last("ch.x"),
      last("ch.y"),
      last("ch.z"),
      last("ch.gate"),
      0.4,
    ]);
    expect(ch.param).toBeCloseTo(new Catalog(catalog).get("lorenz").uDefault, 15);
    const sh = values(e, "sh");
    expect([sh.in, sh.out, sh.gate]).toEqual([last("ch.x"), last("sh.out"), last("ch.gate")]);
    const q = values(e, "q");
    expect([q.in, q.out]).toEqual([last("sh.out"), last("q.out")]);
    expect(q.note).toBe(Math.round(33 + q.out! * 48));
    e.noteOff("kb", 64);
    e.process(QUANTUM, l, new Float64Array(QUANTUM));
    expect(values(e, "env").stage).toBe(3); // release
    expect(values(e, "kb").note).toBe(64); // the last key played
  });

  test("the chaos trail starts at the initial state, about 32 points per period_s", () => {
    const e = start(playing());
    const layout = e.probeLayout();
    const s = slot(layout, "ch");
    const frame = new Float64Array(layout.length);
    e.readProbes(frame);
    expect(frame[s.trailOffset]).toBe(1);
    const x0 = (e.block("ch") as Chaos).initialState();
    expect(Array.from(frame.subarray(s.trailOffset + 1, s.trailOffset + 4))).toEqual(
      Array.from(x0),
    );
    const stride = trailStride(FS, 1 / 0.05); // 75 samples
    const l = new Float64Array(QUANTUM);
    for (let k = 0; k < 75; k++) e.process(QUANTUM, l, new Float64Array(QUANTUM)); // 9600
    e.readProbes(frame);
    expect(frame[s.trailOffset]).toBe(1 + Math.floor((9600 - stride) / stride) + 1);
  });

  test("probes never change a sample", () => {
    const a = start(playing(), true);
    const b = start(playing(), false);
    for (const e of [a, b]) e.noteOn("kb", 60);
    const la = new Float64Array(4800);
    const lb = new Float64Array(4800);
    a.process(4800, la, new Float64Array(4800));
    b.process(4800, lb, new Float64Array(4800));
    expect(la).toEqual(lb);
  });
});

describe("the bursting neuron's dense trail (ADR 0042)", () => {
  function neuron(): PatchDocument {
    return doc(
      [
        {
          id: "n",
          type: "chaos",
          params: { system: "hindmarshrose", period_s: 0.05, section: "z", threshold: 0.3 },
        },
        { id: "env", type: "envelope", params: { attack: 0, decay: 0.01 } },
        { id: "v", type: "dynamical" },
        { id: "out", type: "output" },
      ],
      [
        ["n.gate", "env.gate"],
        ["env.out", "v.amp"],
        ["n.x", "v.param"],
        ["v.out", "out.in"],
      ],
    );
  }

  test("1024 points, 256 per period_s: about 30 per spike, every spike seen", () => {
    const e = start(neuron());
    const layout = e.probeLayout();
    expect([slot(layout, "n").trailDim, slot(layout, "n").trailCapacity]).toEqual([
      3,
      BURST_TRAIL_CAPACITY,
    ]);
    expect(BURST_TRAIL_CAPACITY).toBe(1024);
    const stride = trailStride(FS, BURST_TRAIL_PER_PERIOD / 32 / 0.05); // 9 samples
    expect(stride).toBe(9);
    const l = new Float64Array(QUANTUM);
    // About 2 periods (4736 samples): the initial state, then one point every stride.
    for (let k = 0; k < 37; k++) e.process(QUANTUM, l, new Float64Array(QUANTUM));
    const frame = readFrame(e);
    expect(frame[slot(layout, "n").trailOffset]).toBe(1 + Math.floor((4736 - stride) / stride) + 1);
    // Later, the trail is full: four periods.
    for (let k = 0; k < 150; k++) e.process(QUANTUM, l, new Float64Array(QUANTUM));
    const trail = trailOf(layout, readFrame(e), "n");
    expect(trail.length).toBe(BURST_TRAIL_CAPACITY);
    // Every spike reaches above x = 1 on the trail (the true peaks are 1.6–1.8), so the
    // face can count them by their rise through x = 0.
    let spikes = 0;
    let peak = -Infinity;
    let low = Infinity;
    for (let i = 1; i < trail.length; i++) {
      const [a, b] = [trail[i - 1]![0]!, trail[i]![0]!];
      if (a < 0 && b >= 0) {
        if (spikes > 0) low = Math.min(low, peak);
        spikes++;
        peak = b;
      }
      if (b > peak) peak = b;
    }
    expect(spikes).toBeGreaterThan(10); // about 5 per burst, 4 bursts
    expect(low).toBeGreaterThan(1);
  });

  test("the other systems keep the sparse trail", () => {
    const d = neuron();
    d.blocks[0]!.params = { system: "lorenz", period_s: 0.05 };
    expect(slot(start(d).probeLayout(), "n").trailCapacity).toBe(TRAIL_CAPACITY);
  });

  test("probes never change a sample", () => {
    const a = start(neuron(), true);
    const b = start(neuron(), false);
    const la = new Float64Array(QUANTUM);
    const lb = new Float64Array(QUANTUM);
    const frame = new Float64Array(a.probeLayout().length);
    for (let k = 0; k < 400; k++) {
      a.process(QUANTUM, la, new Float64Array(QUANTUM));
      b.process(QUANTUM, lb, new Float64Array(QUANTUM));
      if (k % 12 === 0) a.readProbes(frame);
      expect(la).toEqual(lb);
    }
  });
});
