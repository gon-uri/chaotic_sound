/**
 * UI text of the open Drive row (the Coupling knob, the coupled variable, the lock meter and
 * the ghost) and of the Noise and Ring modulator faces. They load with those faces (lazy
 * chunks), so this text costs nothing on the first load. The rest is in strings.ts.
 */

import { localized } from "../i18n/index.ts";
import type { HintWords } from "./lock.ts";

const en = {
  coupling: "Coupling",
  couplingTitle:
    "How hard the leader pulls this voice: κ pulls per loop (20 × Coupling²). Most pairs lock from about 30 %.",
  pulls: (k: string) => `${k} pulls/loop`,
  variable: "Variable",
  variableTitle: "The variable the leader pulls (the catalog's choice is y)",
  lock: "Lock",
  locked: "LOCKED",
  free: "free",
  lockTitle:
    "How far this voice is from the leader's orbit, on a log scale: lit when it copies the leader (error under 3 %)",
  lockLabel: (state: string, error: string) => `Lock meter: ${state}, error ${error}`,
  noSignal: "silent",
  announceLocked: (id: string) => `${id} locked onto its leader`,
  announceFree: (id: string) => `${id} let go of its leader`,
  hintTitle: "Measured at the default Param, note A3 (docs/studies/coupling.md)",
  hint: {
    locksFrom: (p: number) => `locks from about ${p} %`,
    band: (lo: number, hi: number) => `may lock between ${lo} % and ${hi} %, never above`,
    late: (p: number) => `throws the voice out below ${p} %`,
    never: "never locks",
    mirror: "sometimes onto its mirror image (the lamp stays dark)",
    tryVar: (v: string) => `try ${v}`,
    aboveDefault: (p: number) => `more than the default ${p} %`,
    fades: (lo: number, hi: number, half: number) =>
      `locks between ${lo} % and ${hi} %; from ${half} % only half the voices do`,
    escapes: "throws the voice out at any pull",
    locksAtTop: "locks only with the knob at the top",
    ownKind:
      "It follows only a leader of its own kind through Sync: any other drive keeps throwing it out, with clicks",
  } satisfies HintWords,

  // Noise.
  noiseScreen: (color: string) =>
    `The noise's spectrum: level against frequency, ${color}; the bar is the live level`,
  white: "white",
  pink: "pink",
  colorFormat: (c: number) =>
    c <= 0.005 ? "white" : c >= 0.995 ? "pink" : `${Math.round(100 * c)} % pink`,
  colorTitle: "0: white (every frequency equally loud) · 1: pink (3 dB quieter per octave)",
  randTitle: "A new random value in [0, 1) every sample (a control signal)",
  seedTitle: "The noise is the same for the same seed",
  // Ring modulator.
  ringScreen: "The input A, and A times B: the product holds the sum and difference frequencies",
  ringA: "A alone",
  ringProduct: "A × B",
  mixTitle: "0: input A alone · 1: the product 4·A·B",
};

/** The type of the English table: its translations (strings.*.ts beside it) must match it. */
export type CouplingStrings = typeof en;
/** The table in the reader's language (i18n/index.ts). */
export const cs = localized(en, "coupling");
