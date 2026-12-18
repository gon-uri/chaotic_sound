/**
 * Lesson 5, "Two become one": synchronization of chaos (docs/math/synchronization.md,
 * docs/studies/coupling.md, spec §4.2 step 6, ADR 0026).
 *
 * Two Lorenz voices on A3 with different seeds: free, their orbits differ and the pair beats
 * (the butterfly effect of lesson 1). A cable from the leader's Sync to the follower's Drive
 * adds the pull ε·(y★ − y) to the follower's y equation, with κ = 20·c² pulls per loop. Below
 * the threshold (κ ≈ 1.8, Coupling ≈ 30 %, study Q1) the follower stays free; above it the
 * follower falls onto the leader's orbit within a few loops (Q2) and stays there: the lock
 * error drops from about 40 % to 0.3 % (Q2's "error when locked"). Turned down again, the
 * conditional Lyapunov exponent is positive and the two part.
 *
 * Through z the follower cannot lock above κ ≈ 7 (Coupling ≈ 60 %): z is the same on both
 * wings of the attractor ((x, y, z) → (−x, −y, z) is a symmetry), so it cannot tell the
 * follower which wing the leader is on (study Q1, math note §3). The lesson sets 80 % first.
 * Pecora and Carroll, Phys. Rev. Lett. 64, 821 (1990).
 *
 * The numbers each step relies on are measured in test/lessons.experiments.test.ts.
 */

import type { Lesson } from "../format.ts";
import patch from "../patches/two_become_one.json";

export const twoBecomeOne: Lesson = {
  id: "two-become-one",
  patch: patch as unknown as Lesson["patch"],
  exhibit: "leader",
  next: "chaos-or-noise",
  learned:
    "A chaotic system can follow another one exactly: pulled hard enough through the right variable, its errors shrink instead of growing, and two orbits become one.",
  steps: [
    {
      id: "play",
      text: "Two Lorenz voices play the same note, A3. Press Play: each orbit wanders its own way, and together they sound rough and beating.",
      enter: [{ do: "load" }],
      target: { ui: "play" },
      until: { when: "playing" },
    },
    {
      id: "cable",
      text: "Drag a cable from the leader's Sync output to the follower's Drive input. Its Coupling is at zero, so nothing changes yet.",
      target: { box: "follower", row: "drive" },
      until: { when: "cable", from: "leader.sync", to: "follower.drive" },
      widget: { kind: "syncError", box: "follower" },
      after:
        "The follower now hears the leader. The dashed line on its screen is the leader's orbit.",
    },
    {
      id: "weak",
      text: "Turn the follower's Coupling up a little, to about 20%. Watch the line in the picture below.",
      target: { box: "follower", row: "coupling" },
      until: { when: "param", box: "follower", name: "coupling", above: 0.12, below: 0.22 },
      widget: { kind: "syncError", box: "follower" },
      after: "Still two voices: a weak pull cannot hold a chaotic orbit.",
    },
    {
      id: "lock",
      text: "Keep turning, slowly. Somewhere past a third of the way, the dashed orbit and the bright one merge into one curve.",
      target: { box: "follower", row: "coupling" },
      until: { when: "probe", box: "follower", name: "sync_error", below: 0.03, for: 1 },
      widget: { kind: "syncError", box: "follower" },
      after:
        "COPYING: the error fell a hundredfold and the beating stopped. Two chaotic voices, one orbit.",
    },
    {
      id: "part",
      text: "Now turn Coupling back down, below 20%.",
      target: { box: "follower", row: "coupling" },
      until: { when: "probe", box: "follower", name: "sync_error", above: 0.1, for: 1 },
      widget: { kind: "syncError", box: "follower" },
      after: "They part again: as soon as the pull is too weak, the butterfly effect wins.",
    },
    {
      id: "z",
      text: "The lesson sets Coupling to 80%. Now switch the follower's Variable from y to z, and watch the lamp.",
      enter: [{ do: "set", box: "follower", name: "coupling", value: 0.8 }],
      target: { box: "follower", row: "couple" },
      until: { when: "param", box: "follower", name: "couple", is: "z" },
      widget: { kind: "syncError", box: "follower" },
      after:
        "No lock at this pull: z is the same on both wings of the butterfly, so it cannot tell the follower which wing the leader is on.",
    },
    {
      id: "name",
      text: "A chaotic system that falls onto another's orbit is called synchronization of chaos. Louis Pecora and Thomas Carroll found it in 1990.",
      widget: { kind: "syncError", box: "follower" },
    },
  ],
};
