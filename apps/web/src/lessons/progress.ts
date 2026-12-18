/**
 * Progress per lesson, remembered in the browser (`localStorage`, a small key-value store
 * that survives reloads, like a tiny on-disk dict). Parsing is defensive: anything odd in
 * storage is ignored rather than trusted.
 */

const STORAGE_KEY = "chaotic-sound:lessons";

export interface LessonProgress {
  /** Where the learner was (a position of player.ts). */
  index: number;
  done: number[];
  reached: number;
  /** Every step that asks for something was done at least once. */
  finished: boolean;
}

export type ProgressMap = Readonly<Record<string, LessonProgress>>;

function numbers(v: unknown): number[] {
  return Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x) && x >= 0) : [];
}

function count(v: unknown): number {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : 0;
}

/** Read progress from a stored string (or anything else: the result is always valid). */
export function parseProgress(text: string | null): ProgressMap {
  if (!text) return {};
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return {};
  }
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, LessonProgress> = {};
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v === null || typeof v !== "object") continue;
    const p = v as Record<string, unknown>;
    out[id] = {
      index: count(p.index),
      done: numbers(p.done),
      reached: count(p.reached),
      finished: p.finished === true,
    };
  }
  return out;
}

export function loadProgress(): ProgressMap {
  try {
    return parseProgress(globalThis.localStorage?.getItem(STORAGE_KEY) ?? null);
  } catch {
    return {}; // storage can be unavailable (private mode)
  }
}

export function saveProgress(map: ProgressMap): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // remembering is a convenience only
  }
}

/** "In progress" for the menu: started, not finished, and not on the first step. */
export function inProgress(p: LessonProgress | undefined): boolean {
  return p !== undefined && !p.finished && p.reached > 0;
}
