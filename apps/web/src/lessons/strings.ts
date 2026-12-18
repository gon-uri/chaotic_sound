/**
 * UI text of the lessons: the menu, the welcome's way in, the rail and the live pictures.
 * (The lessons' own words live in their files in content/, which are data.)
 */

export const ls = {
  button: "Lessons",
  buttonTitle: "Guided lessons: short stories that play the patch with you",
  menuLabel: "Lessons",
  minutes: (n: number) => `${n} min`,
  finished: "done",
  finishedLabel: "finished",
  resumeAt: (step: number) => `continue at step ${step}`,
  restore: "Bring back the patch from before the lesson",
  replaceNote: "A lesson replaces the patch; the menu can bring yours back.",

  entry: "New to chaos? Take the three-minute tour",
  entryTitle: "A guided lesson: hear the butterfly effect with your own hands",
  entryKicker: "Start here",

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
  loading: "Loading the lesson…",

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
};
