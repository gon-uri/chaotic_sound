/**
 * What an export plays on a Keyboard box that nobody played (ADR 0051): a short phrase that
 * suits the box, repeated for the length of the file. Pure, tested in
 * test/exportNotes.test.ts.
 *
 * - **Its notes** are counted from the box's own `note` (A3 unless changed), and moved by
 *   octaves into its pitch range: outside the range every key plays the same pitch.
 * - **Its style** follows the envelopes the box opens. A quick attack gets a melody of short
 *   notes (the tune of the preset audit, booth/phrase.ts); a slow one (Held Unison: two
 *   voices take a second to lock) gets few notes, each held long enough to arrive.
 */

import { type BlockJson, noteToMidi, type PatchDocument, splitRef } from "@chaotic-sound/engine";
import type { TakeKey } from "./take.ts";

/** One note of a phrase: seconds from the start of the bar, semitones from the box's note. */
interface PhraseNote {
  readonly on: number;
  readonly off: number;
  readonly step: number;
}
interface Phrase {
  readonly bar: number;
  readonly notes: readonly PhraseNote[];
}

/** On A3: A C E D C G F E, the last three overlapping (so a glide is heard). */
const MELODY: Phrase = {
  bar: 5,
  notes: [
    { on: 0, off: 0.4, step: 0 },
    { on: 0.45, off: 0.85, step: 3 },
    { on: 0.9, off: 1.3, step: 7 },
    { on: 1.35, off: 1.75, step: 5 },
    { on: 1.8, off: 2.2, step: 3 },
    { on: 2.25, off: 2.8, step: 10 },
    { on: 2.7, off: 3.25, step: 8 },
    { on: 3.15, off: 4.1, step: 7 },
  ],
};

/** An attack slower than this (seconds) asks for held notes. */
const SLOW_ATTACK = 0.3;

/** Three notes, each held for `hold` seconds, with a rest to hear it let go. */
function heldPhrase(hold: number): Phrase {
  const step = hold + 1;
  const notes = [0, 3, 7].map((s, i) => ({ on: i * step, off: i * step + hold, step: s }));
  return { bar: 3 * step, notes };
}

/** The slowest attack (seconds, spec §4.11) among the envelopes the box's gate opens. */
function slowestAttack(patch: PatchDocument, boxId: string): number {
  let slowest = 0;
  for (const c of patch.cables) {
    if (c.from !== `${boxId}.gate`) continue;
    const box = patch.blocks.find((b) => b.id === splitRef(c.to)[0]);
    if (box?.type !== "envelope") continue;
    const knob = typeof box.params?.attack === "number" ? box.params.attack : 0.25;
    slowest = Math.max(slowest, 0.001 * 10_000 ** knob);
  }
  return slowest;
}

/** A pitch parameter of the box as a MIDI number, or the box type's default. */
function midiOf(box: BlockJson, name: string, fallback: string): number {
  const v = box.params?.[name];
  return Math.round(noteToMidi(typeof v === "string" ? v : fallback));
}

/** Move `note` by octaves into [min, max]; in a range under an octave, to its nearest end. */
function intoRange(note: number, min: number, max: number): number {
  let m = note;
  while (m > max) m -= 12;
  while (m < min) m += 12;
  return Math.min(m, max);
}

function phraseFor(patch: PatchDocument, box: BlockJson, seconds: number): TakeKey[] {
  const attack = slowestAttack(patch, box.id);
  const phrase = attack > SLOW_ATTACK ? heldPhrase(Math.min(6, 2.5 * attack)) : MELODY;
  const root = midiOf(box, "note", "A3");
  const min = midiOf(box, "pitch_min", "A1");
  const max = midiOf(box, "pitch_max", "A5");
  const out: TakeKey[] = [];
  for (let t0 = 0; t0 < seconds; t0 += phrase.bar) {
    for (const n of phrase.notes) {
      const key = { blockId: box.id, note: intoRange(root + n.step, min, max) };
      out.push({ ...key, type: "noteOn", at: t0 + n.on });
      out.push({ ...key, type: "noteOff", at: t0 + n.off });
    }
  }
  return out;
}

/**
 * The phrase for every Keyboard box whose gate goes somewhere, in time order. A box whose
 * gate is loose only moves a pitch (Butterfly Sings transposes with it): without a player it
 * stays on its note, and no notes are invented for it.
 */
export function builtInPhrase(patch: PatchDocument, seconds: number): TakeKey[] {
  return patch.blocks
    .filter((b) => b.type === "keyboard" && patch.cables.some((c) => c.from === `${b.id}.gate`))
    .flatMap((b) => phraseFor(patch, b, seconds))
    .filter((k) => k.at < seconds)
    .sort((a, b) => a.at - b.at); // stable: a new key stays before the end of the old one
}
