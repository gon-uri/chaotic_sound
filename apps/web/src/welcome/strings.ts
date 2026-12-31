/** UI text of the welcome. Plain, short sentences for both audiences. */

import { localized } from "../i18n/index.ts";

const en = {
  title: "Chaotic Sound",
  lead: "A synthesizer whose voices are chaotic equations from the history of science, each tuned to a musical note.",
  sub: "Weather, a circuit, a dynamo, a pendulum: press one and listen.",
  featuredLabel: "Press one to hear it, or to play it",
  play: "Play",
  /** On a card whose patch waits for keys: it loads, arms its keyboard and waits. */
  playKeys: "Play it with A S D F…",
  how: "How it works",
  steps: [
    {
      title: "Boxes",
      text: "A Dynamical box solves a chaotic system in real time and plays it as a note. Other boxes move, mix and shape the sound.",
    },
    {
      title: "Cables",
      text: "Cables carry signals from box to box: warm for audio, dashed and cool for control.",
    },
    {
      title: "Knobs",
      text: "A knob changes the equations. Turn Param and the attractor, and its timbre, change shape.",
    },
  ],
  waysOut: "Other ways to start",
  start: "Start with one voice",
  startTitle: "A single Rössler voice, ready to play",
  browse: (n: number) => `All ${n} presets`,
  allLabel: "Every preset",
  /** Back to the patch on the canvas. */
  own: "Continue with your patch",
  atlas: "Atlas of attractors",
  never: "Don't show again",
  close: "Close the welcome",
};

/** The type of the English table: its translations (strings.*.ts beside it) must match it. */
export type WelcomeStrings = typeof en;
/** The table in the reader's language (i18n/index.ts). */
export const ws = localized(en, "welcome");
