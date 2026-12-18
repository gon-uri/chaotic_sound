/**
 * The teacher's plan for lesson 5, "Two become one" (lessons/content/twoBecomeOne.ts).
 *
 * Sources. Mathematics: synchronization of chaos, the coupling term ε·(y★ − y), the
 * conditional Lyapunov exponent that decides the lock, and why z cannot tell the follower
 * which wing the leader is on (docs/math/synchronization.md §1–3; docs/studies/coupling.md).
 * History: Pecora and Carroll's 1990 paper, only as a reference (docs/systems/moorespiegel.md,
 * reference 13); the plan names it and claims nothing more. What the class hears and sees:
 * test/lessons.experiments.test.ts, "lesson 5" (at Coupling 0, 12 %, 17 % and 22 % no lock in
 * 12 s and the lamp stays dark; at 35 %, 40 %, 50 % and 70 % locked within 1.5 s; turned down
 * to 15 % the pair parts within 2.5 s; through z at 60 %, 80 % and 100 % no lock). The
 * picture: test/teach.test.ts (the error falls below the lamp's level after Coupling 50 %,
 * and rises above 0.1 after 15 %).
 */

import type { TeachPlan } from "../format.ts";

export const plan = {
  lesson: "two-become-one",
  goal: "A chaotic system can follow another one exactly: pulled hard enough through the right variable, its errors shrink instead of growing, and two orbits become one.",
  audience:
    "Physics and engineering classes from about age 16, and music classes curious about why two players fall into step.",
  prior:
    "Lesson 1 (two nearby orbits part). For the physics: a force that pulls towards a target, like a spring.",
  room: {
    projector:
      "One computer, speakers and a projector: the beating stops at the lock, which a whole room hears.",
    pairs:
      "One device per pair with headphones: each pair finds its own threshold, then compares it with the others.",
  },
  timeline: [
    { minutes: 3, what: "Play the two free voices; predict what a pull will do." },
    { minutes: 4, what: "Plug the cable; a weak pull." },
    { minutes: 6, what: "Find the lock; let it go." },
    { minutes: 4, what: "Through z: no lock. Why?" },
    { minutes: 3, what: "Pecora and Carroll, and the check questions." },
  ],
  moments: [
    {
      covers: ["play", "cable"],
      do: "Play the two voices on the same note, then let a student drag the cable from the leader's Sync to the follower's Drive.",
      ask: "Both voices play A3, yet they beat. Why? And will a cable with Coupling at zero change anything?",
      expect:
        "Their orbits differ (the butterfly effect again), so the waveforms differ. With Coupling at zero nothing changes.",
      wrong: "Same note means same sound.",
      meet: "Same note means the same speed of the clock, not the same orbit: point at the two screens.",
    },
    {
      covers: ["weak", "lock"],
      do: "Turn the follower's Coupling up slowly. Ask the class to say stop when the beating stops.",
      ask: "Will a small pull make the follower follow a little, or not at all?",
      expect:
        "Not at all: up to about a fifth there is no lock. Past about a third the error falls a hundredfold within a second or two and the lamp lights.",
      wrong: "The follower follows more and more as the pull grows, smoothly.",
      meet: "Show the error on its log scale: it hovers high, then drops at once. Below a threshold the chaos wins; above it every error shrinks.",
    },
    {
      covers: ["part"],
      do: "Turn Coupling back down below 20 %.",
      ask: "Once locked, will they stay together if we weaken the pull?",
      expect: "No: they part within about two seconds and the beating comes back.",
      wrong: "Once in step, they stay in step.",
      meet: "The lock is not memory: tiny errors are always there, and without a strong pull they grow as in lesson 1.",
    },
    {
      covers: ["z", "name"],
      do: "The lesson sets Coupling to 80 %; let a student switch Variable from y to z.",
      ask: "A pull through z, even a strong one: will they lock?",
      expect:
        "No lock at this pull: z is the same on both wings of the butterfly, so it cannot tell the follower which wing the leader is on.",
      wrong: "A strong enough pull through any variable must lock.",
      meet: "Draw the butterfly: a point on the left wing and its mirror on the right share the same z. The cable cannot carry what z does not know.",
    },
  ],
  extension:
    "Give the follower another system (Rössler instead of Lorenz) and try to lock it. Ask the group what they observe, and why two different systems might not fall onto one orbit.",
  checks: [
    {
      q: "What happens below the threshold, and what above it?",
      a: "Below, the pull is too weak and the butterfly effect keeps the orbits apart. Above, every small error shrinks and the follower falls onto the leader's orbit.",
    },
    {
      q: "Why did the pair part when Coupling went down?",
      a: "Small errors are always present; once the pull is too weak, chaos makes them grow exponentially again.",
    },
    {
      q: "Why could z not lock the pair?",
      a: "z takes the same value on both wings of the Lorenz attractor, so it cannot tell the follower which wing the leader is on.",
    },
  ],
  picture: {
    caption:
      "The follower's lock error in the lesson's patch, computed with the engine: free at Coupling 0, locked within a second of Coupling 50 %, apart again at 15 %. The dashed line is the lamp's level.",
    x: "time (s)",
    y: "lock error",
    labels: ["Coupling 50 %", "15 %", "lamp"],
  },
  worksheet: {
    intro:
      "Two Lorenz voices play the same note, A3. A cable lets the leader pull the follower; Coupling sets how hard.",
    predict: [
      "As Coupling grows, will the follower follow a little more each time, or all at once?",
      "Once they are locked, will they stay locked if you turn Coupling down?",
    ],
    draw: "Sketch the lock error against time: before the pull, after a strong pull, after turning it down. Use the log scale.",
    questions: [
      "At about which Coupling did the beating stop? Compare with the others.",
      "What happened when you turned it down? Why?",
      "Why did the pull through z fail?",
    ],
  },
} as const satisfies TeachPlan;
