/**
 * Lesson 4, "Order inside chaos": Rössler's period-3 window (docs/systems/rossler.md:
 * c ≈ 5.20–5.49, knob 0.21–0.27; period 3, then doublings to 6 and 12, then chaos).
 *
 * Numbers (test/lessons.experiments.test.ts, maxima of x after a transient): chaotic up to
 * knob 0.205 (c = 5.176); 3 distinct maxima from 0.2125 to 0.245 (c 5.21–5.36); 6 from 0.2525
 * to 0.2675 (c 5.39–5.46); chaotic again from 0.2775 (c = 5.51). The knob starts at 0.18
 * (c = 5.06), three arrow presses (1% each) below the window, which is six presses wide.
 */

import type { Lesson } from "../format.ts";
import patch from "../patches/order.json";

export const order: Lesson = {
  id: "order",
  patch: patch as unknown as Lesson["patch"],
  exhibit: "voice",
  next: "two-become-one",
  learned:
    "Inside the chaotic range there are windows where the motion repeats exactly, and you can hear each one as a steady tone.",
  steps: [
    {
      id: "play",
      text: "One Rössler voice, heard raw: Tonality is at 0. Press Play and listen to its rough, breathing buzz.",
      enter: [{ do: "load" }],
      target: { ui: "play" },
      until: { when: "playing" },
    },
    {
      id: "diagram",
      text: "The strip is an orbit diagram: for each position of Param, the peaks the orbit visits. A smear means chaos; a few dots mean the orbit repeats.",
      widget: { kind: "orbitStrip", box: "voice", from: 0.12, to: 0.36 },
    },
    {
      id: "find",
      text: "Turn Param up slowly, a small step at a time, until the buzz turns into a steady tone. The arrow keys move the knob in steps of 1%.",
      target: { box: "voice", row: "param" },
      until: { when: "param", box: "voice", name: "param", above: 0.212, below: 0.268 },
      widget: { kind: "orbitStrip", box: "voice", from: 0.12, to: 0.36 },
      after: "A window of order: the orbit now repeats every three loops.",
    },
    {
      id: "double",
      text: "Keep turning slowly. Near the top of the window the cycle doubles: three loops, then six, then twelve.",
      target: { box: "voice", row: "param" },
      until: { when: "param", box: "voice", name: "param", above: 0.28 },
      widget: { kind: "orbitStrip", box: "voice", from: 0.12, to: 0.36 },
      after: "And past c ≈ 5.5 the chaos is back.",
    },
    {
      id: "more",
      text: "Rössler has two more wide windows, near c = 6.7 and c = 8. The others are too thin to land on by hand.",
      target: { box: "voice", row: "param" },
      widget: { kind: "orbitStrip", box: "voice", from: 0, to: 1 },
    },
  ],
};
