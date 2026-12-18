/**
 * UI text of the lesson rail and its live pictures. It loads with the rail (a lazy chunk),
 * so it costs nothing on the first load. The menu's text is in strings.ts.
 */

import { localized } from "../i18n/index.ts";

const en = {
  rail: (title: string) => `Lesson: ${title}`,
  kicker: (n: number, minutes: number) => `Lesson ${n} · ${minutes} min`,
  leave: "Leave",
  leaveTitle: "Leave the lesson (your place is kept)",
  back: "Back",
  next: "Next",
  skip: "Skip",
  skipTitle: "Go on without doing this step",
  finish: "Finish",
  progress: "Progress",
  stepOf: (i: number, n: number) => `Step ${i} of ${n}`,
  dotLabel: (i: number, n: number, state: string) =>
    `Step ${i} of ${n}${state ? `, ${state}` : ""}`,
  dotDone: "done",
  dotCurrent: "current",
  closingDot: "What you learned",
  waiting: "Do it on the patch: the step completes by itself.",
  done: "Done.",
  learnedTitle: "What you learned",
  nextLesson: (title: string) => `Next lesson: ${title}`,
  exhibit: "Open the exhibit",
  exhibitTitle: "The system's page: its equations, history and pictures",
  stay: "Stay and play",
  allLessons: "All lessons",

  // Live pictures.
  twinTitle: "Distance between the twins",
  twinLabel: "The distance between the two orbits over time, on a logarithmic scale",
  twinWaiting: "Press Play: the line starts with the sound.",
  twinNow: (d: string) => `Now ${d} apart.`,
  twinRate: (seconds: string) => `It grew ×10 every ${seconds} s.`,
  twinLyapunov: (measured: string, lab: string) =>
    `That is λ ≈ ${measured} per unit of Lorenz time (the lab's value here: ${lab}).`,
  twinPrevious: "faint: the last run",
  seconds: "s",
  mapTitle: "Return map: each note against the next",
  mapLabel: "Successive sampled values, each plotted against the next one",
  mapCount: (n: number) => (n === 1 ? "1 note so far" : `${n} notes so far`),
  mapCurve: "faint: where the notes can land",
  mapAxisX: "this note",
  mapAxisY: "next note",
  mapNoCable: "Plug x into the Sample & hold to start.",
  mapsLabel: (title: string, n: number) =>
    `${title}: ${n} sampled values, each plotted against the next one`,
  syncTitle: "How far the follower is from its leader",
  syncLabel:
    "The follower's lock error over the last half minute, on a logarithmic scale from 0.1 % to 100 %",
  syncLocked: "locked below this line",
  syncWaiting: "Press Play: the line starts with the sound.",
  syncNoCable: "No drive cable yet: the follower does not hear the leader.",
  syncNow: (error: string, locked: boolean) =>
    locked ? `Now ${error} apart: locked.` : `Now ${error} apart.`,
  choiceRight: "Right.",
  choiceWrong: "Not quite.",
  choiceGroup: "Your answer",
  clockTitle: "One loop against time",
  clockLabel: "The heard variable over 20 milliseconds, at the box's note and at A3",
  clockLoop: (ms: string, hz: string, note: string) => `One loop = ${ms} ms = ${hz} Hz (${note})`,
  clockSystem: (system: string, p: string, k: string) =>
    `${system}'s own time per loop: ${p}. Its clock runs ×${k}.`,
  clockReference: "dashed: A3",
  ms: "ms",
  stripTitle: "Orbit diagram",
  stripLabel: (symbol: string, value: string) =>
    `Peaks of the orbit for each position of Param; the knob is at ${symbol} = ${value}`,
  stripComputing: "Computing…",
  // The tongue (ADR 0041).
  tongueTitle: "Where two clocks keep step",
  tongueLabel: (system: string) =>
    `${system}: how far apart two voices are against how hard they pull each other; the shaded tongue is where they keep step`,
  tongueAxisX: "cents apart",
  tongueAxisY: "coupling",
  tongueInside: "in step",
  tongueSilent: "both stop",
  tongueNow: (cents: number, percent: number, state: string) =>
    `Now ${cents} ¢ apart, pulling at ${percent} %: ${state}.`,
  tongueWaiting: "Press Play: the dot shows your pair.",
  tongueNone: "No table for this system yet.",
};

/** The type of the English table: its translations (strings.*.ts beside it) must match it. */
export type RailStrings = typeof en;
/** The table in the reader's language (i18n/index.ts). */
export const rs = localized(en, "rail");
