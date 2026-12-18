/**
 * The teacher's plan for lesson 1, "What is chaos?" (lessons/content/whatIsChaos.ts).
 *
 * Sources. Mathematics: sensitive dependence and the Lyapunov exponent, docs/systems/lorenz.md
 * ("Dynamics": λ_max ≈ 0.9 per unit of Lorenz's time). History: docs/systems/lorenz.md
 * ("History": the late-1950s rerun of a weather model, the 1963 paper on a convection
 * model; corrected on improve/batch-4). What the class hears and sees: test/lessons.experiments.test.ts, "lesson 1"
 * (the twins' outputs stay within 0.001 for more than five seconds and are 0.05 apart
 * between 6 and 11 s, measured 8.0 s; with B's seed at 17, 0.05 apart at 12.5 s), and
 * test/teach.test.ts for the picture (the distance grows by more than 10⁴ on a straight
 * stretch of the log scale).
 */

import type { TeachPlan } from "../format.ts";

export const plan = {
  lesson: "what-is-chaos",
  goal: "A rule with no dice in it can still be unpredictable: a tiny difference in the start grows exponentially until it is as large as the motion itself.",
  audience:
    "Any class from about age 14: music, physics, mathematics, or a science club. Good as a first meeting with chaos.",
  prior:
    "Nothing about chaos. Reading a graph against time; for the log scale, knowing that 10⁻³ is a thousandth.",
  room: {
    projector:
      "One computer, speakers and a projector: the class listens together and watches the line grow on the screen.",
    pairs:
      "One device per pair with headphones: each pair restarts the twins and tries the new start for B at its own pace.",
  },
  timeline: [
    { minutes: 3, what: "Predict on the worksheet: two identical machines, a millionth apart." },
    { minutes: 4, what: "Play and listen until the two voices part." },
    { minutes: 5, what: "Read the line on the log scale and name exponential growth." },
    { minutes: 5, what: "Restart, then give B a new start: the same story, then another." },
    { minutes: 3, what: "Lorenz's story and the check questions." },
  ],
  moments: [
    {
      covers: ["meet", "play"],
      do: "Open the lesson and read the first step aloud. Press Play only after the class has written its prediction.",
      ask: "Two machines follow exactly the same rule and start a millionth apart. Will we ever hear the difference? When?",
      expect:
        "Most say never, or that the difference stays a millionth. A few guess it grows. At first the class hears one melody.",
      wrong:
        "A tiny cause has a tiny effect, so a millionth stays a millionth (true for a pendulum or a clock).",
      meet: "Do not argue yet. Ask them to keep listening and to raise a hand at the moment they hear two melodies.",
    },
    {
      covers: ["wait", "exponential"],
      do: "Let it play. Hands go up after about eight seconds, when the voices part. Then point at the line below the text.",
      ask: "On this scale each line up is ten times bigger. What does a straight climb mean?",
      expect:
        "The gap is multiplied by the same factor in each second: it doubles, and doubles again. That is exponential growth.",
      wrong: "The machines broke, or a random number crept in.",
      meet: "Nothing random is in the patch: the next moment shows it. A straight line on a log scale is steady multiplying, not an accident.",
    },
    {
      covers: ["restart", "same", "another"],
      do: "Stop and play again, then press the step's button that gives B another start a millionth away.",
      ask: "If we start again from the same two points, will they part at the same moment? And from another millionth?",
      expect:
        "The same moment, in the same way: the new line lies on the old one. With the new start they part at another moment, here later.",
      wrong: "Chaos means random, so every run should be different.",
      meet: "The run repeats exactly because the rule is exact. What we cannot do is know the start well enough: that is the unpredictability.",
    },
    {
      covers: ["lorenz"],
      do: "Read the last step and tell Lorenz's story in two minutes.",
      ask: "Why does this make a weather forecast for next month impossible, even with perfect equations?",
      expect:
        "We never know today's weather to the last millionth, and any error grows exponentially until the forecast fails.",
      wrong: "Better computers will one day forecast the weather a year ahead.",
      meet: "A better computer helps only a little: each tenfold gain in the start's precision adds the same short stretch of good forecast.",
    },
  ],
  extension:
    "Change the Period of both Chaos boxes from 0.5 s to 0.25 s (the same rule, run twice as fast). Predict, then check: do the twins now part in about half the time?",
  checks: [
    {
      q: "Is the patch random? How do you know?",
      a: "No. Started again from the same two points, the twins part at the same moment and in the same way every time.",
    },
    {
      q: "What does a straight climb of the line on the log scale tell you?",
      a: "The distance is multiplied by the same factor in each equal stretch of time: exponential growth. Its average rate is the Lyapunov exponent.",
    },
    {
      q: "Why did the twins part at another moment after B's new start?",
      a: "A different tiny difference is stretched along a different path, so it reaches an audible size at another time. Only the start changed, not the rule.",
    },
  ],
  picture: {
    caption:
      "The distance between the twins' outputs, computed with the lesson's own patch: tiny for seconds, then a straight climb on the log scale, then as large as the motion.",
    x: "time since Play (s)",
    y: "distance between the twins",
    labels: [],
  },
  worksheet: {
    intro:
      "Two Chaos boxes follow the same rule, Lorenz's convection equations. Their starting points differ by about one millionth. Each one steers a voice.",
    predict: [
      "Will you ever hear two different melodies? If yes, after how many seconds?",
      "Draw on the axes, in pencil, how you think the distance between the twins changes.",
    ],
    draw: "After listening, draw in pen the line you saw in the lesson.",
    questions: [
      "When did the voices part? How far was your guess?",
      "On this scale each line up is ten times bigger. What does a straight climb mean?",
      "We restarted and got the same story. Is the patch random?",
      "Why is a forecast for next month impossible, even with perfect equations?",
    ],
  },
} as const satisfies TeachPlan;
