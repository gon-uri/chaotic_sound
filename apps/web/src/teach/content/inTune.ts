/**
 * The teacher's plan for lesson 2, "Why is it in tune?" (lessons/content/inTune.ts).
 *
 * Sources. Mathematics: tuning is a rescaling of time, k = P·f₀, so one characteristic
 * period lasts 1/f₀ s and the waveform's shape does not depend on the pitch
 * (docs/math/tuning.md §1); Lorenz's loop at the lesson's Param lasts P ≈ 0.55 units of its
 * own time, so A3 needs k ≈ 121 (lessons/content/inTune.ts, catalog v2); pitch lock (§3); an octave is a doubling of frequency. Tonality is
 * spec §4.2 step 7. What the class hears: test/lessons.experiments.test.ts, "lesson 2" (the
 * voice's output repeats about every 4.5 ms at A3 and twice as often at A4; with Param moved
 * from 0.52 to 0.3 and to 0.75 it still repeats at 1/220 s, within 3 %; Tonality at 1 puts
 * more of the sound on the note's partials than Tonality at 0). The picture:
 * test/teach.test.ts (the A4 trace is the A3 trace squeezed by two).
 */

import type { TeachPlan } from "../format.ts";

export const plan = {
  lesson: "in-tune",
  goal: "A chaotic system has no note of its own: the instrument tunes it by running its time faster or slower, so the shape stays and only the speed changes.",
  audience:
    "Music classes, and physics or mathematics classes that have met frequency. Best after lesson 1.",
  prior:
    "That a note's pitch is a frequency (A3 is 220 Hz, A4 is 440 Hz) and that an octave up doubles it.",
  room: {
    projector:
      "One computer, speakers and a projector: the box's screen and the loop clock are both big enough to read from the back.",
    pairs:
      "One device per pair with headphones: pairs pick their own notes and turn the knobs themselves.",
  },
  timeline: [
    { minutes: 3, what: "Predict: what has to change in a system to play a higher note?" },
    { minutes: 5, what: "Play A3, pick other notes, watch the screen." },
    { minutes: 5, what: "The clock: an average loop in one period of the note; pitch is speed." },
    { minutes: 4, what: "Param and pitch lock; Tonality from buzz to tone." },
    { minutes: 3, what: "Check questions." },
  ],
  moments: [
    {
      covers: ["play", "note"],
      do: "Press Play on A3, then let a student pick a higher note and a lower one while the class watches the box's screen.",
      ask: "Before the change: when the note goes up, what will happen to the picture on the screen?",
      expect:
        "Many expect a tighter or different curve. The picture does not change; only how fast it is drawn.",
      wrong: "A higher note needs a different system, or a different shape.",
      meet: "Show the loop clock: the same loop, drawn faster. Ask what makes a guitar string sound higher: it vibrates faster, not in another shape.",
    },
    {
      covers: ["clock", "octave"],
      do: "Read the two explaining steps. At A3 the clock shows one loop lasting 4.55 ms, one period of 220 Hz.",
      ask: "If an average loop lasts one period of the note, how long is it at A4?",
      expect: "Half: about 2.27 ms. Twice as fast is one octave up.",
      wrong: "The system itself oscillates at 220 Hz.",
      meet: "Lorenz's loop takes about half a unit of its own time. The box runs that clock about 121 times faster than real time to play A3; it is the speed-up that sets the pitch.",
    },
    {
      covers: ["param"],
      do: "Let a student turn Param a long way while the others listen to the pitch.",
      ask: "Param changes the shape of the loop and how long it takes. Will the note move?",
      expect: "The colour of the sound changes, but the note stays: that is pitch lock.",
      wrong: "Changing the system must detune it.",
      meet: "The box knows how long a loop takes at each position of Param (it was measured once for the catalog) and adjusts its clock to keep an average of one loop per period.",
    },
    {
      covers: ["raw", "tone"],
      do: "Turn Tonality all the way down, then all the way up.",
      ask: "What do you think Tonality does to the orbit's harmonics?",
      expect:
        "Down: the raw orbit, rough. Up: more of the sound sits on the partials of the note, so it sounds steadier.",
      wrong: "Tonality is a filter that removes the chaos.",
      meet: "The orbit is the same at both ends; Tonality only moves each band of harmonics onto a clean partial of the note.",
    },
  ],
  extension:
    "Pick two notes a fifth apart (A3 and E4). By how much does the box speed up its clock between them? (By the ratio of the frequencies, about 1.5, whatever the system.)",
  checks: [
    {
      q: "What sets the pitch of a chaotic voice?",
      a: "How fast the box runs the system's time: k = P·f, so an average loop of the system lasts one period of the note (no single loop is exact: it is chaos).",
    },
    {
      q: "Why does the timbre stay the same when the note changes?",
      a: "The trajectory, and so the waveform's shape, is the same at every speed. Only its duration changes.",
    },
    {
      q: "Param changes how long a loop takes. Why does the note not move?",
      a: "Pitch lock: the box follows the loop's new length from the catalog's table and changes its speed-up to match.",
    },
  ],
  picture: {
    caption:
      "The same stretch of the orbit as the voice plays it at A3 (top) and at A4 (bottom): the same shape, twice as fast. The dashed lines mark one period of A3.",
    x: "time (ms)",
    y: "the heard variable",
    labels: ["A3, 220 Hz", "A4, 440 Hz"],
  },
  worksheet: {
    intro:
      "This box plays Lorenz's system on the note A3, 220 Hz. Its screen draws the orbit; the loop clock shows one loop against time.",
    predict: [
      "When you choose a higher note, what will change on the screen?",
      "How long does an average loop last at A3 (220 Hz)? And at A4 (440 Hz)?",
    ],
    draw: "Draw the same loop at A3 on the top half and at A4 on the bottom half, on the same time axis.",
    questions: [
      "What did the screen do when the note changed? What did the loop clock do?",
      "Param changed the shape. What happened to the note, and why?",
      "In your own words: what is pitch, for a chaotic system?",
    ],
  },
} as const satisfies TeachPlan;
