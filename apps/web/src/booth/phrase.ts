/**
 * The audit's key phrase (ADR 0036): what a patch that waits for keys is played, both by
 * the offline audit (scripts/audit) and by the listening booth, so the owner hears what
 * was measured.
 *
 * One bar of five seconds, repeated: eight notes around A3, 0.45 s apart:
 * A3 C4 E4 D4 C4 G4 F4 E4, each held 0.4 s (a short gap between them, so an Envelope
 * starts again), except that G4 → F4 → E4 overlap (legato: the next key goes down before
 * the last comes up, so a Keyboard's glide is heard), and E4 is held to 4.2 s; then 0.8 s
 * of release tail before the bar repeats.
 */

export interface PhraseNote {
  /** Seconds from the start of the bar. */
  on: number;
  off: number;
  /** MIDI number (A3 = 57). */
  note: number;
}

export const PHRASE_BAR_SECONDS = 5;

export const PHRASE: readonly PhraseNote[] = [
  { on: 0.1, off: 0.5, note: 57 },
  { on: 0.55, off: 0.95, note: 60 },
  { on: 1.0, off: 1.4, note: 64 },
  { on: 1.45, off: 1.85, note: 62 },
  { on: 1.9, off: 2.3, note: 60 },
  { on: 2.35, off: 2.9, note: 67 }, // held over F4: legato
  { on: 2.8, off: 3.35, note: 65 }, // held over E4: legato
  { on: 3.25, off: 4.2, note: 64 },
];

export interface ScriptedKey {
  /** Seconds from the start of the render. */
  at: number;
  type: "noteOn" | "noteOff";
  note: number;
}

/** The phrase, bar after bar, for `seconds` of sound, in time order (ons before offs). */
export function phraseEvents(seconds: number): ScriptedKey[] {
  const out: ScriptedKey[] = [];
  for (let bar = 0; bar * PHRASE_BAR_SECONDS < seconds; bar++) {
    const t0 = bar * PHRASE_BAR_SECONDS;
    for (const p of PHRASE) {
      out.push({ at: t0 + p.on, type: "noteOn", note: p.note });
      out.push({ at: t0 + p.off, type: "noteOff", note: p.note });
    }
  }
  return out.filter((e) => e.at < seconds).sort((a, b) => a.at - b.at);
}
