/**
 * Reading an axis of the pad: the notes of its cells, where the light stands in words, and
 * where one press of an arrow key takes it. Pure functions beside plan.ts.
 */

import { noteToMidi, type PatchDocument } from "@chaotic-sound/engine";
import { midiToNote } from "../ui/notes.ts";
import { type Axis, cellAt, homeOf, keysStay, ownValue } from "./plan.ts";

/** What an axis says: its two end words and the phrases around them, in the reader's language. */
export interface AxisWords {
  readonly low: string;
  readonly high: string;
  readonly atHome: string;
  readonly toward: (percent: number, word: string) => string;
}

/** Does this axis play a Keyboard box? */
export const playsKeys = (axis: Axis): boolean => axis.moves.some((m) => m.kind === "keys");

/**
 * Do its keys sound only while a finger is on them? Then no key is home. (On other patches the
 * keys move a tune that plays by itself: there home is the tune's own key.)
 */
export const momentary = (doc: PatchDocument, axis: Axis): boolean =>
  axis.moves.some((m) => m.kind === "keys" && !keysStay(doc, m.box));

/**
 * The note names of an axis in cells, from left to right or from bottom to top. Null: the axis
 * moves only knobs. When several voices move together, the name is the first voice's.
 */
export function cellNotes(doc: PatchDocument, axis: Axis): readonly string[] | null {
  for (const m of axis.moves) {
    if (m.kind === "keys") return m.notes.map(midiToNote);
    if (m.kind === "steps") {
      // (The last argument answers for knobs only; a note always has a default of its own.)
      const own = ownValue(doc, m.boxes[0] ?? "", "note", () => 0.5);
      if (typeof own !== "string") return null;
      const first = noteToMidi(own);
      return m.steps.map((step) => midiToNote(first + step));
    }
  }
  return null;
}

/** Where position `t` is, in words: a note, "home", or "60 % toward wild". */
export function sayPosition(
  axis: Axis,
  t: number,
  notes: readonly string[] | null,
  words: AxisWords,
): string {
  if (notes !== null) return notes[cellAt(t, notes.length)]!;
  const home = homeOf(axis);
  if (t === home) return words.atHome;
  const share = t < home ? (home - t) / home : (t - home) / (1 - home);
  return words.toward(Math.round(100 * share), t < home ? words.low : words.high);
}

const STEP = 0.05;
const FINE_STEP = 0.01;

/**
 * One press of an arrow: the middle of the next cell, or a small step along a knob's axis that
 * never jumps over home.
 */
export function stepFrom(
  axis: Axis,
  t: number,
  direction: 1 | -1,
  cells: number | null,
  fine = false,
): number {
  if (cells !== null) {
    const next = Math.max(0, Math.min(cells - 1, cellAt(t, cells) + direction));
    return (next + 0.5) / cells;
  }
  const next = Math.max(0, Math.min(1, t + direction * (fine ? FINE_STEP : STEP)));
  const home = homeOf(axis);
  const passes = (t - home) * (next - home) < 0;
  return passes || Math.abs(next - home) < 1e-9 ? home : next;
}
