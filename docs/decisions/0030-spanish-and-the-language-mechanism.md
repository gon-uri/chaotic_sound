# 0030. Spanish, and a mechanism for more languages

- Status: Proposed
- Date: 2026-12-18

## Context

The app was English only. Its words already lived in strings files (`src/strings.ts` and
one `strings*.ts` per feature), and in data: preset titles and hints (`presets/meta.ts`),
lessons (`lessons/content/*.ts`), system names (the catalog). Spanish is the owner's
language and that of a large share of the audience.

Constraints:

- The first load was 292.7 kB gzip against a budget of 300.
- No i18n library (no new dependency).
- Several agents edit the English strings files at the same time, so the English entries
  must stay where they are, line for line.
- A translation must not be able to fall out of date silently: a new English string with
  no Spanish must be noticed.
- A third language should be cheap to add.

## Decision

### Tables

- Each strings file keeps its English table, now `const en = {…}`. It exports two things:
  - `type XStrings = typeof en`;
  - `export const t = localized(en, "app")`.
- Components keep using `t.play` as before.
- The Spanish table sits beside the English: `strings.es.ts`, typed `Shape<XStrings>`.
  `Shape` (in `i18n/shape.ts`) maps every string to `string`, keeps numbers, booleans and
  function parameters, and keeps list lengths. A missing, extra or misspelled key, or a
  list of the wrong length, is a compile error (`npm run check`).
- Data texts are keyed by id: presets by file name, lessons by step id, systems by catalog
  name. A missing id shows in English, so a preset added later still shows.
  `test/i18n.test.ts` fails until it has Spanish.
- `overlay(en, es)` merges the two tables: objects key by key; strings, lists and
  functions whole; an empty string falls back to English.

### The pack, loaded only by Spanish readers

- All Spanish tables are gathered in `i18n/es.ts` (the "pack", typed `Pack` in
  `i18n/pack.ts`). It is loaded with a dynamic `import()`, so the build makes it a separate
  file of 18.1 kB gzip.
- Pack files import only types from the app, plus values from other `*.es.ts` files.
  A test checks this; otherwise app code would be duplicated into the pack.

Weights measured (first load, gzip):

| Variant | First load |
|---|---|
| before | 292.7 kB |
| both languages in the first load | 311.9 kB (over budget) |
| top-level `await` of the pack | 306.4 kB (see below) |
| app moved into a dynamically imported start module | 301.2 kB |
| **chosen: English** | **294.5 kB** |
| **chosen: Spanish reader** | 294.5 + 18.1 kB, fetched in parallel before the first paint |

Top-level `await` would be the simplest code, but with it the bundler (rolldown) stops
merging shared chunks, and the app splits into about 30 files.

### When the language is known

- `main.tsx` awaits `loadLanguage()` before drawing anything, so there is no flash of
  English on first paint.
- The tables exported by the strings files are `Proxy` objects. A Proxy is a stand-in
  object that runs code on each property read. Each one builds its merged table on its
  first read, after the pack is in.
- A read before the pack is in returns English and logs
  `i18n: "app" was read before the language pack loaded`. The end-to-end fixture fails on
  any console error, so the Spanish e2e tests catch a module that reads its strings too
  early, at import time.
- Module-level constants built from strings become functions called at render.

### Choosing the language

- The order is:
  1. the address flag `?lang=es` or `?lang=en`;
  2. the saved choice (localStorage `chaotic-sound:lang`);
  3. the first of `navigator.languages` the app has;
  4. English.
- The rule is a pure function, `chooseLanguage`. Node tests always run in English.
- The switch saves and reloads the page. `<html lang>` follows the language. A third
  language would otherwise need live re-rendering of every table, for a choice made once.
- The switch has two forms:
  - the welcome: EN | ES buttons;
  - the toolbar: a small menu that shows the current code. A third language adds a line
    to the menu, not a button to the toolbar.

### Words

- Neutral international Spanish, addressing the reader as "tú". The words chosen are in
  `docs/design/spanish-glossary.md`.
- Note names stay C D E…; the decimal point stays; proper names stay.
- Thousands are grouped with a narrow no-break space.
- The licence notice and the attribution line in About stay in English, exact. The
  surrounding text is Spanish, with a note that the English texts are the legal ones.
- The engine's error messages (patch validation, from `packages/engine`) stay English. They
  show only for broken files.
- React Flow's own screen-reader words go through its `ariaLabelConfig`.
  - Spanish readers hear Spanish.
  - English readers hear React Flow's defaults, as before.

### Layout

- Spanish words run about 20% longer. The toolbar's breakpoints were already tight in
  English, and the language menu adds about 40 px with its gap.
- `i18n/language.css` moves each toolbar breakpoint:
  - English: a little sooner, by 20 to 55 px (1500 → 1520, 1280 → 1335, 1100 → 1140…);
  - Spanish: by up to 125 px more (`:lang(es)` selectors).
- Touch screens are left out, because there the tools fold into a drawer.
- The end-to-end tests check every width from 390 to 1600 px in both languages.
- Box faces fit without CSS changes. Two coupling readouts were shortened: "20/vuelta" and
  "silencio".

### Learn more: the system pages and fact cards (second pass)

- **Where.** Each English page `docs/systems/<name>.md` has a Spanish sibling
  `docs/systems/es/<name>.md` with the same `##` sections in the same order, and
  `docs/systems/es/facts.json` holds the fact cards' words (who, field, summary, number
  labels, experiment labels, texts and predictions), lists by position. The English files
  stay the source of truth; numbers, years, references and experiment settings always come
  from them.
- **Loading** (`learn/localPages.ts`). Only Spanish readers fetch these files, and only when
  Learn more opens:
  - the cards (4.8 kB gzip) together with the Learn-more chunk, before its first draw (App.tsx
    awaits `loadLocalFacts`), so the Atlas never shows English first;
  - each page (4.4 to 10.1 kB gzip) when its exhibit opens, as its own small file
    (`import.meta.glob` without `eager`). For that moment the exhibit shows an empty page.
  - English readers fetch none of them; the first load grows by 0.1 kB (375.8 → 375.9 kB on
    the base of this pass).
- **Laying over** (`localizePage` in `learn/markdown.ts`). The app finds sections by their
  English headings ("Equations", "References"). The Spanish page's section i goes under the
  English heading i and keeps its own heading as a label to show. A page with a different
  number of sections is not used (the English one is), and Sound notes still to be written
  stay hidden as in English.
- **Fallback.** A system with no Spanish page shows its English page; a card missing from
  the Spanish file shows in English.
- **Tests** (`test/systemPages.test.ts`): every system of the catalog has a Spanish page and
  card; per section, the same display equations (byte for byte), the same inline math, the
  same numbers, citations and links; the same reference numbers; the same count of each
  mark ("needs checking" → "por comprobar", "unverified" → "sin verificar", "*Hypothesis:*"
  → "*Hipótesis:*"); cards with lists of the same length, every text translated, numbers
  kept, summaries within 40 words, and nothing but words changed.
- **Another language** adds `docs/systems/<lang>/` and one entry in `TRANSLATIONS`
  (`learn/localPages.ts`).

## How to add a string

1. Add it to the English table, as before.
2. `npm run check` now fails in every `*.es.ts` sibling (and each future language): add the
   translation there.
3. `npm test` (`test/i18n.test.ts`) checks that the translation is not empty, not
   identical to the English (unless the value is on its allow-list), and keeps every
   number and placeholder.

A merge that brings new English keys therefore breaks `npm run check` until they are
translated. That is the point.

## How to add a language (say French)

1. Add `"fr"` to `LANGUAGES` and its name to `LANGUAGE_NAMES` (`i18n/language.ts`).
2. Write `*.fr.ts` beside each `*.es.ts`, and `i18n/fr.ts` gathering them (copy `es.ts`).
   The compiler lists what is missing.
3. Add `fr: () => import("./fr.ts")` to `PACKS` (`i18n/index.ts`).
4. Add a French test block to `test/i18n.test.ts` (the Spanish one, with `FR`).
5. Check the toolbar fit: copy the `:lang(es)` block of `language.css` if French needs it.

## Consequences

- English readers: +1.8 kB on first load. Spanish readers: one more file of 18.1 kB, at
  start.
- Every English string change now asks for a Spanish one. A translation will lag only
  where someone writes an empty string, and that falls back to English.
- Preset and lesson data stay single-sourced: the Spanish pack holds words only, and a test
  checks that a localized lesson differs from the English only in its words.
