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
  type ParamValue,
  type PatchDocument,
  welchSpectrum,
} from "@chaotic-sound/engine";
import { decodeProbeFrame } from "@chaotic-sound/engine/worklet/protocol";
import { describe, expect, test } from "vitest";
import catalogJson from "../../../catalog/systems.json";
import { findBursts, meanAndCv, onsetIntervals } from "../src/learn/neuron.ts";
import { rhythmOf } from "../src/learn/rhythm.ts";
import { startWatch, tick, type World } from "../src/lessons/conditions.ts";
import { LESSONS } from "../src/lessons/content/index.ts";
import type { Condition } from "../src/lessons/format.ts";
import drummerJson from "../src/presets/patches/neuron_drummer.json";
import { LADDER, levelOf, type Regime, regimeAt, routeMarks } from "../src/route/regime.ts";
import { type LockState, lockStep, UNLOCKED } from "../src/ui/lock.ts";
import { NO_STEP, stepUpdate } from "../src/ui/mutual.ts";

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

  test("together for six seconds, apart by ten", { timeout: 180_000 }, () => {
    // 0.001 of the pitch range (A2–A4, 24 semitones) is 2.4 cents; 0.05 is 1.2 semitones.
    const [close, apart, far] = parting(patch, [0.001, 0.05, 0.3]);
    expect(close).toBeGreaterThan(5);
    expect(apart).toBeGreaterThan(6);
    expect(apart).toBeLessThan(11);
    expect(far).toBeLessThan(12);
  });

  test("another seed for twin B (the step's button) parts them at another moment", {
    timeout: 180_000,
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

describe("the teachers' plan of lesson 1 (teach/content/whatIsChaos.ts)", () => {
  const patch = LESSONS["what-is-chaos"]!.patch;

  test("with B's new start the twins part later, not only at another moment", {
    timeout: 180_000,
  }, () => {
    const [before] = parting(patch, [0.05], 8000);
    const [after] = parting(withParams(patch, "twin_b", { seed: 17 }), [0.05], 8000);
    expect(after!).toBeGreaterThan(before! + 2);
  });

  test("the extension: at half the Period the twins part in about half the time", {
    timeout: 180_000,
  }, () => {
    const fast = withParams(withParams(patch, "twin_a", { period_s: 0.25 }), "twin_b", {
      period_s: 0.25,
    });
    const [slow] = parting(patch, [0.05], 8000);
    const [quick] = parting(fast, [0.05], 8000);
    expect(quick! / slow!).toBeGreaterThan(0.4);
    expect(quick! / slow!).toBeLessThan(0.6);
  });
});

describe("lesson 2: pitch is speed, and pitch lock holds the note", () => {
  const patch = LESSONS["in-tune"]!.patch;
  const fs = 48_000;

  /** The voice's output for `seconds` after a settling half second. */
  function voice(doc: PatchDocument, seconds = 1): Float64Array {
    const out = new Float64Array(seconds * fs);
    let k = 0;
    render(doc, seconds + 0.5, fs, ["voice.out"], (t, [v]) => {
      if (t >= 0.5 && k < out.length) out[k++] = v!;
    });
    return out;
  }

  /** The repetition period (s): the lag of the highest autocorrelation in 1.5–8 ms. */
  function period(x: Float64Array): number {
    let best = 0;
    let bestLag = 0;
    for (let lag = Math.round(0.0015 * fs); lag <= Math.round(0.008 * fs); lag++) {
      let c = 0;
      for (let i = 0; i + lag < x.length; i++) c += x[i]! * x[i + lag]!;
      if (c > best) {
        best = c;
        bestLag = lag;
      }
    }
    return bestLag / fs;
  }

  /** Share of the power within 3 % of the note's partials (220 Hz × 1 … 20). */
  function onPartials(x: Float64Array, f0: number): number {
    const seg = 8192;
    const p = welchSpectrum(x, seg);
    let near = 0;
    let all = 0;
    for (let k = 1; k < p.length; k++) {
      const f = (k * fs) / seg;
      if (f > 20 * f0 * 1.03) break;
      all += p[k]!;
      const h = Math.round(f / f0);
      if (h >= 1 && Math.abs(f - h * f0) <= 0.03 * h * f0) near += p[k]!;
    }
    return near / all;
  }

  test("A3 repeats every 1/220 s and A4 twice as often (the loop clock's 4.55 ms)", {
    timeout: 180_000,
  }, () => {
    const a3 = period(voice(patch));
    const a4 = period(voice(withParams(patch, "voice", { note: "A4" })));
    expect(Math.abs(a3 * 220 - 1)).toBeLessThan(0.03);
    // At A4 the strongest repetition within 8 ms may be two periods: compare its multiple.
    const ratio = a3 / a4;
    expect(Math.min(Math.abs(ratio - 2), Math.abs(ratio - 1))).toBeLessThan(0.06);
    expect(Math.abs((a4 * 440) / Math.round(a4 * 440) - 1)).toBeLessThan(0.03);
  });

  test("turning Param far does not move the note (pitch lock)", { timeout: 180_000 }, () => {
    for (const u of [0.3, 0.75]) {
      const p = period(voice(withParams(patch, "voice", { param: u })));
      expect(Math.abs((p * 220) / Math.round(p * 220) - 1), `param ${u}`).toBeLessThan(0.03);
    }
  });

  test("Tonality up puts more of the sound on the note's partials than Tonality down", {
    timeout: 180_000,
  }, () => {
    const raw = onPartials(voice(withParams(patch, "voice", { tonality: 0 }), 2), 220);
    const tone = onPartials(voice(withParams(patch, "voice", { tonality: 1 }), 2), 220);
    expect(tone).toBeGreaterThan(raw + 0.1);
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

  test("at 50% the gate is a clock; at 70% it stumbles", { timeout: 180_000 }, () => {
    const clock = gates(start, 120);
    expect(clock.times.length).toBeGreaterThan(115);
    expect(cv(clock.times)).toBeLessThan(0.15);
    const stumbling = gates(withParams(start, "composer", { threshold: 0.7 }), 120);
    expect(cv(stumbling.times)).toBeGreaterThan(0.3);
  });

  test("x sampled at its own section is always the threshold", { timeout: 180_000 }, () => {
    const { held } = gates(wired({ threshold: 0.7 }), 60);
    expect(Math.max(...held) - Math.min(...held)).toBeLessThan(0.01);
  });

  test("x sampled at the y section varies, and each value decides the next", {
    timeout: 180_000,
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

// ---------------------------------------------------------------------------------------
// Lessons 5 and 6 (ADR 0031): the lesson's own conditions, checked against the engine's
// live probes as the app reads them (30 frames a second).

/**
 * A patch running in the engine, read like the app reads it: probe frames about 30 times
 * a second, decoded with the worklet protocol's own decoder, fed to the lesson conditions.
 */
class ProbeSession {
  private readonly engine = new Engine({ maxFrames: 128 });
  private buf: Float64Array;
  private readonly fs: number;
  private readonly left = new Float64Array(128);
  private readonly right = new Float64Array(128);
  private latest = new Map<string, { values: Record<string, number> }>();
  /** Seconds of sound so far. */
  t = 0;
  doc: PatchDocument;

  constructor(patch: PatchDocument, fs = 48_000) {
    this.fs = fs;
    this.doc = structuredClone(patch);
    this.engine.load(this.doc, catalog, fs);
    this.engine.setProbing(true);
    this.buf = new Float64Array(this.engine.probeLayout().length);
  }

  set(box: string, name: string, value: ParamValue): void {
    this.doc = withParams(this.doc, box, { [name]: value });
    this.engine.setParam(box, name, value);
  }

  connect(from: string, to: string): void {
    this.doc = { ...this.doc, cables: [...this.doc.cables, { from, to }] };
    this.engine.edit({ op: "connect", from, to });
    this.buf = new Float64Array(this.engine.probeLayout().length);
  }

  private world(): World {
    return {
      doc: this.doc,
      playing: true,
      probe: (box, name) => this.latest.get(box)?.values[name],
      keys: 0,
      starts: 1,
      now: this.t * 1000,
    };
  }

  /**
   * Play for up to `seconds`, ticking the condition at every probe frame; returns the
   * seconds after which it was met, or null. `each` sees every frame's values.
   */
  until(
    cond: Condition,
    seconds: number,
    each?: (probe: (b: string, n: string) => number | undefined) => void,
  ): number | null {
    const perFrame = Math.round(this.fs / 30 / 128);
    let watch = startWatch(cond, this.world());
    const start = this.t;
    let k = 0;
    while (this.t - start < seconds) {
      this.engine.process(128, this.left, this.right);
      this.t += 128 / this.fs;
      if (++k % perFrame !== 0) continue;
      this.engine.readProbes(this.buf);
      this.latest = decodeProbeFrame(this.engine.probeLayout(), this.buf);
      const w = this.world();
      each?.(w.probe);
      const r = tick(cond, watch, w);
      watch = r.watch;
      if (r.met) return this.t - start;
    }
    return null;
  }
}

/** The condition of a lesson step, by id. */
function stepCondition(lessonId: string, stepId: string): Condition {
  return LESSONS[lessonId]!.steps.find((s) => s.id === stepId)!.until!;
}

/** Was the lock lamp ever lit while the session ran for `seconds`? */
function lampLit(s: ProbeSession, seconds: number): boolean {
  let lamp: LockState = UNLOCKED;
  let lit = false;
  s.until({ when: "played", seconds: 1e9 }, seconds, (probe) => {
    lamp = lockStep(lamp, probe("follower", "sync_error"), 1000 / 30);
    lit ||= lamp.locked;
  });
  return lit;
}

describe("lesson 5: two become one", () => {
  const lesson = LESSONS["two-become-one"]!;
  const lock = stepCondition("two-become-one", "lock");
  const part = stepCondition("two-become-one", "part");
  const weak = stepCondition("two-become-one", "weak") as { above: number; below: number };

  const plugged = (): ProbeSession => {
    const s = new ProbeSession(lesson.patch);
    s.until({ when: "played", seconds: 1e9 }, 1); // a second of free running first
    s.connect("leader.sync", "follower.drive");
    return s;
  };

  test("plugged in at Coupling 0 or in the weak range, the pair never locks", {
    timeout: 180_000,
  }, () => {
    for (const c of [0, weak.above, (weak.above + weak.below) / 2, weak.below]) {
      const s = plugged();
      s.set("follower", "coupling", c);
      expect(s.until(lock, 12), `coupling ${c}`).toBeNull();
      expect(lampLit(s, 4), `lamp at coupling ${c}`).toBe(false);
    }
  });

  test("past a third of the way the pair locks within seconds, and parts when turned down", {
    timeout: 180_000,
  }, () => {
    for (const c of [0.35, 0.4, 0.5, 0.7]) {
      const s = plugged();
      s.set("follower", "coupling", c);
      const t = s.until(lock, 6);
      expect(t, `lock at coupling ${c}`).not.toBeNull();
      // Measured: locked after 0.04–0.07 s, so the one second of lock is met by 1.1 s.
      expect(t!).toBeLessThan(1.5);
      expect(lampLit(s, 1), `lamp at ${c}`).toBe(true);
      s.set("follower", "coupling", 0.15);
      // Measured: apart (above 10 % for a second) after 1.07–1.4 s.
      const tp = s.until(part, 8);
      expect(tp, `parting from ${c}`).not.toBeNull();
      expect(tp!).toBeLessThan(2.5);
    }
  });

  test("through z at the lesson's 80 % the pair does not lock", { timeout: 180_000 }, () => {
    const z = lesson.steps.find((st) => st.id === "z")!;
    const set = z.enter!.find((a) => a.do === "set") as { value: number };
    expect(set.value).toBe(0.8);
    for (const c of [0.6, set.value, 1]) {
      const s = plugged();
      s.set("follower", "coupling", c);
      s.set("follower", "couple", "z");
      expect(s.until(lock, 12), `z at ${c}`).toBeNull();
      expect(lampLit(s, 4)).toBe(false);
    }
  });
});

describe("lesson 6: chaos or noise", () => {
  const patch = LESSONS["chaos-or-noise"]!.patch;

  /** The values both Sample & holds take, and the notes both quantizers play. */
  function melodies(seconds: number) {
    const a: number[] = [];
    const b: number[] = [];
    const notesA = new Set<number>();
    const notesB = new Set<number>();
    let prev = 0;
    let wait = -1;
    render(
      patch,
      seconds,
      8000,
      ["clock.gate", "hold_a.out", "hold_b.out", "notes_a.out", "notes_b.out"],
      (_t, [g, ha, hb, na, nb]) => {
        if (g! > 0.5 && prev <= 0.5) wait = 4; // read a few samples after the rise
        if (wait-- === 0) {
          a.push(ha!);
          b.push(hb!);
          notesA.add(Math.round(na! * 48));
          notesB.add(Math.round(nb! * 48));
        }
        prev = g!;
      },
    );
    return { a, b, notesA, notesB };
  }

  /** How far neighbours in x_n land apart in x_{n+1}, against the spread of the values. */
  function jumpRatio(held: number[]): number {
    const pairs = held.slice(0, -1).map((x, i) => [x, held[i + 1]!] as const);
    pairs.sort((p, q) => p[0] - q[0]);
    let jump = 0;
    for (let i = 1; i < pairs.length; i++) jump += Math.abs(pairs[i]![1] - pairs[i - 1]![1]);
    jump /= pairs.length - 1;
    const mean = held.reduce((x, y) => x + y, 0) / held.length;
    return jump / (held.reduce((x, y) => x + Math.abs(y - mean), 0) / held.length);
  }

  test("both melodies play the same notes at the same pace", { timeout: 180_000 }, () => {
    const m = melodies(60);
    expect(m.a.length).toBeGreaterThan(150); // about 3.4 notes a second
    expect([...m.notesA].sort()).toEqual([...m.notesB].sort());
    expect(m.notesA.size).toBeGreaterThanOrEqual(5);
  });

  test("the dice leave a cloud, the orbit a curve", { timeout: 180_000 }, () => {
    const m = melodies(60);
    expect(jumpRatio(m.a)).toBeGreaterThan(0.9);
    expect(jumpRatio(m.b)).toBeLessThan(0.35);
  });
});

// ---------------------------------------------------------------------------------------
// Lesson 7 (ADR 0040): the road to chaos. The tones under the note, measured on the lesson's
// own patch (and, for the ladder of every route face, on all three routes).

/** Spectrum of a route voice at knob `u`: levels of its lines under the note, in dB. */
function routeLines(
  patch: PatchDocument,
  u: number,
  f0: number,
  overrides: Record<string, unknown> = {},
  loops = 16,
): { half: number; third: number; quarter: number; cents: number; lines: number } {
  const fs = 48_000;
  const doc = withParams(patch, "voice", { param: u, ...overrides });
  const x = new Float64Array(2 * fs);
  let k = 0;
  render(doc, 2.5, fs, ["voice.out"], (t, [v]) => {
    if (t >= 0.5 && k < x.length) x[k++] = v!;
  });
  const seg = 16_384;
  const p = welchSpectrum(x, seg);
  const band = (f: number): number => {
    let s = 0;
    for (let i = 1; i < p.length; i++) if (Math.abs((i * fs) / seg - f) <= 0.03 * f) s += p[i]!;
    return s;
  };
  const top = band(f0);
  const db = (f: number): number => 10 * Math.log10(band(f) / top);
  // The note's line: its power-weighted centre within ±3 %, in cents from f0.
  let w = 0;
  let wf = 0;
  for (let i = 1; i < p.length; i++) {
    const f = (i * fs) / seg;
    if (Math.abs(f - f0) <= 0.03 * f0) {
      w += p[i]!;
      wf += p[i]! * f;
    }
  }
  // Share of the power on spectral lines (within 0.25 % or 1.5 bins of a multiple of
  // f0/loops, below 8 f0): about 1 for an orbit that repeats within `loops` turns (or a
  // divisor of it), less when noise creeps in.
  let line = 0;
  let all = 0;
  const g = f0 / loops;
  for (let i = 1; i < p.length; i++) {
    const f = (i * fs) / seg;
    if (f > 8 * f0) break;
    all += p[i]!;
    const h = Math.round(f / g);
    if (h >= 1 && Math.abs(f - h * g) <= Math.max(0.0025 * f, (1.5 * fs) / seg)) line += p[i]!;
  }
  return {
    half: db(f0 / 2),
    third: db(f0 / 3),
    quarter: db(f0 / 4),
    cents: 1200 * Math.log2(wf / w / f0),
    lines: line / all,
  };
}

describe("lesson 7: the road to chaos", () => {
  const lesson = LESSONS["road-to-chaos"]!;
  const patch = lesson.patch;
  const level = (id: string): { above?: number; below?: number } =>
    lesson.steps.find((s) => s.id === id)!.until as { above?: number; below?: number };
  const marks = routeMarks(catalog.get("rossler").routeJson!);

  test("each step waits in the stretch its text describes", () => {
    const u0 = patch.blocks.find((b) => b.id === "voice")!.params!.param as number;
    expect(regimeAt(marks, u0)).toBe("one");
    expect(regimeAt(marks, level("turn").above!)).toBe("two");
    expect(regimeAt(marks, level("again").above!)).toBe("four");
    expect(regimeAt(marks, level("chaos").above!)).toBe("chaos");
    const w = level("window");
    expect(w.above).toBeCloseTo(marks.window![0], 3);
    expect(w.below).toBeCloseTo(marks.window![1], 3);
    // Wide enough for the arrow keys (1 % a press) from where the chaos step leaves the knob.
    expect(w.below! - w.above!).toBeGreaterThan(0.04);
  });

  test("one loop: no tone under the note; past a third an octave below joins, the note held", {
    timeout: 180_000,
  }, () => {
    const start = routeLines(patch, 0.05, 440);
    expect(start.half).toBeLessThan(-60);
    expect(Math.abs(start.cents)).toBeLessThan(2);
    for (const u of [0.3, 0.4]) {
      const two = routeLines(patch, u, 440);
      expect(two.half, `u ${u}`).toBeGreaterThan(-22);
      expect(two.quarter, `u ${u}`).toBeLessThan(-60);
      expect(Math.abs(two.cents), `u ${u}`).toBeLessThan(2);
    }
  });

  test("four loops: two octaves below is about 40 dB under the note (seen, hardly heard)", {
    timeout: 180_000,
  }, () => {
    for (const u of [0.56, 0.69]) {
      const four = routeLines(patch, u, 440);
      expect(four.quarter, `u ${u}`).toBeGreaterThan(-46);
      expect(four.quarter, `u ${u}`).toBeLessThan(-34);
      expect(four.half, `u ${u}`).toBeGreaterThan(-20);
      expect(Math.abs(four.cents), `u ${u}`).toBeLessThan(2);
    }
  });

  test("chaos: a breath of noise around the tone, which stays on its note", {
    timeout: 180_000,
  }, () => {
    const cascade = routeLines(patch, 0.69, 440);
    const chaos = routeLines(patch, 0.8, 440);
    expect(cascade.lines).toBeGreaterThan(0.98); // eight loops: every bit on a line
    expect(chaos.lines).toBeLessThan(0.93); // more than 7 % of the sound off the lines
    expect(Math.abs(chaos.cents)).toBeLessThan(5);
  });

  test("in the window the octaves vanish and a tone an octave and a fifth below comes in", {
    timeout: 180_000,
  }, () => {
    for (const u of [0.86, 0.875, 0.89]) {
      const w = routeLines(patch, u, 440, {}, 12); // three loops, then six, then twelve
      expect(w.third, `u ${u}`).toBeGreaterThan(-25);
      expect(w.half, `u ${u}`).toBeLessThan(-50);
      expect(w.quarter, `u ${u}`).toBeLessThan(-50);
      expect(w.lines, `u ${u}`).toBeGreaterThan(0.98); // the breath of noise is gone
    }
  });

  // The ladder on every route face (route/regime.ts `LADDER`) claims these classes.
  test.each(["rossler", "chua", "sprottjerk"])(
    "%s: the ladder's lit tones are measured",
    {
      timeout: 180_000,
    },
    (system) => {
      const m = routeMarks(catalog.get(system).routeJson!);
      const at: [number, Regime][] = [
        [0.12, "one"],
        [0.37, "two"],
        [0.56, "four"],
        [0.69, "cascade"],
        [(m.window![0] + m.window![1]) / 2, "window"],
      ];
      for (const [u, regime] of at) {
        expect(regimeAt(m, u)).toBe(regime);
        const lines = routeLines(patch, u, 220, { system, note: "A3" });
        const want = LADDER[regime];
        expect(levelOf(lines.half), `${system} ${regime} f0/2`).toBe(want.half);
        expect(levelOf(lines.third), `${system} ${regime} f0/3`).toBe(want.third);
        expect(levelOf(lines.quarter), `${system} ${regime} f0/4`).toBe(want.quarter);
      }
    },
  );
});

describe("Huygens' clocks: beating stops when the clocks pull each other (ADR 0041)", () => {
  const lesson = LESSONS["huygens-clocks"]!;
  const pull = stepCondition("huygens-clocks", "pull");
  const tug = stepCondition("huygens-clocks", "tug");
  const both = stepCondition("huygens-clocks", "both") as { above: number };
  /** Cents above A3 (220 Hz). */
  const cents = (hz: number | undefined): number => 1200 * Math.log2((hz ?? Number.NaN) / 220);

  /** The mix's loudness (RMS per 10 ms) over the last 3 s of 6: how far it swings, ±. */
  function beating(params: Record<string, Record<string, number>>): number {
    let doc = lesson.patch;
    for (const [box, p] of Object.entries(params)) doc = withParams(doc, box, p);
    const env: number[] = [];
    let acc = 0;
    let n = 0;
    render(doc, 6, 48_000, ["mix.out"], (t, [v]) => {
      if (t < 3) return;
      acc += v! * v!;
      if (++n === 480) {
        env.push(Math.sqrt(acc / n));
        acc = 0;
        n = 0;
      }
    });
    const hi = Math.max(...env);
    const lo = Math.min(...env);
    return (hi - lo) / (hi + lo);
  }

  /** A session after `seconds` with the knobs set from the start. */
  function settled(left: number, right: number, seconds = 3): ProbeSession {
    const s = new ProbeSession(lesson.patch);
    s.set("left", "coupling", left);
    s.set("right", "coupling", right);
    s.until({ when: "played", seconds: 1e9 }, seconds);
    return s;
  }

  test("free, the mix swells and fades about twice a second; in step it is steady", {
    timeout: 180_000,
  }, () => {
    // Measured: ±82 % free; ±4 % in step (left alone at 15 %, or both at 15 %).
    expect(beating({})).toBeGreaterThan(0.6);
    expect(beating({ left: { coupling: 0.15 } })).toBeLessThan(0.1);
    expect(beating({ left: { coupling: 0.15 }, right: { coupling: 0.15 } })).toBeLessThan(0.1);
    // "About twice a second": 15 cents at 220 Hz beat at 1.9 Hz.
    expect(220 * (2 ** (15 / 1200) - 1)).toBeCloseTo(1.9, 1);
  });

  test("left alone pulled keeps step from about 11 %, at right's pitch", {
    timeout: 180_000,
  }, () => {
    for (const c of [0.03, 0.06, 0.09]) {
      const s = settled(c, 0, 1);
      expect(s.until(pull, 8), `left at ${c}`).toBeNull();
    }
    for (const c of [0.12, 0.15, 0.2, 0.3]) {
      const s = settled(c, 0, 0);
      const t = s.until(pull, 5);
      expect(t, `left at ${c}`).not.toBeNull();
      s.until({ when: "played", seconds: 1e9 }, 1);
      let l: Record<string, number> = {};
      let r: Record<string, number> = {};
      s.until({ when: "played", seconds: 1e9 }, 0.1, (probe) => {
        l = { hz: probe("left", "loop_hz")! };
        r = { hz: probe("right", "loop_hz")! };
      });
      // The choice's reply: left moved all 15 cents; right kept its own.
      expect(Math.abs(cents(l.hz) - 15), `left's pitch at ${c}`).toBeLessThan(1);
      expect(Math.abs(cents(r.hz) - 15), `right's pitch at ${c}`).toBeLessThan(1);
    }
  });

  test("both pulling, they meet between their notes", { timeout: 180_000 }, () => {
    for (const [l, r] of [
      [0.12, both.above],
      [0.15, 0.15],
      [0.2, 0.15],
      [0.15, 0.2],
    ] as const) {
      const s = settled(l, r);
      expect(s.until(pull, 3), `${l}/${r} in step`).not.toBeNull();
      let a = 0;
      let b = 0;
      s.until({ when: "played", seconds: 1e9 }, 0.1, (probe) => {
        a = cents(probe("left", "loop_hz"));
        b = cents(probe("right", "loop_hz"));
      });
      expect(Math.abs(a - b)).toBeLessThan(0.5);
      // Measured: 7.0 cents at 15/15.
      expect(a, `${l}/${r}`).toBeGreaterThan(2);
      expect(a, `${l}/${r}`).toBeLessThan(13);
    }
  });

  test("the clock pulled less keeps its pitch: left below 3 %, right gives way", {
    timeout: 180_000,
  }, () => {
    for (const r of [both.above, 0.15, 0.2]) {
      const s = settled(0.15, r, 1);
      s.set("left", "coupling", 0.02);
      expect(s.until(tug, 3), `right at ${r}`).not.toBeNull();
      expect(s.until(pull, 3), `still in step, right at ${r}`).not.toBeNull();
      let a = 0;
      let b = 0;
      s.until({ when: "played", seconds: 1e9 }, 0.1, (probe) => {
        a = cents(probe("left", "loop_hz"));
        b = cents(probe("right", "loop_hz"));
      });
      expect(Math.abs(a), `left's pitch, right at ${r}`).toBeLessThan(1);
      expect(Math.abs(b), `right's pitch, right at ${r}`).toBeLessThan(1);
    }
  });

  test("the faces' states on the lesson's pair: free, then in step; never silent", {
    timeout: 180_000,
  }, () => {
    const states = (l: number, r: number): Set<string> => {
      const s = new ProbeSession(lesson.patch);
      s.set("left", "coupling", l);
      s.set("right", "coupling", r);
      let m = NO_STEP;
      const seen = new Set<string>();
      s.until({ when: "played", seconds: 1e9 }, 4, (probe) => {
        const v = ["ratio", "coherence", "sync_error", "loop_hz"].map((n) => probe("left", n));
        m = stepUpdate(
          m,
          {
            ratio: v[0] ?? NaN,
            coherence: v[1] ?? NaN,
            syncError: v[2] ?? NaN,
            loopHz: v[3] ?? NaN,
          },
          1000 / 30,
        );
        if (s.t > 1) seen.add(m.state);
        expect(probe("left", "level")!).toBeGreaterThan(0.2);
      });
      return seen;
    };
    expect([...states(0, 0)]).toEqual(["free"]);
    expect([...states(0.15, 0)]).toEqual(["inStep"]);
    expect([...states(0.15, 0.15)]).toEqual(["inStep"]);
    expect([...states(0.02, 0.15)]).toEqual(["inStep"]);
  });
});

// ---------------------------------------------------------------------------------------
// Lesson 9, "A neuron that keeps time" (ADR 0042).

describe("lesson 9: a neuron that keeps time", () => {
  const lesson = LESSONS.neuron!;
  const patch = lesson.patch;
  const FS = 16_000;
  const SKIP = 5; // seconds of transient before counting
  const hr = catalog.get("hindmarshrose");

  /** The neuron's bursts (on its x, mapped back to the model's units) and its gate's rises. */
  function neuronRun(params: Record<string, unknown>, seconds = 120) {
    const doc = withParams(patch, "neuron", params);
    const u = (params.param as number | undefined) ?? hr.uDefault;
    const mean = hr.mean("x", u);
    const peak = hr.peak("x", u);
    const n = Math.round((seconds - SKIP) * FS);
    const x = new Float64Array(n);
    const rises: number[] = [];
    const kick: number[] = [];
    let last = 0;
    render(doc, seconds, FS, ["neuron.x", "neuron.gate", "kick.out"], (t, [o, g, k]) => {
      if (t < SKIP) return;
      const i = Math.round((t - SKIP) * FS);
      if (i >= n) return;
      x[i] = mean + peak * (2 * o! - 1); // exact below the clip at 1, which only tops cut
      if (g! >= 0.5 && last < 0.5) rises.push(i);
      last = g!;
      kick.push(k!);
    });
    const b = findBursts(x, n);
    const beats = meanAndCv(onsetIntervals(rises).map((v) => v / FS));
    return { b, rises, beats, kick };
  }

  test("on z, at 50 % some bursts give two hits; at 30 % each gives one", {
    timeout: 180_000,
  }, () => {
    const half = neuronRun({ threshold: 0.5 });
    const perBurst = half.rises.length / half.b.onsets.length;
    expect(perBurst).toBeGreaterThan(1.08);
    expect(perBurst).toBeLessThan(1.25);
    const low = neuronRun({ threshold: 0.3 });
    const once = low.rises.length / low.b.onsets.length;
    expect(once).toBeGreaterThan(0.95);
    expect(once).toBeLessThan(1.02);
  });

  test("across the knob, at 30 %: about one hit per burst, the pace holds, the spread stays", {
    timeout: 120_000,
  }, () => {
    for (const u of [0, 0.25, 0.5, 0.75, 1]) {
      const r = neuronRun({ threshold: 0.3, param: u }, 90);
      // At most one hit per burst, and few bursts missed (0.93–1.00: a short burst may
      // stop before z reaches the line). The lesson claims "one per burst" only at the default.
      const once = r.rises.length / r.b.onsets.length;
      expect(once, `u ${u}`).toBeGreaterThan(0.92);
      expect(once, `u ${u}`).toBeLessThan(1.02);
      expect(Math.abs(r.beats.mean / 0.6 - 1), `u ${u}: pace`).toBeLessThan(0.08);
      expect(r.beats.cv, `u ${u}: spread`).toBeGreaterThan(0.2);
      expect(r.beats.cv, `u ${u}: spread`).toBeLessThan(0.4);
      // The length of a burst hardly moves: 4.5 to 5.0 spikes on average (16 kHz, 85 s).
      const c = r.b.counts;
      const spb = c.reduce((a, v) => a + v, 0) / c.length;
      expect(spb, `u ${u}: spikes per burst`).toBeGreaterThan(4.3);
      expect(spb, `u ${u}: spikes per burst`).toBeLessThan(5.3);
    }
  });

  test("on x at 70 %: one hit per spike, from 3 to 11 in a burst, each a separate hit", {
    timeout: 180_000,
  }, () => {
    const r = neuronRun({ section: "x", threshold: 0.7 });
    expect(r.rises.length / r.b.spikes.length).toBeGreaterThan(0.99);
    expect(r.rises.length / r.b.spikes.length).toBeLessThan(1.01);
    expect(Math.min(...r.b.counts)).toBe(3);
    expect(Math.max(...r.b.counts)).toBe(11);
    // A roll, not a hum: between two hits the drum's envelope falls below half its peak.
    let separate = 0;
    for (let k = 1; k < r.rises.length; k++) {
      let low = Infinity;
      for (let i = r.rises[k - 1]!; i < r.rises[k]!; i++) low = Math.min(low, r.kick[i]!);
      if (low < 0.5) separate++;
    }
    expect(separate / (r.rises.length - 1)).toBeGreaterThan(0.95);
  });

  test("the picture's numbers: about one period between bursts, spread by a quarter", () => {
    const r = rhythmOf(catalog, "hindmarshrose", hr.uDefault);
    expect(r.intervals.length).toBeGreaterThan(120);
    expect(Math.abs(r.mean - 1)).toBeLessThan(0.08);
    expect(r.cv).toBeGreaterThan(0.2);
    expect(r.cv).toBeLessThan(0.35);
  });

  test("the last step turns the lesson's patch into the preset Neuron Drummer", () => {
    const step = lesson.steps.find((s) => s.id === "drummer")!;
    const doc = structuredClone(patch);
    for (const a of step.enter!) {
      if (a.do === "set") {
        const b = doc.blocks.find((x) => x.id === a.box)!;
        b.params = { ...b.params, [a.name]: a.value as never };
      }
      if (a.do === "mute") {
        const b = doc.blocks.find((x) => x.id === a.box)!;
        b.ui = { ...(b.ui as Record<string, unknown> | undefined), muted: a.muted };
      }
    }
    const drummer = drummerJson as unknown as PatchDocument;
    const strip = (d: PatchDocument) => ({
      blocks: d.blocks.map((b) => ({ id: b.id, type: b.type, params: b.params ?? {} })),
      cables: d.cables,
      muted: d.blocks.filter((b) => (b.ui as { muted?: boolean } | undefined)?.muted),
    });
    const sort = (d: ReturnType<typeof strip>) => ({
      blocks: [...d.blocks].sort((a, b) => a.id.localeCompare(b.id)),
      cables: [...d.cables].sort((a, b) => `${a.from}${a.to}`.localeCompare(`${b.from}${b.to}`)),
      muted: d.muted,
    });
    expect(sort(strip(doc))).toEqual(sort(strip(drummer)));
  });
});
