/**
 * The key picture of each lesson, for the teachers' sheets (ADR 0035): computed in the page
 * from the engine's pure core, on the lesson's own patch, and drawn as an SVG, black on
 * white, so it prints well whatever the theme.
 *
 * Deterministic: no clock, no randomness that is not seeded, so the same picture comes out
 * every time (test/teach.test.ts checks it). Two parts:
 * - `computeFigure(lesson)`: the numbers (async: the heavier ones yield to the page between
 *   chunks of work, so it stays responsive);
 * - `figureSvg(figure, words, blank)`: the drawing, with the words of the reader's language;
 *   `blank` draws the axes only, for the student's worksheet.
 *
 * Where the numbers come from:
 * - lesson 1: the two Chaos boxes of the lesson's patch run in the engine (8 kHz: the times
 *   at which they part are the same as at 48 kHz, to the millisecond);
 * - lesson 2: one Lorenz loop (compute.ts `loopWave`), drawn at A3 and at A4;
 * - lessons 3 and 6: the Rössler section map (compute.ts `sectionSamples`), as the lesson's
 *   return-map widget computes it; lesson 6's dice are a seeded uniform generator;
 * - lesson 4: Rössler's orbit diagram over the lesson's stretch of the knob;
 * - lesson 5: the lesson's patch in the engine at 48 kHz, read through the live probes as
 *   the app reads them: the cable plugged in, Coupling 0, then 50 % at 2 s, then 15 % at 5 s;
 * - lesson 7: the bifurcation diagram of the voice's route (the engine's `bifurcationDiagram`,
 *   the same computation as the lesson's widget), with the route's landmarks;
 * - lesson 9: the neuron of the lesson's patch in the engine at 8 kHz with its section on z
 *   at 30 % (the lesson's step "threshold"): its x and z outputs over 4 periods, and a mark
 *   at each rise of its gate.
 */

import {
  bifurcationDiagram,
  Engine,
  Mulberry32,
  orbitDiagramColumn,
  type PatchDocument,
} from "@chaotic-sound/engine";
import { decodeProbeFrame } from "@chaotic-sound/engine/worklet/protocol";
import { paramValue } from "../lessons/conditions.ts";
import { EN_LESSONS } from "../lessons/content/index.ts";
import { loopWave, sectionSamples, WAVE_SPP } from "../lessons/widgets/compute.ts";
import { catalog, loadSystems, systemsOf } from "../store/catalog.ts";
import { LOCK_ON } from "../ui/lock.ts";
import type { PictureWords } from "./format.ts";

export interface Axis {
  min: number;
  max: number;
  /** A logarithmic axis (min and max > 0). */
  log?: boolean;
  ticks: readonly number[];
  /** How a tick is written ("10⁻³", "4 s"). */
  unit?: "pow10" | "percent" | "plain";
}

export interface Line {
  points: readonly (readonly [number, number])[];
  dashed?: boolean;
  /** The index of its label in the picture's words (`labels`), drawn at its start. */
  label?: number;
}

/** A vertical or horizontal marker line, with a label. */
export interface Mark {
  at: number;
  along: "x" | "y";
  label?: number;
}

export interface Panel {
  x: Axis;
  y: Axis;
  lines: Line[];
  dots: readonly (readonly [number, number])[];
  /** A shaded stretch of x, with a label. */
  band?: { from: number; to: number; label?: number };
  marks: Mark[];
  /** The index of its title in the words' `labels`. */
  title?: number;
  /** Square panels (return maps). */
  square?: boolean;
}

export interface Figure {
  lesson: string;
  panels: Panel[];
}

/** Let the page draw between chunks of work (a "macrotask": after paint and input). */
const breathe = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function lessonPatch(id: string): PatchDocument {
  const lesson = EN_LESSONS[id];
  if (lesson === undefined) throw new Error(`no lesson ${id}`);
  return structuredClone(lesson.patch);
}

const decades = (from: number, to: number): number[] =>
  Array.from({ length: to - from + 1 }, (_, i) => 10 ** (from + i));

// ---------------------------------------------------------------------------------------
// Lesson 1: the twins part.

/** The distance between the twins' outputs over 14 s, every 0.05 s. */
export async function twinDistance(seconds = 14, fs = 8000): Promise<[number, number][]> {
  const patch = lessonPatch("what-is-chaos");
  patch.blocks = patch.blocks.filter((b) => b.type === "chaos" || b.type === "output");
  patch.cables = [];
  const chunk = 400; // 0.05 s at 8 kHz
  const engine = new Engine({ maxFrames: chunk });
  engine.load(patch, catalog, fs);
  const left = new Float64Array(chunk);
  const right = new Float64Array(chunk);
  // The distance of the lesson's widget and condition: x, y and z outputs together.
  const names = ["x", "y", "z"];
  const a = names.map((v) => engine.outputBuffer(`twin_a.${v}`)!);
  const b = names.map((v) => engine.outputBuffer(`twin_b.${v}`)!);
  const out: [number, number][] = [];
  for (let n = 0; n < seconds * fs; n += chunk) {
    engine.process(chunk, left, right);
    let d2 = 0;
    for (let k = 0; k < names.length; k++) d2 += (a[k]![chunk - 1]! - b[k]![chunk - 1]!) ** 2;
    out.push([(n + chunk) / fs, Math.max(1e-9, Math.sqrt(d2))]);
    if (n % (fs * 2) === 0) await breathe();
  }
  return out;
}

async function twinsFigure(): Promise<Figure> {
  const d = await twinDistance();
  return {
    lesson: "what-is-chaos",
    panels: [
      {
        x: { min: 0, max: 14, ticks: [0, 2, 4, 6, 8, 10, 12, 14], unit: "plain" },
        y: { min: 1e-7, max: 1, log: true, ticks: decades(-7, 0), unit: "pow10" },
        lines: [{ points: d }],
        dots: [],
        marks: [],
      },
    ],
  };
}

// ---------------------------------------------------------------------------------------
// Lesson 2: the same loop, faster.

/** The heard signal of the lesson's voice over `ms` milliseconds at a note of `hz`. */
export function tunedWave(hz: number, ms: number): [number, number][] {
  const patch = lessonPatch("in-tune");
  const u = Number(paramValue(patch, "voice", "param"));
  const entry = catalog.get("lorenz");
  const wave = loopWave("lorenz", u, entry.defaultObservable, 20);
  let mean = 0;
  for (const v of wave) mean += v / wave.length;
  let spread = 0;
  for (const v of wave) spread = Math.max(spread, Math.abs(v - mean));
  // One characteristic loop lasts one period of the note (docs/math/tuning.md §1).
  const msPerSample = 1000 / hz / WAVE_SPP;
  const n = Math.min(wave.length, Math.ceil(ms / msPerSample) + 1);
  return Array.from({ length: n }, (_, i) => [i * msPerSample, (wave[i]! - mean) / spread]);
}

function tuneFigure(): Figure {
  const ms = 13.6; // three loops at A3 (220 Hz): 3 × 4.55 ms
  const a3 = tunedWave(220, ms).map(([t, v]) => [t, 1.25 + 0.95 * v] as [number, number]);
  const a4 = tunedWave(440, ms).map(([t, v]) => [t, -1.25 + 0.95 * v] as [number, number]);
  return {
    lesson: "in-tune",
    panels: [
      {
        x: { min: 0, max: ms, ticks: [0, 4.55, 9.09, 13.6], unit: "plain" },
        y: { min: -2.4, max: 2.4, ticks: [] },
        lines: [
          { points: a3, label: 0 },
          { points: a4, label: 1 },
        ],
        dots: [],
        marks: [
          { at: 4.55, along: "x" },
          { at: 9.09, along: "x" },
        ],
      },
    ],
  };
}

// ---------------------------------------------------------------------------------------
// Lessons 3 and 6: return maps.

/** Successive pairs (x_n, x_{n+1}) of a list of values. */
export function pairs(values: readonly number[]): [number, number][] {
  return values.slice(0, -1).map((v, i) => [v, values[i + 1]!]);
}

/** The values a Sample & hold takes when it samples `sampled` at the Chaos box's section. */
function orbitValues(lesson: string, box: string, sampled: string, section: string): number[] {
  const patch = lessonPatch(lesson);
  const system = String(paramValue(patch, box, "system"));
  const u = Number(paramValue(patch, box, "param"));
  const threshold = Number(paramValue(patch, box, "threshold"));
  return sectionSamples(system, u, section, threshold, sampled, 400);
}

function square(values: readonly number[]): Axis {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = 0.08 * (hi - lo || 1);
  const min = Math.floor((lo - pad) * 20) / 20;
  const max = Math.ceil((hi + pad) * 20) / 20;
  const step = max - min > 0.5 ? 0.2 : 0.1;
  const ticks: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) {
    ticks.push(Math.round(v * 100) / 100);
  }
  return { min, max, ticks, unit: "plain" };
}

function sectionFigure(): Figure {
  // The lesson's step "y": the section switched to y, the plane back in the middle.
  const values = orbitValues("section", "composer", "x", "y");
  const axis = square(values);
  return {
    lesson: "section",
    panels: [{ x: axis, y: axis, lines: [], dots: pairs(values), marks: [], square: true }],
  };
}

function noiseFigure(): Figure {
  const orbit = orbitValues("chaos-or-noise", "clock", "x", "y");
  const rng = new Mulberry32(2024); // the dice: fresh uniform draws (spec §4.15 step 1)
  const dice = Array.from({ length: orbit.length }, () => rng.uniform());
  const unit: Axis = { min: 0, max: 1, ticks: [0, 0.5, 1], unit: "plain" };
  const lo = Math.min(...orbit);
  const hi = Math.max(...orbit);
  // Both maps on the same footing: each signal scaled to its own range, as the widget does.
  const scaled = orbit.map((v) => (v - lo) / (hi - lo));
  return {
    lesson: "chaos-or-noise",
    panels: [
      { x: unit, y: unit, lines: [], dots: pairs(dice), marks: [], title: 0, square: true },
      { x: unit, y: unit, lines: [], dots: pairs(scaled), marks: [], title: 1, square: true },
    ],
  };
}

// ---------------------------------------------------------------------------------------
// Lesson 4: the orbit diagram and its window.

async function orderFigure(): Promise<Figure> {
  const patch = lessonPatch("order");
  const system = String(paramValue(patch, "voice", "system"));
  const entry = catalog.get(system);
  const observable = entry.defaultObservable;
  const from = 0.12;
  const to = 0.36;
  const columns = 97;
  const dots: [number, number][] = [];
  for (let i = 0; i < columns; i++) {
    const u = from + ((to - from) * i) / (columns - 1);
    const p = entry.pMin + u * (entry.pMax - entry.pMin);
    const col = orbitDiagramColumn(catalog, system, p, observable, 60, 120, 40);
    for (const m of col.maxima) dots.push([u, m]);
    if (i % 12 === 0) await breathe();
  }
  const ys = dots.map(([, y]) => y);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const pad = 0.06 * (hi - lo);
  return {
    lesson: "order",
    panels: [
      {
        x: { min: from, max: to, ticks: [0.15, 0.2, 0.25, 0.3, 0.35], unit: "percent" },
        y: { min: lo - pad, max: hi + pad, ticks: [] },
        lines: [],
        dots,
        // The lesson's window: the step "find" waits for the knob between these.
        band: { from: 0.212, to: 0.268, label: 0 },
        marks: [{ at: 0.18, along: "x", label: 1 }],
      },
    ],
  };
}

// ---------------------------------------------------------------------------------------
// Lesson 5: the lock error falls, and rises again.

/** The follower's lock error, 30 times a second, as the lesson's story plays it. */
export async function lockError(seconds = 9, fs = 48_000): Promise<[number, number][]> {
  const patch = lessonPatch("two-become-one");
  patch.cables.push({ from: "leader.sync", to: "follower.drive" });
  const frames = 128;
  const engine = new Engine({ maxFrames: frames });
  engine.load(patch, catalog, fs);
  engine.setProbing(true);
  const buf = new Float64Array(engine.probeLayout().length);
  const left = new Float64Array(frames);
  const right = new Float64Array(frames);
  const perFrame = Math.round(fs / 30 / frames);
  const out: [number, number][] = [];
  let k = 0;
  let coupling = 0;
  for (let n = 0; n < seconds * fs; n += frames) {
    const t = n / fs;
    const want = t >= 5 ? 0.15 : t >= 2 ? 0.5 : 0;
    if (want !== coupling) {
      coupling = want;
      engine.setParam("follower", "coupling", want);
    }
    engine.process(frames, left, right);
    if (++k % perFrame !== 0) continue;
    engine.readProbes(buf);
    const e = decodeProbeFrame(engine.probeLayout(), buf).get("follower")?.values.sync_error;
    if (e !== undefined && Number.isFinite(e)) out.push([(n + frames) / fs, Math.max(1e-4, e)]);
    if (k % (perFrame * 30) === 0) await breathe();
  }
  return out;
}

async function lockFigure(): Promise<Figure> {
  const err = await lockError();
  return {
    lesson: "two-become-one",
    panels: [
      {
        x: { min: 0, max: 9, ticks: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], unit: "plain" },
        y: { min: 1e-3, max: 1, log: true, ticks: decades(-3, 0), unit: "pow10" },
        lines: [
          { points: err },
          // The level the lesson's "lock" step and the lamp use (ui/lock.ts).
          {
            points: [
              [0, LOCK_ON],
              [9, LOCK_ON],
            ],
            dashed: true,
            label: 2,
          },
        ],
        dots: [],
        marks: [
          { at: 2, along: "x", label: 0 },
          { at: 5, along: "x", label: 1 },
        ],
      },
    ],
  };
}

// ---------------------------------------------------------------------------------------
// Lesson 7: the road to chaos.

async function roadFigure(): Promise<Figure> {
  const patch = lessonPatch("road-to-chaos");
  const system = String(paramValue(patch, "voice", "system"));
  const columns = 161;
  const knobs = Array.from({ length: columns }, (_, i) => i / (columns - 1));
  await breathe();
  const d = bifurcationDiagram(catalog, system, "route", knobs);
  const dots: [number, number][] = [];
  for (let i = 0; i < d.count; i++) dots.push([d.knob[i]!, d.value[i]!]);
  const l = catalog.get(system).routeJson!.landmarks;
  const w = l.period3;
  return {
    lesson: "road-to-chaos",
    panels: [
      {
        x: { min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], unit: "percent" },
        y: { min: -0.04, max: 1.04, ticks: [] },
        lines: [],
        dots,
        ...(w ? { band: { from: w.u[0], to: w.u[1], label: 3 } } : {}),
        marks: [
          { at: l.first_doubling.u, along: "x", label: 0 },
          { at: l.second_doubling.u, along: "x", label: 1 },
          { at: l.chaos.u, along: "x", label: 2 },
        ],
      },
    ],
  };
}

// ---------------------------------------------------------------------------------------
// Huygens' clocks (ADR 0041): two pitches meet, and the one pulled less keeps its own.

/** The story of the lesson in time: [from (s), left's Coupling, right's Coupling]. */
export const CLOCK_STORY: readonly (readonly [number, number, number])[] = [
  [0, 0, 0],
  [2, 0.15, 0],
  [5, 0.15, 0.15],
  [8, 0.02, 0.15],
];

/**
 * The loop rates of the two clocks (cents above A3), 30 times a second, as the lesson's story
 * plays them: apart, left gives way, they meet, right gives way.
 */
export async function clockPitches(
  seconds = 11,
  fs = 48_000,
): Promise<{ left: [number, number][]; right: [number, number][] }> {
  const patch = lessonPatch("huygens-clocks");
  const frames = 128;
  const engine = new Engine({ maxFrames: frames });
  engine.load(patch, catalog, fs);
  engine.setProbing(true);
  const buf = new Float64Array(engine.probeLayout().length);
  const l = new Float64Array(frames);
  const r = new Float64Array(frames);
  const perFrame = Math.round(fs / 30 / frames);
  const out = { left: [] as [number, number][], right: [] as [number, number][] };
  let k = 0;
  let stage = -1;
  for (let n = 0; n < seconds * fs; n += frames) {
    const t = n / fs;
    const next = CLOCK_STORY.findLastIndex(([from]) => t >= from);
    if (next !== stage) {
      stage = next;
      engine.setParam("left", "coupling", CLOCK_STORY[next]![1]);
      engine.setParam("right", "coupling", CLOCK_STORY[next]![2]);
    }
    engine.process(frames, l, r);
    if (++k % perFrame !== 0) continue;
    engine.readProbes(buf);
    const d = decodeProbeFrame(engine.probeLayout(), buf);
    const time = (n + frames) / fs;
    for (const id of ["left", "right"] as const) {
      const hz = d.get(id)?.values.loop_hz;
      if (hz !== undefined && Number.isFinite(hz)) out[id].push([time, 1200 * Math.log2(hz / 220)]);
    }
    if (k % (perFrame * 30) === 0) await breathe();
  }
  return out;
}

async function clocksFigure(): Promise<Figure> {
  const p = await clockPitches();
  return {
    lesson: "huygens-clocks",
    panels: [
      {
        x: { min: 0, max: 11, ticks: [0, 2, 4, 6, 8, 10], unit: "plain" },
        y: { min: -3, max: 18, ticks: [0, 5, 10, 15], unit: "plain" },
        lines: [
          // Both solid: where they meet they are one line, which is the point. Each label sits
          // at its line's start, where the two are apart.
          { points: p.left, label: 0 },
          { points: p.right, label: 1 },
        ],
        dots: [],
        marks: [
          { at: 2, along: "x", label: 2 },
          { at: 5, along: "x", label: 3 },
          { at: 8, along: "x", label: 4 },
        ],
      },
    ],
  };
}

// ---------------------------------------------------------------------------------------
// Lesson 9: a neuron that keeps time (ADR 0042).

/** The neuron's x and z outputs (0 to 1) and its gate rises, over 4 periods after 6 s. */
export async function neuronTrain(fs = 8000): Promise<{
  x: [number, number][];
  z: [number, number][];
  gates: number[];
}> {
  const patch = lessonPatch("neuron");
  const neuron = patch.blocks.find((b) => b.id === "neuron")!;
  neuron.params = { ...neuron.params, threshold: 0.3 };
  patch.blocks = patch.blocks.filter((b) => b.id === "neuron" || b.type === "output");
  patch.cables = [];
  const period = Number(paramValue(patch, "neuron", "period_s"));
  const chunk = 400;
  const engine = new Engine({ maxFrames: chunk });
  engine.load(patch, catalog, fs);
  const left = new Float64Array(chunk);
  const right = new Float64Array(chunk);
  const [ox, oz, og] = ["x", "z", "gate"].map((v) => engine.outputBuffer(`neuron.${v}`)!);
  const from = 6;
  const span = 4 * period;
  const every = 8; // one point a millisecond at 8 kHz: every spike is drawn
  const x: [number, number][] = [];
  const z: [number, number][] = [];
  const gates: number[] = [];
  let last = 1; // a gate already high at the window's start is not a new rise
  for (let n = 0; n < (from + span) * fs; n += chunk) {
    engine.process(chunk, left, right);
    for (let i = 0; i < chunk; i++) {
      const t = (n + i) / fs - from;
      if (t < 0 || t > span) continue;
      const tr = Math.round(t * 1000) / 1000;
      if ((n + i) % every === 0) {
        x.push([tr, ox![i]!]);
        z.push([tr, oz![i]!]);
      }
      if (og![i]! >= 0.5 && last < 0.5) gates.push(tr);
      last = og![i]!;
    }
    if (n % (fs * 2) === 0) await breathe();
  }
  return { x, z, gates };
}

/** Where the lanes sit on the picture's y axis: x on [1.1, 2.1], z on [0, 0.9]. */
const X_LANE = (o: number): number => 1.1 + o;
const Z_LANE = (o: number): number => 0.9 * o;

async function neuronFigure(): Promise<Figure> {
  const { x, z, gates } = await neuronTrain();
  const end = x[x.length - 1]![0];
  const ticks = [0, 0.6, 1.2, 1.8, 2.4].filter((t) => t <= end + 1e-9);
  return {
    lesson: "neuron",
    panels: [
      {
        x: { min: 0, max: end, ticks, unit: "plain" },
        y: { min: -0.05, max: 2.15, ticks: [] },
        lines: [
          { points: x.map(([t, o]) => [t, X_LANE(o)] as const), label: 0 },
          { points: z.map(([t, o]) => [t, Z_LANE(o)] as const), label: 1 },
          {
            points: [
              [0, Z_LANE(0.3)],
              [end, Z_LANE(0.3)],
            ],
            dashed: true,
            label: 2,
          },
        ],
        dots: [],
        marks: gates.map((at) => ({ at, along: "x" as const })),
      },
    ],
  };
}

// ---------------------------------------------------------------------------------------

const MAKERS: Readonly<Record<string, () => Figure | Promise<Figure>>> = {
  "what-is-chaos": twinsFigure,
  "in-tune": tuneFigure,
  section: sectionFigure,
  order: orderFigure,
  "two-become-one": lockFigure,
  "chaos-or-noise": noiseFigure,
  "road-to-chaos": roadFigure,
  // ADR 0041.
  "huygens-clocks": clocksFigure,
  neuron: neuronFigure,
};

/** The lessons that have a picture (test/teach.test.ts: every lesson must). */
export const PICTURED: readonly string[] = Object.keys(MAKERS);

const cache = new Map<string, Promise<Figure>>();

/**
 * The numbers of a lesson's picture (once per page: the result is kept). `fresh` computes
 * them again (the tests check that the second time gives the same picture).
 */
export function computeFigure(lesson: string, fresh = false): Promise<Figure> {
  let p = fresh ? undefined : cache.get(lesson);
  if (p === undefined) {
    const make = MAKERS[lesson];
    if (make === undefined) return Promise.reject(new Error(`no picture for ${lesson}`));
    // The systems the lesson's patch names must be downloaded first (ADR 0032).
    p = loadSystems(systemsOf(lessonPatch(lesson))).then(make);
    p.catch(() => cache.delete(lesson)); // a failed download can be tried again
    cache.set(lesson, p);
  }
  return p;
}

/** A blank figure: the axes of the lesson's picture, nothing drawn (for the worksheet). */
export function blankFigure(f: Figure): Figure {
  return {
    lesson: f.lesson,
    panels: f.panels.map((p) => ({ ...p, lines: [], dots: [], band: undefined, marks: [] })),
  };
}

// ---------------------------------------------------------------------------------------
// Drawing.

const W = 640;
const H = 300;
const FONT = "font-family=\"'IBM Plex Sans', Helvetica, Arial, sans-serif\"";

/** Text inside an SVG: the five characters XML gives a meaning. */
function esc(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

/** Numbers in the SVG with two decimals: small files, and the same text every time. */
const f2 = (v: number): string => (Math.round(v * 100) / 100).toString();

function sup(n: number): string {
  return String(n)
    .replace("-", "⁻")
    .replace(/\d/g, (c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)]!);
}

function tickText(v: number, a: Axis): string {
  if (a.unit === "pow10") {
    const e = Math.round(Math.log10(v));
    return e === 0 ? "1" : `10${sup(e)}`;
  }
  if (a.unit === "percent") return `${Math.round(v * 100)} %`;
  return String(Math.round(v * 100) / 100);
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

function scale(a: Axis, from: number, to: number): (v: number) => number {
  if (a.log) {
    const l0 = Math.log10(a.min);
    const l1 = Math.log10(a.max);
    return (v) => from + ((Math.log10(Math.max(v, a.min)) - l0) / (l1 - l0)) * (to - from);
  }
  return (v) => from + ((v - a.min) / (a.max - a.min)) * (to - from);
}

function drawPanel(p: Panel, box: Box, words: PictureWords, blank: boolean): string {
  const X = scale(p.x, box.left, box.left + box.width);
  const Y = scale(p.y, box.top + box.height, box.top);
  const label = (i: number | undefined): string => (i === undefined ? "" : (words.labels[i] ?? ""));
  const out: string[] = [];
  // Grid: light lines at the ticks (on the worksheet they help the hand).
  for (const t of p.x.ticks) {
    out.push(
      `<line x1="${f2(X(t))}" y1="${box.top}" x2="${f2(X(t))}" y2="${box.top + box.height}" stroke="#d0d0d0" stroke-width="0.6"/>`,
      `<text x="${f2(X(t))}" y="${box.top + box.height + 14}" font-size="11" text-anchor="middle" ${FONT}>${esc(tickText(t, p.x))}</text>`,
    );
  }
  for (const t of p.y.ticks) {
    out.push(
      `<line x1="${box.left}" y1="${f2(Y(t))}" x2="${box.left + box.width}" y2="${f2(Y(t))}" stroke="#d0d0d0" stroke-width="0.6"/>`,
      `<text x="${box.left - 6}" y="${f2(Y(t) + 4)}" font-size="11" text-anchor="end" ${FONT}>${esc(tickText(t, p.y))}</text>`,
    );
  }
  if (!blank && p.band !== undefined) {
    const x0 = X(p.band.from);
    const x1 = X(p.band.to);
    out.push(
      `<rect x="${f2(x0)}" y="${box.top}" width="${f2(x1 - x0)}" height="${box.height}" fill="#e6e6e6"/>`,
      `<text x="${f2((x0 + x1) / 2)}" y="${box.top + 12}" font-size="11" text-anchor="middle" ${FONT}>${esc(label(p.band.label))}</text>`,
    );
  }
  for (const m of p.marks) {
    if (m.along === "x") {
      const x = f2(X(m.at));
      out.push(
        `<line x1="${x}" y1="${box.top}" x2="${x}" y2="${box.top + box.height}" stroke="#000" stroke-width="0.8" stroke-dasharray="3 3"/>`,
      );
      if (m.label !== undefined) {
        out.push(
          `<text x="${f2(X(m.at) + 4)}" y="${box.top + 12}" font-size="11" ${FONT}>${esc(label(m.label))}</text>`,
        );
      }
    }
  }
  // Many dots (an orbit diagram): smaller, so the windows stay readable.
  const r = p.dots.length > 1500 ? 0.8 : 1.6;
  for (const [x, y] of p.dots) {
    out.push(`<circle cx="${f2(X(x))}" cy="${f2(Y(y))}" r="${r}" fill="#000"/>`);
  }
  for (const line of p.lines) {
    if (line.points.length < 2) continue;
    const d = line.points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${f2(X(x))} ${f2(Y(y))}`);
    out.push(
      `<path d="${d.join("")}" fill="none" stroke="#000" stroke-width="${line.dashed ? 1 : 1.4}"${line.dashed ? ' stroke-dasharray="5 4"' : ""}/>`,
    );
    if (line.label !== undefined) {
      const [x, y] = line.dashed ? line.points[line.points.length - 1]! : line.points[0]!;
      const anchor = line.dashed ? "end" : "start";
      out.push(
        `<text x="${f2(X(x) + (line.dashed ? -2 : 2))}" y="${f2(Y(y) - 6)}" font-size="12" text-anchor="${anchor}" ${FONT}>${esc(label(line.label))}</text>`,
      );
    }
  }
  if (p.title !== undefined) {
    out.push(
      `<text x="${f2(box.left + box.width / 2)}" y="${box.top - 8}" font-size="13" font-weight="600" text-anchor="middle" ${FONT}>${esc(label(p.title))}</text>`,
    );
  }
  out.push(
    `<rect x="${box.left}" y="${box.top}" width="${box.width}" height="${box.height}" fill="none" stroke="#000" stroke-width="1"/>`,
    `<text x="${f2(box.left + box.width / 2)}" y="${box.top + box.height + 32}" font-size="12" text-anchor="middle" ${FONT}>${esc(words.x)}</text>`,
    `<text transform="translate(${box.left - (p.y.ticks.length > 0 ? 40 : 12)} ${f2(box.top + box.height / 2)}) rotate(-90)" font-size="12" text-anchor="middle" ${FONT}>${esc(words.y)}</text>`,
  );
  return out.join("");
}

/**
 * The picture as an SVG document: black on white, the words in the reader's language.
 * `blank`: axes and grid only (the worksheet's picture to draw into).
 */
export function figureSvg(f: Figure, words: PictureWords, blank = false): string {
  const n = f.panels.length;
  const top = f.panels.some((p) => p.title !== undefined) ? 34 : 16;
  const bottom = 44;
  const gap = 70;
  const left = 58;
  const right = 18;
  const height = H - top - bottom;
  const room = (W - left - right - gap * (n - 1)) / n;
  const panels = f.panels.map((p, i) => {
    const width = p.square ? Math.min(room, height) : room;
    const x = left + i * (room + gap) + (room - width) / 2;
    return drawPanel(p, { left: x, top, width, height }, words, blank);
  });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">` +
    `<rect width="${W}" height="${H}" fill="#fff"/>${panels.join("")}</svg>`
  );
}
