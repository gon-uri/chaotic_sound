---
name: add-dynamical-system
description: Add a new chaotic system (usually from dysts) to chaotic_sound — system definition, dysts cross-check tests, catalog entry with chaotic range, tuning tables and default coupling, TypeScript kernel, golden vectors, docs page with history, and the web app's per-system pieces. Use when the user asks to add, include, port or try a new attractor/system/oscillator as a dynamical box.
argument-hint: [dysts class name, e.g. Halvorsen]
---

# Add a dynamical system: $ARGUMENTS

Read first: `docs/math/tuning.md` (how tuning and ranges work), ADR 0010, ADR 0026 (coupling)
and ADR 0029 (the last four systems added, with the checks that dropped other candidates).
Work in `lab/`. Order: spec → Python → catalog → golden → TypeScript → re-record prefix errors.
Nothing existing may change: prove it with `git diff --stat` (only the catalog's `generated`
timestamp may change).

## Screen first

Screen several candidates before committing to one:
`lab/scripts/studies/screening/four_more_systems.py` (`scan` for quick 41-point sweeps of
every parameter, `build` for the production builder plus multi-start and engine checks:
pitch error across the knob, square/ramp/sine LFOs, quiet windows, resets). Drop a candidate,
with numbers, when it has no playable range, is unpitched (prominence < ~0.15), is
multistable (random starts land on attractors with different pitches), or fails the coupling
safety below. Halvorsen was dropped in ADR 0029 because every variable escapes under
coupling and hostile drives.

## Python and catalog

1. **Inspect dysts.** `uv run python -c "import dysts.flows as f, inspect; m=f.$ARGUMENTS(); print(m.params, m.ic, m.period, m.maximum_lyapunov_estimated); print(inspect.getsource(type(m)._rhs))"`. Note the equations, parameter names, initial condition, `period`, and whether it is non-autonomous (needs a phase variable like `systems/duffing.py`).
2. **Choose the modulated parameter.** It should have a literature story (bifurcations, route to chaos) and stay bounded around the default. Pick a wide `candidate_range` around the default; use literature landmarks to exclude regimes with coexisting stable fixed points (see the Lorenz ρ ≥ 24.8 example in ADR 0010). The candidate range must contain the dysts value. Watch for:
   - an end where the tuning variable's period sits near the spectral cut-off f_min = 0.25/P_ref: the tables read prominence 0 and the engine plays far off (Moore–Spiegel's low end); set that end by hand;
   - a boundary crisis next to the dysts value (Sprott's jerk): the escape margin is 3% of the candidate width, so a wider candidate range keeps the knob further from the escape.
3. **Write `src/chaotic_sound/systems/<name>.py`** following `rossler.py`: an `@njit(cache=True)` `rhs(x, p, out)` with no allocation, and a `SystemDef` with values copied from dysts (commit pinned in `pyproject.toml`), `period_hint` = dysts `period`, `equations_latex`, `phase_indices`/`drive_frequency_param` for forced systems, and `default_coupling` (step 6). Write powers as products (`x*x`, `z*z*z`), never `**`, so the TypeScript side can match the arithmetic exactly. Register it in `systems/__init__.py` (`_ALL`, display order).
4. **Tests.** `tests/test_systems.py` is parametrized over `list_systems()` (add the name to its registry list). Run `uv run pytest -q tests/test_systems.py`.
5. **Catalog.** `caffeinate -is uv run python scripts/build_catalog.py --systems <name>` builds that entry and merges it into the existing catalog. Read the printed range and its reasons and open `outputs/catalog/<name>.png`. Check:
   - the range is not tiny;
   - P(u) is smooth;
   - the chaotic fraction is ≥ ~75 %;
   - the tuning observable's prominence is ≥ 0.25 (otherwise it falls back to return times).

   If the default sits on a small island, report it rather than silently moving the default.
6. **Default coupling** (ADR 0026). Run `COUPLING_SYSTEMS=<name> caffeinate -is uv run python scripts/studies/coupling.py a a3 a4 a6` (add the system to `MIRROR` and `DEFAULT_COUPLING` in that script). Choose the variable with the lowest conditional-Lyapunov threshold κ_th that locks 6/6 across κ without escapes, and that takes no resets from a full-scale square (A4). Prefer a variable that locks at every κ over one with a lower threshold that loses followers at strong coupling (Aizawa: z, not x). If κ_th is above 5 (the default knob 0.5), say so on the page (Moore–Spiegel). If no variable survives hostile drives, add the system to `THIN_BASIN` in `tests/test_coupling.py` and flag it in the ADR (Sprott's jerk).
6a. **Route to chaos** (ADR 0033). Does the system have a clean period-doubling cascade (period 1 → 2 → 4 → chaos, no symmetry-breaking pitchfork first, no mirror twin)? Add it to `WIDE` and `CANDIDATES` in `scripts/studies/route.py` and run its `scan` part. If yes, set `route_interval` on the `SystemDef` (start on the period-1 cycle a little before the first doubling, end past the period-3 window), run `build_catalog.py --systems <name>` again (or `--route-only`), check `outputs/catalog/<name>_route.png`, and add the name to `ROUTE_SYSTEMS` in `tests/test_catalog.py`, `ROUTES` in `packages/engine/test/rules-route.test.ts` and in `scripts/studies/route.py`. If not, say why on the system page and in the spec §7 list.
7. **Tuning tests.** Measure 6 seeds × A2/A3/A4 × 44.1 and 48 kHz (`seeds_cents` in `tests/test_dynamical.py`), then add `BIAS_CENTS` and `SINGLE_CENTS` entries at about 1.5× the worst measured values. Run `uv run pytest -q -m slow -k "tuned and <name>"`.
8. **Chaos box.** `CHAOS_SYSTEMS=<name> uv run python scripts/studies/chaos_box.py`, add its rows to `docs/studies/chaos-box.md` and to `SECTION_TABLE` in `apps/web/src/ui/playing.ts`.
9. **Demo.** `render_demos.py` adds a `01_voice_<name>` demo for every registered system: render it and check level and pitch in `outputs/demos/report.md`.
10. **Golden.** Add a fixture to `scripts/export_golden.py` (`system_tour(<name>, other=...)`: a swept leader, a coupled follower, the top of the knob with pitch lock off, a Chaos box), then run `export_golden.py`. Every existing golden file must stay byte-identical.

## TypeScript engine (since ADR 0016)

- Add the system's RHS to `packages/engine/src/core/dsp/systems.ts` exactly as in the Python
  definition (same arithmetic order) and append it to `SYSTEMS`.
- Add its hand-written kernel to `packages/engine/src/core/dsp/kernels.ts`, following the
  template of the others (scalar locals, the coupling term `if (j === 0) k1x += e * (vs - x)`
  after each stage; rename parameters that clash with `d`, `e` or `h`). `test/kernels.test.ts`
  requires every system to have one and checks it bitwise against the generic `renderTuned`.
  Measure its cost: `node packages/engine/bench/kernels.ts`.
- Re-record the TS prefix errors
  (`GOLDEN_RECORD=1 npx vitest run packages/engine/test/golden.test.ts`), and add the new
  fixture to the allocation test in `test/live.test.ts`.
- Tests that enumerate systems use `SYSTEMS.map((s) => s.name)`; if a new system needs a
  different bound, keep it per system with the measured value in a comment.

## Docs

- `docs/systems/<name>.md`: the same sections as the others (In plain words, Equations, The
  parameter you control with exactly one table, Properties, History, In chaotic_sound with at
  least four bold-titled items of measured facts, Sound notes, References with more than ten
  numbered references, Sources). Plain sentences. Never invent quotes, dates or citations.
- **The history is sourced (ADR 0037).** Every claim of the History section is one of three
  things: supported by a source you opened (listed in the page's Sources section, with what
  it supports), marked as ours (a measurement or a reading of this project), or left out.
  There are no "needs checking" marks: what cannot be sourced is not written. Add the
  page's rows to `docs/systems/sources-check.md`; the test block "the history is sourced"
  in `apps/web/test/systemPages.test.ts` holds the page to it. The Spanish page
  (`docs/systems/es/<name>.md`) carries the same section as "Fuentes".
- `docs/systems/facts.json`: summary ≤ 40 words, 3–4 numbers (each with `refs` or a
  `section`), 2–4 experiments (`p` on the knob, observables audible). Keep the file's
  formatting: append the entry as text.
- Add the system to the tables in `docs/spec-v1.md` (§2 system list, the `system` setting
  rows, §7) and `docs/math/tuning.md` (§2, §3, §4, §6), and add a line to `docs/REVIEW.md`.

## Web app

- `apps/web/src/ui/projection.ts` (`VIEWS`: which variables go across, up and in depth),
  `apps/web/src/presets/orbit.ts` (`CLASSIC_VIEW`, `perAxis` for tall attractors),
  `apps/web/src/share/equations.ts` (`EQUATIONS`, one symbol per parameter; the poster test
  checks it), `SECTION_TABLE` (step 8).
- One preset per system: a JSON in `apps/web/src/presets/patches/` and an entry at the end of
  `apps/web/src/presets/meta.ts` (description ≤ 90 characters), plus an entry for its
  `01_voice_<name>` example. Check by numbers: peak < 0.9, RMS > 0.01, no resets.
- The catalog is in the first load: each system adds about 20 kB gzip. Check
  `npm run build:web` against `apps/web/scripts/check-budget.ts`.
- Look at the Atlas card, the exhibit (orbit, twins, scrubber) with `?mute`.

Commit per system where possible, with the range, the method and the accuracy in the message.
