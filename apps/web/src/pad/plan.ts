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
import { MIDI_MAX, MIDI_MIN, midiToNote } from "../ui/notes.ts";
import type { PadWord } from "./words.ts";

/** One knob, and its values at the two ends of the axis. */
export interface KnobMove {
  readonly kind: "knob";
  readonly box: string;
  readonly param: string;
  /** The value at position 0 and at position 1, in the knob's own unit. */
  readonly lo: number;
  readonly hi: number;
  /** Other places that the line goes through, as [position, value] (see `keptPad`). */
  readonly bends?: readonly Bend[];
}
type Bend = readonly [position: number, value: number];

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
  /** Where the patch's own sound is. With "steps" it is the middle of the (first) 0 cell. */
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
    if (m.kind !== "steps") continue;
    const count = m.steps.length;
    const cell = axis.home === undefined ? m.steps.indexOf(0) : cellAt(axis.home, count);
    return (cell + 0.5) / count;
  }
  return axis.home ?? 0.5;
}

export const homePoint = (pad: PadSpec): Point => ({ x: homeOf(pad.x), y: homeOf(pad.y) });

/** From `lo` at 0 through the patch's own value at `home` to `hi` at 1, in straight lines. */
export function throughHome(
  t: number,
  home: number,
  { lo, hi, bends = [] }: Pick<KnobMove, "lo" | "hi" | "bends">,
  own: number,
): number {
  const p = clip(t);
  if (p === home) return own; // exactly, without rounding
  // The nearest known places on both sides of p. Home comes first: where two are at the same
  // position (home at an end of the axis), it is the one that counts.
  const known: readonly Bend[] = [[home, own], ...bends, [0, lo], [1, hi]];
  let [before, after]: [Bend, Bend] = [
    [-1, lo],
    [2, hi],
  ];
  for (const k of known) {
    if (k[0] === p) return k[1];
    if (k[0] < p && k[0] > before[0]) before = k;
    if (k[0] > p && k[0] < after[0]) after = k;
  }
  return before[1] + (after[1] - before[1]) * ((p - before[0]) / (after[0] - before[0]));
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
      const value = throughHome(t, home, m, own);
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

/** The index of the note in `notes` that is nearest to `note`. */
function nearest(notes: readonly number[], note: number): number {
  let near = 0;
  notes.forEach((n, i) => {
    if (Math.abs(n - note) < Math.abs(notes[near]! - note)) near = i;
  });
  return near;
}

/** The place of the key nearest to `note`, at home in the other direction. */
export function placeOfKey(pad: PadSpec, note: number): Point {
  for (const axis of ["x", "y"] as const) {
    for (const m of pad[axis].moves) {
      if (m.kind !== "keys") continue;
      return { ...homePoint(pad), [axis]: (nearest(m.notes, note) + 0.5) / m.notes.length };
    }
  }
  return homePoint(pad);
}

/**
 * Do the keys of this Keyboard box only move the pitch of a patch that plays by itself (no
 * cable leaves its gate)? Then the last key stays after the finger has left, like a knob, and
 * the patch has a home among the keys: the box's own note.
 */
export function keysStay(doc: PatchDocument, box: string): boolean {
  return !doc.cables.some((c) => c.from === `${box}.gate`);
}

/**
 * The same pad after "Keep" at `at`: every place sounds as it did, and home is now where the
 * finger was, because that is the patch's own sound from then on. `doc` is the patch before:
 * the line of a knob still bends where home was, at the value that the knob had there.
 */
export function keptPad(
  doc: PatchDocument,
  pad: PadSpec,
  at: Point,
  knobDefault: KnobDefault,
): PadSpec {
  const kept = (axis: Axis, t: number): Axis => {
    const old = homeOf(axis);
    const count = axis.moves.find((m) => m.kind === "steps")?.steps.length;
    const home = count === undefined ? clip(t) : (cellAt(t, count) + 0.5) / count;
    const moves = axis.moves.map((m): Move => {
      if (m.kind === "keys") return m;
      if (m.kind === "knob") {
        const own = ownValue(doc, m.box, m.param, knobDefault);
        if (old === home || typeof own !== "number") return m;
        return { ...m, bends: [[old, own], ...(m.bends ?? [])] };
      }
      const here = m.steps[cellAt(t, m.steps.length)] ?? 0;
      return { ...m, steps: m.steps.map((s) => s - here) };
    });
    return { ...axis, home, moves };
  };
  return { ...pad, x: kept(pad.x, at.x), y: kept(pad.y, at.y) };
}

/** Is this switch on in the patch as it is? (After "Keep" it can be.) */
export function isOn(doc: PatchDocument, sw: PadSwitch, knobDefault: KnobDefault): boolean {
  return sw.sets.every((s) => ownValue(doc, s.box, s.param, knobDefault) === s.on);
}

// ---------------------------------------------------------------------------------------
// Checking and repairing a spec against a patch (the visitor may have changed the preset).

/** The Keyboard boxes that play something: a cable leaves them. */
function keyboards(doc: PatchDocument): string[] {
  return doc.blocks
    .filter((b) => b.type === "keyboard" && doc.cables.some((c) => c.from.startsWith(`${b.id}.`)))
    .map((b) => b.id);
}

function usable(doc: PatchDocument, axis: Axis, knobDefault: KnobDefault): Axis | null {
  let { home } = axis;
  const moves = axis.moves.flatMap((m): Move[] => {
    if (m.kind === "knob") return isFree(doc, m.box, m.param) ? [m] : [];
    if (m.kind === "keys") return keyboards(doc).includes(m.box) ? [m] : [];
    const boxes = m.boxes.filter((b) => notesFree(doc, b));
    if (boxes.length === 0) return [];
    // A note outside the engine's range would be refused: the nearest octave inside sounds.
    const notes = boxes.map((b) => noteToMidi(String(ownValue(doc, b, "note", knobDefault))));
    const fits = (s: number): boolean => notes.every((n) => n + s >= MIDI_MIN && n + s <= MIDI_MAX);
    const steps = m.steps.map((s) => {
      let inside = s;
      while (!fits(inside) && inside < 0) inside = Math.min(0, inside + 12);
      while (!fits(inside) && inside > 0) inside = Math.max(0, inside - 12);
      return inside;
    });
    // Another step may have become 0 as well: home stays in the cell that was 0 before.
    if (steps.indexOf(0) !== m.steps.indexOf(0)) {
      home ??= (m.steps.indexOf(0) + 0.5) / m.steps.length;
    }
    return [{ ...m, boxes, steps }];
  });
  if (moves.length === 0) return null;
  const whole = { ...axis, ...(home === undefined ? {} : { home }), moves };
  return lively(doc, atOwnKey(doc, whole, knobDefault), knobDefault);
}

/** Where the keys stay (`keysStay`), home is the box's own note, whichever it is now. */
export function atOwnKey(doc: PatchDocument, axis: Axis, knobDefault: KnobDefault): Axis {
  const keys = axis.moves.find((m) => m.kind === "keys");
  if (keys === undefined || !keysStay(doc, keys.box)) return axis;
  const own = noteToMidi(String(ownValue(doc, keys.box, "note", knobDefault)));
  const near = nearest(keys.notes, own);
  const notes = keys.notes.map((n, i) => (i === near ? own : n));
  const moves = axis.moves.map((m) => (m === keys ? { ...keys, notes } : m));
  return { ...axis, home: (near + 0.5) / notes.length, moves };
}

/**
 * When the patch's own values are already at one end of the axis (the visitor turned the knob
 * there), home goes to that end, so that the whole axis still changes the sound.
 */
function lively(doc: PatchDocument, axis: Axis, knobDefault: KnobDefault): Axis {
  const at = axis.moves.flatMap((m) => {
    if (m.kind !== "knob") return [];
    const own = ownValue(doc, m.box, m.param, knobDefault);
    return typeof own === "number" ? [(own - m.lo) / (m.hi - m.lo)] : [];
  });
  if (at.length < axis.moves.length) return axis; // notes and keys have a home of their own
  const near = 0.03;
  if (at.every((v) => v <= near)) return homeOf(axis) <= 0.2 ? axis : { ...axis, home: 0 };
  if (at.every((v) => v >= 1 - near)) return homeOf(axis) >= 0.8 ? axis : { ...axis, home: 1 };
  return axis;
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
  const x = usable(doc, written.x, knobDefault);
  const y = usable(doc, written.y, knobDefault);
  if (x === null || y === null) return auto;
  const switches = written.switches
    .filter((s) => s.sets.every((t) => isFree(doc, t.box, t.param)))
    .map((s) => {
      // Off is the patch as it is now, which the visitor may have changed.
      if (isOn(doc, s, knobDefault)) return s;
      const sets = s.sets.map((t) => ({
        ...t,
        off: ownValue(doc, t.box, t.param, knobDefault) ?? t.off,
      }));
      return { ...s, sets };
    });
  return { x, y, switches };
}

// ---------------------------------------------------------------------------------------
// The automatic pad.

const MINOR_PENTATONIC = [-12, -9, -7, -5, -2, 0, 3, 5, 7, 10, 12];

/** Two octaves of A minor pentatonic around the Keyboard box's own note. */
function keyNotes(doc: PatchDocument, box: string, knobDefault: KnobDefault): number[] {
  const note = ownValue(doc, box, "note", knobDefault);
  const root = typeof note === "string" ? noteToMidi(note) : 57;
  // "Keep" writes a key as the box's note, and that must be one the engine takes.
  return MINOR_PENTATONIC.map((s) => root + s).filter((n) => n >= MIDI_MIN && n <= MIDI_MAX);
}

/**
 * Where a system's knob sounds calmest and where wildest. For most systems that is from 0 to
 * 1, but a Lorenz or an Aizawa voice flutters most at 0, and Rikitake's most in the middle
 * (measured: loudness flutter, onsets and steadiness of the tone over the knob's range).
 */
const CALM_TO_WILD: Readonly<Record<string, readonly [number, number]>> = {
  lorenz: [0.88, 0.03],
  aizawa: [0.9, 0.03],
  rikitake: [0.05, 0.5],
};

/** From calm to wild around the knob's own place `v`, at most 0.4 to each side. */
function calmToWild(doc: PatchDocument, box: string, v: number): [number, number] {
  const { params } = findBox(doc, box) ?? {};
  // On the route (ADR 0033) the knob goes from order to chaos for every system.
  const system = String(params?.system ?? defaultParam("dynamical", "system"));
  const turned = params?.range === "route" ? undefined : CALM_TO_WILD[system];
  let [calm, wild] = turned ?? [0.03, 0.97];
  // Wildest in the middle, so both ends are calm: take the one on the knob's own side.
  if (turned === CALM_TO_WILD.rikitake && v > wild) calm = 0.97;
  const toward = (end: number): number => v + Math.max(-0.4, Math.min(0.4, end - v));
  if ((calm - v) * (wild - v) < 0) return [toward(calm), toward(wild)];
  // The knob is already past one of the ends: that end is its own place.
  return Math.abs(calm - v) < Math.abs(wild - v) ? [v, toward(wild)] : [toward(calm), v];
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

  /** From `lo` to `hi`, or as far as the knob's own place if that lies outside. */
  const between =
    (lo: number, hi: number) =>
    (v: number): [number, number] => [Math.min(lo, v), Math.max(hi, v)];

  const axes: Axis[] = [];
  const [keyboard] = keyboards(doc);
  if (keyboard !== undefined) {
    const notes = keyNotes(doc, keyboard, knobDefault);
    axes.push({ low: "low", high: "high", moves: [{ kind: "keys", box: keyboard, notes }] });
  }
  const tuned = doc.blocks.filter((b) => notesFree(doc, b.id)).map((b) => b.id);
  if (tuned.length > 0 && keyboard === undefined) {
    const steps = MINOR_PENTATONIC;
    axes.push({ low: "low", high: "high", moves: [{ kind: "steps", boxes: tuned, steps }] });
  }
  const wild = free("dynamical", "param");
  if (wild.length > 0) {
    const moves = wild.map((box): Move => {
      const [lo, hi] = calmToWild(doc, box, own(box, "param"));
      return { kind: "knob", box, param: "param", lo, hi };
    });
    axes.push({ low: "calm", high: "wild", moves });
  }
  const bright = free("filter", "cutoff");
  if (bright.length > 0) {
    axes.push({ low: "dark", high: "bright", moves: knobs(bright, "cutoff", between(0.3, 0.95)) });
  }
  const pure = free("dynamical", "tonality");
  if (pure.length > 0) {
    axes.push({ low: "raw", high: "pure", moves: knobs(pure, "tonality", between(0, 1)) });
  }
  const far = free("reverb", "mix");
  if (far.length > 0) {
    axes.push({ low: "near", high: "far", moves: knobs(far, "mix", between(0, 0.7)) });
  }
  const volume = free("output", "volume");
  const loud = knobs(volume, "volume", (v) => [v * 0.4, Math.min(1, v * 1.25)]);
  axes.push({ low: "soft", high: "loud", moves: loud });

  const [x, y, ...rest] = axes.flatMap((a) => usable(doc, a, knobDefault) ?? []);
  if (x === undefined || y === undefined) return null;
  const switches: PadSwitch[] = [];
  for (const axis of rest) {
    if (switches.length === 2 || axis.high === "loud" || axis.high === "wild") continue;
    const knobsOf = axis.moves.filter((m) => m.kind === "knob");
    const first = knobsOf[0];
    if (first === undefined) continue;
    // To the end that is farther from where the first knob is now, and every knob to the same
    // end: one word must be true of them all.
    const now = own(first.box, first.param);
    const up = first.hi - now >= now - first.lo;
    const sets = knobsOf.map(({ box, param, lo, hi }) => {
      return { box, param, off: own(box, param), on: up ? hi : lo };
    });
    switches.push({ word: up ? axis.high : axis.low, sets });
  }
  return { x, y, switches };
}
