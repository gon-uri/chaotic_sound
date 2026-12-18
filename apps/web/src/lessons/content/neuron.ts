/**
 * Lesson 9, "A neuron that keeps time": the Hindmarsh–Rose neuron in a Chaos box (ADR 0038,
 * ADR 0042). Its gate on the slow current z, low on z's ramp, fires once per burst: a beat
 * whose gaps never settle; on the voltage x it fires once per spike: drum rolls.
 *
 * Mathematics and history: docs/systems/hindmarshrose.md ("In plain words": a burst ends when
 * the slow variable is high enough, and it drains away in the silence; "In chaotic_sound":
 * the Chaos box's period is the time from one burst to the next, the gate on z at 0.3 rises
 * once per burst, on x once per spike); docs/studies/bursting.md (Q2, Q5). The section and
 * the gate: spec §4.12 (a Poincaré section, lesson 3).
 *
 * What the learner hears and sees, measured on this patch in
 * test/lessons.experiments.test.ts, "lesson 9": at Threshold 50 % on z the drum hits 1.14
 * times per burst (some bursts give two: the spikes leave ripples on z near the middle of its
 * ramp); at 30 % 0.99 times per burst at the default, 0.93–1.00 across the knob (a short
 * burst may stop before z reaches the line); the time between hits varies by 28–38 %
 * (standard deviation over mean), and its mean stays within 5 % of the period (0.6 s) from
 * one end of the knob to the other (the box keeps one burst per period, by rescaling time,
 * as a voice keeps its note); on x at 70 % one hit per spike, 3 to 11 spikes in a burst,
 * and the drum's envelope falls below half between two hits (a roll, not a hum).
 *
 * The knob does less than the preset's line says ("the bursts grow longer"): across its
 * range the mean spikes per burst stay between 4.5 and 5.0 and the longest bursts have 8 to
 * 12 spikes, so the lesson says the spread stays, not that the bursts lengthen.
 */

import type { Lesson } from "../format.ts";
import patch from "../patches/neuron.json";

const picture = { kind: "burstRhythm", box: "neuron" } as const;

export const neuron: Lesson = {
  id: "neuron",
  patch: patch as unknown as Lesson["patch"],
  exhibit: "neuron",
  learned:
    "A bursting neuron keeps time with chaos: a section low on its slow current counts its bursts, one on its voltage counts its spikes, and the rhythm never settles.",
  steps: [
    {
      id: "meet",
      text: "This Chaos box runs a model nerve cell. Press Play and watch its screen: quick spikes in groups, then a silence, again and again.",
      enter: [{ do: "load" }],
      target: { ui: "play" },
      until: { when: "playing" },
      after:
        "Each group is a burst: the slow current z, drawn beneath, climbs until it stops the firing.",
    },
    {
      id: "beat",
      text: "Each time the gate lamp lights, the drum hits. Listen for a few seconds: does it keep a steady beat?",
      target: { box: "neuron" },
      until: { when: "probe", box: "neuron", name: "gate", above: 0.5, times: 8 },
      after: "About one hit per burst, but now and then a burst gives two.",
    },
    {
      id: "threshold",
      text: "The dashed line on z is the section. Turn Threshold down to 30 %, low on the ramp of z.",
      target: { box: "neuron", row: "threshold" },
      until: { when: "param", box: "neuron", name: "threshold", below: 0.305 },
      after: "Now each burst gives one hit: z crosses the line once on its way up.",
    },
    {
      id: "rhythm",
      text: "One hit per burst, yet the gaps between hits differ. This picture sorts many of them: a metronome would draw one bar, at the dashed line.",
      widget: picture,
    },
    {
      id: "current",
      text: "Turn the current I, the box's Param, from one end to the other, and watch the picture.",
      target: { box: "neuron", row: "param" },
      until: { when: "param", box: "neuron", name: "param", changed: true, by: 0.3 },
      widget: picture,
      after:
        "The beat keeps its pace, one burst per period on average, but its spread never shrinks to one bar.",
    },
    {
      id: "roll",
      text: "Switch the section to x, the voltage itself; the lesson puts the line at 70 %. Now every spike crosses it.",
      enter: [{ do: "set", box: "neuron", name: "threshold", value: 0.7 }],
      target: { box: "neuron", row: "section" },
      until: { when: "param", box: "neuron", name: "section", is: "x" },
      after: "A drum roll: one hit per spike, from 3 to 11 in a burst.",
    },
    {
      id: "drummer",
      text: "Two copies of one neuron: the gate on z plays the drum on each burst, the gate on x a tick on each spike. This is the preset Neuron Drummer.",
      enter: [
        { do: "load" },
        { do: "set", box: "neuron", name: "threshold", value: 0.3 },
        { do: "set", box: "drum", name: "note", value: "A1" },
        { do: "set", box: "drum", name: "tonality", value: 0.2 },
        { do: "set", box: "kick", name: "decay", value: 0.85 },
        { do: "set", box: "kick", name: "sustain", value: 0.4 },
        { do: "set", box: "kick", name: "release", value: 0.75 },
        { do: "mute", box: "hat", muted: false },
      ],
      target: { box: "spikes" },
    },
  ],
};
