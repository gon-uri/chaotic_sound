/**
 * The teacher's plan for lesson 4, "Order inside chaos" (lessons/content/order.ts).
 *
 * Sources. Mathematics: Rössler's period-3 window (c ≈ 5.20–5.49, knob 0.21–0.27: period 3,
 * then doublings to 6 and 12, then chaos), its other wide windows near c ≈ 6.7 and 8, and the
 * likeness to one-hump maps such as the logistic map (docs/systems/rossler.md, "Periodic
 * windows" and the table of bifurcations; eleven spots of the range are not chaotic; an n-lap
 * cycle adds spectral lines at multiples of f₀/n, "What a window does to the sound"); an orbit diagram plots the maxima of the heard
 * variable for each value of the parameter. What the class hears and sees:
 * test/lessons.experiments.test.ts, "lesson 4" (chaotic up to knob 0.205; three distinct
 * maxima from 0.2125 to 0.245; six from 0.2525 to 0.2675; chaotic again from 0.2775; the
 * lesson starts at 0.18, three 1 % presses below the window). The picture: test/teach.test.ts.
 */

import type { TeachPlan } from "../format.ts";

export const plan = {
  lesson: "order",
  goal: "Inside the chaotic range of a system there are windows where the motion repeats exactly, and you can hear each one as a steady tone.",
  audience:
    "Music classes (listening for a change of colour) and mathematics or physics classes that have met the logistic map or iteration.",
  prior: "Lesson 1, or the idea that chaos never repeats. For the extension: period doubling.",
  room: {
    projector:
      "One computer, speakers and a projector, with the class listening for the moment the buzz becomes a tone. Turn it up: the change is in the colour.",
    pairs:
      "One device per pair with headphones: finding the window by ear, with the arrow keys, is the game.",
  },
  timeline: [
    { minutes: 3, what: "Play the raw buzz; read the orbit diagram." },
    { minutes: 6, what: "Hunt for the window by ear, one 1 % step at a time." },
    { minutes: 4, what: "Keep turning: three, six, twelve, chaos." },
    { minutes: 2, what: "The whole range: other windows." },
    { minutes: 3, what: "Check questions." },
  ],
  moments: [
    {
      covers: ["play", "diagram"],
      do: "Play the raw voice (Tonality at 0) and point at the strip: for each position of Param, the peaks the orbit visits.",
      ask: "Where on the strip do you expect the sound to be steady, and where rough?",
      expect: "A smear means chaos (rough); a few dots mean the orbit repeats (steady).",
      wrong: "Each dot is a note of a melody.",
      meet: "Each column is one position of the knob held still. The dots are the heights of the loops the orbit keeps visiting there.",
    },
    {
      covers: ["find"],
      do: "Students turn Param up with the arrow keys, 1 % at a time, and stop as soon as they hear a steady tone.",
      ask: "How will you know you are in the window: what will change in the sound?",
      expect:
        "The buzz turns into a steady tone after three or four presses. The strip's marker sits on three dots: the orbit repeats every three loops.",
      wrong: "Chaos fades gradually into order.",
      meet: "Go back and forth over the edge: one step of the knob switches between chaos and a repeating orbit.",
    },
    {
      covers: ["double"],
      do: "Keep turning slowly through the top of the window.",
      ask: "What do you predict after the window: more order, or chaos again?",
      expect:
        "Near the top the cycle doubles, three loops, then six, then twelve, and then chaos comes back.",
      wrong: "Once order is found, it stays.",
      meet: "Show the strip: the three branches split in two, and again, and smear. The same doubling happens in the logistic map.",
    },
    {
      covers: ["more"],
      do: "Show the whole range of the knob on the strip.",
      ask: "Are there other windows?",
      expect: "Two more wide ones, near c = 6.7 and c = 8, and others too thin to find by hand.",
      wrong: "The window is a special trick of this patch.",
      meet: "Rössler's range has eleven spots that are not chaotic; most are too thin to land on by hand. Finding them is what the orbit diagram is for.",
    },
  ],
  extension:
    "Turn Tonality up to 1 and find the window again. Is it easier or harder to hear, and why? Then hunt the window near c = 6.7 (knob 0.53–0.55).",
  checks: [
    {
      q: "What does a column of the orbit diagram show?",
      a: "For one position of Param, the heights of the peaks the orbit keeps visiting: a few dots if it repeats, a smear if it is chaotic.",
    },
    {
      q: "Inside the window, how often does the orbit repeat?",
      a: "Every three loops at first; near the top every six, then twelve, then chaos again.",
    },
    {
      q: "Why does the sound become steady in the window?",
      a: "A motion that repeats exactly has a spectrum of sharp lines (here at multiples of a third of the note's frequency), so the irregular breathing of the sound stops.",
    },
  ],
  picture: {
    caption:
      "The orbit diagram of the lesson's voice over the knob from 12 % to 36 %: the shaded stretch is the window the lesson asks for; the dashed line is where it starts.",
    x: "Param (knob position)",
    y: "peaks of the orbit",
    labels: ["window", "start"],
  },
  worksheet: {
    intro:
      "One Rössler voice, heard raw. Param moves one constant of Rössler's equations. The strip shows, for each position of Param, the peaks the orbit visits.",
    predict: [
      "On the strip, which parts will sound rough and which steady?",
      "After the window, will order last, or will chaos come back?",
    ],
    draw: "Mark on the axis the position of Param where you heard the tone begin and where it ended. Sketch what the strip looked like there.",
    questions: [
      "How many presses of 1 % did it take to reach the window?",
      "What happened near the top of the window?",
      "Why does a repeating motion sound like a steady tone?",
    ],
  },
} as const satisfies TeachPlan;
