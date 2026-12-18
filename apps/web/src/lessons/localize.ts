/**
 * A lesson in another language (ADR 0030): the English lesson file with its words replaced
 * by the pack's, step by step (by step id). Everything else (the patch, targets, conditions,
 * actions) stays: a translation changes words, never what a step does. A step, button,
 * answer or map title the translation lacks keeps its English words.
 */

import type { LessonText } from "../i18n/pack.ts";
import type { Lesson, Step } from "./format.ts";

function localizeStep(step: Step, text: LessonText["steps"][string] | undefined): Step {
  if (text === undefined) return step;
  const out: Step = { ...step, text: text.text || step.text };
  if (step.after !== undefined && text.after) out.after = text.after;
  if (step.button !== undefined && text.button) {
    out.button = { ...step.button, label: text.button };
  }
  if (step.choice !== undefined && text.choice !== undefined) {
    out.choice = step.choice.map((c, i) => ({ ...c, ...text.choice?.[i] }));
  }
  if (step.widget?.kind === "returnMaps" && text.maps !== undefined) {
    const maps = step.widget.maps.map((m, i) => ({ ...m, title: text.maps?.[i] ?? m.title }));
    out.widget = { ...step.widget, maps };
  }
  return out;
}

export function localizeLesson(lesson: Lesson, text: LessonText | undefined): Lesson {
  if (text === undefined) return lesson;
  return {
    ...lesson,
    learned: text.learned || lesson.learned,
    steps: lesson.steps.map((s) => localizeStep(s, text.steps[s.id])),
  };
}
