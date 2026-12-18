/**
 * The computer keyboard as a piano (pure, tested in test/play.test.ts).
 *
 * The usual "tracker" layout: the middle row of letters is the white keys (A = C, S = D,
 * D = E, F = F, G = G, H = A, J = B, K = the next C, L, ;, '), and the row above holds the
 * black keys where they sit on a piano (W = C#, E = D#, T = F#, Y = G#, U = A#, O, P).
 * Z and X move the whole keyboard an octave down and up.
 *
 * Keys are named by `KeyboardEvent.code`, the *physical* key ("KeyA"), not by the letter it
 * types (`key`), so the piano keeps its shape on AZERTY or QWERTZ keyboards too.
 */

/** Semitones above the C of the current octave, by physical key. */
export const KEY_SEMITONES: Readonly<Record<string, number>> = {
  KeyA: 0,
  KeyW: 1,
  KeyS: 2,
  KeyE: 3,
  KeyD: 4,
  KeyF: 5,
  KeyT: 6,
  KeyG: 7,
  KeyY: 8,
  KeyH: 9,
  KeyU: 10,
  KeyJ: 11,
  KeyK: 12,
  KeyO: 13,
  KeyL: 14,
  KeyP: 15,
  Semicolon: 16,
  Quote: 17,
};

/** The octave keys: Z down, X up. */
export const OCTAVE_DOWN = "KeyZ";
export const OCTAVE_UP = "KeyX";

/** The octave of the A key (C3 = MIDI 48), and the range Z and X can reach. */
export const DEFAULT_OCTAVE = 3;
export const MIN_OCTAVE = 0;
export const MAX_OCTAVE = 8;

/** The MIDI number a key plays at `octave` (A plays C of that octave), or null. */
export function noteForKey(code: string, octave: number): number | null {
  const semitone = KEY_SEMITONES[code];
  if (semitone === undefined) return null;
  const midi = 12 * (octave + 1) + semitone;
  return midi >= 0 && midi <= 127 ? midi : null;
}

/** The octave after pressing Z or X (unchanged for any other key), kept in range. */
export function shiftOctave(code: string, octave: number): number {
  const next = code === OCTAVE_DOWN ? octave - 1 : code === OCTAVE_UP ? octave + 1 : octave;
  return Math.max(MIN_OCTAVE, Math.min(MAX_OCTAVE, next));
}

/**
 * Is this physical key one the armed keyboard owns? Every letter is (so the editor's
 * one-letter shortcuts stay quiet while playing), and so are ; and '.
 */
export function isPlayingKey(code: string): boolean {
  return code.startsWith("Key") || code in KEY_SEMITONES;
}
