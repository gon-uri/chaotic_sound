/**
 * The teacher's plan for lesson 6, "Chaos or noise?" (lessons/content/chaosOrNoise.ts).
 *
 * Sources. Mathematics: a deterministic orbit sampled at a section gives values that are a
 * function of the previous one (a return map: spec §4.12–4.15, lesson 3, and
 * docs/systems/rossler.md: successive maxima fall close to one humped curve); Noise's `rand`
 * is a fresh uniform draw every sample (spec §4.15 step 1), so a value says nothing about the
 * next. What the class hears and sees: test/lessons.experiments.test.ts, "lesson 6" (both
 * melodies play the same notes at about 3.4 notes a second; in the return map neighbours jump
 * by more than 0.9 of the spread for the dice and less than 0.35 for the orbit). The curtain
 * hides the wiring until the maps (teach/curtain.ts). The picture: test/teach.test.ts.
 */

import type { TeachPlan } from "../format.ts";

export const plan = {
  lesson: "chaos-or-noise",
  goal: "Chaos can sound as random as dice, yet each value follows from the one before: plotted one against the next, the dice leave a cloud and chaos draws a curve.",
  audience:
    "Any class that has met chaos (lesson 1 or 3); a good closing game for a music class and for a statistics or physics class.",
  prior:
    "Lesson 3's return map helps but is not needed. That dice are independent: one throw says nothing about the next.",
  room: {
    projector:
      "One computer, speakers and a projector: the whole room votes A or B by a show of hands before the reveal.",
    pairs:
      "One device per pair with headphones: each pair writes its vote and its reason before the curtain lifts.",
  },
  timeline: [
    { minutes: 4, what: "Listen to A, then to B, with the wiring hidden." },
    { minutes: 3, what: "Vote: which one is the orbit? Write a reason." },
    { minutes: 5, what: "The curtain lifts; the return maps." },
    { minutes: 3, what: "Cloud and curve: what the difference means." },
    { minutes: 3, what: "Check questions." },
  ],
  moments: [
    {
      covers: ["a", "b"],
      do: "The curtain hides the wiring: the boxes are lettered covers. Play melody A, then melody B (the lesson mutes A and unmutes B).",
      ask: "One melody rolls dice for every note, the other reads a chaotic orbit. Listen for anything that tells them apart.",
      expect:
        "Both wander without a tune and neither repeats; they use the same notes at the same pace.",
      wrong: "Chaos will sound more musical, or more random, than dice.",
      meet: "Note the guesses and their reasons on the board without judging them: the ear alone will not settle it.",
    },
    {
      covers: ["guess"],
      do: "Take a vote (hands, or the lesson's two buttons).",
      ask: "Which melody is the orbit, and what made you choose?",
      expect:
        "The votes split. Reasons such as more patterns or smoother leaps rarely hold up: by ear the two are very hard to tell apart.",
      wrong: "If you cannot hear a difference, there is none.",
      meet: "Promise a test that does not use the ear: a picture of each note against the next.",
    },
    {
      covers: ["maps"],
      do: "Go on: the curtain lifts and the boxes appear (the Noise box feeds melody A). The return maps fill as the melodies play.",
      ask: "Before the dots appear: where will the dots of the dice fall, and those of the orbit?",
      expect: "Dice: anywhere in the square. Orbit: on a thin curve.",
      wrong: "Both will look like clouds, since both sound random.",
      meet: "Let the dots accumulate for ten seconds, then compare the two squares side by side.",
    },
    {
      covers: ["cloud", "shape"],
      do: "Point at the Noise box (A) and at the clock (B). Read the last two steps.",
      ask: "What does the curve tell you that the cloud does not?",
      expect:
        "On the curve each note decides the next one: the orbit follows a rule. In the cloud one note says nothing about the next.",
      wrong: "Chaos is a kind of noise.",
      meet: "Both surprise the ear, but only one has a shape: deterministic chaos is predictable one step ahead and unpredictable far ahead.",
    },
  ],
  extension:
    "Hide the wiring of any preset with the curtain (Lessons → Hide the wiring) and play which is which: which cover is the voice that drifts, which one has the Delay?",
  checks: [
    {
      q: "Why could the ear not tell the two melodies apart?",
      a: "Both use the same notes at the same pace and neither repeats; what differs is how each note depends on the one before, which the ear does not track.",
    },
    {
      q: "What does each dot of a return map show?",
      a: "One note (across) against the next one (up).",
    },
    {
      q: "Why do the orbit's dots fall on a curve?",
      a: "The next value is a function of the current one: the orbit's rule fixes where it goes after each crossing.",
    },
  ],
  picture: {
    caption:
      "The two return maps of the lesson, computed: fresh dice for every note (left) leave a cloud; the orbit's values at its section (right) fall on a curve. Each dot is one note against the next.",
    x: "this note",
    y: "the next note",
    labels: ["A: dice", "B: orbit"],
  },
  worksheet: {
    intro:
      "One clock plays two melodies, A and B. One rolls fresh dice for every note; the other reads a chaotic orbit. The wiring is hidden.",
    predict: [
      "Which melody is the orbit, A or B? Write your reason.",
      "In each square, sketch where you think the dots (this note across, the next note up) will fall.",
    ],
    draw: "After the reveal, copy the two maps: A on the left, B on the right.",
    questions: [
      "Was your vote right? Did your reason hold up?",
      "What does a cloud mean, and what does a curve mean?",
      "Can chaos be predicted one note ahead? Many notes ahead?",
    ],
  },
} as const satisfies TeachPlan;
