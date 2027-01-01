/** Every string of the Stage, in one place (see ../strings.ts for the app's own). */

import { localized } from "../i18n/index.ts";

const en = {
  button: "Stage",
  buttonTitle: "Stage: every voice's orbit in 3D, full screen (S)",
  region: "Stage: the live orbits of the patch",
  play: "Play",
  stop: "Stop",
  elapsed: "Elapsed time",
  scope: "Master output",
  labelsOn: "Hide labels and controls (H)",
  fullscreen: "Full screen (F)",
  exitFullscreen: "Leave full screen (F)",
  exit: "Leave the Stage (S or Esc)",
  padTitle: "Play this with one finger: the Pad (P)",
  focusAll: "All voices",
  focusHint: "← → one voice at a time",
  hintPlay: "Press Space to play",
  hintPlayTouch: "Tap ▶ to play",
  hintTouch: "One finger turns the view · two fingers pinch to zoom · × leaves",
  hintKeys:
    "S or Esc leave · H hides the labels · F full screen · ← → one voice at a time · P plays",
  empty: "No orbits to show yet.",
  emptyMore: "Add a Dynamical box to the patch, and its attractor will appear here.",
  loading: "Setting up the stage…",
  drawing: "Drawing",
  drawingHint: "Drawing: Light is faster on a computer without a good graphics card",
  drawAuto: "Auto",
  drawFull: "Full",
  drawLight: "Light",
  lost: "The 3D picture stopped: this browser cannot draw it now. The sound is not affected.",
  again: "Draw it again",
} as const;

/** The type of the English table: its translations (strings.*.ts beside it) must match it. */
export type StageStrings = typeof en;
/** The table in the reader's language (i18n/index.ts). */
export const ts = localized(en, "stage");
