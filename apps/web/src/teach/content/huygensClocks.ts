/**
 * The teacher's plan for the lesson "Huygens' clocks" (lessons/content/huygensClocks.ts).
 *
 * Sources. Mathematics: Arnold tongues, Adler's equation, the common pitch of a locked pair
 * (the voice pulled less keeps its pitch) and amplitude death (docs/math/synchronization.md
 * §6; docs/studies/mutual-coupling.md a, b, "Amplitude death"). History: Huygens's two
 * clocks in 1665, the letter to his father, and the 2000 rebuild at Georgia Tech, only as
 * far as docs/math/synchronization.md §6, "History: Huygens's clocks", sources them. What
 * the class hears and sees: test/lessons.experiments.test.ts, "Huygens' clocks" (free, the
 * loudness swings by ±82 % at about 1.9 Hz; left alone pulled keeps step from about 11 %
 * and moves all 15 cents; both at 15 % meet at about +7 cents; left below 3 % with right at
 * 13 % or more meet at left's note, within a cent; the swing in step is ±4 %). The
 * picture: test/teach.test.ts (the two pitches apart, then together, at the right places).
 */

import type { TeachPlan } from "../format.ts";

export const plan = {
  lesson: "huygens-clocks",
  goal: "Two oscillators that only nudge each other can agree on one rhythm: the closer their notes, the weaker the pull it takes, and the one pulled less keeps its own time.",
  audience:
    "Physics and engineering classes from about age 15, and music classes: tuning two instruments by ear is the same beating.",
  prior:
    "None for the idea. Lesson 5 (Two become one) helps: there one voice follows another; here both pull.",
  room: {
    projector:
      "One computer, speakers and a projector: the beating is loud and slow, and its stop is heard by the whole room.",
    pairs:
      "One device per pair with headphones: each pair finds where the beating stops, then the class compares.",
  },
  timeline: [
    { minutes: 3, what: "Play the two clocks; hear and count the beating." },
    { minutes: 6, what: "One pull: find where the beating stops. Who moved?" },
    { minutes: 6, what: "Both pull; then a tug of war." },
    { minutes: 5, what: "The tongue, and Huygens's clocks." },
    { minutes: 5, what: "Check questions." },
  ],
  moments: [
    {
      covers: ["play"],
      do: "Play the two voices, 15 cents apart. Ask the class to clap with each swell of the sound for ten seconds.",
      ask: "Two steady tones, a little apart: why does the sum swell and fade?",
      expect:
        "About two swells a second: the two loops drift past each other, adding up when they are together and cancelling when they are opposite.",
      wrong: "The voices themselves get louder and softer.",
      meet: "Mute one voice: the swelling stops. It is in the sum, not in either voice.",
    },
    {
      covers: ["pull", "who"],
      do: "Turn left's Coupling up slowly; the class says stop when the beating stops. Then put the question of the lesson to the vote.",
      ask: "Will a small pull slow the beating a little, or will it stop at once past some point? And which voice will move?",
      expect:
        "It stops past about 11 %, and the pendulums on the face hold a fixed angle. Left moved all 15 cents up to right's pitch; right, not pulled, kept its own.",
      wrong: "They meet halfway.",
      meet: "Read the pitch on both faces: only the pulled voice moved. Who gives way depends on who is pulled.",
    },
    {
      covers: ["both", "tug"],
      do: "Turn right's Coupling up to 15 % too; then turn left's down below 3 %.",
      ask: "Now both pull equally: where will they meet? And when only right pulls hard?",
      expect:
        "Equal pulls meet near the middle, about 7 cents up. With left nearly free, right gives way: both play left's note, within a cent.",
      wrong: "The higher voice always wins, or the first one to pull.",
      meet: "Swap the knobs and watch the common pitch move to the other note: what matters is how hard each is pulled.",
    },
    {
      covers: ["tongue", "name"],
      do: "Show the tongue in the lesson's picture; then tell the story of Huygens's two clocks.",
      ask: "If the notes were further apart, would the same pull still do?",
      expect:
        "No: the further apart, the stronger the pull it takes, so the region where they keep step widens upward like a tongue.",
      wrong: "A pull that locks once locks at any distance.",
      meet: "Open right's More and raise its Cents to 50: the beating returns at the same pull, and a stronger one stops it again.",
    },
  ],
  extension:
    "Load the preset Ring of Three: three voices each pulling the next. Ask the groups whether a ring needs every voice to pull for the chord to fall into step, and let them test it by unplugging a cable.",
  checks: [
    {
      q: "Why does the sum of two close tones swell and fade?",
      a: "Their loops drift past each other at the difference of their rates: together they add, opposite they cancel. 15 cents at 220 Hz is about 1.9 swells a second.",
    },
    {
      q: "Two clocks keep step. Which one changed its pitch?",
      a: "Mostly the one that is pulled harder: the one pulled less keeps its own time. Equal pulls meet near the middle.",
    },
    {
      q: "Why does a wider gap need a stronger pull?",
      a: "Each loop the faster clock gains a little on the slower one; the pull must win back that much every loop, and a wider gap gains more.",
    },
  ],
  picture: {
    caption:
      "The two clocks' pitches in the lesson's patch, computed with the engine: apart at first; left pulled at 15 % moves to right; both pulling meet in between; left nearly free, right moves to left.",
    x: "time (s)",
    y: "cents above A3",
    labels: ["voice left", "voice right", "left pulls", "both pull", "right pulls"],
  },
  worksheet: {
    intro:
      "Two voices play like clocks, 15 cents apart. Cables let each pull the other; Coupling sets how hard each is pulled.",
    predict: [
      "As left's Coupling grows, will the beating slow down little by little, or stop all at once?",
      "When the beating stops, which voice will have changed its pitch?",
      "If the two notes were further apart, would the same pull still stop the beating?",
    ],
    draw: "Sketch both pitches against time: free, left pulled, both pulled, right pulled.",
    questions: [
      "How many swells a second did you count before any pull? How did you count?",
      "At about which Coupling did the beating stop? Compare with the others.",
      "Who gave way each time, and why?",
    ],
  },
} as const satisfies TeachPlan;
