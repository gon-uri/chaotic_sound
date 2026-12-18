/** Note names for the note picker (spec §4.2 grammar; the picker writes sharps only). */

import { midiToHz, noteToMidi } from "@chaotic-sound/engine";

/** C0 and C8: the lowest and highest notes a dynamical box accepts (spec §4.2). */
export const MIDI_MIN = 12;
export const MIDI_MAX = 108;

export const PITCH_CLASSES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;

/** MIDI number → note name with a sharp, e.g. 57 → "A3". */
export function midiToNote(midi: number): string {
  const m = Math.round(midi);
  return `${PITCH_CLASSES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;
}

/** Note name → MIDI number, or `fallback` for a name the grammar rejects. */
export function safeMidi(note: string | undefined, fallback: number): number {
  try {
    return note === undefined ? fallback : noteToMidi(note);
  } catch {
    return fallback;
  }
}

export function clampMidi(m: number): number {
  return Math.max(MIDI_MIN, Math.min(MIDI_MAX, Math.round(m)));
}

/** Frequency of a MIDI number plus cents, as the box plays it. */
export function hzOf(midi: number, cents = 0): number {
  return midiToHz(midi + cents / 100);
}

/** "220.0 Hz", "1.76 kHz": short, with about four significant digits. */
export function formatHz(hz: number): string {
  if (!Number.isFinite(hz)) return "–";
  if (hz >= 1000) return `${(hz / 1000).toFixed(2)} kHz`;
  if (hz >= 100) return `${hz.toFixed(1)} Hz`;
  return `${hz.toFixed(2)} Hz`;
}
