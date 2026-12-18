/**
 * Lesson 7, "The road to chaos": one knob carries a Rössler voice from a single loop through
 * period doubling into chaos, with the note held, and past chaos order returns in a window
 * (spec v0.9 §4.2 "Range", ADR 0033, ADR 0040).
 *
 * Mathematics: the period-doubling cascade (a cycle doubles its period again and again, the
 * doublings crowd together, and after infinitely many the orbit is chaotic) and the period-3
 * window past the onset of chaos: docs/studies/route-to-chaos.md ("Question", results 1–2);
 * Rössler's windows: docs/systems/rossler.md. The route's knob map puts the first doubling at
 * knob 0.25, the second at 0.5, the third at 0.625, chaos at 0.75 and the window at about
 * 0.851–0.899 (catalog `route.landmarks`, docs/math/tuning.md §9). Pitch: the route is tuned
 * on the loop time, so the note holds through the doublings (the study, result 3).
 *
 * What the learner hears and sees, measured on this patch (A4, Tonality 0) in
 * test/lessons.experiments.test.ts, "lesson 7": the line an octave below the note is more
 * than 100 dB down at knob 0.05 and 16–21 dB under the note at 0.3 and 0.4 (heard); two
 * octaves below is 38–42 dB under the note at 0.56 and 0.69 (easier seen than heard, so the
 * text says "see"); the note's own line stays within 2 cents of 440 Hz from 0.05 to 0.69; at
 * 0.8 about 9 % of the sound leaves the spectral lines (0.2 % at 0.69): Rössler's chaos is
 * mild there, a breath of noise around a tone that stays within 5 cents of its note, not a
 * rough noise; in the window (0.86–0.89) the octave lines vanish and a line at f₀/3 (an
 * octave and a fifth below) comes about 20 dB under the note. Tonality is 0 because the resynthesis, built on the
 * note's harmonics, hides the tones below it (ADR 0033).
 *
 * Feigenbaum's constant is left out: no page in docs/ yet sources its history (ADR 0037).
 */

import type { Lesson } from "../format.ts";
import patch from "../patches/road_to_chaos.json";

const picture = { kind: "routeDiagram", box: "voice" } as const;

export const roadToChaos: Lesson = {
  id: "road-to-chaos",
  patch: patch as unknown as Lesson["patch"],
  exhibit: "voice",
  next: "huygens-clocks",
  learned:
    "One knob can carry a steady cycle through doublings, each adding a tone an octave lower, into chaos; and inside the chaos, order comes back in windows.",
  steps: [
    {
      id: "play",
      text: "One Rössler voice on its route, heard raw: Tonality is at 0. Press Play and listen to a plain, steady tone.",
      enter: [{ do: "load" }],
      target: { ui: "play" },
      until: { when: "playing" },
      widget: picture,
    },
    {
      id: "turn",
      text: "Turn Param slowly up, past a third of its way, and listen underneath the note.",
      target: { box: "voice", row: "param" },
      until: { when: "param", box: "voice", name: "param", above: 0.3 },
      widget: picture,
      after: "A second tone joined, one octave below, and the note itself did not move.",
    },
    {
      id: "doubling",
      text: "On the box's screen the loop now goes round twice before it closes, so the sound repeats half as often: an octave down. This is a period doubling.",
      widget: picture,
    },
    {
      id: "again",
      text: "Keep turning, past the middle, and watch the picture: each branch splits in two again.",
      target: { box: "voice", row: "param" },
      until: { when: "param", box: "voice", name: "param", above: 0.53 },
      widget: picture,
      after:
        "Four loops: its tone, two octaves down, is about 40 dB under the note, easier to see than to hear.",
    },
    {
      id: "chaos",
      text: "Turn on to three quarters. The splits come faster and faster, then the dots smear into a cloud.",
      target: { box: "voice", row: "param" },
      until: { when: "param", box: "voice", name: "param", above: 0.76 },
      widget: picture,
      after:
        "Chaos: after endlessly many doublings the loop never repeats, and the tone turns rough.",
    },
    {
      id: "guess",
      text: "Past this point the knob goes on into the chaos. What do you expect further along?",
      widget: picture,
      choice: [
        {
          label: "Chaos all the way",
          reply: "Look closer at the cloud: there is a gap in it.",
        },
        {
          label: "Order comes back",
          reply: "Yes: inside the chaos, windows of order open.",
          correct: true,
        },
        {
          label: "The sound stops",
          reply: "No: the orbit stays on its attractor; only its shape changes.",
        },
      ],
    },
    {
      id: "window",
      text: "Turn slowly past 85 %, one arrow press at a time, until the breath of noise is gone and the tone is steady again.",
      target: { box: "voice", row: "param" },
      until: { when: "param", box: "voice", name: "param", above: 0.851, below: 0.899 },
      widget: picture,
      after: "Order again: three loops, and a new low tone an octave and a fifth below the note.",
    },
  ],
};
