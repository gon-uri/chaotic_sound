# 0035. A page for teachers (plans, worksheets, a course) and the curtain

- Status: Proposed
- Date: 2026-12-18

## Context

The six guided lessons (ADR 0027, 0031) teach one person at a screen. A teacher who wants to
use them with a class needs more: what to ask before each step, what the class will get
wrong, how long it takes, something to hand out, and a way to fit the lessons into one or
three class periods. Lesson 6 ("Chaos or noise?") also had a flaw: its starting patch shows
a Noise box and the cables, so the answer to "which melody is the dice?" is on screen before
the question is asked.

Constraints: the first load is near its budget and should grow by a few hundred bytes at
most; every visitor text has a Spanish twin; no claim the app does not measure; history only
from `docs/systems/`; three themes, keyboard, screen readers, 375 px.

## Decision

### The teachers' page

1. **A document over the editor**, opened from the Lessons menu ("For teachers") or by the
   address: `?teach` (the course), `?teach=<lesson id>` (a plan). An unknown id opens the
   course. It is a modal dialog (Esc closes; the editor behind is untouched). It is a lazy
   chunk (`teach/TeachPage.tsx`, about 18 kB gzip with the pictures' code); its Spanish words
   are a second lazy file fetched only for a Spanish reader.
2. **A plan per lesson** (`teach/content/<lesson>.ts`, typed by `teach/format.ts`): one goal
   sentence; audience; prior knowledge; the room (with a projector, one device per pair); a
   timeline in minutes; 2–5 *moments*, each covering some of the lesson's steps, with
   *do*, *ask first*, *expect*, *the usual wrong idea*, *meet it*; one extension; 2–3
   check questions with answers; the key picture.
3. **Plan data is split into structure and words.** The English file holds both; the Spanish
   file holds only the words, typed `Words<typeof plan>` so a missing, extra or misplaced
   Spanish word is a compile error. `mergeWords` puts them together at run time.
4. **The plan follows the lesson.** A test requires the moments' `covers` to list every step
   id of the lesson, once, in order; changing a lesson's steps fails until its plan is
   updated. The page shows each moment's step numbers and the step texts as they appear on
   screen.
5. **A worksheet per lesson**, printed on one page: name and date lines, the lesson's full
   address (`…/?lesson=<id>`), an introduction, 1–3 predictions, a blank picture (the same
   axes as the key picture, no data) and 2–4 questions, never the answers. An e2e test
   measures every worksheet, in both languages, at the printable width: all are below the
   251 mm of a US Letter page with 14 mm margins (A4 is taller).
6. **The key pictures are computed**, not drawn by hand (`teach/pictures.ts`): from the
   lesson's own patch run by the engine's pure core, with fixed seeds, as black-on-white SVG.
   Lesson 1: the twins' distance (x, y and z together, as the lesson's widget measures it) on
   a log scale over 14 s, at 8 kHz (the parting times equal those at 48 kHz to the
   millisecond, in a twentieth of the time). Lesson 2: the same stretch of orbit at A3 and
   A4. Lesson 3: Rössler's return map at the lesson's section. Lesson 4: the orbit diagram of
   the lesson's window. Lesson 5: the lock error through Coupling 0 → 50 % → 15 %, at
   48 kHz (16 kHz locks at a different level). Lesson 6: the two return maps, dice and orbit.
   Tests check that a second computation gives the same SVG, and that each picture shows
   what its plan says (the distance climbs a straight line on the log scale; A4 is A3 twice
   as fast; the error falls below the lamp's level after 50 % and rises again at 15 %).
7. **The course** (`teach/content/course.ts`): the path of six lessons with their minutes;
   two cuts, one 50-minute class (lessons 1 and 6 and a discussion) and three classes (1+2,
   3+4, 5+6, each with a closing discussion, each 40–50 minutes, tested); and what to stress
   in a music class and in a mathematics or physics class.
8. **Printing.** A Print button (and "Print the worksheet only") prints the page itself:
   `teach-print.css` is added with `media="print"` while the page is open, hides the editor
   and the page's own buttons, sets black on white whatever the theme, and starts the
   worksheet on a new page. `?print` shows the same layout on screen, on sheets of the
   printable width (182 mm, the narrower of A4 and Letter inside 14 mm margins). Print waits
   for the picture.
9. **Claims are cited.** Each plan's header comment names the doc or the test behind each
   claim. Lesson 2's numbers were added to `test/lessons.experiments.test.ts` (A3 repeats
   every 1/220 s within 3 %, A4 at twice the rate; Param at 0.3 and 0.75 keeps the period;
   Tonality 1 puts more power on the partials than 0), and lesson 1's extension (half the
   Period, about half the parting time; B's new start parts later).

### The curtain

10. **A view, not an edit.** With the curtain down the patch plays as before, but every box is
    drawn as a cover of the same size with a letter (A, B, C…), no name, no face, no ports,
    and no cable is drawn; the minimap is hidden and the Stage names voices by letter. Voices
    keep Mute and Solo on their covers. It is not saved with the patch and not an undo step.
11. **Letters are stable and give nothing away**: boxes are ordered by a hash of their ids,
    so neither the canvas nor the file order shows through, and the same patch always gets
    the same letters (a teacher can prepare "A is the dice"). A lesson can pin letters.
12. **Who drops and lifts it.** A lesson action `{ do: "curtain", down, labels? }`
    (`lessons/format.ts`, checked by `validate.ts`: pinned boxes exist, single capital
    letters, unique; under the curtain a step's target can only be a whole box). Lesson 6
    drops it on its first step (A and B pinned to the two voices) and lifts it on the step
    that draws the maps, in both languages. Back, jumping to a step and resuming put the
    curtain where the lesson had it at that step (`curtainAt`): this is how "undo" is
    honoured, since the curtain is not in the patch's undo history. Opening a lesson lifts it
    at once; leaving a lesson lifts it with the reveal. A teacher drops or lifts it from the
    Lessons menu ("Hide the wiring" / "Show the wiring"), or with `?curtain`; it stays down
    when another patch or preset is loaded behind it, so any preset becomes a guessing game.
13. **The reveal**: the covers roll up one after another over the real boxes (0.9 s); with
    reduced motion the boxes simply appear. A polite live region tells a screen reader that
    the curtain dropped and that it lifted; the covers' accessible names are "Hidden box A"
    and nothing of the box is in the page while it is down (an e2e test reads the
    accessibility tree of lesson 6 for the boxes' names).
14. **Cost on the first load.** The store, the letters, the canvas and stage changes, the
    menu entries and their English strings are on the first load; the covers, the bar and
    their CSS are a lazy chunk fetched when the curtain first drops (the covers stay blank
    for that moment, so a lesson never shows its real boxes). First load: JS 206.4 → 208.0
    kB gzip (+1.6 kB), CSS 14.3 → 14.3 kB.

## Consequences

- A new lesson needs a plan and a worksheet in both languages before the tests pass. The
  recipe is in `docs/design/teaching.md`.
- The first load grew by 1.6 kB gzip, more than the few hundred bytes hoped for. Most of it
  is the curtain, which has to be known to the canvas. Moving its English strings to a lazy
  part would save a few hundred bytes more but means another part in the i18n pack.
- The picture of lesson 5 takes about half a second to compute (48 kHz, 9 s of sound); the
  page shows "Computing…" meanwhile, and the result is kept for the page's life.
- Print layout is checked by e2e with print media emulation and by measuring the worksheet
  at the printable width; real printers (and the browser's own headers and footers) were not
  tested.
