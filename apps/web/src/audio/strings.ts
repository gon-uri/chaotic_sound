/** What an export says when it is done (see ../strings.ts for the app's own strings). */

import { localized } from "../i18n/index.ts";

const en = {
  withYourNotes: "It plays the notes you last played.",
  withPhrase: "You had not played yet, so it plays a short built-in phrase.",
  silent:
    "Nothing was saved: the export is silent. Is a box muted, a cable missing, or Volume at zero?",
  saveAnyway: "Save it anyway",
} as const;

/** The type of the English table: its translations (strings.*.ts beside it) must match it. */
export type ExportStrings = typeof en;
/** The table in the reader's language (i18n/index.ts). */
export const ex = localized(en, "exporting");
