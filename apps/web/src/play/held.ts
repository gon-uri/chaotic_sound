/**
 * Who holds which note (pure, tested in test/play.test.ts).
 *
 * A note can be held by several *sources* at once: a computer key ("key:KeyA"), a finger or
 * the mouse on the on-screen piano ("pointer:keys1:3"), a MIDI key ("midi:0:60"). Each source
 * holds at most one note. The engine only knows notes, so a note-off is sent when the last
 * source holding that note lets go: releasing the mouse never silences a key that is still
 * down. Every function returns the new state and the messages to send, in order.
 */

export interface Hold {
  readonly blockId: string;
  readonly note: number;
}

export interface NoteMessage extends Hold {
  readonly type: "noteOn" | "noteOff";
}

export type HeldState = ReadonlyMap<string, Hold>;

export interface Step {
  readonly state: HeldState;
  readonly messages: readonly NoteMessage[];
}

const same = (a: Hold, b: Hold): boolean => a.blockId === b.blockId && a.note === b.note;

/** Is `hold` held by any source of `state`? */
function isHeld(state: HeldState, hold: Hold): boolean {
  for (const h of state.values()) if (same(h, hold)) return true;
  return false;
}

/**
 * `source` presses `hold`. If the source held another note (a finger sliding to the next
 * key), the new note goes on first and the old one is released after: a legato step, so
 * the Keyboard box glides instead of closing its gate.
 */
export function press(state: HeldState, source: string, hold: Hold): Step {
  const before = state.get(source);
  if (before !== undefined && same(before, hold)) return { state, messages: [] };
  const next = new Map(state);
  next.set(source, hold);
  const messages: NoteMessage[] = [{ type: "noteOn", ...hold }];
  if (before !== undefined && !isHeld(next, before)) messages.push({ type: "noteOff", ...before });
  return { state: next, messages };
}

/** `source` lets go of whatever it holds (nothing happens if it holds nothing). */
export function release(state: HeldState, source: string): Step {
  const before = state.get(source);
  if (before === undefined) return { state, messages: [] };
  const next = new Map(state);
  next.delete(source);
  return { state: next, messages: isHeld(next, before) ? [] : [{ type: "noteOff", ...before }] };
}

/** Release every source that passes `which` (every source by default). */
export function releaseWhere(
  state: HeldState,
  which: (source: string, hold: Hold) => boolean = () => true,
): Step {
  let s = state;
  const messages: NoteMessage[] = [];
  for (const [source, hold] of state) {
    if (!which(source, hold)) continue;
    const step = release(s, source);
    s = step.state;
    messages.push(...step.messages);
  }
  return { state: s, messages };
}

/** The notes held on one box, lowest first, each once. */
export function notesOf(state: HeldState, blockId: string): number[] {
  const notes = new Set<number>();
  for (const h of state.values()) if (h.blockId === blockId) notes.add(h.note);
  return [...notes].sort((a, b) => a - b);
}

/** Every note-on that brings an engine that forgot its keys back to `state`. */
export function resend(state: HeldState): NoteMessage[] {
  const seen: Hold[] = [];
  const out: NoteMessage[] = [];
  for (const h of state.values()) {
    if (seen.some((x) => same(x, h))) continue;
    seen.push(h);
    out.push({ type: "noteOn", ...h });
  }
  return out;
}
