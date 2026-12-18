/**
 * The teacher's plan for lesson 3, "A section you can hear" (lessons/content/section.ts).
 *
 * Sources. Mathematics: the Chaos box's gate is a Poincaré section (spec §4.12 step 5); a
 * variable sampled at another's section gives a return map; Rössler's successive maxima fall
 * close to a single humped curve, as for one-hump maps (docs/systems/rossler.md, the table of
 * bifurcations); the design catch of sampling x at its own section (docs/studies/chaos-box.md).
 * History: Lorenz's 1963 paper drew such a map from successive maxima of z
 * (docs/systems/lorenz.md, "History"). What the class hears and sees:
 * test/lessons.experiments.test.ts, "lesson 3" (at 50 % one rise per loop with intervals
 * varying by about 9 %; at 70 % fewer rises and intervals varying by about 41 %; x sampled at
 * its own section always the threshold; at the y section values that fall on a thin curve).
 * The picture: test/teach.test.ts.
 */

import type { TeachPlan } from "../format.ts";

export const plan = {
  lesson: "section",
  goal: "Looking at an orbit only where it crosses a plane (a Poincaré section) turns a flow into a list of moments, and the rule from one moment to the next draws a simple curve.",
  audience:
    "Mathematics and physics classes from about age 16; music classes that like generative melodies.",
  prior:
    "Lesson 1 helps. Plotting points (x, y) by hand; the idea of a function, one input giving one output.",
  room: {
    projector:
      "One computer, speakers and a projector: the lamp, the cable and the return map must be visible from the back.",
    pairs:
      "One device per pair with headphones: each pair drags its own cable, which is the heart of the lesson.",
  },
  timeline: [
    { minutes: 4, what: "Play, watch the lamp, name the Poincaré section." },
    { minutes: 4, what: "Move the plane: the clock stumbles." },
    { minutes: 5, what: "Sample x: one note only. Why?" },
    { minutes: 6, what: "Switch the section to y; draw the return map by hand, then compare." },
    { minutes: 3, what: "Check questions." },
  ],
  moments: [
    {
      covers: ["meet", "lamp", "name"],
      do: "Play and point at the lamp on the Chaos box: it lights each time the orbit crosses the plane drawn in its picture.",
      ask: "How often do you think the orbit will cross the plane? Always at the same rhythm?",
      expect:
        "Once per loop, almost like a clock. That is a Poincaré section: the orbit seen only at the crossings.",
      wrong: "The lamp is a timer that ticks every second.",
      meet: "Ask a student to watch the dot in the picture and say now each time it crosses the line: the lamp follows the orbit, not a clock.",
    },
    {
      covers: ["threshold"],
      do: "Turn Threshold up to 70 %.",
      ask: "If the plane moves away from the middle of the orbit, will the lamp light more often, less often, or the same?",
      expect:
        "Less often, and irregularly: some loops miss the plane, so the gaps between notes vary.",
      wrong: "Moving the plane only shifts the moments, not how many there are.",
      meet: "Look at the picture: near the edge of the orbit only the bigger loops reach the plane, and which loops are bigger is chaotic.",
    },
    {
      covers: ["sample"],
      do: "Ask a student to drag the cable from the Chaos box's x output to the In of Sample & hold.",
      ask: "Now each note takes the value of x at a crossing. What melody do you expect?",
      expect: "Students expect a melody. They hear the same note every time.",
      wrong: "Something is broken.",
      meet: "Ask: where is x when the gate fires? Exactly at the plane, which is set on x. Every crossing gives the same x: the section and the sampled variable must differ.",
    },
    {
      covers: ["y", "map", "noise"],
      do: "Before switching, students sketch on the worksheet where they think the dots will fall. Then switch the section to y: the return map appears and fills as the melody plays.",
      ask: "If we plot each note against the next one, will the dots fill the square or fall on a line?",
      expect:
        "A thin curve: each note decides the next one. The melody never repeats, yet it follows a rule.",
      wrong: "A melody that never repeats must be random.",
      meet: "Random notes would leave a cloud. Show the curve and say that Lorenz drew one like it in 1963, from successive peaks of his z.",
    },
  ],
  extension:
    "Turn the Chaos box's Param slowly while watching the return map. Ask the group to describe how the curve changes, and whether the melody changes with it.",
  checks: [
    {
      q: "What is a Poincaré section?",
      a: "The orbit seen only at the moments it crosses a chosen plane: a smooth flow becomes a list of points.",
    },
    {
      q: "Why did sampling x at the x section give one note?",
      a: "The gate fires exactly when x reaches the threshold, so x has the same value at every crossing.",
    },
    {
      q: "The melody never repeats. Why is it not random?",
      a: "Plotted note against next note, the dots fall on a thin curve: each note is a function of the one before.",
    },
  ],
  picture: {
    caption:
      "The return map of the lesson's melody, computed from Rössler's system: each dot is one note (the value of x where y crosses its plane) against the next. They fall on a thin curve.",
    x: "this note (x at the crossing)",
    y: "the next note",
    labels: [],
  },
  worksheet: {
    intro:
      "A Chaos box runs Rössler's system slowly, one loop a second. Its lamp lights each time the orbit crosses a plane, and a voice plays.",
    predict: [
      "How often will the orbit cross the plane? Always at the same rhythm?",
      "If each note takes the value of x at a crossing of the x plane, what melody will you hear?",
    ],
    draw: "Before the section moves to y, sketch in pencil where you think the dots (this note across, the next note up) will fall. Then copy the map in pen.",
    questions: [
      "What happened to the rhythm when the plane moved to 70 %?",
      "Why did x sampled at the x section give one note only?",
      "Do your dots fill the square or fall on a line? What does that tell you?",
    ],
  },
} as const satisfies TeachPlan;
