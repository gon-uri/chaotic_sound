# How to write a guided lesson

A guided lesson is a short story that plays the patch with the learner: do something, hear
something, and only then put a name on it. The player and the format are described in
ADR 0027; this page is the recipe. The code lives in `apps/web/src/lessons/`.

## The rules of a good lesson

1. **Experience first, name second.** The learner hears the twins part before the word
   "chaos"; sees the dots draw a curve before "return map". A term appears only in a step
   after the one where it was experienced.
2. **One idea per lesson, 5 to 8 steps, 3 or 4 minutes.** Each step text is one or two
   short sentences (at most 220 characters); the `after` line is one sentence.
3. **Plain words.** No formulas in the text. The widgets carry the numbers.
4. **Every claim is checked.** A sentence about the mathematics cites a page in `docs/`
   (the system pages, `docs/math/`, the spec) in the lesson file's header comment. A claim
   about what the learner will hear or see is measured by a test in
   `apps/web/test/lessons.experiments.test.ts` (the patch is rendered offline).
5. **Wait on what happens, not on a clock.** Timings change with the sample rate (the Chaos
   box integrates per sample), so a step waits for a condition ("the distance passed 0.1"),
   never for "ten seconds".
6. **Never trap the learner.** Every step can be skipped; Back always works; leaving keeps
   the place; the learner's own patch is kept aside and can be brought back.

## The pieces

| File | What it holds |
|---|---|
| `lessons/catalog.ts` | The list shown in the menu: id, title, one-line promise, minutes. First load: keep it short. |
| `lessons/content/<name>.ts` | The lesson: steps, the closing sentence, next lesson, exhibit. |
| `lessons/content/index.ts` | The map from id to lesson. |
| `lessons/patches/<name>.json` | The lesson's starting patch (a normal patch document). |
| `lessons/format.ts` | The types: `Lesson`, `Step`, `Action`, `Condition`, `Widget`, `Target`, and `LIMITS`. |
| `lessons/validate.ts` | The checks every lesson must pass (run by `test/lessons.test.ts`). |
| `lessons/strings.ts`, `strings-rail.ts` | The player's own UI text (not the lessons'). |

A step, in short (see `format.ts` for every option):

- `text`: what to do or what to notice.
- `enter`: actions run when the step opens (`load`, `set`, `mute`, `play`, `stop`, `stage`,
  `exhibit`, `curtain`). The first step must `load`. Actions are normal edits: undo works.
- `{ do: "curtain", down: true, labels: { voice_a: "A" } }` drops **the curtain** (ADR 0035):
  the patch keeps playing, but every box becomes a lettered cover with no name, face or
  cables (voices keep Mute and Solo). `labels` pins letters the text names; the others are
  shuffled but stable. `down: false` lifts it with a short reveal. Back, jumping and resuming
  put the curtain where the lesson had it at that step; leaving the lesson lifts it. While it
  is down a `target` can only be a whole box (the validator says so). Lesson 6 uses it.
- `target`: what the spotlight rings. `{ box }`, `{ box, row }` (a `data-row`: an input
  port's name, or a `<Row name>`), `{ box, css }` (a last resort), or `{ ui: "play" }` (an
  element marked `data-lesson="play"`).
- `until`: the condition that completes the step by itself (`playing`, `restarted`,
  `played`, `param`, `cable`, `key`, `probe`, `muted`, `distance`). Without one, Next goes on.
  A `probe` or `distance` level can be asked to **hold** with `for` (seconds, counted only
  while playing; leaving the range starts again): `{ when: "probe", box: "follower", name:
  "sync_error", below: 0.03, for: 1 }` is "locked for a second". Use `for` whenever a live
  value hovers near the level (it filters bursts); a `probe` with both `above` and `below`
  must have it.
- `choice`: instead of `until`, 2 to 4 answers (`label`, `reply`, one `correct: true`). A
  pick shows ✓ or ✗ with the reply and counts as done, right or wrong (a guess is not a
  test); skipping leaves the step undone. Ask about something the ear cannot settle, then
  show it (lesson 6 asks, then draws the maps).
- `after`: one sentence shown with a ✓ once the condition is met.
- `widget`: a live picture (`twinDistance`, `returnMap`, `returnMaps`, `syncError`,
  `loopClock`, `orbitStrip`). `returnMap` plots any Sample & hold (with the Chaos box it
  samples, the faint curve of where its values can land); `returnMaps` puts two or more
  side by side; `syncError` draws a voice's lock error on a log axis, with the lock lamp's
  level dashed.
- `button`: a labelled button inside the step that runs actions for the learner.

## Adding a lesson

1. Build the patch in the editor, export it (File → Save), and put it in
   `lessons/patches/`. Give the boxes short, meaningful ids (`voice`, `twin_a`): the steps
   name them.
2. Write `lessons/content/<name>.ts` (the example below), add it to `content/index.ts`, and
   add its title, promise and minutes to `catalog.ts`.
3. Run `npx vitest run apps/web/test/lessons.test.ts`. The validator reports a target that
   does not exist, a condition already met when its step opens, a condition no single action
   can meet, a text too long, a missing `next`.
4. Add the measurements behind the text to `lessons.experiments.test.ts`.
5. Open `http://localhost:5174/?mute&nowelcome&lesson=<id>` and go through it in the three
   themes.
6. Write the teacher's plan and the student's worksheet: [teaching.md](teaching.md). The
   tests fail until every lesson has both, in English and in Spanish.

## A full example: "Why is it in tune?"

The patch (`lessons/patches/in_tune.json`): one Lorenz voice on A3 into the output.

```json
{
  "format": "chaotic-sound-patch",
  "version": 0,
  "blocks": [
    { "id": "voice", "type": "dynamical",
      "params": { "system": "lorenz", "note": "A3", "param": 0.52, "tonality": 0.5 },
      "ui": { "x": 40, "y": 40 } },
    { "id": "out", "type": "output", "params": { "volume": 0.7 }, "ui": { "x": 402, "y": 133 } }
  ],
  "cables": [{ "from": "voice.out", "to": "out.in" }]
}
```

The lesson (`lessons/content/inTune.ts`):

```ts
/**
 * Lesson 2, "Why is it in tune?": tuning is a rescaling of time (docs/math/tuning.md §1,
 * ADR 0006). One loop of Lorenz takes P ≈ 0.55 units of its own time at the knob's default
 * (catalog v2); to play A3 the box runs that clock k = P·f ≈ 121 times faster than real
 * time, so one loop lasts 1/220 s. Pitch lock (§3) recomputes k when Param changes P.
 * Tonality is spec §4.2 step 7.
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
```

What to notice:

- The name "pitch lock" comes in the `after` line of the step where the learner has just
  turned Param and heard the note stay.
- Steps 3 and 4 have no condition: they explain, and Next goes on. The live clock beside them
  shows one loop lasting 4.55 ms at A3 and how much faster the box runs Lorenz's time.
- `changed: true, by: 0.1` asks for a real turn of the knob, not a nudge.
- Its catalog line: `{ id: "in-tune", title: "Why is it in tune?", promise: "An attractor
  has no pitch. Find out how it plays a note.", minutes: 3 }`.

## Lessons 5 and 6: what the numbers had to say

- "Two become one" claims only what `test/lessons.experiments.test.ts` measures on the
  lesson's own patch: at Coupling 0, 12 %, 17 % and 22 % no lock in 12 s and the lamp stays
  dark; at 35 %, 40 %, 50 % and 70 % locked within 1.1 s (one second under 3 %); turned
  down to 15 % the pair parts within 2.5 s; through z at 60 %, 80 % and 100 % no lock. The
  study says some Lorenz followers lock through z between κ 1 and 5 (22–50 %), half of them
  onto the mirror image; this pair does not (median 26–32 %), so the lesson sets 80 % and
  says "no lock at this pull", not "never".
- "Chaos or noise?" uses its own patch because example 22's lead repeats one note (it
  samples x at Lorenz's x section). Its two melodies play the same six notes at about 3.4
  notes a second; the jump between neighbours in the return map is 1.2 of the spread for
  the dice and 0.27 for the orbit (the test checks > 0.9 and < 0.35).

## A new widget or condition

A widget is a React component in `lessons/widgets/` (draw on a canvas with the theme's
tokens, `learn/look.ts`), added to the `Widget` union and to `widgets/index.tsx`. A condition
is a case in the `Condition` union, in `conditions.ts` (a pure function of the `World`
snapshot), and in `validate.ts` (how one learner action can meet it). Add unit tests for
both.
