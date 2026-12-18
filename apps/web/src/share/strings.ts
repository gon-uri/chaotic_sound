/** UI text of the Share button, the patch links and the poster. Plain, short sentences. */

import { localized } from "../i18n/index.ts";

const en = {
  share: "Share",
  shareTitle: "Copy a link that carries this patch",
  linkLabel: "Link to this patch",
  linkLength: (n: number) => `${n.toLocaleString("en")} characters`,
  copy: "Copy",
  copied: "Link copied. Anyone who opens it gets this patch.",
  copyBlocked: "The browser did not allow copying. Select the link and copy it yourself.",
  linkHelp: "The patch travels inside the link itself: nothing is uploaded.",
  linkLoaded: "Patch loaded from the link.",
  linkFailed: (why: string) =>
    `This link's patch could not be loaded (${why}). Your saved patch is unchanged.`,
  linkTooLong: "the link is too long",
  linkTooLarge: "the patch inside is too large",
  linkBadFormat: "it is not a patch link",
  linkNewer: "it was made by a newer version of chaotic_sound",
  linkCorrupt: "the link is damaged or incomplete",
  linkNotPatch: "it does not contain a patch",
  // Poster
  poster: "Poster",
  posterTitle: "Make a large picture of this attractor to print",
  posterHeading: "Attractor poster",
  portrait: "Portrait",
  landscape: "Landscape",
  posterSize: (w: number, h: number) => `${w} × ${h} px (A4 at 300 dpi)`,
  posterMaking: "Drawing the orbit…",
  posterSave: "Save PNG",
  posterPreview: (name: string) => `Preview of the ${name} poster`,
  posterFailed: "The poster could not be drawn.",
  posterNote: "The colours follow the theme: switch to Paper for ink on paper.",
  // Words printed on the poster.
  posterEquations: "Equations",
  posterParameters: "Parameters",
  posterOrbitLabel: "Orbit",
  posterKnob: "The coloured value is the one the knob turns.",
  posterOrbitNote: (laps: number, points: number) =>
    `One orbit: ${laps} laps, ${points.toLocaleString("en")} points, computed with the same code that plays it.`,
  posterCreditRight: "Drawn by code · AGPL-3.0",
  close: "Close",
};

/** The type of the English table: its translations (strings.*.ts beside it) must match it. */
export type ShareStrings = typeof en;
/** The table in the reader's language (i18n/index.ts). */
export const ss = localized(en, "share");
