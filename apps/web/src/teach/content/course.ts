/**
 * The course view of the teachers' page: the lessons as a path, two ways to cut it into
 * classes, and what to stress in a music class and in a mathematics or physics class.
 *
 * A part of a class is a lesson (its minutes are its plan's timeline, so they never drift) or
 * a stretch of discussion with its own minutes. test/teach.test.ts checks that every class
 * fits 50 minutes and that every lesson id exists.
 *
 * Sources: each point of `stress` repeats what a lesson plan says, and rests on the pages that
 * plan cites (content/<lesson>.ts headers).
 */

import type { Words } from "../format.ts";

/** A part of a class: a lesson, or a stretch of discussion. */
export type Part =
  | { readonly lesson: string }
  | { readonly minutes: number; readonly what: string };

export interface Course {
  readonly title: string;
  readonly intro: string;
  readonly pathTitle: string;
  readonly cuts: readonly {
    readonly title: string;
    readonly note: string;
    readonly classes: readonly { readonly title: string; readonly parts: readonly Part[] }[];
  }[];
  readonly stress: readonly { readonly title: string; readonly points: readonly string[] }[];
}

export const course = {
  title: "The course",
  // {n}: how many lessons there are (TeachPage.tsx counts them, so this cannot go stale).
  intro:
    "{n} short lessons, each one idea that the class hears before it is named. They build on each other in this order, but each plan says what it needs, so you can also pick one.",
  pathTitle: "The path",
  cuts: [
    {
      title: "One class of 50 minutes",
      note: "The two ends of the path: what chaos is, and why it is not noise.",
      classes: [
        {
          title: "Chaos, and why it is not noise",
          parts: [
            { lesson: "what-is-chaos" },
            { lesson: "chaos-or-noise" },
            {
              minutes: 12,
              what: "Bring both together: if the orbit is unpredictable, how can it draw a curve? (One step ahead it is predictable; far ahead it is not.)",
            },
          ],
        },
      ],
    },
    {
      title: "Six classes",
      note: "The whole path, two lessons per class and the last two with time to play, and time to discuss.",
      classes: [
        {
          title: "Class 1: sensitive and tuned",
          parts: [
            { lesson: "what-is-chaos" },
            { lesson: "in-tune" },
            { minutes: 10, what: "Discussion: what is the same at every pitch, and what is not?" },
          ],
        },
        {
          title: "Class 2: sections and windows",
          parts: [
            { lesson: "section" },
            { lesson: "order" },
            { minutes: 10, what: "Discussion: a curve in the return map, a window in the strip." },
          ],
        },
        {
          title: "Class 3: together, or by chance",
          parts: [
            { lesson: "two-become-one" },
            { lesson: "chaos-or-noise" },
            { minutes: 12, what: "A game of which is which with the curtain, on any preset." },
          ],
        },
        {
          title: "Class 4: the road to chaos",
          parts: [
            { lesson: "road-to-chaos" },
            {
              minutes: 12,
              what: "In pairs: put a voice on another system's route and find the same landmarks by ear and by eye.",
            },
            {
              minutes: 10,
              what: "Play the preset Doubling Staircase; discussion: what did the ear miss that the diagram showed?",
            },
          ],
        },
        // ADR 0041.
        {
          title: "Class 5: clocks that agree",
          parts: [
            { lesson: "huygens-clocks" },
            {
              minutes: 12,
              what: "In pairs: the preset Tug of War. Turn low's Coupling by hand and plot the common pitch against it.",
            },
            {
              minutes: 8,
              what: "Discussion: where else do things fall into step? (Fireflies, applause, metronomes on a shared board.)",
            },
          ],
        },
        // ADR 0042: the bursting neuron.
        {
          title: "Class 6: a neuron that keeps time",
          parts: [
            { lesson: "neuron" },
            {
              minutes: 12,
              what: "In pairs: build a rhythm from two neurons at different currents or periods, and play it to the class.",
            },
            {
              minutes: 8,
              what: "Discussion: a real nerve cell is not a metronome. Is its irregular rhythm a fault, or information?",
            },
          ],
        },
      ],
    },
  ],
  stress: [
    {
      title: "In a music class, stress",
      points: [
        "Pitch is speed: the same shape at every note, so the timbre does not depend on the pitch (lesson 2).",
        "Tonality: the same orbit, from raw buzz to clean partials (lesson 2).",
        "A window of order is heard as a change of colour, from breathing buzz to steady tone (lesson 4).",
        "Falling into step: two players who listen to each other, and the pull it takes (lesson 5).",
        "The limits of the ear: two melodies that sound alike yet are made very differently (lesson 6).",
        "A held note with tones appearing an octave, two octaves, and an octave and a fifth below it (lesson 7).",
        "Beating as the sign of two close pitches, and how it stops when two players listen to each other (lesson 8).",
        "A rhythm with a grammar: one beat per burst, a roll of a changing length inside it (lesson 9).",
      ],
    },
    {
      title: "In a mathematics or physics class, stress",
      points: [
        "Exponential growth of errors, read on a log scale, and its rate, the Lyapunov exponent (lesson 1).",
        "Rescaling time: k = P·f, and what it leaves unchanged (lesson 2).",
        "Poincaré sections and return maps: from a flow to a map (lesson 3).",
        "Windows and period doubling, as in one-hump maps such as the logistic map (lesson 4).",
        "Synchronization: a threshold, and a symmetry that blocks it (lesson 5).",
        "Determinism against randomness: predictable one step ahead, unpredictable far ahead (lesson 6).",
        "Bifurcation diagrams and the period-doubling road into chaos, with order returning in windows (lesson 7).",
        "Mutual synchronization: Arnold tongues, a common frequency weighted by the pulls, and amplitude death (lesson 8).",
        "Two time scales: fast spikes and a slow variable that switches them on and off; a section that counts bursts (lesson 9).",
      ],
    },
  ],
} as const satisfies Course;

/** The Spanish file's type: the words only (lessons and minutes stay as in English). */
export type CourseWords = Words<typeof course>;
