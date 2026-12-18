/**
 * The lesson player's logic, without React: where the learner is, what Back and Next do,
 * which actions a step runs, and what has to be replayed to rebuild the patch of a step.
 * The rail (Rail.tsx) is a thin shell around these functions.
 *
 * Positions: steps 0 … n−1 are the lesson's steps; position n is the closing card (what
 * was learned, and where to go next). So a lesson of n steps has n + 1 positions.
 */

import { type Action, changesPatch, type Lesson } from "./format.ts";

type CurtainAction = Extract<Action, { do: "curtain" }>;

export interface Place {
  /** The position: a step index, or `steps.length` for the closing card. */
  index: number;
  /** Steps whose condition was met (or that were read, for steps without one). */
  done: readonly number[];
  /** The furthest position reached: the progress line lets the learner jump back to any. */
  reached: number;
}

export function positions(lesson: Lesson): number {
  return lesson.steps.length + 1;
}

export function isClosing(lesson: Lesson, index: number): boolean {
  return index >= lesson.steps.length;
}

export function clampIndex(lesson: Lesson, index: number): number {
  return Math.max(0, Math.min(positions(lesson) - 1, Math.round(index)));
}

export function startPlace(): Place {
  return { index: 0, done: [], reached: 0 };
}

/** Go to a position (Back, Next, a dot of the progress line). Every step can be revisited. */
export function goTo(lesson: Lesson, place: Place, index: number): Place {
  const i = clampIndex(lesson, index);
  return { ...place, index: i, reached: Math.max(place.reached, i) };
}

/**
 * Next: a step without a condition counts as done once the learner moves on; a step with
 * one (or with a choice) stays undone when skipped (the progress line shows it hollow).
 */
export function next(lesson: Lesson, place: Place): Place {
  const step = lesson.steps[place.index];
  const read = step !== undefined && step.until === undefined && step.choice === undefined;
  const marked = read ? markDone(place, place.index) : place;
  return goTo(lesson, marked, place.index + 1);
}

export function back(lesson: Lesson, place: Place): Place {
  return goTo(lesson, place, place.index - 1);
}

export function markDone(place: Place, index: number): Place {
  if (place.done.includes(index)) return place;
  return { ...place, done: [...place.done, index].sort((a, b) => a - b) };
}

/** Does the step ask the learner for something (a condition to meet, or a choice to make)? */
export function asks(step: { until?: unknown; choice?: unknown }): boolean {
  return step.until !== undefined || step.choice !== undefined;
}

/** Has the learner done every step that asks for something? (The lesson counts as finished.) */
export function allDone(lesson: Lesson, place: Place): boolean {
  return lesson.steps.every((s, i) => !asks(s) || place.done.includes(i));
}

/** The actions a step runs when the learner arrives on it. */
export function enterActions(lesson: Lesson, index: number): readonly Action[] {
  return lesson.steps[index]?.enter ?? [];
}

/** Does the lesson use the curtain anywhere (teach/curtain.ts)? */
export function usesCurtain(lesson: Lesson): boolean {
  return lesson.steps.some((s) => (s.enter ?? []).some((a) => a.do === "curtain"));
}

/**
 * The curtain as step `index` expects it: the last curtain action of the steps up to it and
 * including it; lifted when there is none. Null when the lesson never uses the curtain.
 */
export function curtainAt(lesson: Lesson, index: number): CurtainAction | null {
  if (!usesCurtain(lesson)) return null;
  let found: CurtainAction = { do: "curtain", down: false };
  for (let i = 0; i <= Math.min(index, lesson.steps.length - 1); i++) {
    for (const a of lesson.steps[i]!.enter ?? []) if (a.do === "curtain") found = a;
  }
  return found;
}

/**
 * The actions that rebuild the patch of step `index` from scratch: the lesson's patch, then
 * every patch change of the steps before it and of the step itself, in order. Used when a
 * lesson resumes, or when the learner jumps to a step, so the patch matches the text.
 * Sound and views (play, stop, Stage, exhibit) are not replayed.
 */
export function setupActions(lesson: Lesson, index: number): Action[] {
  const out: Action[] = [{ do: "load" }];
  for (let i = 0; i <= Math.min(index, lesson.steps.length - 1); i++) {
    for (const a of lesson.steps[i]!.enter ?? []) {
      if (changesPatch(a) && a.do !== "load") out.push(a);
    }
  }
  // The curtain as the step expects it (a view, not a patch change, but the step's text
  // relies on it).
  const curtain = curtainAt(lesson, index);
  if (curtain !== null) out.push(curtain);
  return out;
}

/**
 * The actions to run when the learner arrives on step `index` from another position: the
 * step's own, except the curtain, which is put as the step expects it whatever the way in
 * (going Back over a step that lifted it drops it again).
 */
export function arriveActions(lesson: Lesson, index: number): Action[] {
  const own = enterActions(lesson, index).filter((a) => a.do !== "curtain");
  const curtain = curtainAt(lesson, index);
  return curtain === null ? own : [...own, curtain];
}
