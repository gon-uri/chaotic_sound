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
import { lessonMeta } from "./catalog.ts";
import type { Place } from "./player.ts";
import { inProgress, loadProgress, type ProgressMap, saveProgress } from "./progress.ts";

const STASH_KEY = "chaotic-sound:lesson-stash";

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

function writeStash(doc: PatchDocument | null): void {
  try {
    if (doc === null) globalThis.localStorage?.removeItem(STASH_KEY);
    else globalThis.localStorage?.setItem(STASH_KEY, JSON.stringify(doc));
  } catch {
    // a convenience only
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
    // Keep the learner's own patch aside, unless we come from another lesson.
    if (active === null) {
      writeStash(usePatchStore.getState().doc);
      set({ stashed: true });
    }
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

  leave: () => set({ active: null, entry: null }),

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
    const doc = readStash();
    if (doc !== null) usePatchStore.getState().load(doc);
    writeStash(null);
    set({ stashed: false, active: null, entry: null });
  },
}));
