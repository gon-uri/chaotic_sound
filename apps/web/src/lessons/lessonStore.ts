/**
 * Which lesson is open, where the learner is, and the progress of every lesson. Part of the
 * first load (the toolbar's menu reads it), so it stays small: the rail and the lessons
 * themselves load lazily.
 *
 * A lesson replaces the patch with its own. So that nothing is lost, the patch the learner
 * had before the lesson is kept aside (the "stash") and the Lessons menu can bring it back.
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { create } from "zustand";
import { usePatchStore } from "../store/patchStore.ts";
import { useCurtainStore } from "../teach/curtain.ts";
import { lessonMeta } from "./catalog.ts";
import type { Place } from "./player.ts";
import { inProgress, loadProgress, type ProgressMap, saveProgress } from "./progress.ts";

const STASH_KEY = "chaotic-sound:lesson-stash";
/** The patch as a lesson left it (JSON), to tell a lesson's patch from the learner's own. */
const LEFT_KEY = "chaotic-sound:lesson-left";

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

function readStash(): PatchDocument | null {
  try {
    const text = globalThis.localStorage?.getItem(STASH_KEY);
    return text ? (JSON.parse(text) as PatchDocument) : null;
  } catch {
    return null;
  }
}

function write(key: string, text: string | null): void {
  try {
    if (text === null) globalThis.localStorage?.removeItem(key);
    else globalThis.localStorage?.setItem(key, text);
  } catch {
    // a convenience only
  }
}

function writeStash(doc: PatchDocument | null): void {
  write(STASH_KEY, doc === null ? null : JSON.stringify(doc));
}

/**
 * Is the current patch still the one a lesson left behind (untouched since)? Then opening
 * a lesson must not stash it: the stash keeps the learner's own patch.
 */
function isLessonLeftover(doc: PatchDocument | null): boolean {
  try {
    const left = globalThis.localStorage?.getItem(LEFT_KEY);
    return left != null && left === JSON.stringify(doc);
  } catch {
    return false;
  }
}

export const useLessonStore = create<LessonState>((set, get) => ({
  active: null,
  place: { index: 0, done: [], reached: 0 },
  entry: null,
  progress: loadProgress(),
  stashed: readStash() !== null,

  open: (id, from = "saved") => {
    if (lessonMeta(id) === undefined) return;
    const { active, progress } = get();
    // Keep the learner's own patch aside, unless we come from another lesson or the patch
    // is still the one a lesson left.
    if (active === null && !isLessonLeftover(usePatchStore.getState().doc)) {
      writeStash(usePatchStore.getState().doc);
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
    if (get().active !== null) write(LEFT_KEY, JSON.stringify(usePatchStore.getState().doc));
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
    const doc = readStash();
    if (doc !== null) usePatchStore.getState().load(doc);
    writeStash(null);
    write(LEFT_KEY, null);
    set({ stashed: false, active: null, entry: null });
  },
}));
