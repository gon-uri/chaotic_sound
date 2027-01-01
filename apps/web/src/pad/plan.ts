/**
 * What the pad of the Play view controls (ADR 0053). Pure: no DOM, no store, no sound, so the
 * measuring script (scripts/audit/pad.ts) and the tests use exactly what the page uses.
 *
 * A **PadSpec** describes a pad: an axis from left to right (x), one from bottom to top (y),
 * and one or two switches. Each axis has a **home** position, where every knob it moves has
 * the patch's own value: a finger on the home dot hears the patch as it was made. On the way to
 * an edge each knob goes in a straight line to that edge's value.
 *
 * Positions on an axis are in [0, 1] (0 = left or bottom).
 */

import {
  BLOCK_SPECS,
  type BlockJson,
  defaultParam,
  noteToMidi,
  type ParamValue,
  type PatchDocument,
} from "@chaotic-sound/engine";
import { midiToNote } from "../ui/notes.ts";
import type { PadWord } from "./words.ts";

/** One knob, and its values at the two ends of the axis. */
export interface KnobMove {
  readonly kind: "knob";
  readonly box: string;
  readonly param: string;
  /** The value at position 0 and at position 1, in the knob's own unit. */
  readonly lo: number;
  readonly hi: number;
}

/**
 * The notes of some voices, moved together in steps (semitones from each voice's own note).
 * The steps share the axis in equal cells; one of them is 0, and its middle is home.
 */
export interface StepsMove {
  readonly kind: "steps";
  /** Boxes with a `note` setting that is heard: voices whose `pitch` has no cable. */
  readonly boxes: readonly string[];
  /** In rising order, for example [-12, -9, -7, -5, -2, 0, 3, 5, 7, 10, 12]. */
  readonly steps: readonly number[];
}

/**
 * The keys of a Keyboard box: a touch presses the note under the finger (MIDI numbers, in
 * equal cells), sliding goes to the next one, and letting go releases it.
 */
export interface KeysMove {
  readonly kind: "keys";
  readonly box: string;
  readonly notes: readonly number[];
}

export type Move = KnobMove | StepsMove | KeysMove;

export interface Axis {
  /** What the two ends sound like. */
  readonly low: PadWord;
  readonly high: PadWord;
  /** Where the patch's own sound is (ignored with "steps": the middle of the 0 cell). */
  readonly home?: number;
  readonly moves: readonly Move[];
}

/** One big key: it sets some settings to `on`, and back to `off`. */
export interface PadSwitch {
  readonly word: PadWord;
  readonly sets: readonly {
    readonly box: string;
    readonly param: string;
    readonly off: ParamValue;
    readonly on: ParamValue;
  }[];
}

export interface PadSpec {
  readonly x: Axis;
  readonly y: Axis;
  readonly switches: readonly PadSwitch[];
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** The catalog's knob position of a box whose `param` is not set (it depends on the system). */
export type KnobDefault = (system: string, onRoute: boolean) => number;

const clip = (v: number): number => Math.max(0, Math.min(1, v));

// ---------------------------------------------------------------------------------------
// The patch's own values.

export function findBox(doc: PatchDocument, id: string): BlockJson | undefined {
  return doc.blocks.find((b) => b.id === id);
}

/** Does a cable go into this input? (Then the cable moves it, and the knob does nothing.) */
export function hasCable(doc: PatchDocument, box: string, input: string): boolean {
  return doc.cables.some((c) => c.to === `${box}.${input}`);
}

/** The value a setting has in the patch: its own, or the default. */
export function ownValue(
  doc: PatchDocument,
  box: string,
  param: string,
  knobDefault: KnobDefault,
): ParamValue | undefined {
  const b = findBox(doc, box);
  if (b === undefined) return undefined;
  const set = b.params?.[param];
  if (set !== undefined && set !== null) return set;
  const plain = defaultParam(b.type, param);
  if (plain !== undefined || param !== "param") return plain;
  const system = b.params?.system ?? defaultParam(b.type, "system");
  return knobDefault(String(system), b.params?.range === "route");
}

/** A setting that the engine changes in the running box without a click (spec §6). */
const REBUILDS = new Set(["system", "range", "observable", "observable_right", "seed"]);

/** Can the pad move this setting: it exists, it is live, and no cable overrides it? */
export function isFree(doc: PatchDocument, box: string, param: string): boolean {
  const b = findBox(doc, box);
  if (b === undefined || b.type === "modulator" || REBUILDS.has(param)) return false;
  const spec = BLOCK_SPECS[b.type];
  if (!Object.hasOwn(spec.params, param)) return false;
  return !(spec.inputs.some((i) => i.name === param) && hasCable(doc, box, param));
}

/** Is the note of this voice heard (no cable into its pitch)? */
function notesFree(doc: PatchDocument, box: string): boolean {
  return findBox(doc, box)?.type === "dynamical" && !hasCable(doc, box, "pitch");
}

// ---------------------------------------------------------------------------------------
// From a position to settings.

/** The index of the cell of `n` equal cells that position `t` falls in. */
export function cellAt(t: number, n: number): number {
  return Math.min(n - 1, Math.floor(clip(t) * n));
}

export function homeOf(axis: Axis): number {
  for (const m of axis.moves) {
    if (m.kind === "steps") return (m.steps.indexOf(0) + 0.5) / m.steps.length;
  }
  return axis.home ?? 0.5;
}

export const homePoint = (pad: PadSpec): Point => ({ x: homeOf(pad.x), y: homeOf(pad.y) });

/** From `lo` at 0 through the patch's own value at `home` to `hi` at 1. */
export function throughHome(t: number, home: number, lo: number, own: number, hi: number): number {
  const p = clip(t);
  if (p === home) return own; // exactly, without rounding
  return p < home ? lo + (own - lo) * (p / home) : own + (hi - own) * ((p - home) / (1 - home));
}

/** One change for the engine. */
export interface Setting {
  readonly box: string;
  readonly param: string;
  readonly value: ParamValue;
}

function axisSettings(
  doc: PatchDocument,
  axis: Axis,
  t: number,
  knobDefault: KnobDefault,
): Setting[] {
  const out: Setting[] = [];
  const home = homeOf(axis);
  for (const m of axis.moves) {
    if (m.kind === "knob") {
      const own = ownValue(doc, m.box, m.param, knobDefault);
      if (typeof own !== "number") continue;
      const value = throughHome(t, home, m.lo, own, m.hi);
      out.push({ box: m.box, param: m.param, value });
    } else if (m.kind === "steps") {
      const step = m.steps[cellAt(t, m.steps.length)] ?? 0;
      for (const box of m.boxes) {
        const note = ownValue(doc, box, "note", knobDefault);
        if (typeof note !== "string") continue;
        // The voice's own cents stay (a detuned pair stays detuned).
        out.push({ box, param: "note", value: midiToNote(noteToMidi(note) + step) });
      }
    }
  }
  return out;
}

/** Every setting of the pad at `at` (Keyboard notes apart: see `noteAt`). */
export function settingsAt(
  doc: PatchDocument,
  pad: PadSpec,
  at: Point,
  knobDefault: KnobDefault,
): Setting[] {
  return [
    ...axisSettings(doc, pad.x, at.x, knobDefault),
    ...axisSettings(doc, pad.y, at.y, knobDefault),
  ];
}

/** The key under the finger, when one of the axes plays a Keyboard box. */
export function noteAt(pad: PadSpec, at: Point): { box: string; note: number } | null {
  for (const [axis, t] of [
    [pad.x, at.x],
    [pad.y, at.y],
  ] as const) {
    for (const m of axis.moves) {
      if (m.kind === "keys") return { box: m.box, note: m.notes[cellAt(t, m.notes.length)]! };
    }
  }
  return null;
}

/** Is this switch on in the patch as it is? (After "Keep" it can be.) */
export function isOn(doc: PatchDocument, sw: PadSwitch, knobDefault: KnobDefault): boolean {
  return sw.sets.every((s) => ownValue(doc, s.box, s.param, knobDefault) === s.on);
}

// ---------------------------------------------------------------------------------------
// Checking and repairing a spec against a patch (the visitor may have changed the preset).

function usable(doc: PatchDocument, axis: Axis): Axis | null {
  const moves = axis.moves.flatMap((m): Move[] => {
    if (m.kind === "knob") return isFree(doc, m.box, m.param) ? [m] : [];
    if (m.kind === "keys") return findBox(doc, m.box)?.type === "keyboard" ? [m] : [];
    const boxes = m.boxes.filter((b) => notesFree(doc, b));
    return boxes.length > 0 ? [{ ...m, boxes }] : [];
  });
  return moves.length > 0 ? { ...axis, moves } : null;
}

/** The settings a spec touches, as "box.param". */
export function touched(pad: PadSpec): string[] {
  const of = (axis: Axis): string[] =>
    axis.moves.flatMap((m) =>
      m.kind === "knob"
        ? [`${m.box}.${m.param}`]
        : m.kind === "steps"
          ? m.boxes.map((b) => `${b}.note`)
          : [`${m.box}.keys`],
    );
  const switches = pad.switches.flatMap((s) => s.sets.map((t) => `${t.box}.${t.param}`));
  return [...of(pad.x), ...of(pad.y), ...switches];
}

/**
 * The pad for a patch: the spec written for its preset, as far as the patch still has those
 * boxes and knobs, and the automatic pad for what is missing (always, for a visitor's own
 * patch). Null: nothing in this patch can be moved.
 */
export function padFor(
  doc: PatchDocument,
  written: PadSpec | undefined,
  knobDefault: KnobDefault,
): PadSpec | null {
  const auto = autoPad(doc, knobDefault);
  if (written === undefined) return auto;
  const x = usable(doc, written.x);
  const y = usable(doc, written.y);
  if (x === null || y === null) return auto;
  const switches = written.switches.filter((s) => s.sets.every((t) => isFree(doc, t.box, t.param)));
  return { x, y, switches };
}

// ---------------------------------------------------------------------------------------
// The automatic pad.

const MINOR_PENTATONIC = [-12, -9, -7, -5, -2, 0, 3, 5, 7, 10, 12];

/** Two octaves of A minor pentatonic around the Keyboard box's own note. */
function keyNotes(doc: PatchDocument, box: string, knobDefault: KnobDefault): number[] {
  const note = ownValue(doc, box, "note", knobDefault);
  const root = typeof note === "string" ? noteToMidi(note) : 57;
  return MINOR_PENTATONIC.map((s) => root + s);
}

/**
 * A pad for any patch, from what its boxes offer. The first two kinds of movement that the
 * patch has become the axes (notes first, then how chaotic, how bright, how pure, how far),
 * and the next two become switches.
 */
export function autoPad(doc: PatchDocument, knobDefault: KnobDefault): PadSpec | null {
  const free = (type: string, param: string): string[] =>
    doc.blocks.filter((b) => b.type === type && isFree(doc, b.id, param)).map((b) => b.id);
  const own = (box: string, param: string): number => {
    const v = ownValue(doc, box, param, knobDefault);
    return typeof v === "number" ? v : 0.5;
  };
  const knobs = (
    boxes: readonly string[],
    param: string,
    range: (own: number) => [number, number],
  ): Move[] =>
    boxes.map((box) => {
      const [lo, hi] = range(own(box, param));
      return { kind: "knob", box, param, lo, hi };
    });

  const axes: Axis[] = [];
  const keyboard = doc.blocks.find((b) => b.type === "keyboard");
  if (keyboard !== undefined) {
    const notes = keyNotes(doc, keyboard.id, knobDefault);
    axes.push({ low: "low", high: "high", moves: [{ kind: "keys", box: keyboard.id, notes }] });
  }
  const tuned = doc.blocks.filter((b) => notesFree(doc, b.id)).map((b) => b.id);
  if (tuned.length > 0 && keyboard === undefined) {
    const steps = MINOR_PENTATONIC;
    axes.push({ low: "low", high: "high", moves: [{ kind: "steps", boxes: tuned, steps }] });
  }
  const wild = free("dynamical", "param");
  if (wild.length > 0) {
    const moves = knobs(wild, "param", (v) => [Math.max(0.03, v - 0.4), Math.min(0.97, v + 0.4)]);
    axes.push({ low: "calm", high: "wild", moves });
  }
  const bright = free("filter", "cutoff");
  if (bright.length > 0) {
    axes.push({ low: "dark", high: "bright", moves: knobs(bright, "cutoff", () => [0.3, 0.95]) });
  }
  const pure = free("dynamical", "tonality");
  if (pure.length > 0) {
    axes.push({ low: "raw", high: "pure", moves: knobs(pure, "tonality", () => [0, 1]) });
  }
  const far = free("reverb", "mix");
  if (far.length > 0) {
    axes.push({ low: "near", high: "far", moves: knobs(far, "mix", () => [0, 0.7]) });
  }
  const volume = free("output", "volume");
  axes.push({ low: "soft", high: "loud", moves: knobs(volume, "volume", (v) => [v * 0.4, v]) });

  const [x, y, ...rest] = axes;
  if (x === undefined || y === undefined) return null;
  const switches: PadSwitch[] = [];
  for (const axis of rest) {
    if (switches.length === 2 || axis.high === "loud" || axis.high === "wild") continue;
    const sets = axis.moves.flatMap((m) => {
      if (m.kind !== "knob") return [];
      const off = own(m.box, m.param);
      // To the end that is farther from where the knob is now.
      return [{ box: m.box, param: m.param, off, on: m.hi - off >= off - m.lo ? m.hi : m.lo }];
    });
    const first = sets[0];
    if (first === undefined) continue;
    switches.push({ word: first.on > Number(first.off) ? axis.high : axis.low, sets });
  }
  return { x, y, switches };
}
