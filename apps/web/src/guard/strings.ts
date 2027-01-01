/** What the page says when a part of it fails (ADR 0051; see ../strings.ts for the app's). */

import { localized } from "../i18n/index.ts";

const en = {
  faceFault: "This box's own face had a fault. Its controls still work.",
  reloadBox: "Reload this box",
  /** The parts that App.tsx guards, as they start a sentence. */
  slots: {
    quickAdd: "The list of boxes",
    learn: "Learn more",
    about: "The About window",
    stage: "The Stage",
    pad: "The Play view",
    lesson: "The lesson",
    teach: "The teachers' page",
    welcome: "The welcome",
    gallery: "The gallery of sounds",
    nowPlaying: "The Now playing card",
    touch: "The touch controls",
    cables: "The light in the cables",
  },
  slotClosed: (name: string): string =>
    `${name} had a fault and closed. Your patch and the sound go on; you can open it again.`,
  slotGone: (name: string): string =>
    `${name} had a fault and went away. Your patch and the sound go on.`,
  missingFile: (name: string): string =>
    `${name} could not be downloaded. Check the network, then reload the page: your patch is saved.`,
  bringBack: "Bring it back",
  reload: "Reload the page",
  pageTitle: "The page had a fault",
  pageText: "Your patch is safe. Reload the page to go on; download the patch first to be sure.",
  pagePlaying:
    "The sound is still playing and your patch is safe. Stop the sound here, or reload the page to go on.",
  stop: "Stop the sound",
  downloadPatch: "Download my patch",
  pageAgain:
    "It happened before, so the patch itself may be the cause. You can start over with the first patch. This replaces yours: download it first.",
  startOver: "Start over",
} as const;

export type SlotName = keyof typeof en.slots;
/** The type of the English table: its translations (strings.*.ts beside it) must match it. */
export type GuardStrings = typeof en;
/** The table in the reader's language (i18n/index.ts). */
export const tg = localized(en, "guard");
