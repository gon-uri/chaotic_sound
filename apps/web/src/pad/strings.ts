/** UI text of the Play view (ADR 0053), and the words on the pad (words.ts). */

import { localized } from "../i18n/index.ts";
import type { PadWord } from "./words.ts";

/** Every word of the vocabulary: a word without a text here does not compile. */
const words: Readonly<Record<PadWord, string>> = {
  low: "low",
  high: "high",
  calm: "calm",
  wild: "wild",
  dark: "dark",
  bright: "bright",
  raw: "raw",
  pure: "pure",
  near: "near",
  far: "far",
  dry: "dry",
  echoes: "echoes",
  slow: "slow",
  fast: "fast",
  soft: "soft",
  loud: "loud",
  short: "short",
  long: "long",
  apart: "apart",
  together: "together",
  thin: "thin",
  full: "full",
  even: "even",
  uneven: "uneven",
  order: "order",
  chaos: "chaos",
  still: "still",
  restless: "restless",
  narrow: "narrow",
  wide: "wide",
  few: "few",
  many: "many",
  muted: "muted",
  ringing: "ringing",
  smooth: "smooth",
  rough: "rough",
  steady: "steady",
  drifting: "drifting",
  octaveDown: "octave down",
  octaveUp: "octave up",
  fifthUp: "a fifth up",
  echo: "echo",
  space: "space",
  bass: "bass",
  alone: "alone",
  major: "major",
  minor: "minor",
  bounce: "bounce",
  hold: "hold",
  sharp: "sharp",
  blur: "blur",
  pulse: "pulse",
  pull: "pull",
  free: "free",
  double: "double",
  half: "half",
  glide: "glide",
};

const en = {
  // The ways in
  button: "Pad",
  buttonTitle: "Pad: play the whole patch with one finger (P)",
  loading: "Setting up the pad…",
  // The view
  region: "Play view",
  exit: "Leave the Play view",
  exitTitle: "Leave; the patch stays as it was (Esc)",
  previous: "Previous sound",
  previousTitle: "Previous sound ([)",
  next: "Next sound",
  nextTitle: "Next sound (])",
  /** The name over a patch that is not a preset. */
  yourPatch: "Your patch",
  recording: "Recording",
  home: "Home",
  homeTitle: "Back to the sound as it was made (0)",
  keep: "Keep",
  keepTitle: "Write this sound into your patch (one Undo takes it back)",
  kept: "Kept in the patch",
  switches: "Switches",
  // Before the first touch
  hintTouch: "Slide a finger",
  hintMouse: "Press and drag",
  hintStart: "The first touch starts the sound.",
  hintHome: "The ring is the sound as it was made.",
  /** On a pad that plays keys: home is a dotted line across the keys, not one place. */
  hintLine: "The dotted line is the sound as it was made.",
  // For a screen reader: the two directions, and where the light is
  across: (low: string, high: string) => `Left to right: ${low} to ${high}`,
  up: (low: string, high: string) => `Bottom to top: ${low} to ${high}`,
  atHome: "home, as it was made",
  toward: (percent: number, word: string) => `${percent} % toward ${word}`,
  switched: (word: string, on: boolean) => `${word}: ${on ? "on" : "off"}`,
  // A patch without anything to move
  nothing: "Nothing to move here",
  nothingMore:
    "This patch has no knob that is free for the pad. Add a voice, a filter or a reverb, or try the next sound.",
  back: "Back to the patch",
  words,
};

/** The type of the English table: its translations (strings.*.ts beside it) must match it. */
export type PadStrings = typeof en;
/** The table in the reader's language (i18n/index.ts). */
export const pt = localized(en, "pad");
