/** UI text of the now-playing card (ADR 0050). */

import { localized } from "../i18n/index.ts";

const en = {
  card: "Now playing",
  /** After an edit: the sound on the canvas is no longer the preset itself. */
  changed: (title: string) => `from ${title}, changed`,
  tryThis: "Try this",
  more: "More",
  less: "Less",
  /** A link to the page of the preset's system. */
  meet: (system: string) => `Meet ${system}`,
  /** Opens the Play view (ADR 0053). */
  pad: "Play it on the Pad",
  /** On a phone, in the folded card, until the visitor has opened the pad once. */
  padPeek: "Tap Pad to play it with one finger",
  previous: "Previous sound",
  next: "Next sound",
  random: "A random sound",
  fold: "Fold the card to its title",
  unfold: "Show what to try",
};

/** The type of the English table: its translations (strings.*.ts beside it) must match it. */
export type NowPlayingStrings = typeof en;
/** The table in the reader's language (i18n/index.ts). */
export const ns = localized(en, "nowPlaying");
