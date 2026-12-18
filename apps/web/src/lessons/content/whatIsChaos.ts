/**
 * Lesson 1, "What is chaos?": the butterfly effect, done by hand.
 *
 * Two Chaos boxes run Lorenz's equations at one loop every half second. Their starts differ
 * only by the seeded offset of spec §4.2 step 9 (one millionth of each variable's spread),
 * because their ids differ. Each steers the pitch of a voice; the two voices are identical
 * (same settings, same seed), so at first they sing one melody.
 *
 * Measured with the engine (test/lessons.experiments.test.ts, 48 kHz): the x outputs differ
 * by 3e-7 at the start, 1e-3 (2.4 cents of pitch) after 6.6 s, 0.01 (24 cents) after 7.9 s
 * and 0.3 (about 7 semitones) after 10.8 s. With twin B's seed set to 17 they reach 0.05
 * after 12.5 s instead of 8.0 s.
 */

import type { Lesson } from "../format.ts";
import patch from "../patches/what_is_chaos.json";

export const whatIsChaos: Lesson = {
  id: "what-is-chaos",
  patch: patch as unknown as Lesson["patch"],
  exhibit: "twin_a",
  next: "in-tune",
  learned:
    "A rule with no dice in it can still be unpredictable: a tiny difference grows exponentially until it is as large as the motion itself. That is chaos.",
  steps: [
    {
      id: "meet",
      text: "These two Chaos boxes run the same rule, Lorenz's convection equations, slowly. Their starting points differ by about one millionth, and each steers the pitch of a voice.",
      enter: [{ do: "load" }],
      target: { box: "twin_b" },
    },
    {
      id: "play",
      text: "Press Play and listen.",
      target: { ui: "play" },
      until: { when: "playing" },
      after: "You hear one melody. There are two voices, singing the same notes.",
    },
    {
      id: "wait",
      text: "Keep listening; it takes about ten seconds. The line below is the distance between the two orbits.",
      widget: { kind: "twinDistance", a: "twin_a", b: "twin_b" },
      until: { when: "distance", a: "twin_a", b: "twin_b", above: 0.1 },
      after: "There: they parted. The voices now sing two different melodies.",
    },
    {
      id: "exponential",
      text: "On this scale each line up is ten times farther, so a straight climb means the gap kept multiplying by the same factor. That is exponential growth, and its average rate is called the Lyapunov exponent.",
      widget: { kind: "twinDistance", a: "twin_a", b: "twin_b" },
    },
    {
      id: "restart",
      text: "Now press Stop, then Play again.",
      target: { ui: "play" },
      until: { when: "restarted" },
    },
    {
      id: "same",
      text: "Listen and watch: they part at the same moment, in the same way, every time. Nothing here is random; the rule is exact.",
      widget: { kind: "twinDistance", a: "twin_a", b: "twin_b" },
      until: { when: "distance", a: "twin_a", b: "twin_b", above: 0.1 },
      after: "The new line lies on the old one, the faint one.",
    },
    {
      id: "another",
      text: "Give twin B another start, also about one millionth away. The button changes its seed and restarts the sound.",
      target: { box: "twin_b" },
      button: {
        label: "New start for B",
        actions: [
          { do: "set", box: "twin_b", name: "seed", value: 17 },
          { do: "stop" },
          { do: "play" },
        ],
      },
      widget: { kind: "twinDistance", a: "twin_a", b: "twin_b" },
      until: { when: "param", box: "twin_b", name: "seed", is: 17 },
      after: "A different millionth, a different story: watch when they part this time.",
    },
    {
      id: "lorenz",
      text: "Edward Lorenz published this in 1963: tiny changes in the starting point grow until a forecast fails. It was later called the butterfly effect.",
      widget: { kind: "twinDistance", a: "twin_a", b: "twin_b" },
    },
  ],
};
