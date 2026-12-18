/**
 * Lesson 3, "A section you can hear": the Chaos box's gate is a Poincaré section (spec
 * §4.12 step 5), and sampling one variable at another's section gives a return map.
 *
 * Numbers (docs/studies/chaos-box.md and test/lessons.experiments.test.ts): Rössler at its
 * default, one loop per second. Section x at 50%: one rise per loop, intervals vary by 9%
 * (a clock). At 70%: 0.77 rises a second, intervals vary by 41% (an irregular trigger).
 * Sampling x at the x section always gives the threshold (the study's "design catch").
 * Sampling x at the y section gives values 0.60–0.94 that fall on a thin curve when each is
 * plotted against the next. Lorenz's 1963 paper drew such a map from successive maxima of z
 * (docs/systems/lorenz.md).
 *
 * The section and threshold controls of the Chaos box have no `data-row` yet, so two
 * targets use a CSS selector inside the box (format.ts `Target`).
 */

import type { Lesson } from "../format.ts";
import patch from "../patches/section.json";

export const section: Lesson = {
  id: "section",
  patch: patch as unknown as Lesson["patch"],
  exhibit: "composer",
  next: "order",
  learned:
    "A Poincaré section turns a flowing orbit into a list of moments, and the rule from one moment to the next draws a simple curve.",
  steps: [
    {
      id: "meet",
      text: "This Chaos box runs Rössler's system slowly: one loop every second. Its outputs are not sound; they steer the other boxes.",
      enter: [{ do: "load" }],
      target: { box: "composer" },
    },
    {
      id: "lamp",
      text: "Press Play and watch the lamp. Each time the orbit crosses the plane drawn in the picture, it lights and the voice plays.",
      target: { box: "composer" },
      until: { when: "probe", box: "composer", name: "gate", above: 0.5, times: 4 },
      after: "Once per loop, like a clock.",
    },
    {
      id: "name",
      text: "Looking at an orbit only where it crosses a plane has a name: a Poincaré section. It turns a smooth flow into a list of moments.",
    },
    {
      id: "threshold",
      text: "Turn Threshold up to 70%. The plane moves away from the middle of the orbit.",
      target: { box: "composer", css: ".section-block + .row" },
      until: { when: "param", box: "composer", name: "threshold", above: 0.695 },
      after: "The clock stumbles: some loops miss the plane, and the gaps between notes vary.",
    },
    {
      id: "sample",
      text: "Every note has the same pitch. Drag a cable from the Chaos box's x output to the In of Sample & hold.",
      target: { box: "hold", row: "in" },
      until: { when: "cable", from: "composer.x", to: "hold.in" },
      after:
        "Still one note! The gate fires exactly when x reaches the threshold, so x always has the same value then.",
    },
    {
      id: "y",
      text: "Switch the section to y; the lesson puts the plane back in the middle. Now x is caught wherever it is when y crosses.",
      enter: [{ do: "set", box: "composer", name: "threshold", value: 0.5 }],
      target: { box: "composer", css: ".section-block" },
      until: { when: "param", box: "composer", name: "section", is: "y" },
      widget: { kind: "returnMap", chaos: "composer", hold: "hold" },
      after: "A melody that never repeats.",
    },
    {
      id: "map",
      text: "Each dot is one note plotted against the next. They fall on a thin curve: each note decides the next one, as on the curve Lorenz drew in 1963.",
      widget: { kind: "returnMap", chaos: "composer", hold: "hold" },
    },
    {
      id: "noise",
      text: "Random notes would fill the square with a cloud. Chaos draws a line: unpredictable in the long run, yet every step follows a rule.",
      widget: { kind: "returnMap", chaos: "composer", hold: "hold" },
    },
  ],
};
