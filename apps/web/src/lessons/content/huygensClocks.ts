/**
 * The lesson "Huygens' clocks": two oscillators that pull each other fall into step
 * (mutual synchronization, spec v0.9 §4.2 step 6 "Drive loops", ADR 0039, ADR 0041).
 *
 * Mathematics: docs/math/synchronization.md §6 (Arnold tongues and Adler's equation: the
 * pull needed grows with the detuning; a locked pair meets at a common pitch, and the voice
 * pulled less keeps its own) and docs/studies/mutual-coupling.md (a, b). History:
 * docs/math/synchronization.md §6, "History: Huygens's clocks" (sources opened there, ADR
 * 0037): in 1665, recovering from an illness, Huygens saw two pendulum clocks on a common
 * support swing in step; he wrote of it to his father. The lesson does not claim our voices
 * swing in opposite directions as his did (they lock nearly in phase).
 *
 * The patch: two Rössler voices on their route's single loop (a clean periodic clock), A3
 * and A3 + 15 cents, cabled both ways (Sync into Drive), both Couplings at 0, into a Sum.
 *
 * What the learner hears, measured on this patch in test/lessons.experiments.test.ts,
 * "Huygens' clocks": free, the mix's loudness swings by ±82 % about twice a second (the
 * beating; 1.9 Hz is the 15 cents at 220 Hz); left alone pulled (right's knob at 0) keeps
 * step from about 11 % and then plays right's pitch (+15 cents), and the swing falls to
 * ±4 %; both pulling at 13–20 % they meet at about +7 cents; with left below 3 % and right
 * at 13 % or more they meet at left's note (within 1 cent): the voice pulled less keeps its
 * pitch. No setting of the lesson comes near amplitude death (400 cents and more).
 */

import type { Lesson } from "../format.ts";
import patch from "../patches/huygens_clocks.json";

const picture = { kind: "tongue", a: "left", b: "right" } as const;

export const huygensClocks: Lesson = {
  id: "huygens-clocks",
  patch: patch as unknown as Lesson["patch"],
  exhibit: "left",
  next: "two-become-one",
  learned:
    "Two clocks that only nudge each other can agree on one rhythm: the closer their notes, the weaker the pull it takes, and the clock that is pulled less keeps its own time.",
  steps: [
    {
      id: "play",
      text: "Two Rössler voices tick like clocks, 15 cents apart. Press Play: together they swell and fade about twice a second, which musicians call beating.",
      enter: [{ do: "load" }],
      target: { ui: "play" },
      until: { when: "playing" },
      widget: picture,
    },
    {
      id: "pull",
      text: "Cables join them both ways, Sync into Drive, but no one pulls yet. Turn up left's Coupling slowly until the beating stops.",
      target: { box: "left", row: "coupling" },
      until: { when: "probe", box: "left", name: "coherence", above: 0.9, for: 1 },
      widget: picture,
      after:
        "The beating stopped: left keeps step with right, and its two pendulums now swing at a fixed angle.",
    },
    {
      id: "who",
      text: "Only left is pulled. Which voice changed its pitch to keep step?",
      widget: picture,
      choice: [
        {
          label: "Left",
          correct: true,
          reply:
            "Yes: left moved up 15 cents to right's pitch. Right, not pulled at all, kept its own.",
        },
        {
          label: "Right",
          reply: "Not this time: right is not pulled at all. Left moved up 15 cents to meet it.",
        },
        {
          label: "Both, halfway",
          reply: "Not yet: only left is pulled, so only left moved, all 15 cents.",
        },
      ],
    },
    {
      id: "both",
      text: "Now let right pull back: turn right's Coupling up to about 15 %. Both pull, so neither leads.",
      target: { box: "right", row: "coupling" },
      until: { when: "param", box: "right", name: "coupling", above: 0.13 },
      widget: picture,
      after: "They meet between their two notes: neither one leads now.",
    },
    {
      id: "tug",
      text: "Turn left's Coupling down to almost nothing, below 3 %, and read the pitch on the faces.",
      target: { box: "left", row: "coupling" },
      // The coupling in use (the probe), held a second: the pair has settled at its new pitch.
      until: { when: "probe", box: "left", name: "coupling", below: 0.03, for: 1 },
      widget: picture,
      after:
        "Now right gives way to left's note: the clock that is pulled less keeps its own time.",
    },
    {
      id: "tongue",
      text: "The picture maps it: in the shaded tongue the pair keeps step. The further apart the notes, the stronger the pull it takes.",
      widget: picture,
    },
    {
      id: "name",
      text: "In 1665 Christiaan Huygens, recovering from an illness, saw two pendulum clocks on one support keep time together, swinging opposite ways. Oscillators that fall into step by pulling each other are called synchronized.",
      widget: picture,
    },
  ],
};
