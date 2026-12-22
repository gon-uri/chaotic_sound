/**
 * Lesson 2, "Why is it in tune?": tuning is a rescaling of time (docs/math/tuning.md §1,
 * ADR 0006). One loop of Lorenz takes P ≈ 0.55 units of its own time at the knob's default
 * (catalog v2); to play A3 the box runs that clock k = P·f ≈ 121 times faster than real
 * time, so one loop lasts 1/220 s. The shape, and so the timbre, does not depend on the note.
 * Pitch lock (§3) recomputes k when Param changes P. Tonality is spec §4.2 step 7.
 */

import type { Lesson } from "../format.ts";
import patch from "../patches/in_tune.json";

export const inTune: Lesson = {
  id: "in-tune",
  patch: patch as unknown as Lesson["patch"],
  exhibit: "voice",
  next: "section",
  learned:
    "A chaotic system has no note of its own: the instrument tunes it by running its time faster or slower, so the shape stays and only the speed changes.",
  steps: [
    {
      id: "play",
      text: "This box plays Lorenz's system on the note A3. Press Play.",
      enter: [{ do: "load" }],
      target: { ui: "play" },
      until: { when: "playing" },
      widget: { kind: "loopClock", box: "voice" },
    },
    {
      id: "note",
      text: "Pick another note, higher or lower, and watch the screen on the box.",
      target: { box: "voice", row: "pitch" },
      until: { when: "param", box: "voice", name: "note", changed: true },
      widget: { kind: "loopClock", box: "voice" },
      after: "The picture on the screen did not change. Only its speed did.",
    },
    {
      id: "clock",
      text: "The box runs Lorenz's clock faster until an average loop lasts one period of the note. No single loop is exact: that is why the raw voice sounds rough.",
      widget: { kind: "loopClock", box: "voice" },
    },
    {
      id: "octave",
      text: "So pitch is speed: twice as fast is one octave up. The shape of the loop, and so the timbre, stays the same.",
      widget: { kind: "loopClock", box: "voice" },
    },
    {
      id: "param",
      text: "Turn Param. The shape changes, and so does how long a loop takes in Lorenz's time, yet the note stays.",
      target: { box: "voice", row: "param" },
      until: { when: "param", box: "voice", name: "param", changed: true, by: 0.1 },
      widget: { kind: "loopClock", box: "voice" },
      after:
        "That is pitch lock: the box follows the loop's new length, so the note does not move.",
    },
    {
      id: "raw",
      text: "Turn Tonality all the way down. You hear the raw orbit, a rough buzz.",
      target: { box: "voice", row: "tonality" },
      until: { when: "param", box: "voice", name: "tonality", below: 0.05 },
    },
    {
      id: "tone",
      text: "Now turn it all the way up. The same harmonics become a steady tone.",
      target: { box: "voice", row: "tonality" },
      until: { when: "param", box: "voice", name: "tonality", above: 0.95 },
      after:
        "Tonality moves each harmonic band of the orbit onto a clean partial, keeping their balance.",
    },
  ],
};
