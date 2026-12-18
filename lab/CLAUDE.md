# lab/: Python reference engine and analysis

This package (`chaotic_sound`, `src/` layout) is the reference implementation of
`docs/spec-v1.md`, the analysis toolkit and the catalog generator. Package map:
`docs/architecture.md`.

## Commands (run from `lab/`)

- `uv run pytest -q -m "not slow"` (fast loop) and `uv run pytest -q` (everything)
- `uv run ruff check . && uv run ruff format --check .` and `uv run mypy`
- `caffeinate -is uv run python scripts/build_catalog.py`: writes `../catalog/systems.json`
  and plots to `outputs/catalog/` (about 5 minutes with the routes). Copy updated figures to
  `../docs/figures/` when they change the conclusions. `--route-only` rebuilds only the
  routes to chaos (spec v0.9, ADR 0033) and keeps every other field.
- `uv run python scripts/render_demos.py`: writes WAVs, spectrograms and `report.md` to
  `outputs/demos/`, and the demo patches to `../examples/patches/` (committed).
- `uv run python scripts/export_golden.py`: writes the cross-engine vectors and the
  golden-only fixtures to `../examples/golden/` (about 100 s). `tests/test_golden.py` fails
  when they are stale. When a prefix changed, re-record the TypeScript errors from the repo
  root: `GOLDEN_RECORD=1 npx vitest run packages/engine/test/golden.test.ts`.
- `tests/test_documents.py` and the TS `documents.test.ts` read `../examples/documents.json`
  (hand-written edge-case patch documents): add a case there for every new document rule.
- After any change to tuning, catalog or blocks: rebuild the catalog, re-render the demos,
  re-export the golden vectors, then run the full test suite (`uv run pytest -q`; the slow
  tests check tuning accuracy per note) and the TypeScript tests (`npm test` at the repo root).

## Code rules

- **The spec is the source of truth.** If code and spec disagree, fix one of them explicitly;
  never let them drift. Reference spec sections in docstrings (for example "spec §4.2 step 5").
- **Layering** (architecture.md): `systems` and `integrate` know nothing about audio blocks;
  `blocks` know nothing about the patch graph; `analysis` is never imported by `blocks` or
  `patch`.
- **Hot loops live in numba `@njit` functions** in `integrate.py` or `dsp.py` (the effect
  boxes' kernels are at the end of `dsp.py`; their blocks share `blocks/effect.py`; the
  playing boxes' kernels and mappings follow them, spec §4.10–4.14, ADR 0021; then the
  Noise and Ring modulator kernels, §4.15–4.16, ADR 0026). Coupling (§4.2 step 6) has its
  own integrator, `render_coupled` / `rk4_step_coupled` in `integrate.py`: keep it
  operation-for-operation equal to `render_tuned` when ε = 0, and keep the uncoupled path
  on `render_tuned` (the skip rule) so that v0.7 renders stay bit-identical. No Python
  per-sample loops elsewhere. Kernels take preallocated arrays and do not allocate per sample.
- **Routes to chaos** (spec v0.9 §4.2 "Range", ADR 0033). A system declares one with
  `SystemDef.route_interval`; `analysis/route.py` finds the landmarks (section values,
  distinct counts, bisection) and `catalog_builder.build_route` makes the `route` object
  (`RouteTables`). The Dynamical block plays `entry.for_range(range)`, a view of the entry
  with the route's tables and its knob table (`param_table`): never read `entry.route`
  in the audio path. With `range = "chaos"` every render must stay bit-identical, and
  `tests/test_catalog.py` checks that the v0.8 fields of every entry did not change.
- **Key events** are not part of a patch: `Patch.render(events=…)` plays scripted
  `KeyEvent`s on exact frames (it splits its chunks there), and `taps=…` keeps the whole
  signal of chosen output ports in `last_taps`. `export_golden.py` stores both in the
  golden files that need them (`events`, `controls`).
- **float64 everywhere.** Arrays are C-contiguous. Audio has shape `(n, 2)`; control signals
  have shape `(n,)`.
- **Block-size independence.** A block's output must not depend on how the render is chunked.
  `tests/test_patch.py` enforces this. Keep state (phases, ODE state, filter memories) in the
  block, never recomputed from the chunk start.
- **Determinism.** Randomness only through `numpy.random.default_rng(seed)`, with the seed
  passed in explicitly.
- **Docstrings**: numpy style; state units (system time vs. seconds vs. samples) and array
  shapes. Use the math symbols from `docs/math/tuning.md` (τ, k, P, f₀, u, …).
- **Types**: annotate every function; `mypy` must pass on `src/`.
- **No plotting in `src/`.** matplotlib is only for `scripts/` and `notebooks/`.

## Tests

- Numerical tests state their tolerance and why it is that value.
- Mark tests longer than about 2 s with `@pytest.mark.slow`.
- `tests/test_systems.py` checks each RHS against dysts at random points. Every new system must
  be added there.
- `tests/test_coupling.py` covers coupling, Noise and the Ring modulator. A new system needs a
  `default_coupling` (`SystemDef`; rerun `scripts/studies/coupling.py` parts `a` and `a3`
  to choose it: the variable with the lowest conditional-Lyapunov threshold and no escapes).

## Outputs

- Generated WAVs, plots and caches go in `lab/outputs/` (gitignored).
- Generated catalog data goes in `../catalog/` (committed). Never hand-edit it.
- Adding a new system: follow the project skill `/add-dynamical-system`.

## Drive loops (spec v0.9, ADR 0039)

- `Patch.units()` returns the order as units: a drive loop (a cycle of Dynamical boxes
  joined `sync → drive`) is one unit, processed by `blocks.dynamical.process_loop`, which
  calls `integrate.render_loop` (joint RK4 over the members; right-hand sides through
  `make_rhs_dispatch`, a numba `if/elif` chain over the registered systems, built once).
  Keep `render_loop` with ε = 0 and equal sub-step counts equal to `render_tuned` (`tests/test_mutual.py`) and the
  order of loop-free patches unchanged. A new system joins the dispatch by itself.
- The study is `scripts/studies/mutual.py` (+ `mutual_core.py`), write-up
  `../docs/studies/mutual-coupling.md`; part `g` writes `../docs/studies/mutual-tongues.json`,
  which the TypeScript table `core/mutual.ts` must equal (rerun the study and update both
  when the coupling rule changes).
