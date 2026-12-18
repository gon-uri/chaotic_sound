/**
 * UI text of the lessons that the first load needs: the toolbar's menu and the welcome's
 * way in. The rail's and the live pictures' text is in strings-rail.ts, which loads with
 * the rail. (The lessons' own words live in their files in content/, which are data.)
 */

import { localized } from "../i18n/index.ts";

const en = {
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
  loading: "Loading the lesson…",
};

/** The type of the English table: its translations (strings.*.ts beside it) must match it. */
export type LessonMenuStrings = typeof en;
/** The table in the reader's language (i18n/index.ts). */
export const ls = localized(en, "lessonMenu");
