# packages/engine: TypeScript engine (hexagonal)

This package implements `docs/spec-v1.md` identically to the Python reference in
`lab/src/chaotic_sound/`. Its architecture follows ADR 0011.

## Layout

- `src/core/`: the pure core. No DOM, Web Audio, Node, `fetch`, timers or `async`.
  - `dsp/`: C-style kernels: `systems.ts`, `rk4.ts` (the generic RK4 renderer, the
    reference), `kernels.ts` (one hand-written, bit-identical kernel per system: a new
    system needs one, and `test/kernels.test.ts` checks them bitwise against `rk4.ts`, with
    and without the coupling term of spec §4.2 step 6: every stage adds ε·(v★ − v) to the
    coupled component when `args.couple[0]` ≥ 0),
    `filters.ts` (smoothers, DC blocker, soft clip, `Glide` for live knobs), `effects.ts`
    (the Filter, Delay and Reverb kernels and their state, spec §4.7-4.9, and their control
    mappings as functions, e.g. `filterCutoffHz` and `filterGain`, for the editor's readouts
    and screens), `playing.ts` (the playing boxes' kernels and mappings, spec §4.10–4.14:
    `envelopeKernel`, `sampleHoldKernel`, `quantizeKernel`, `schmittGate`, and the helpers
    the editor uses for readouts: `envelopeSeconds`, `glideSeconds`, `SCALES`,
    `quantizeMidi`, `chaosOutput`, …), `noise.ts` (the Noise and Ring modulator kernels,
    spec §4.15–4.16, ADR 0026), `tonal.ts`
    (the tonality resynthesis), `pitch.ts`, `rng.ts`.
  - `catalog.ts` (catalog model, numpy-compatible `interp`), `patch.ts` (document rules,
    defaults, edits), `graph.ts` (cable rules, ordering, input preparation), `blocks/`,
    `engine.ts` (`Engine` implements `EnginePort`; atomic loads and edits, one live-edit
    path), `numeric.ts` (round half to even), `trajectory.ts` (attractor points for the UI),
    `bifurcation.ts` (`bifurcationDiagram`: the section values per knob column, for the
    route-to-chaos face and lessons, ADR 0033),
    `probe.ts` (live probes, ADR 0017: `Trail`, `PeakMeter`, the frame layout of a block).
- `src/ports.ts`: `EnginePort`, the driving port (the core needs no driven ports: the catalog
  arrives as data in `load()`), and the probe layout types (`ProbeLayout`, `ProbeSlot`).
- `src/adapters/`: `offline.ts`, `wav.ts`, `node/` (CLI, file loading), `worklet/` (the
  AudioWorklet processor, its message protocol, and `probe-sender.ts`, which posts probe
  frames and recycles their buffers).
- `test/`: Vitest.
  - `golden.test.ts`: the cross-engine contract (ADR 0016).
  - `architecture.test.ts`: the purity of the core.
  - `live.test.ts`: live edits, atomicity, glides, engine state, and the allocation probe
    (V8's sampling heap profiler; budget 32 bytes per quantum; also with live probes on).
  - `probe.test.ts`: the live probes (values against the real signals, trails, bit-identical
    audio with probes on or off, load/edit/reset, the worklet frame protocol).
  - `rules-*.test.ts`: one spec rule each (`rules-effects.test.ts`: the effect boxes;
    `rules-playing.test.ts`: Keyboard, Envelope, Chaos, Sample & hold, Quantizer and key
    events; `rules-coupling.test.ts`: coupling, Noise and the Ring modulator;
    `rules-route.test.ts`: the `range` setting, the route view and `bifurcationDiagram`).
  - `documents.test.ts`: the shared document rules.
  - `kernels.test.ts`, `tonality.test.ts`, `diff.test.ts`, `engine.test.ts`, `dsp.test.ts`,
    `patch.test.ts`.
- `bench/kernels.ts`: integrator and box timings, and a coupled voice, Noise and the Ring
  modulator (`node packages/engine/bench/kernels.ts`); `bench/effects.ts`: the effect boxes; `bench/playing.ts`: the playing boxes.

## Commands (from the repository root)

- `npm test` and `npm run check` (three tsc configs plus Biome)
- `npm run render -- examples/patches/02_owner_example.json out.wav --seconds 10`
- `npm run playground` (Vite dev server on http://localhost:5173)

Node runs the `.ts` files directly: no build step, and imports carry `.ts` extensions. The
code must use only erasable TypeScript syntax: no `enum`, no `namespace`, no constructor
parameter properties.

## Rules

- **Parity first.** Every behavior mirrors the Python reference operation by operation, so
  results match to the last bits. Keep the same arithmetic order as the Python code. If you
  change behavior:
  1. update the spec;
  2. update the Python engine;
  3. run `uv run python scripts/export_golden.py` (in `lab/`);
  4. update this engine;
  5. run `npm test`.
- **The core stays pure.** It never imports from `adapters/` and uses no platform globals.
  `tsconfig.core.json` has no DOM or Node types, and `test/architecture.test.ts` checks the
  imports.
- **Real-time safety.** No allocation in `process()` paths: preallocate in constructors or
  `reset()` and reuse typed arrays. Hot loops use typed arrays and scalar locals, no closures.
  In V8 also avoid, inside sample loops, calling a function that returns a number, writing
  a number into an object field, and `fill(v)`: each can box the number. Batch per chunk
  (`interpInto`, `Glide.fill`) instead. `live.test.ts` measures this. Keep
  `Dynamical.process` small: V8 inlines its calls within a total budget, and a call it stops
  inlining boxes the numbers passed to it (seen 2026-12-18 with the coupling code). New
  per-chunk work goes into module functions that take only arrays and integers
  (`syncSignal`), or into branches that run only when needed (`prepareDrive`). That is also what keeps
  a C++ port mechanical.
- **Readable for a Python programmer.** Comment TypeScript idioms when they first appear:
  `x!` means "this is not undefined" (needed with `noUncheckedIndexedAccess`); `import type`
  imports only types; `readonly` makes a field immutable. The owner's primer is
  `docs/dev/typescript-for-python.md`; keep it in sync when new idioms appear.
- **Defaults live in `BLOCK_SPECS`** (`patch.ts`). Blocks read them with `withDefaults` /
  `defaultParam`; never write a default value a second time.
- **Live settings** go through `BlockRuntime.setParam`, return `false` for settings that need
  a new block, and must not click: smooth them (step 2 smoothers or `Glide`) unless they only
  change the ODE's speed. A steady value must give bit-identical output.
- **Key events** (ADR 0021) are performance state, not patch state: `EnginePort.noteOn/noteOff`
  call the optional `noteOn`/`noteOff` hooks of a block between chunks. They must not
  allocate in `process()`; a held-key list lives in a typed array.
- **Golden files** may carry `events` (key events on exact frames) and `controls` (prefixes
  of every playing box output); `renderOffline` takes `events` and `taps` for them.
- **Coupling** (ADR 0026): a Dynamical box without a drive cable must stay bit-identical to
  v0.7 (the skip rule sets `couple[0]` to −1). The engine's mute skips the `sync` port: a
  muted leader keeps driving its followers.
- **Routes to chaos** (spec v0.9, ADR 0033): the Dynamical block plays
  `entry.forRange(range)`, a view of the catalog entry with the route's tables and a knob
  table (`paramTable`, read with `interpInto` per chunk). Without a route, or with
  `range = "chaos"`, `forRange` returns the entry itself and nothing in the audio path
  changes. `range` is a setting that recreates the block (`setParam` returns `false`).
- **Live probes** (ADR 0017) only read signals: never let them change a sample. A block
  reports one through the optional `probeInfo`, `setProbing` and `readProbe` hooks; a block
  without them is simply left out of the frames. Keep probe work behind one
  `if (this.probing)` per chunk, in a separate method, with its state in typed arrays.
- **Cable fades** (spec §6, ADR 0046, `core/fades.ts`). An edit of a sounding engine may put a
  second route (`Route`) with ghosts on top of the plain graph for 10 ms; `process()` returns
  to the plain one by itself. A fade counts whole samples, so chunk sizes do not matter. Old
  blocks can therefore run on after the edit that removed them: a block must not assume it is
  in `Engine.blocks`. An edit before the first sample fades nothing. Tests: `test/fades.test.ts`.
- **The worklet's logic is `adapters/worklet/player.ts`** (loads that cross silence, the
  ring-out after Stop, the queue behind a load), tested by `test/player.test.ts` without
  browser globals; `processor.ts` is only its shell.
- **Drive loops and the phase probe** (spec v0.9 "Drive loops", ADR 0039). A cycle made
  only of Dynamical boxes joined `sync → drive` is a drive loop; `orderUnits` (`graph.ts`)
  returns it as one unit, and `compileGraph` gives its steps one `LoopStep` whose
  `DriveLoop` (`blocks/drive-loop.ts`) runs `renderLoop` (`dsp/loop.ts`): joint RK4, every
  stage's right-hand sides first, then each member's pull from its source's point of the
  same stage. Keep it operation-for-operation equal to Python's `render_loop`; with ε = 0 a
  member with the loop's sub-step count must equal `renderTuned`. Without loops the order and the audio must not change.
  The phase probe (`core/phase.ts`: `LoopClock`, `trackLoops`, `comparePhases`) adds
  `ratio`, `coherence`, `phase` after `drive`; `linkLeaders` gives each voice its leader's
  clock after every load and edit. `core/mutual.ts` is the study's tongue table
  (`mutualTongue`), pinned to `docs/studies/mutual-tongues.json`. Tests:
  `test/rules-mutual.test.ts` (order, refusals, chunk sizes, mutes, live edits, the probe
  against crossings measured from rendered signals, the table) and the loop allocation test
  in `live.test.ts`.
