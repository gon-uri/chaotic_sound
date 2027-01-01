# chaotic_sound

A browser-based modular synthesizer whose sound comes from chaotic ODEs (from the
[dysts](https://github.com/GilpinLab/dysts) catalog) tuned to musical notes by rescaling time.
It is educational first: the main goal is to get people interested in dynamical systems and
their history. The audiences are math/physics/engineering people curious about music, and
musicians curious about math.

## Status

- Phase 1 is done: the Python reference engine, analysis and catalog v2 in `lab/`. The spec is
  v0.8: tonality knob and input (ADR 0015), perceptual Output volume, live-edit rules (ADR
  0014), the effect boxes Filter, Delay and Reverb (ADR 0018), and the playing boxes
  Keyboard, Envelope, Chaos, Sample & hold and Quantizer with gates and key events (ADR
  0021). Spec v0.8 adds one-way coupling between voices (synchronization) and the Noise and
  Ring modulator boxes (ADR 0026). The catalog has nine voices: Lorenz, Rössler, Chua,
  Rikitake, Duffing, and Moore–Spiegel, Aizawa, Rucklidge and Sprott's jerk (ADR 0029).
  **Spec v0.9** (batch 4, on `improve/batch-4`) adds a `route` range that walks through
  period doubling into chaos on Rössler, Chua and Sprott's jerk (ADR 0033), a tenth system
  that only the Chaos box runs, the Hindmarsh–Rose bursting neuron (catalog field `boxes`,
  period method `burst`; ADR 0038), and drive loops: voices that drive each other are
  integrated as one joint system (ADR 0039).
- Phase 2 is done for the engine: the TypeScript engine in `packages/engine/`, verified
  against the golden vectors and run live in the browser through `apps/playground/`. It
  also reports live probes for the displays (ADR 0017) and takes performance state that is
  not part of a patch: mutes and key events (spec §6), and more systems for a running
  engine (`addSystems`, ADR 0034). Probes that only the faces read (the phase probe of a
  driven voice, `loop_hz`, the neuron's dense trail) exist in TypeScript only.
- Phase 3 is under way in `apps/web/` (React + React Flow + Zustand): the instrument UI
  with live screens on every box and three themes (ADR 0019, `docs/design/web-app.md`,
  `docs/design/visual-identity.md`), Learn more as an exhibit with an Atlas of the systems
  (ADR 0020; Three.js, KaTeX), the editor's palette, clipboard, shortcuts, mute/solo and
  recording (ADR 0022), a welcome, a preset gallery, share links and a poster (ADR 0023),
  the Stage, end-to-end tests and an offline, installable build (ADR 0024), and the faces
  of the playing boxes with computer keys and MIDI (ADR 0025), guided lessons (ADR 0027,
  `docs/design/lessons.md`), touch, phones and accessibility (ADR 0028,
  `docs/design/touch-and-accessibility.md`), the faces of coupling with a lock meter (ADR
  0031), Spanish (ADR 0030, `docs/design/spanish-glossary.md`), and a catalog that loads
  one system at a time (ADR 0032). Batch 4 added the face of the route (ADR 0040), of
  mutual coupling (ADR 0041) and of the neuron (ADR 0042), nine lessons (ids
  `what-is-chaos`, `in-tune`, `section`, `order`, `two-become-one`, `chaos-or-noise`,
  `road-to-chaos`, `huygens-clocks`, `neuron`), a teacher's page with a curtain that hides
  the wiring (ADR 0035, `docs/design/teaching.md`), and the first preset, Butterfly Sings
  (ADR 0043).
- **Batch 5** (merged into `main` on 2026-12-23, ADRs 0045 to 0051): everything that moves with the sound
  reads one signal, `apps/web/src/ui/signal.ts` (`boxSignal`: light, hits, at most three
  flashes a second); a muted box is `isSilenced` (`ui/silenced.ts`), because a probe's level is
  measured before the mute. What costs drawing time asks `graphics/quality.ts` ("full" or
  "light"). A load of a preset, file, link or New is an undo step and carries its source
  (`patchStore.load(doc, source)`); lessons stay out of the history. In a running engine audio
  cables fade in and out (10 ms), loads cross silence and Stop rings out (600 ms, spec §6). A
  `SlotGuard` or `guardFace` (`guard/`) keeps a fault in its part of the page. New editor
  presets need a `tryThis` of at most 14 words (and `more`) in both languages, and must open
  at a zoom of 0.6 or more at 1440×900 (`test/openings.test.ts`).
- **Every visit starts at the welcome** (ADR 0052), which holds every preset
  (`presets/PresetList.tsx`, shared with the gallery); a reload does not open it again. On a
  phone a patch opens whole ("All"); under `OVERVIEW_ZOOM` one tap on a box opens it and its
  controls are still. Browser tests that need the editor at once use `?nowelcome`.
- **The Play view** (ADR 0053, `apps/web/src/pad/`, branch `improve/play-view`): one finger on
  the whole screen plays the patch, without changing it. Every preset has a pad in
  `pad/specs/`; a new preset needs one too (`npm run pad -- <id>` measures it, and
  `test/pad.test.ts` checks it). The words on it come from `pad/words.ts` and must be true of
  the sound: for a Lorenz or Aizawa voice "calm" is the top of the Param knob. `?pad` opens it.
- **Every preset and every demo the gallery shows sits in a loudness window** (−16 LUFS ±
  2.5, ADR 0036). `apps/web/test/presetLevels.test.ts` fails otherwise and says what to
  change. Envelope, glide, filter and delay knobs are positions, not seconds or hertz.
- **History is sourced** (ADR 0037): a claim on a system page is supported by a source in
  its Sources section, marked as ours, or left out.
- **Every text a visitor reads has a Spanish twin** in a `*.es.ts` file beside the English
  one (system pages: `docs/systems/es/`). A new string, preset, lesson or system page
  without Spanish fails `npm run check` or `npm test`. Never read a strings table (`t.x`)
  in a module-level constant.
- **The web app does not hold the whole catalog.** `apps/web/src/store/catalog.ts` has a
  small index of every system (`systemFacts`) and downloads a system's tables when a patch
  names it. Code that needs the tables must wait for them (see ADR 0032).
- The improvement plan and its batches are in `docs/roadmap.md` ("Improvement plan").
  Batch 1 is on branch `improve/batch-1`, batch 2 on `improve/batch-2` (which contains
  batch 1), batch 3 on `improve/batch-3`, batch 4 on `improve/batch-4` (each contains the
  ones before). All four were merged into `main` on 2026-12-22 and the site was published.
- `docs/REVIEW.md` lists the decisions the owner has not reviewed yet. Keep it up to date.

## Repo map

- `lab/`: Python package `chaotic_sound`, which holds the reference engine, the analysis tools
  and the catalog generator. Read `lab/CLAUDE.md` before working there.
- `packages/engine/`: the TypeScript engine (core + ports + adapters). Read
  `packages/engine/CLAUDE.md` before working there.
- `apps/web/`: the app (a driving adapter of the engine). `apps/playground/` is a developer
  page.
- `catalog/`: generated JSON (systems, ranges, tuning tables). It is the contract between the
  lab and the engines. Never edit it by hand; regenerate it.
- `examples/patches/`: demo patches (patch JSON). They double as cross-engine fixtures.
  Presets that only the editor ships live in `apps/web/src/presets/patches/`.
- `examples/golden/`: reference vectors exported by the Python lab for cross-engine tests,
  and the golden-only fixture patches (`patches/`). Generated; never hand-edited.
- `examples/documents.json`: hand-written edge-case patch documents with their expected
  outcome (accept/reject), read by both engines' tests (ADR 0016).
- `docs/`: vision, v1 spec, architecture, decision records (ADRs), math notes, studies, system
  pages.

## Commands

Python (run from `lab/`):
- `uv run pytest -q` (add `-m "not slow"` for a fast loop)
- `uv run ruff check . && uv run ruff format --check .`
- `uv run mypy`
- `caffeinate -is uv run python scripts/build_catalog.py` (about 2 minutes)
- `uv run python scripts/render_demos.py`
- `uv run python scripts/export_golden.py`

TypeScript (run from the repo root; Node 24 is in `~/.local/node`, see `docs/REVIEW.md`):
- `npm test`
- `npm run check` (types and lint)
- `npm run render -- <patch.json> <out.wav>`
- `npm run web`: the editor on http://localhost:5174 (launch config `web`). Address flags
  for development: `?mute` (the engine runs, the speakers stay silent: use it for every
  automated check), `?fakeprobes` (simulated live data), `?genericfaces` (every box with the
  generic face that a new block type gets)
- `npm run build:web`: the production build of the editor (it fails when the first load
  grows past the size budget in `apps/web/scripts/check-budget.ts`)
- `npm run e2e`: end-to-end browser tests (Playwright driving the installed Chrome against
  the production build; not part of `npm test`). More address flags: `?nowelcome` (skip the
  welcome), `?nosw` (no offline service worker), `?lesson=<id>` (open a guided lesson),
  `?teach` or `?teach=<lesson id>` (the teacher's page; `?print` for the worksheet),
  `?curtain` (hide the wiring)
  `?crash=<box type or slot>` provokes a fault (with `?mute` or in development only).
  `E2E_WEBKIT=1` adds Safari's engine to the browser tests, `E2E_BUILT=1` tests the build that
  is already in `dist/`. From `apps/web`, `node scripts/make-share-picture.ts` redraws the
  picture that shared links show.
  Others: `?lang=es` / `?lang=en` (the language), and in development only
  `?slowcatalog=<ms>` and `?failcatalog` (a slow or failing download of the systems).
  `E2E_PORT=<n> npm run e2e` runs the tests on another port (for parallel worktrees).
- `npm run audit`: renders and measures every preset, lesson patch and demo (about 4
  minutes) and rewrites `docs/studies/preset-audit.md`, `docs/figures/audit/` and the data
  of the listening booth (`?booth`, development only). Rerun it after changing a patch.
- `npm run tune -- <patch.json> [--seconds 40] [--keys]`: renders one patch as the audit does and prints JSON numbers for level, harshness, change over time (`secondsToFirstChange`), tone vs chaos (`periodicity10`) and, for a voice whose pitch a cable moves, its melody (`pitchChangesWithinNote`, `longestScaleRun`). What each number means: the header of `apps/web/scripts/audit/tune.ts`.
- `npm run pad -- <presetId>... [--jobs 3]`: renders a preset's pad at home, in the corners,
  on every note and with each switch, and says what is too loud, silent or not to be heard.
  `npm run pad -- --all --jobs 3` (about 25 minutes) rewrites `docs/studies/pad-audit.md`.
- Run one engine test from `packages/engine` (`npx vitest run <name>`): from the root, a
  path filter also matches copies in `.claude/worktrees/`.
- `npm run playground`: developer page on http://localhost:5173 (launch config `playground`)
- The `.claude/launch.json` configs call Node by absolute path, because `~/.local/bin` may not
  be on the app's PATH.

## Docs to read before changing related code

- `docs/spec-v1.md`: the behavior of every box, with exact formulas. It is the source of
  truth for all engines.
- `docs/architecture.md` and ADR 0011: the hexagonal architecture and the dependency rules.
- `docs/math/tuning.md`: tuning, pitch lock, range selection, loudness and accuracy.
- `docs/decisions/`: one ADR per decision. Add a new ADR instead of silently changing an
  accepted one.
- `docs/roadmap.md`.

## Conventions

- Terms: a **block** in code is a **box** in the UI; boxes are joined by **cables** between
  **ports** to form a **patch**.
- Knobs are in [0, 1], except pitch (note names, cents) and durations (seconds). Control
  signals are in [0, 1]; audio is nominally in [-1, 1].
- Control inputs take one cable. Combining controllers needs a `control_sum` box (ADR 0013).
- Every engine must pass the golden tests. A behavior change means: update the spec, then the
  Python reference, then regenerate the golden vectors (`export_golden.py`, about 100 s),
  then the TypeScript engine, then re-record its prefix errors with
  `GOLDEN_RECORD=1 npx vitest run packages/engine/test/golden.test.ts` (ADR 0016).
- When you make a non-trivial decision, record it as an ADR and add a line to `docs/REVIEW.md`.
- The owner is fluent in Python and new to TypeScript and web development. Explain TS and web
  concepts when they come up, and keep the TS code readable for a Python programmer.
- Wrap long jobs in `caffeinate -is`. It does not prevent sleep when the laptop lid is closed.

## Git

- Remote: public repo `gon-uri/chaotic_sound`, default branch `main`. License: AGPL-3.0-or-later
  with a section 7(b) attribution term (`NOTICE.md`); docs under CC BY-SA 4.0. Keep the
  attribution line and the editor's About dialog (`apps/web/src/About.tsx`) intact.
- Write small, descriptive commits. Never commit `lab/outputs/` or `node_modules/`. Commit
  `uv.lock` and `package-lock.json`.
