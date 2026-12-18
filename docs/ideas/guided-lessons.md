<!-- Design written by an AI lead (2026-12-18) for batch 3. Accepted as the brief for ADR 0027. Needs owner review. -->

# Guided lessons

The app can be played and looked at, and the exhibits explain each system. What is missing
is a path through the ideas: someone who knows no dynamics should be able to press "What is
chaos?" and, three minutes later, have *done* the butterfly effect with their own hands.

## What a lesson is

A short story (five to eight steps) on a rail at the side of the editor. Each step has a
sentence or two, may change the patch, points at one control, and waits for the learner to
do something. The patch stays a real patch: the learner can wander off, and come back.

- **A lesson is data**, not code: a list of steps in one file per lesson. A step has a text,
  optional actions on entering (load a patch, set parameters, start or stop the sound, open
  the Stage or an exhibit), an optional target to light (a box, a control row, a toolbar
  button), and an optional condition that completes it (a parameter crossed a value, the
  sound is playing, a cable exists, a key was played, some seconds passed). A step without
  a condition has a Next button.
- **Conditions read the same stores as the UI** (the patch, the transport, the live
  probes); lessons never reach into the engine.
- **Every action is a normal edit**, so undo works and nothing a lesson does is special.
- **Pointing**: a box is `[data-id="<block id>"]`, a control row inside it is
  `[data-row="<name>"]` (set by `Row` in `BoxFrame.tsx`).
- **Leaving** is always one press; progress per lesson is remembered in the browser.
- Lessons are a lazy chunk: the first load does not grow.

## The first four lessons

1. **What is chaos?** Two Rössler voices that start one millionth apart. Listen: one
   sound. Wait: they drift apart, and the screens show two different orbits. Mute one,
   restart, try again: it happens every time, and never the same way. The butterfly effect
   is not noise: the rule is exact, the future is not.
2. **Why is it in tune?** One Lorenz voice. Change the note: the picture stays the same
   and only its speed changes. An attractor has no pitch of its own; the instrument plays
   time faster or slower until one loop lasts one period of the note. Then turn Tonality:
   from the raw orbit to a clean tone.
3. **A section you can hear.** A Chaos box at one loop per second. The plane in the
   picture is a Poincaré section; each crossing lights the lamp and plays a drum. Move the
   threshold, change the variable: a clock becomes an irregular trigger. Then sample one
   variable at each crossing: a melody that never repeats.
4. **Order inside chaos.** Sweep the Param knob slowly across a periodic window: the
   tangle collapses into a simple loop and the sound into a clean note, then breaks up
   again. The exhibit's orbit diagram shows where the windows are.

Later, with batch 3's engine work: **Two become one** (synchronization), **Chaos or
noise?** (a Noise box beside an attractor), and **The route to chaos** (needs parameter
values below the chaotic range, and a study of the tuning there).
