/**
 * Which lesson is open, where the learner is, and the progress of every lesson. Part of the
 * first load (the toolbar's menu reads it), so it stays small: the rail and the lessons
 * themselves load lazily.
 *
 * A lesson replaces the patch with its own. So that nothing is lost, the patch the learner
 * had before the lesson is kept aside (the "stash") and the Lessons menu can bring it back.
 */

import { normalizePatch, type PatchDocument } from "@chaotic-sound/engine";
import { create } from "zustand";
import { usePatchStore } from "../store/patchStore.ts";
import { useCurtainStore } from "../teach/curtain.ts";
import { lessonMeta } from "./catalog.ts";
import type { Place } from "./player.ts";
import { inProgress, loadProgress, type ProgressMap, saveProgress } from "./progress.ts";

const STASH_KEY = "chaotic-sound:lesson-stash";
/**
 * Tells a lesson's patch from the learner's own, also after a reload (when the patch store
 * no longer knows where its patch came from). Absent: the patch is the learner's. `RUNNING`:
 * a lesson has it. Otherwise the patch as the lesson left it (JSON): if it is different now,
 * the learner went on working on it.
 */
const LEFT_KEY = "chaotic-sound:lesson-patch";
/** Its older form, which stayed when another patch was loaded: it counts only if it matches. */
const OLD_LEFT_KEY = "chaotic-sound:lesson-left";
const RUNNING = "running";

export interface LessonState {
  /** The open lesson's id, or null. */
  active: string | null;
  place: Place;
  /**
   * How the rail must start the open lesson: "fresh" runs the first step (which loads the
   * lesson's patch), "resume" rebuilds the patch of the saved step. Null once started.
   */
  entry: "fresh" | "resume" | null;
  progress: ProgressMap;
  /** Is there a patch from before a lesson to bring back? */
  stashed: boolean;
  open: (id: string, from?: "start" | "saved") => void;
  leave: () => void;
  setPlace: (place: Place, finished?: boolean) => void;
  started: () => void;
  restoreStash: () => void;
}

/**
 * A text in the browser's storage, with a copy in memory: when the storage is full or
 * blocked, "bring back my patch" still works until the page closes.
 */
class SavedText {
  private readonly key: string;
  private text: string | null = null;

  constructor(key: string) {
    this.key = key;
    try {
      this.text = globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      // storage blocked: only the memory
    }
  }

  get(): string | null {
    return this.text;
  }

  set(text: string | null): void {
    this.text = text;
    try {
      if (text === null) globalThis.localStorage?.removeItem(this.key);
      else globalThis.localStorage?.setItem(this.key, text);
    } catch {
      // the copy in memory is there
    }
  }
}

const stash = new SavedText(STASH_KEY);
const left = new SavedText(LEFT_KEY);

const currentText = (): string => JSON.stringify(usePatchStore.getState().doc);

// The page was closed or reloaded in the middle of a lesson: the saved patch is the lesson's.
if (left.get() === RUNNING) left.set(currentText());
const oldLeft = new SavedText(OLD_LEFT_KEY);
if (left.get() === null && oldLeft.get() === currentText()) left.set(oldLeft.get());
oldLeft.set(null);

/** The stash that is on its way back to the canvas (its systems may have to download). */
let returning: string | null = null;

/**
 * Whose is the patch on the canvas? "lesson": a lesson's, untouched since it was left (or the
 * lesson runs). "changed": the learner went on with a lesson's patch. "own": the learner's.
 */
function whose(active: string | null): "lesson" | "changed" | "own" {
  const { source } = usePatchStore.getState();
  if (source?.kind === "lesson" && active !== null) return "lesson";
  if (left.get() === null) return "own";
  return left.get() === currentText() ? "lesson" : "changed";
}

export const useLessonStore = create<LessonState>((set, get) => ({
  active: null,
  place: { index: 0, done: [], reached: 0 },
  entry: null,
  progress: loadProgress(),
  stashed: stash.get() !== null,

  open: (id, from = "saved") => {
    if (lessonMeta(id) === undefined) return;
    const { active, progress } = get();
    const patch = usePatchStore.getState();
    const kind = whose(active);
    returning = null;
    // A changed lesson patch goes into the undo history: the stash stays what it was, the
    // patch from before the lessons.
    if (kind === "changed") patch.adopt();
    // Keep the learner's own patch aside. One they did not change (a preset only looked at)
    // never takes the place of one that is there: a preset can be opened again, work cannot.
    if (stash.get() === null ? kind !== "lesson" : kind === "own" && patch.edited) {
      stash.set(currentText());
      set({ stashed: true });
    }
    // A lesson starts with the wiring shown; a step that wants the curtain drops it.
    useCurtainStore.getState().lift(false);
    const saved = progress[id];
    const resume = from === "saved" && inProgress(saved) && saved !== undefined;
    set({
      active: id,
      place: resume
        ? { index: saved.index, done: saved.done, reached: saved.reached }
        : { index: 0, done: saved?.done ?? [], reached: 0 },
      entry: resume ? "resume" : "fresh",
    });
  },

  leave: () => {
    // Leaving a lesson reveals whatever it hid (with the covers rolling up, the reveal).
    useCurtainStore.getState().lift();
    if (whose(get().active) === "lesson") left.set(currentText());
    set({ active: null, entry: null });
  },

  setPlace: (place, finished) => {
    const { active, progress } = get();
    if (active === null) return;
    const before = progress[active];
    const next: ProgressMap = {
      ...progress,
      [active]: {
        index: place.index,
        done: [...place.done],
        reached: place.reached,
        finished: finished === true || before?.finished === true,
      },
    };
    saveProgress(next);
    set({ place, progress: next });
  },

  started: () => set({ entry: null }),

  restoreStash: () => {
    useCurtainStore.getState().lift(false);
    const text = stash.get();
    // Work done on a lesson's patch after leaving it stays one Undo away.
    if (whose(get().active) === "changed") usePatchStore.getState().adopt();
    set({ active: null, entry: null });
    if (text === null) return;
    let doc: PatchDocument;
    try {
      doc = normalizePatch(JSON.parse(text) as PatchDocument);
    } catch (e) {
      usePatchStore.setState({ error: (e as Error).message }); // the stash stays
      return;
    }
    returning = JSON.stringify(doc);
    usePatchStore.getState().load(doc, null, true); // the stash is let go when it is here
  },
}));

usePatchStore.subscribe((now, before) => {
  // The stash is on the canvas. Not before: its systems may fail to download.
  if (now.loads !== before.loads && returning !== null && returning === JSON.stringify(now.doc)) {
    returning = null;
    stash.set(null);
    left.set(null);
    useLessonStore.setState({ stashed: false });
    return;
  }
  if (now.source === before.source) return;
  // Another patch: note whether it is a lesson's.
  const { active } = useLessonStore.getState();
  if (now.source?.kind !== "lesson") left.set(null);
  else left.set(active === null && !now.edited ? JSON.stringify(now.doc) : RUNNING);
});
