/** Strings of the installable, offline app (see ../strings.ts for the app's own). */

import { localized } from "../i18n/index.ts";

const en = {
  updateReady: "A new version of chaotic_sound is ready. Reload the page to use it.",
} as const;

/** The type of the English table: its translations (strings.*.ts beside it) must match it. */
export type PwaStrings = typeof en;
/** The table in the reader's language (i18n/index.ts). */
export const tp = localized(en, "pwa");
