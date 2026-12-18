/**
 * The list of lessons, as the toolbar menu and the welcome show it: a title, a one-line
 * promise and a length. Small on purpose: this file is part of the editor's first load,
 * while the lessons themselves (content/) load with the rail, on first use.
 */

import { deferred, PACK } from "../i18n/index.ts";

export interface LessonMeta {
  id: string;
  title: string;
  promise: string;
  /** About how long it takes, in minutes. */
  minutes: number;
}

const EN_LIST: readonly LessonMeta[] = [
  {
    id: "what-is-chaos",
    title: "What is chaos?",
    promise: "Two machines, one rule, a millionth apart. Hear them part.",
    minutes: 3,
  },
  {
    id: "in-tune",
    title: "Why is it in tune?",
    promise: "An attractor has no pitch. Find out how it plays a note.",
    minutes: 3,
  },
  {
    id: "section",
    title: "A section you can hear",
    promise: "Cut an orbit with a plane and turn it into a melody.",
    minutes: 4,
  },
  {
    id: "order",
    title: "Order inside chaos",
    promise: "Turn one knob slowly and find a window where chaos stops.",
    minutes: 3,
  },
  {
    id: "two-become-one",
    title: "Two become one",
    promise: "Pull one chaotic voice onto another's orbit, and let it go.",
    minutes: 4,
  },
  {
    id: "chaos-or-noise",
    title: "Chaos or noise?",
    promise: "Two melodies, one from dice, one from an orbit. Which is which?",
    minutes: 3,
  },
  {
    id: "road-to-chaos",
    title: "The road to chaos",
    promise: "Turn one knob from a steady tone into chaos, one doubling at a time.",
    minutes: 4,
  },
  // ADR 0041: mutual coupling.
  {
    id: "huygens-clocks",
    title: "Huygens' clocks",
    promise: "Two clocks that pull each other stop beating and agree on one pitch.",
    minutes: 4,
  },
  // ADR 0042: the bursting neuron.
  {
    id: "neuron",
    title: "A neuron that keeps time",
    promise: "A model nerve cell fires in bursts. Turn them into a beat.",
    minutes: 4,
  },
];

/** The list in the reader's language (the pack's words by id; English for an id it lacks). */
export const LESSON_LIST: readonly LessonMeta[] = deferred(
  EN_LIST,
  () => EN_LIST.map((l) => ({ ...l, ...PACK?.lessonList[l.id] })),
  "lesson list",
);

export function lessonMeta(id: string): LessonMeta | undefined {
  return LESSON_LIST.find((l) => l.id === id);
}
