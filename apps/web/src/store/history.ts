/**
 * The undo history as pure functions (ADR 0049). A step is either an edit of the patch or a
 * *load* that replaced the whole patch (a preset, a file, a link, New), so loading something
 * never throws work away.
 *
 * Lessons are apart: a lesson replaces the patch many times, on its own. The history of the
 * visitor's own work is put `aside` when a lesson takes over, and comes back when they return
 * to their patch or load something else.
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import type { PatchSource } from "./patchStore.ts";

export const HISTORY_LIMIT = 100;

/** A patch with what the store knows about it. */
export interface Snapshot {
  readonly doc: PatchDocument;
  readonly source: PatchSource | null;
  /** Did the visitor change it since it was loaded? */
  readonly edited: boolean;
}

/** One undo step: the patch on the other side of it, and what kind of step it is. */
export interface HistoryEntry extends Snapshot {
  readonly step: "edit" | "load";
}

export interface History {
  readonly past: readonly HistoryEntry[];
  readonly future: readonly HistoryEntry[];
  /** The visitor's history while a lesson has the patch, or null. */
  readonly aside: readonly HistoryEntry[] | null;
}

export function samePatch(a: PatchDocument, b: PatchDocument): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

/** `past` with one more step. */
export function pushed(past: readonly HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  return [...past, entry].slice(-HISTORY_LIMIT);
}

export interface Loaded extends History {
  /** What the store must say about the new patch (a restored patch gets its source back). */
  readonly source: PatchSource | null;
  readonly edited: boolean;
  /** Did the load replace the visitor's own changes? Then they are told about Undo. */
  readonly replacedWork: boolean;
}

/**
 * The history after `next` (from `source`) replaces the patch `now`. `own`: `next` is the
 * visitor's own patch, brought back after a lesson (it counts as changed by them).
 */
export function afterLoad(
  h: History,
  now: Snapshot,
  next: PatchDocument,
  source: PatchSource | null,
  own = false,
): Loaded {
  // With nothing aside, the visitor has made the lesson's patch their own (`adopt`), or an
  // Undo led back to it: then it is a patch like any other.
  const inLesson = now.source?.kind === "lesson" && h.aside !== null;
  const fresh = { source, edited: own, replacedWork: false };
  const leaving: HistoryEntry = {
    doc: now.doc,
    source: now.source,
    edited: now.edited,
    step: "load",
  };

  if (source?.kind === "lesson") {
    // From the visitor's patch: put it aside with its history. From a lesson: it is there.
    const aside = inLesson ? (h.aside ?? []) : pushed(h.past, leaving);
    return { ...fresh, past: [], future: [], aside };
  }
  const before = inLesson ? [...(h.aside ?? []), ...h.past] : h.past;
  if (inLesson && own) {
    // "Bring back my patch" (lessons/lessonStore.ts): as if the lesson had not happened.
    const mine = h.aside?.at(-1);
    if (mine !== undefined && samePatch(mine.doc, next)) {
      return {
        past: (h.aside ?? []).slice(0, -1),
        future: [],
        aside: null,
        source: mine.source,
        edited: mine.edited,
        replacedWork: false,
      };
    }
  }
  // The same patch again (New twice, the welcome's default on a first visit): not a step.
  if (!inLesson && samePatch(now.doc, next)) {
    // Loaded without a source, it is still what it was: a preset, changed or not.
    const same = source === null ? { source: now.source, edited: now.edited || own } : {};
    return { ...fresh, ...same, past: h.past, future: h.future, aside: null };
  }
  // Code that loads patches by itself (the listening booth) leaves no trace of them. Never
  // from a lesson: the visitor's own work is aside.
  if (!inLesson && source === null && !now.edited && h.past.length === 0) {
    return { ...fresh, past: [], future: [], aside: null };
  }
  // A patch the history knows (brought back from before several lessons) keeps its source.
  const known =
    source === null ? [...before].reverse().find((e) => samePatch(e.doc, next)) : undefined;
  return {
    ...fresh,
    ...(known && { source: known.source, edited: known.edited }),
    past: pushed(before, leaving),
    future: [],
    aside: null,
    replacedWork: now.edited && !inLesson,
  };
}
