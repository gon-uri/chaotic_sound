/**
 * "What this is" for every patch in the booth, so the owner can judge a sound against its
 * purpose: the words a visitor reads next to it (English; the booth is a developer page).
 *  - a preset or a demo: its gallery card (title, description, "try this": presets/meta.ts);
 *  - a lesson's patch: the lesson's title and promise (lessons/catalog.ts) and what the
 *    learner does in its first steps (lessons/content/), with a link that opens the lesson.
 */

import { LESSON_LIST } from "../lessons/catalog.ts";
import { EN_LESSONS } from "../lessons/content/index.ts";
import { PRESET_META } from "../presets/meta.ts";
import type { Group } from "./data.ts";

export interface About {
  /** The title the visitor sees (null: the gallery has no card for it). */
  title: string | null;
  /** One line: what it is (a lesson: its promise). */
  description: string;
  /** Presets and demos: the gallery's "try this". */
  tryThis: string | null;
  /** Lessons: the first steps, as the learner reads them. */
  steps: string[];
  /** Lessons: the address that opens the lesson in the editor. */
  link: string | null;
}

/** How many of a lesson's first steps the booth shows. */
const FIRST_STEPS = 3;

export const LESSON_NOTE = "A lesson's starting sound: plain on purpose, the learner changes it.";

export function aboutPatch(group: Group, name: string): About {
  if (group === "lesson") {
    // Lesson ids use hyphens, their patch files underscores (road-to-chaos, road_to_chaos).
    const id = name.replace(/_/g, "-");
    const meta = LESSON_LIST.find((l) => l.id === id);
    const lesson = EN_LESSONS[id];
    return {
      title: meta?.title ?? null,
      description: meta?.promise ?? "",
      tryThis: null,
      steps: (lesson?.steps ?? []).slice(0, FIRST_STEPS).map((s) => s.text),
      link: lesson === undefined ? null : `/?lesson=${id}`,
    };
  }
  const meta = PRESET_META.find((m) => m.file === name);
  if (meta === undefined) {
    return {
      title: null,
      description:
        "No gallery card (presets/meta.ts has no entry): the gallery shows it with its file name only.",
      tryThis: null,
      steps: [],
      link: null,
    };
  }
  return {
    title: meta.title,
    description: meta.description,
    tryThis: meta.tryThis,
    steps: [],
    link: null,
  };
}
