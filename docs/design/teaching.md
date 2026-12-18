# Teaching with the lessons: plans and worksheets

The teachers' page (ADR 0035) gives each guided lesson a **plan** for the teacher and a
**worksheet** for the students, both printable, and a **course** that strings the lessons
into classes. It opens from the Lessons menu ("For teachers") or by address:

- `?teach`: the course; `?teach=<lesson id>`: that lesson's plan and worksheet.
- `?teach=<id>&print`: the print layout on screen (to check a page without printing).
- `?curtain`: open the editor with the curtain down (a guessing game on any patch).

This page is the recipe for adding a plan when a new lesson arrives (next: "The road to
chaos", "Huygens' clocks"). The lesson itself: [lessons.md](lessons.md).

## What a plan is for

A teacher who has never opened the app should be able to run the class from the printed
plan alone. So a plan says, for each moment of the lesson, what to **do**, what to **ask
before** (a prediction the class commits to), what to **expect**, the **usual wrong idea**
and how to **meet it** (with the app, not with a lecture). It ends with one extension and
two or three questions with answers. The worksheet holds the predictions, a blank picture to
draw on, and the questions, never the answers, on one printed page.

## The files

| File | What it holds |
|---|---|
| `teach/format.ts` | The types (`TeachPlan`, `Moment`, `Worksheet`, …), `Words<T>`, `mergeWords`, `TEACH_LIMITS`. |
| `teach/content/<lesson>.ts` | The plan, in English: `export const plan = {…} as const satisfies TeachPlan`. |
| `teach/content/<lesson>.es.ts` | Its Spanish words: `export const plan: Words<typeof en> = {…}`. |
| `teach/content/index.ts`, `index.es.ts` | The maps from lesson id to plan. |
| `teach/content/course.ts`, `course.es.ts` | The path, the cuts (one class, three classes) and what to stress in a music or a science class. |
| `teach/pictures.ts` | The key picture of each lesson, computed from the engine's pure core. |
| `teach/strings.ts`, `strings.es.ts` | The page's own words. |
| `teach/teach.css`, `teach-print.css` | The page on screen; on paper (black on white, A4 and Letter). |

The plan's **structure** (`lesson`, each moment's `covers`, each slot's `minutes`) lives only
in the English file; the Spanish file has every word and nothing else. `Words<T>` makes a
missing or extra Spanish word a type error, so `npm run check` fails before anyone reads it.

## Adding a plan

1. Write `teach/content/<name>.ts`. Start the file with a comment that cites where each
   claim comes from: the spec, `docs/math/`, `docs/studies/`, and the measurements in
   `test/lessons.experiments.test.ts` for anything a class will hear or see ("they part
   after about eight seconds"). History only from `docs/systems/`.
2. `moments`: 2 to 5, each `covers` some of the lesson's step ids. Together they cover every
   step, once, in order (the test fails otherwise: a lesson cannot change without its plan).
3. `timeline`: the class in minutes, 10 to 50 in total, predictions first.
4. `picture`: add a case to `pictures.ts` (deterministic: fixed seeds, the lesson's own
   patch, the engine at a fixed rate) and its words (`caption`, `x`, `y`, `labels`).
   Pictures are black on white; `figureSvg` draws them, and with `blank` only the axes for
   the worksheet.
5. Add the measurement behind every new claim to `lessons.experiments.test.ts` (or to
   `teach.test.ts` if it is about the picture).
6. Write `<name>.es.ts` with the glossary's words (`docs/design/spanish-glossary.md`). Keep
   every number.
7. Add the lesson to `course.ts` (the three-class cut must still walk the whole path, every
   class at most 50 minutes).
8. `cd apps/web && npx vitest run test/teach.test.ts`, then look at
   `?teach=<id>&print&mute&nowelcome` in both languages: the worksheet must fit one page.

## The limits

`TEACH_LIMITS` in `format.ts`: a goal of one sentence (200 characters), moment fields of at
most 320, 2 or 3 checks, at most 3 predictions and 4 questions on the worksheet. Spanish may
run 20 % longer. They keep a plan readable in the minutes before a class and a worksheet on
one page.
