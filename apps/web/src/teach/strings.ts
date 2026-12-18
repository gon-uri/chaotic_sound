/**
 * The teachers' page's own words (its headings, buttons and labels). They load with the page
 * (a lazy chunk), so they are not part of the language pack: the page picks the English
 * table or the Spanish one (strings.es.ts) itself, once it knows the reader's language
 * (TeachPage.tsx `loadTeachWords`). The plans' words are in content/.
 */

const en = {
  page: "For teachers",
  pageIntro:
    "Everything to run a class with the app: a plan for each lesson, a worksheet to print for the students, and a course that puts the lessons in order.",
  close: "Back to the app",
  nav: "Plans",
  course: "The course",
  print: "Print",
  printTitle: "Print this plan and its worksheet (A4 or US Letter)",
  printSheet: "Print the worksheet only",
  printSheetTitle: "One page per student",
  printCourse: "Print the course",
  lessonN: (n: number) => `Lesson ${n}`,
  minutes: (n: number) => `${n} min`,
  classMinutes: (n: number) => `${n} minutes in class`,
  openLesson: "Open the lesson",
  openLessonTitle: "Leaves this page and starts the lesson in the editor",
  plan: "Plan",
  address: "Address for the class",
  goal: "At the end of the class, they will have understood",
  audience: "Who it suits",
  prior: "What they should already know",
  room: "What you need in the room",
  projector: "With a projector",
  pairs: "One device per pair",
  timeline: "Timeline",
  steps: "The lesson, step by step",
  stepsOf: (from: number, to: number) => (from === to ? `Step ${from}` : `Steps ${from}–${to}`),
  onScreen: "On screen",
  do: "Do",
  ask: "Ask first",
  expect: "Expect",
  wrong: "The usual wrong idea",
  meet: "Meet it",
  extension: "For a fast group",
  checks: "Check understanding",
  answer: "Answer",
  picture: "The key picture",
  computing: "Computing the picture with the engine…",
  pictureFailed: "The picture could not be computed (the system's tables did not download).",
  retry: "Try again",
  worksheet: "Worksheet",
  name: "Name",
  date: "Date",
  predict: "Before: predict",
  draw: "Draw",
  questions: "After: questions",
  open: "Open in a browser:",
  path: "The path",
  cuts: "Two ways to cut it",
  stress: "What to stress",
  discussion: "Discussion",
  total: (n: number) => `${n} min in all`,
};

/** The type of the English table: its Spanish twin (strings.es.ts) must match it. */
export type TeachStrings = typeof en;
export const EN_STRINGS: TeachStrings = en;
