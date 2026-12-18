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
    "How hard the leader pulls this voice: κ pulls per loop (20 × Coupling²). Most pairs copy from about 30 %.",
  pulls: (k: string) => `${k} pulls/loop`,
  variable: "Variable",
  variableTitle: "The variable the leader pulls (the catalog's choice is y)",
  lock: "Lock",
  locked: "LOCKED",
  free: "free",
  lockTitle:
    "How far this voice is from the leader's orbit, on a log scale: lit when it copies the leader (error under 3 %)",
  lockLabel: (state: string, error: string) => `Lock meter: ${state}, error ${error}`,
  noSignal: "–",
  announceLocked: (id: string) => `${id} locked onto its leader`,
  announceFree: (id: string) => `${id} let go of its leader`,
  // Keeping step (ADR 0041): the state of a voice against the voice that drives it.
  inStep: "in step",
  copying: "COPYING",
  silent: "silent",
  stepRow: "Step",
  stepTitle:
    "Does this voice keep step with the voice that drives it? Free: the loops slide past each other and you hear them beat. In step: they hold a fixed angle and the beating stops. Copying: the same orbit, not just the same rhythm. The pendulums are the two loops, slowed down.",
  stepLabel: (state: string, detail: string) => `Keeping step: ${state}. ${detail}`,
  announceStep: (id: string, state: string) => `${id}: ${state}`,
  /** Free, near unison: how far apart, and which way. */
  beats: (cents: number, partner: string) =>
    `beating: ${Math.abs(cents)}\u00a0¢ ${cents >= 0 ? "above" : "below"} ${partner}`,
  /** Free, near another fraction. */
  nearFraction: (fraction: string, cents: number) =>
    `near ${fraction}, ${Math.abs(cents)}\u00a0¢ off`,
  /** In step at a fraction other than 1:1. */
  stepAt: (fraction: string, partner: string) => `${fraction} with ${partner}`,
  /** In step in unison: the pitch both play. */
  bothOn: (partner: string, note: string) => `1:1 with ${partner} · both on ${note}`,
  stoppedPair: "both voices stopped: the pull holds them still (amplitude death)",
  stoppedOne: "stopped: the pull holds this voice still (amplitude death)",
  waiting: (partner: string) => `with ${partner}: press Play to compare`,
  hintMore: (p: number) => `more coupling: in step from about ${p} %`,
  hintTooFar: "too far apart to keep step: bring the notes closer",
  hintDeathFirst: (p: number) => `too far apart: from about ${p} % both stop before they keep step`,
  hintLessForSound: (p: number) => `below about ${p} % they sound again`,
  stepHintTitle:
    "From the tongue table: two voices of this system pulling each other at A3 (docs/studies/mutual-coupling.md)",
  ghostPartner: "┄ partner",
  hintTitle: "Measured at the default Param, note A3 (docs/studies/coupling.md)",
  hint: {
    locksFrom: (p: number) => `copies from about ${p} %`,
    band: (lo: number, hi: number) => `may copy between ${lo} % and ${hi} %, never above`,
    late: (p: number) => `throws the voice out below ${p} %`,
    never: "never copies",
    mirror: "sometimes onto its mirror image (the lamp stays dark)",
    tryVar: (v: string) => `try ${v}`,
    aboveDefault: (p: number) => `more than the default ${p} %`,
    fades: (lo: number, hi: number, half: number) =>
      `copies between ${lo} % and ${hi} %; from ${half} % only half the voices do`,
    escapes: "throws the voice out at any pull",
    locksAtTop: "copies only with the knob at the top",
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
