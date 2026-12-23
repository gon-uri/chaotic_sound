/**
 * The notes last played, kept in memory so that a WAV export can play them again (ADR 0051).
 * Pure: play/performer.ts feeds it, audio/exportWav.ts reads it, test/exportNotes.test.ts
 * tests it.
 *
 * This is performance state, like the held keys: never in the patch, never saved, and gone
 * when another patch is loaded.
 *
 * A **take** is what was played without a long rest: it begins at the first key after a Stop,
 * or after REST_MS with no key down, and keeps its last KEEP_MS. So an export has what the
 * visitor just played, not something they tried before it.
 */

import type { NoteMessage } from "./held.ts";

/** Only the last minute of a take is kept. */
export const KEEP_MS = 60_000;
/** So long with no key down: the next key starts a new take. */
export const REST_MS = 15_000;

/** A key event and when it happened, in milliseconds (`performance.now()`). */
export interface PlayedKey extends NoteMessage {
  readonly at: number;
}

/** The same with the time in seconds from the first note. */
export interface TakeKey extends NoteMessage {
  readonly at: number;
}

const idOf = (m: { blockId: string; note: number }): string => `${m.blockId}:${m.note}`;

export class TakeLog {
  private keys: PlayedKey[] = [];
  /** The notes down now: "box:note" → the message that ends it. */
  private readonly down = new Map<string, NoteMessage>();
  private stopped = false;

  record(message: NoteMessage, at: number): void {
    const id = idOf(message);
    if (message.type === "noteOn") {
      const last = this.keys.at(-1);
      const rested = last !== undefined && this.down.size === 0 && at - last.at >= REST_MS;
      if (rested || this.stopped) this.keys = [];
      this.stopped = false;
      this.down.set(id, { ...message, type: "noteOff" });
    } else if (!this.down.delete(id)) {
      return; // the end of a note we did not see begin
    }
    this.keys.push({ ...message, at });
    // Forget what is more than a minute older than the newest key (amortized: rarely long).
    const old = this.keys.findIndex((k) => at - k.at <= KEEP_MS);
    if (old > 0) this.keys.splice(0, old);
  }

  /** The engine let go of every key (Stop, or a reload): the notes end here. */
  lift(at: number): void {
    for (const off of [...this.down.values()]) this.record(off, at);
  }

  /** The visitor pressed Stop: the next key begins a new take (this one can be exported). */
  stop(at: number): void {
    this.lift(at);
    this.stopped = true;
  }

  /** Another patch: what was played belonged to the old one. */
  clear(): void {
    this.keys = [];
    this.down.clear();
    this.stopped = false;
  }

  /**
   * The take on the boxes `blockIds`, in seconds, its first note at 0. Empty if nothing was
   * played on them. A key still down at `now` ends there.
   */
  read(blockIds: ReadonlySet<string>, now: number): TakeKey[] {
    const held = [...this.down.values()].map((off): PlayedKey => ({ ...off, at: now }));
    const mine = [...this.keys, ...held].filter((k) => blockIds.has(k.blockId));
    // Ends whose beginning was forgotten (older than a minute) may come first: skip them.
    const first = mine.findIndex((k) => k.type === "noteOn");
    if (first < 0) return [];
    const t0 = mine[first]!.at;
    return mine.slice(first).map((k) => ({ ...k, at: (k.at - t0) / 1000 }));
  }
}
