/**
 * MIDI messages (pure, tested in test/play.test.ts). The browser hands each message over as
 * bytes: a status byte (the kind of message in the high four bits, the channel in the low
 * four) and its data bytes. We only need two kinds:
 *
 * - 0x9n note number, velocity: a note on (velocity 0 means note off, a common shortcut);
 * - 0x8n note number, velocity: a note off.
 *
 * Everything else (pedals, pitch bend, clock, system messages…) is ignored. The Keyboard box
 * has no velocity, so it is dropped.
 */

export interface MidiNote {
  readonly type: "noteOn" | "noteOff";
  /** MIDI number 0 … 127. */
  readonly note: number;
  /** MIDI channel 0 … 15 (shown to people as 1 … 16). */
  readonly channel: number;
}

const NOTE_OFF = 0x80;
const NOTE_ON = 0x90;

/** The note in a MIDI message, or null for any other message (or a malformed one). */
export function parseMidi(data: ArrayLike<number> | null | undefined): MidiNote | null {
  if (!data || data.length < 3) return null;
  const status = data[0]!;
  const note = data[1]!;
  const velocity = data[2]!;
  // Data bytes are 0 … 127 (their top bit is clear); a status byte has its top bit set.
  if (note > 127 || velocity > 127 || note < 0 || velocity < 0) return null;
  const kind = status & 0xf0; // `&` keeps the high four bits: the kind of message
  const channel = status & 0x0f;
  if (kind === NOTE_ON) return { type: velocity > 0 ? "noteOn" : "noteOff", note, channel };
  if (kind === NOTE_OFF) return { type: "noteOff", note, channel };
  return null;
}

/** Does this browser have Web MIDI at all? (Safari does not, for one.) */
export function midiSupported(): boolean {
  return typeof navigator !== "undefined" && "requestMIDIAccess" in navigator;
}
