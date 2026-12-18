/**
 * The teacher's plan for lesson 8, "A neuron that keeps time" (lessons/content/neuron.ts).
 *
 * Sources. Mathematics: the Hindmarsh–Rose model (two fast variables make the spikes, a slow
 * one ends each burst and drains in the silence), the Chaos box's period as the time from one
 * burst to the next, and its gates on z and on x: docs/systems/hindmarshrose.md ("In plain
 * words", "In chaotic_sound"); docs/studies/bursting.md (Q2: the spikes slow down inside a
 * burst; Q5: the gates). The section is spec §4.12 (lesson 3). History, only from the system
 * page: Hindmarsh and Rose, 1984, a model built to explain isolated, triggered bursts that
 * also bursts periodically under a steady current; the page says the paper is indexed under
 * the pond snail Lymnaea, so the plan does not claim more about which cell it modelled.
 * What the class hears and sees: test/lessons.experiments.test.ts, "lesson 8" (at 50 % on z
 * 1.08–1.25 hits per burst; at 30 % about one; the time between hits varies by 28–38 % and
 * its mean stays within 8 % of the 0.6 s period across the knob; on x at 70 % one hit per
 * spike, 3 to 11 spikes in a burst; the last step builds the preset Neuron Drummer). The
 * picture: test/teach.test.ts.
 */

import type { TeachPlan } from "../format.ts";

export const plan = {
  lesson: "neuron",
  goal: "A model nerve cell fires in bursts: a section low on its slow current counts the bursts, one on its voltage counts the spikes, and their rhythm never settles.",
  audience:
    "Biology, physics and mathematics classes from about age 15; music classes that work with rhythm and drum machines.",
  prior:
    "Lesson 3 (the section) helps. That nerve cells send electrical spikes; the idea of a threshold.",
  room: {
    projector:
      "One computer, speakers and a projector: the spike train on the box and the lamp must be visible from the back.",
    pairs:
      "One device per pair with headphones: each pair moves its own threshold and current, and compares the counts under the screen.",
  },
  timeline: [
    { minutes: 4, what: "Play, watch the spikes in groups, hear the drum on the gate." },
    { minutes: 5, what: "Move the line on z from 50 % to 30 %: one beat per burst." },
    { minutes: 6, what: "The picture of many bursts; turn the current: the spread stays." },
    { minutes: 4, what: "The section on x: a roll on each spike; then both, the Neuron Drummer." },
    { minutes: 4, what: "Check questions." },
  ],
  moments: [
    {
      covers: ["meet", "beat"],
      do: "Play and point at the screen: quick spikes in groups, then silence. The line underneath is the slow current z: it climbs during each group and falls in the silence.",
      ask: "The drum hits each time the gate lamp lights. Will it keep a steady beat, like a metronome?",
      expect:
        "Roughly one hit per group of spikes (a burst), but not evenly spaced, and now and then a burst gives two hits.",
      wrong: "The neuron is a clock that fires at a fixed rate.",
      meet: "Have the class read the counts under the screen aloud for a minute: the numbers of spikes in each burst keep changing.",
    },
    {
      covers: ["threshold"],
      do: "Show the dashed line on z: the gate rises when z climbs through it. Turn Threshold down to 30 %.",
      ask: "Where should the line sit so that every burst crosses it once, and only once?",
      expect:
        "Low on the ramp of z, at 30 %: z crosses it once on its way up in every burst. At 50 % the small ripples each spike leaves on z can cross twice.",
      wrong: "A higher line catches more bursts.",
      meet: "Point at a burst whose z ripples around the middle: at 50 % it crosses twice (two hits); at 30 % the ripples are above the line.",
    },
    {
      covers: ["rhythm", "current"],
      do: "Show the picture of many bursts, then let a student turn the current I from one end of the knob to the other.",
      ask: "A metronome would draw one bar at the period. What will this neuron draw? And will the current make it regular?",
      expect:
        "A spread of times around the period, about a quarter to a third of it wide; the current moves the spread a little but never shrinks it to one bar.",
      wrong: "More current makes the bursts longer and the beat slower.",
      meet: "The box keeps one burst per period on average, by rescaling time as a voice keeps its note (lesson 2). Read the mean on the picture: it stays near the period.",
    },
    {
      covers: ["roll", "drummer"],
      do: "Switch the section to x: the line moves onto the spikes. Then the last step adds a second copy of the neuron, so drum and tick play together.",
      ask: "If the gate watches the voltage x instead of z, how many hits will one burst give?",
      expect:
        "One per spike: a drum roll of 3 to 11 hits, a different length each burst. With both copies: a kick on each burst and a roll of ticks inside it.",
      wrong: "Each burst gives the same roll.",
      meet: "Count the ticks under the screen for three bursts and compare them with the counts above the bursts: they match, and they keep changing.",
    },
  ],
  extension:
    "Hindmarsh and Rose wrote their equations in 1984 to explain bursts in real cells. In pairs, invent a rhythm from two neurons at different currents, and describe what makes it sound alive or mechanical.",
  checks: [
    {
      q: "Why does a gate on z at 30 % give one beat per burst?",
      a: "z climbs once during each burst and falls in the silence; a line low on its ramp is crossed once on the way up in every burst.",
    },
    {
      q: "Why does a gate on x give a roll?",
      a: "x is the voltage: it rises through the line at every spike, and a burst has several spikes, 3 to 11 of them.",
    },
    {
      q: "The beat is irregular. Is the neuron's rhythm random?",
      a: "No: the equations have no dice. The orbit is chaotic: each burst follows from the one before, yet the lengths never settle into a pattern.",
    },
  ],
  picture: {
    caption:
      "Four bursts of the lesson's neuron, from its own patch: the voltage x above, the slow current z below with the section at 30 %. Each dashed line is a gate: one per burst.",
    x: "time (s)",
    y: "x above, z below",
    labels: ["x, the voltage", "z, the slow current", "section, 30 %"],
  },
  worksheet: {
    intro:
      "A Chaos box runs a model nerve cell, the Hindmarsh–Rose neuron. Its spikes come in bursts; a drum hits each time its gate rises.",
    predict: [
      "Will the drum keep a steady beat, like a metronome?",
      "If the gate watches the voltage x instead of the slow current z, how many hits will one burst give?",
    ],
    draw: "Sketch three bursts: the spikes of x on top, the ramp of z below. Draw the line at 30 % on z and mark where the gate rises.",
    questions: [
      "Why did the line at 50 % sometimes give two hits in one burst?",
      "What did the current change in the picture of many bursts, and what did it not change?",
      "Write down the spikes of five bursts from the counts. Do you see a pattern?",
    ],
  },
} as const satisfies TeachPlan;
