/**
 * Lesson 6, "Chaos or noise?": a deterministic orbit and independent dice can sound alike,
 * but the orbit's return map is a curve (docs/math/ and lesson 3; spec §4.12–4.15).
 *
 * One clock (a Rössler Chaos box, one loop every 0.3 s, section y at 50 %: about 3.4 notes a
 * second) samples two signals: melody A takes Noise's `rand`, a fresh uniform draw every
 * sample (spec §4.15 step 1), and melody B takes the clock's own x at each crossing.
 * The quantizers map both onto the same six notes (A3 … A4, minor pentatonic), so the two
 * voices play alike. Sampling x where y crosses its plane gives values on a thin curve when
 * each is plotted against the next (lesson 3's test; here: neighbours jump by 0.27 of the
 * spread for B and 1.2 for A). Measured in test/lessons.experiments.test.ts.
 *
 * The wiring would give the answer away (a Noise box feeds melody A), so the first step drops
 * the curtain (teach/curtain.ts, ADR 0035) with the voices' covers lettered A and B, and the
 * step that shows the maps lifts it: the reveal comes with the pictures.
 *
 * The example 22_noise_or_chaos samples Lorenz's x at its own section (x), so its high voice
 * repeats one note; this lesson uses its own patch (lessons/patches/chaos_or_noise.json).
 */

import type { Lesson } from "../format.ts";
import patch from "../patches/chaos_or_noise.json";

export const chaosOrNoise: Lesson = {
  id: "chaos-or-noise",
  patch: patch as unknown as Lesson["patch"],
  exhibit: "clock",
  next: "road-to-chaos",
  learned:
    "Chaos can sound as random as dice, yet each value follows from the one before: plot one against the next and the dice leave a cloud where chaos draws a curve.",
  steps: [
    {
      id: "a",
      text: "One clock plays two melodies, A and B, in turn; a curtain hides the wiring. Press Play and listen to melody A.",
      enter: [
        { do: "load" },
        { do: "curtain", down: true, labels: { voice_a: "A", voice_b: "B" } },
      ],
      target: { ui: "play" },
      until: { when: "played", seconds: 6 },
    },
    {
      id: "b",
      text: "Now melody B: the lesson mutes A and unmutes B. Same clock, same notes, same voice.",
      enter: [
        { do: "mute", box: "voice_a", muted: true },
        { do: "mute", box: "voice_b", muted: false },
      ],
      target: { box: "voice_b" },
      until: { when: "played", seconds: 6 },
      after: "Both wander without a tune, and neither repeats.",
    },
    {
      id: "guess",
      text: "One melody rolls fresh dice for every note (a Noise box); the other reads a chaotic orbit. Which one is the orbit?",
      choice: [
        {
          label: "Melody A",
          reply: "A is the dice. By ear the two are very hard to tell apart.",
        },
        {
          label: "Melody B",
          correct: true,
          reply: "B is the orbit. By ear the two are very hard to tell apart.",
        },
      ],
    },
    {
      id: "maps",
      text: "Look instead of listening: the curtain lifts. Each dot is one note plotted against the next, for A and for B.",
      enter: [
        { do: "mute", box: "voice_a", muted: false },
        { do: "curtain", down: false },
      ],
      until: { when: "played", seconds: 10 },
      widget: {
        kind: "returnMaps",
        maps: [
          { hold: "hold_a", title: "A: dice" },
          { hold: "hold_b", title: "B: orbit" },
        ],
      },
      after: "Two very different pictures from two similar sounds.",
    },
    {
      id: "cloud",
      target: { box: "dice" },
      text: "The dice fill their square with a cloud: one note says nothing about the next. The orbit's notes fall on a thin curve: each note decides the next.",
      widget: {
        kind: "returnMaps",
        maps: [
          { hold: "hold_a", title: "A: dice" },
          { hold: "hold_b", title: "B: orbit" },
        ],
      },
    },
    {
      id: "shape",
      text: "That is the difference between noise and deterministic chaos. Both surprise the ear, but chaos has a shape.",
      widget: {
        kind: "returnMaps",
        maps: [
          { hold: "hold_a", title: "A: dice" },
          { hold: "hold_b", title: "B: orbit" },
        ],
      },
    },
  ],
};
