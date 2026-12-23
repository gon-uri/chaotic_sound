/**
 * The patch in the browser's storage (`localStorage`: a small dictionary of strings that
 * survives closing the page), and what happens when that goes wrong (ADR 0049):
 *
 * - A saved patch the app cannot read (made by a newer version, or damaged) is kept, as the
 *   exact text, under a key of its own. The last few are kept with their dates, so a second
 *   one never replaces the first.
 * - A save that fails (storage full or blocked) is said once per visit.
 *
 * This file runs before the page has its language, so it only puts `news` in a queue;
 * editor/workNotices.ts turns it into messages.
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import type { HistoryEntry } from "./history.ts";

const PATCH_KEY = "chaotic-sound:patch";
/** "1" or "0": did the visitor change the saved patch since it was loaded? */
const EDITED_KEY = "chaotic-sound:patch-edited";
const REFUSED_KEY = "chaotic-sound:refused-patches";
/** How many unreadable patches are kept. */
export const REFUSED_KEPT = 5;

export interface RefusedCopy {
  /** When it was refused (ISO date). */
  readonly at: string;
  /** The reason, in the engine's words. */
  readonly why: string;
  /** The saved text, untouched. */
  readonly text: string;
}

export type WorkNews =
  | { readonly kind: "refused"; readonly copy: RefusedCopy }
  | { readonly kind: "saveFailed" }
  /** A load replaced a patch the visitor had changed: `entry` is the undo step back to it. */
  | { readonly kind: "replaced"; readonly entry: HistoryEntry };

let listener: ((news: WorkNews) => void) | null = null;
let waiting: WorkNews[] = [];

export function tell(news: WorkNews): void {
  if (listener) listener(news);
  else waiting.push(news);
}

/** Receive the news, first those from before anyone listened. Returns a function to stop. */
export function onWorkNews(fn: (news: WorkNews) => void): () => void {
  listener = fn;
  const missed = waiting;
  waiting = [];
  for (const n of missed) fn(n);
  return () => {
    if (listener === fn) listener = null;
  };
}

/** The saved patch's text, or null (nothing saved, or storage blocked). */
export function savedText(): string | null {
  try {
    return globalThis.localStorage?.getItem(PATCH_KEY) || null;
  } catch {
    return null;
  }
}

/** Was the saved patch changed by the visitor? Unknown (an older visit) counts as yes. */
export function savedEdited(): boolean {
  try {
    return globalThis.localStorage?.getItem(EDITED_KEY) !== "0";
  } catch {
    return true;
  }
}

let failureTold = false;

export function savePatch(doc: PatchDocument, edited: boolean): void {
  try {
    globalThis.localStorage?.setItem(PATCH_KEY, JSON.stringify(doc));
    globalThis.localStorage?.setItem(EDITED_KEY, edited ? "1" : "0");
  } catch {
    if (failureTold) return;
    failureTold = true;
    tell({ kind: "saveFailed" });
  }
}

/** Copies the storage would not take: kept at least until the page closes. */
let inMemory: RefusedCopy[] = [];

function storedCopies(): RefusedCopy[] {
  try {
    const list: unknown = JSON.parse(globalThis.localStorage?.getItem(REFUSED_KEY) ?? "[]");
    if (!Array.isArray(list)) return [];
    return list.filter((c): c is RefusedCopy => typeof c?.text === "string" && c.text !== "");
  } catch {
    return [];
  }
}

/** The unreadable patches kept, oldest first. */
export function refusedCopies(): RefusedCopy[] {
  return [...storedCopies(), ...inMemory];
}

/**
 * Keep a saved patch the app could not read. Returns true when it is safe in the storage, so
 * the saved patch may be replaced.
 */
export function keepRefused(text: string, why: string, now: Date = new Date()): boolean {
  const copy: RefusedCopy = { at: now.toISOString(), why, text };
  const others = storedCopies().filter((c) => c.text !== text); // the same text: once
  let kept = true;
  try {
    const list = [...others, copy].slice(-REFUSED_KEPT);
    globalThis.localStorage?.setItem(REFUSED_KEY, JSON.stringify(list));
  } catch {
    kept = false;
    inMemory = [...inMemory.filter((c) => c.text !== text), copy];
  }
  tell({ kind: "refused", copy });
  return kept;
}
