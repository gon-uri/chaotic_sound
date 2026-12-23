# 0027. Guided lessons: a format, a player beside the patch, and four first lessons

- Status: Proposed
- Date: 2026-12-18

## Context

The app is educational first (vision, ADR 0020). The exhibit (Learn more, the Atlas) explains
the systems to people who already want to read. Nothing yet takes a newcomer by the hand: a
musician who has never heard of a strange attractor, or a physicist who has never patched a
synthesizer, opens a box full of knobs and does not know what to listen for.

Improvement 3.6 (`docs/roadmap.md`) and `docs/ideas/guided-lessons.md` ask for short
interactive stories that play the patch with the learner: do something, hear something, and
only then put a name on it. Batch 3 left a slot for them (`apps/web/src/lessons/LessonSlot.tsx`:
`LessonSlot`, `LessonButton`, `LessonEntry`) and a hook to point at things: every box has
`data-id`, every control row `data-row`.

Constraints: the first load is capped at 300 kB gzip (`apps/web/scripts/check-budget.ts`, it
was at 293); a lesson must not reach into the engine (the patch JSON is the single source of
truth, ADR 0011); undo must keep working; three themes; never play sound in tests.

## Decision

1. **A lesson is data.** `lessons/format.ts` defines a `Lesson`: an id, its own patch JSON
   (`lessons/patches/*.json`, loaded by the first step), 5 to 8 `Step`s, one sentence
   `learned`, and optionally the box whose exhibit to open and the next lesson. A step has a
   short `text` (two sentences at most), an optional `target` (a box, a row in a box, a CSS
   selector inside a box, or a named UI element such as `play`), optional `enter` actions run
   when the step opens, an optional `until` condition that completes the step by itself, an
   `after` line shown once it is done, an optional live `widget`, and an optional `button`
   that runs actions for the learner.
2. **Actions are normal edits.** `load`, `set` (a parameter), `mute`, `play`, `stop`,
   `stage`, `exhibit`. They go through the stores like a click would (`lessons/run.ts`), so
   undo works and nothing touches the engine directly.
3. **Conditions are pure functions of a snapshot of the app** (`lessons/conditions.ts`):
   playing, restarted, played for N seconds, a parameter above/below/equal/changed by, a
   cable present, N key presses, a probe crossing a level N times, a box muted, the distance
   between two boxes' probes above/below a level. The rail polls them every 100 ms.
4. **A validator** (`lessons/validate.ts`) checks every lesson in the unit tests: text
   lengths, that targets and widgets name boxes and rows that exist, that each condition is
   not already met when its step opens and can be met by one learner action, that the patch
   is accepted by the engine, and that `next` and `exhibit` exist. A second test file
   (`lessons.experiments.test.ts`) renders each lesson's patch offline and checks the claims
   the text makes (the twins part between 6 and 11 s; the clock is regular; the window is
   periodic).
5. **The player** is pure logic (`lessons/player.ts`: positions, Next, Back, done, the
   patch to rebuild for a saved step) and a thin React shell (`Rail.tsx`). The rail sits on
   the right of the canvas, between the toolbar and the status bar, and the canvas fits the
   lesson's boxes into what is left. A spotlight ring follows the target. Each step shows a
   "waiting" line, then a ✓ with its `after` text. The last position is a closing card: what
   was learned, then the next lesson, the exhibit, or "stay and play".
6. **Progress is saved** in localStorage (`chaotic-sound:lessons`): the step, the steps done,
   the furthest step reached, finished. Opening a lesson from the menu resumes it; from the
   welcome or `?lesson=<id>` it starts over.
7. **The learner's patch is never lost.** Opening a lesson keeps the current patch aside
   (`chaotic-sound:lesson-stash`), unless it comes from a lesson, touched or not (changes made
   to it after leaving go into the undo history, ADR 0049). `chaotic-sound:lesson-patch`
   remembers that it does, also when the page closes in the middle of a lesson. A patch the
   learner did not change (a preset) never takes the place of one kept earlier. The Lessons
   menu offers to bring it back, and the kept copy goes only when the patch is on the canvas.
8. **Three ways in**: a Lessons menu in the toolbar (number, title, a one-line promise, the
   minutes, a finished mark or "continue at step N"), a "New to chaos? Take the three-minute
   tour" entry on the welcome, and `?lesson=<id>`.
9. **Cost**: the menu, the store and the catalog of titles are in the first load (3.1 kB
   gzip, 293 → 296.1). The rail, the widgets, the lessons and their patches are one lazy
   chunk (11.5 kB gzip).
10. **Accessibility**: the rail is a labelled `complementary` region; step text and status
    are announced through `aria-live`; every control is a button with a name; the progress
    dots say which step is done and which is current; reduced motion turns off the ring's
    pulse, the done flash and the view's glide. The rail does not register as an overlay, so
    it never takes the keyboard from the canvas (Space still plays).
11. **The first four lessons**: "What is chaos?" (twin Lorenz Chaos boxes a millionth apart;
    the distance on a log axis; the Lyapunov exponent), "Why is it in tune?" (time scaling,
    pitch lock, tonality), "A section you can hear" (the Chaos box's gate as a Poincaré
    section; a return map), "Order inside chaos" (the Rössler period-3 window on an orbit
    diagram).

## Consequences

- Writing a lesson needs no React: a TS file in `lessons/content/`, a patch JSON, a line in
  `lessons/catalog.ts` and `lessons/content/index.ts` (`docs/design/lessons.md`). The
  validator catches most mistakes before a browser is opened.
- Lessons depend on box internals only through `data-row` names. The Chaos box's period,
  section and threshold rows have no `name` yet, so lesson 3 targets them with CSS selectors
  (`.section-block`); giving those rows a `name` would remove the only fragile targets.
- A lesson's timing claims depend on the sample rate (the twins part at 7.4 s at 44.1 kHz,
  8.0 s at 48 kHz, 16 s at 96 kHz, because the Chaos box integrates per sample). The steps
  therefore wait on the measured distance, not on a clock.
- The menu and its store cost 3.1 kB gzip of the first load, leaving 3.9 kB of budget.
- Lessons replace the patch; the stash brings back one patch (the last work before a lesson),
  not a history.

## Alternatives considered

- **A tour library** (Shepherd, driver.js, Intro.js): pointing and popovers only, no
  conditions on the patch, a new dependency, and popovers that cover the boxes being
  explained. Rejected.
- **Lessons as Markdown with embedded directives**: nicer to write, but conditions and
  actions would need a parser and lose type checking. The TS object is checked by the compiler
  and the validator.
- **A modal or overlay player**: it would take the keyboard and hide the patch, which is the
  thing being taught. The rail stays beside it.
- **Driving the engine directly** (for example to reset the twins or measure the distance
  from the audio thread): faster to build, but it would break undo and the rule that the
  patch is the single source of truth. The lessons use probes, which the app already reads.
- **Rössler for the twins** (as in the idea note): it also works (about 8.5 s at T = 0.3 s),
  but Lorenz is the system of the 1963 discovery and of the butterfly, so the first lesson
  uses Lorenz.
