/** Strings of the editor's safety and comfort work (ADR 0049). Spanish: strings.es.ts. */

import { localized } from "../i18n/index.ts";

const en = {
  // Work is never lost
  replaced: "Your patch is one Undo away",
  undo: "Undo",
  refused: "Your saved patch could not be read (it may come from a newer version). A copy is kept.",
  refusedDownload: "Download it",
  /** In the File menu, one line per copy. */
  refusedItem: (date: string) => `Unreadable patch, ${date}`,
  saveFailed:
    "This browser cannot save your patch (its storage is full or blocked). Save it to a file.",
  saveFile: "Save to a file",
  // A cable dropped on a box
  choosePort: (n: number) => `Choose: ${n} ports`,
  noInputs: (box: string) => `${box} has no inputs`,
  noOutputs: (box: string) => `${box} has no outputs`,
  noAudio: (box: string) => `${box} has no port for a sound cable`,
  noControl: (box: string) => `${box} has no port for a control cable`,
  startTaken: (port: string) => `${port} already has a cable. Remove it first.`,
  taken: (box: string) => `The inputs of ${box} that fit already have a cable`,
  already: (box: string) => `This cable to ${box} is already there`,
  // A box put into a cable
  intoCable: (from: string, to: string) => `Put a box between ${from} and ${to}`,
  noneFitsCable: "No box fits into this cable",
  through: (input: string, output: string) => `In: ${input} · Out: ${output}`,
} as const;

/** The type of the English table: its translations (strings.*.ts beside it) must match it. */
export type EditingStrings = typeof en;
/** The table in the reader's language (i18n/index.ts). */
export const eds = localized(en, "editing");
