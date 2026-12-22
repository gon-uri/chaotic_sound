# Roadmap

## Phase 0: project setup ✅ (2026-10-25)

Repo, docs, decision records, Python lab environment, agent configuration, private GitHub repo.

## Phase 1: Python reference engine and analysis ✅ (2026-10-26, engine v0.3)

Goal: prove that "tuned chaos" works and sounds interesting before building any UI.

- [x] Five system definitions, checked against dysts.
- [x] RK4 kernels with per-sample time scale and parameter; tests of accuracy and convergence.
- [x] Frequency estimation per observable (spectral peak, return times), compared with dysts.
- [x] Parameter sweeps: boundedness, Lyapunov exponent, P(u), μ(u), σ(u). Choose chaotic
      ranges and default observables (`docs/math/tuning.md`, ADR 0010).
- [x] `catalog/systems.json` generated.
- [x] Blocks (Modulator, Dynamical, Sum, Output), the patch graph and JSON, offline render, WAV.
- [x] Demo patches rendered to WAV, with spectrograms and a written report of what works.
- [x] Studies: aliasing, steps-per-period convergence, cost, modulation rate, fifth-system
      screening (`docs/studies/`).
- [x] Owner's review, round 1: single-cable inputs + Control Sum, perceptual amp, pitch input,
      playable ranges, Thomas → Rikitake (ADRs 0011–0013).
- [x] Code review: 55 findings fixed, spec v0.3 pins every formula.
- [x] Owner's review, rounds 2–3: tonality knob and input (harmonic resynthesis, default 0.3,
      ADR 0015) and perceptual Output volume (spec v0.5).
- [ ] Listening tests by the owner (does the measured pitch match the perceived one?).

## Phase 2: TypeScript engine ✅ (2026-10-26)

- [x] `packages/engine`: hexagonal core (ADR 0011) implementing spec v0.3, reading the catalog.
- [x] Golden vectors from the Python lab (`examples/golden/`) and cross-engine tests. All
      fixtures match: initial states are bit-identical and the first 2048 samples agree to
      ≤ 3e-13.
- [x] Adapters: Node CLI renderer + WAV, AudioWorklet processor, offline renderer.
- [x] A developer playground (`apps/playground`) to hear the patches live in the browser.
- [x] Independent review of the TS engine; fixes in spec v0.4 (ADR 0014). Follow-up tests,
      golden contract, shared document rules and per-system kernels (ADR 0016).
- [ ] A data-only probe on `EnginePort` for the last two golden checks (before a C++ core).
- [x] Offline rendering in a Web Worker (`adapters/worker/`): WAV export off the UI thread,
      10 s in about 0.3 s in the browser.
- [x] CI workflow (`.github/workflows/ci.yml`): both test suites, on pull requests and on
      demand.

## Phase 3: web app MVP (in progress)

- [x] Patch editor (React Flow): add, move and delete boxes; draw typed cables (checked by
      the engine's rules); edit knobs and settings; undo/redo; automatic layout.
- [x] Play/stop through the AudioWorklet, live knob changes, WAV export in a Web Worker.
- [x] Save/load: JSON files, the examples menu, autosave to the browser's storage.
- [x] Learn-more pages: a 3D attractor computed by the engine core, the knob's parameter,
      and the system pages (Markdown + KaTeX) from `docs/systems/`.
- [ ] Owner's design review: visual style, page structure, default patch (see
      `docs/design/web-app.md` §5).
- [ ] Level meters and live scopes on the boxes; a mobile layout; an end-to-end browser test.
- [x] Static build that runs from any sub-path; a manual GitHub Pages deploy workflow
      (`.github/workflows/pages.yml`).
- [x] First public deployment: <https://gon-uri.github.io/chaotic_sound/> (2026-10-26).

## Phase 4: Learn-more pages

- [ ] 3D attractor view (precomputed trajectories from the lab, or live from the engine).
- [ ] Equations (KaTeX), highlighted modulated parameter, properties, history (from
      `docs/systems/`, reviewed by the owner).

## Improvement plan (2026-12-18)

The owner asked for a push on four fronts: design, content, functionality and technique.
This is the evaluation and the order of work. Each batch is a set of parallel agents on
separate branches, merged and verified together. Decisions land in ADRs and `REVIEW.md`.

**Where the project stood:** the engine is solid (two engines in lockstep, 1000+ tests), but
the editor is a form with sliders, nothing moves on screen while sound plays, the only sound
sources are raw voices with no effects and no way to play notes, and a Learn-more page is a
3000-word text under a small 3D view.

### Goal 1: it feels like an instrument (design, UX)

| # | Improvement | Batch |
|---|---|---|
| 1.1 | Visual identity: a lab instrument with phosphor screens; three themes (`docs/design/visual-identity.md`) | 1 |
| 1.2 | Instrument boxes: rotary knobs, each port beside its control, advanced settings folded away | 1 |
| 1.3 | Everything alive: the attractor drawn live on each box, knobs that show their modulated value, meters and a master scope | 1 |
| 1.4 | Editor ergonomics: quick-add palette (double-click, or drop a cable on empty space), shortcuts, copy/paste, mute and solo, minimap | 2 |
| 1.5 | First run: a welcome with playable presets, a one-minute tour, a named and described preset gallery | 2 |
| 1.6 | Touch and mobile layout | 3 |

### Goal 2: it sounds like music (functionality)

| # | Improvement | Batch |
|---|---|---|
| 2.1 | Effects boxes: filter, delay, reverb | 1 |
| 2.2 | Play it: a keyboard box (computer keys, on-screen keys, Web MIDI), an envelope with a gate, glide (design: `docs/ideas/playing-and-composing.md`) | 2 |
| 2.3 | **Chaos as composer** (new): slow attractors as modulators; a *Poincaré trigger* that fires each time the orbit crosses a plane (Lorenz's wing switches as a drummer); a scale quantizer that turns a chaotic control into a melody; a step sequencer | 2–3 |
| 2.4 | **Coupling** (new): let one attractor drive another, to hear and see chaos synchronize; feedback cables | 3 |
| 2.5 | Voice upgrades: stereo in the UI (batch 1), brightness knob, noise and ring-modulation boxes, quiet-trap guard, oversampling for the top octave | 1–3 |
| 2.6 | Record a live performance to WAV; choose the export length | 2 |

### Goal 3: learning is irresistible (content)

| # | Improvement | Batch |
|---|---|---|
| 3.1 | Learn-more as an **exhibit**: a large glowing 3D attractor with a live tracer, the butterfly effect shown with twin orbits, the knob as a scrubber over an orbit diagram, the waveform and spectrum of what you hear, the text split into Story / Equations / Deep dive, and "Try it" experiments that act on the box | 1 |
| 3.2 | **Atlas**: a gallery of every system, each with a live miniature | 1 |
| 3.3 | **Stage** (new): a full-screen performance view, every voice's live orbit in 3D, for projecting in a talk or a concert | 2 |
| 3.4 | Historical photographs and figures (free licences only, credit and licence recorded per image) | 2 |
| 3.5 | Share: a patch in a link, and an attractor poster export | 2 |
| 3.6 | Guided lessons that drive the patch ("What is chaos?", "Why is it in tune?", "The route to chaos") | 3 |
| 3.7 | More systems (Moore–Spiegel, Halvorsen, Rucklidge); Spanish | 3 |

### Goal 4: technical excellence

| # | Improvement | Batch |
|---|---|---|
| 4.1 | A data-only **probe** on the engine port (live displays now; the open golden checks and a C++ core later) | 1 |
| 4.2 | An end-to-end browser test; CI on every push; deploy from `main` | 2 |
| 4.3 | Installable and offline (PWA); a performance budget; an accessibility pass | 2–3 |
| 4.4 | A WebAssembly core: not needed for speed (`docs/studies/cost.md`); revisit for phones | later |

### Batch 1 (done, 2026-12-18; branch `improve/batch-1`)

| Agent | Work | ADR |
|---|---|---|
| A | Engine probe, worklet streaming, live-data store | 0017 |
| D | Filter, delay and reverb boxes in both engines, spec v0.6, golden vectors | 0018 |
| B | Instrument UI: themes, knobs, live screens, cables, layout | 0019 |
| C | Learn-more exhibit and the Atlas | 0020 |

Done: improvements 1.1, 1.2, 1.3, 2.1, 3.1, 3.2 and 4.1, plus faces for the effect boxes,
an Add menu that finds a free spot, the 96 kHz cap on the engine's rate, and CI on every
push to `main`. Results and the choices to check: `REVIEW.md` section G.

### Batch 2 (done, 2026-12-18; branch `improve/batch-2`)

Four agents, one per row, on shared contracts that went in first: a mute on the engine port
(spec §6, "Performance state") and one slot per feature in the app, so that no two agents
edit the same file. The engine work is one agent, as in batch 1.

| Agent | Work | Improvements | ADR |
|---|---|---|---|
| E | **Playing and chaos as composer** in both engines: the gate convention, performance events, then the Keyboard, Envelope, Chaos (a slow attractor with a Poincaré gate), Sample & hold and Quantizer boxes (`docs/ideas/playing-and-composing.md`); spec v0.7 | 2.2, 2.3 | 0021 |
| F | **Editor ergonomics**: quick-add palette (double-click, or a cable dropped on empty space), copy/paste, duplicate, shortcuts, mute and solo, minimap, export length, record a performance | 1.4, 2.6 | 0022 |
| G | **First run and sharing**: a welcome with playable presets, a named preset gallery, a patch in a link, an attractor poster export | 1.5, 3.5 | 0023 |
| H | **Stage** (a full-screen view of every voice's live orbit in 3D), an end-to-end browser test, installable and offline (PWA) | 3.3, 4.2, 4.3 | 0024 |

All four are merged (2026-12-18): improvements 1.4, 1.5, 2.2 (engine side), 2.3, 2.6, 3.3,
3.5, 4.2 and 4.3 (installable, offline, a size budget, a first accessibility check).
Results and the choices to check: `REVIEW.md` section G3.

Second phase, one agent (I, ADR 0025), also merged: the **faces** of the five new boxes
(on-screen keys, computer keys and Web MIDI; the envelope's curve; the Chaos box's live
orbit with its section plane; the scale display), five presets that use them, and a
playable first card on the welcome. That completes 2.2.

Waiting for the owner: historical photographs (3.4) need a yes to bundle third-party
images; deploying the site stays a manual step.

### Batch 3 (done, 2026-12-18; branch `improve/batch-3`)

The instrument could be played and could compose for itself. What was missing was the
teaching that ties sound to idea, the one phenomenon of chaos nobody had heard here
(synchronization), phones, more systems and a second language.

| Agent | Work | Improvements | ADR |
|---|---|---|---|
| J | **Coupling** in both engines (spec v0.8): a `drive` input and a `sync` output on the Dynamical box, one-way diffusive coupling with a strength knob; the study of when voices lock; a Noise box and a Ring modulator | 2.4, 2.5 | 0026 |
| K | **Guided lessons** that drive the patch, as data: "What is chaos?", "Why is it in tune?", "A section you can hear", "Order inside chaos" | 3.6 | 0027 |
| L | **Touch and phones**: a layout for narrow screens, tap-to-connect, larger hit areas; the accessibility pass | 1.6, 4.3 | 0028 |
| M | **Four more systems**: Moore–Spiegel, Aizawa, Rucklidge, Sprott's jerk, each with its catalog entry, kernel, exhibit, Atlas card and preset | 3.7 | 0029 |
| N | The **faces** of coupling (a lock meter and lamp, the leader's ghost orbit), Noise and Ring modulator; presets; the lessons "Two become one" and "Chaos or noise?" | 2.4, 3.6 | 0031 |
| O | **Spanish** for the whole interface, the lessons, the nine exhibits and the Atlas, with a typed mechanism for more languages | 3.7 | 0030 |
| P | **The catalog off the first load**: a small generated index and one chunk per system, loaded on demand (first load 376 → 206 kB gzip) | 4.3 | 0032 |

Not in this batch: mutual coupling and feedback cables (they need a box that integrates
both systems in one kernel), and the lesson "The route to chaos" (it needs parameter values
below the chaotic range and a study of the tuning there). Still waiting for the owner:
historical photographs (3.4), a listening pass, and the review of the Spanish and of the
history on the four new system pages.

### Batch 4 (done, 2026-12-18; branch `improve/batch-4`)

What the first three batches left open, by what they would give a visitor:

1. **Listening and tuning by ear** (owner, with help): no preset, lesson or new system of
   batches 2 and 3 has been listened to. A pass with notes, then fixes.
2. **The route to chaos** (3.6): a study of the tuning below the chaotic range (lock to the
   mean loop time), then knob ranges that cross a period-doubling cascade, then the lesson.
   It is the most-asked idea in the subject and the last big teaching piece.
3. **A bursting voice**: Hindmarsh–Rose failed the catalog's checks because its pitch is
   in the bursts, not the spikes. A tuning method for two time scales would bring the
   neuron, and rhythm from a voice.
4. **Mutual coupling and feedback**: two systems in one kernel (Huygens' clocks), and a
   phase-lock probe so the face can tell a copy from a phase lock.
5. **Add systems to a running engine** without restarting the voices (a worklet message),
   and load Learn more per exhibit.
6. **A teacher's page**: the six lessons as a printable plan for a class, in both
   languages; a "hide the wiring" mode for the guessing lesson.
7. **Sources for the history**: check every "needs checking" mark against the papers.

How the batch is cut (one agent per row; the engine chain goes one agent at a time):

| Agent | Piece | ADR | Phase |
|---|---|---|---|
| R `route` | The route to chaos in both engines: a study of the tuning below the chaotic range, a `route` range per system that has a clean cascade, spec v0.9, golden vectors | 0033 | 1 |
| V `live` | Add a system to a running engine without restarting the voices; Learn more loads one exhibit at a time | 0034 | 1 |
| T `teach` | A teacher's page (a printable class plan and a worksheet per lesson, both languages) and a "hide the wiring" mode | 0035 | 1 |
| A `audit` | An ear by numbers: every preset and lesson patch rendered and measured (level, clipping, silence, pitch, clicks), a report with pictures, a guard test, fixes | 0036 | 1 |
| S `sources` | Sources for the history: every "needs checking" mark checked against the literature, a Sources section per system page | 0037 | 1 |
| H `burst` | A bursting voice: a study of tuning with two time scales (Hindmarsh–Rose); the system joins the catalog only if the study gives a method | 0038 | 1 (study), 2 |
| U `mutual` | Mutual coupling (a drive loop between two voices) and a phase-lock probe, spec, both engines | 0039 | 2, after R and V |
| F `routefaces` | The face of the route (a live bifurcation diagram) and the lesson "The road to chaos" | 0040 | 2, after R |
| G `mutualfaces` | The faces of mutual coupling and the lesson "Huygens' clocks" | 0041 | 3, after U |
| N `neuronface` | The neuron's face in the Chaos box (a scrolling spike train) and the lesson "A neuron that keeps time" | 0042 | 3, after H |
| D `demos` | The demos' levels, fixed in the lab script, with their golden files; the level guard covers the gallery's demos; the Reverb's balance study | 0036 (addendum) | 3, after A |
| panel `presets` | The first preset a visitor hears (four designs, three judges, three reviewers) and the five quiet presets reworked, at the owner's request | 0043 | 3 |

Item 1 (listening) stays with the owner; agent A prepares it with measurements.

What it delivered: spec v0.9 (a `route` range through period doubling on Rössler, Chua and
Sprott's jerk; the Hindmarsh–Rose neuron as a tenth system for the Chaos box; drive loops
between voices integrated as one system; `addSystems` on a running engine), nine lessons
with a teacher's page and six classes, an audit that renders and measures every patch
(`npm run audit`, the booth at `?booth`), sourced history on every system page, and a new
first preset. Results and open decisions: `docs/REVIEW.md` G5.

### Batch 5 (proposed)

Batch 4 ends with the owner's listening pass; batch 5 starts from its notes.

1. **Fixes from the listening pass** (the booth exports the notes as Markdown). *Started
   (2026-12-18, ADR 0044):* the owner's first pass marked 17 patches to fix; the booth no
   longer plays the previous patch while a system downloads (8 of the 17), Butterfly Sings
   holds one note per swing, Doubling Staircase, Road on the Keys, the lesson "Chaos or
   noise?" and three demos were reworked, and a measuring tool (`npm run tune`) reads what
   the owner complained of. Next: the owner listens again (the booth marks what changed).
2. **A Reverb that is balanced for drones**: modulated line lengths (spec change, every
   golden file with a Reverb regenerated); `docs/studies/reverb-balance.md`.
3. **Tonality that stays in tune**: at Tonality 0.3–0.5 a Lorenz voice reads 9 cents
   sharp (0.8 at 0 and 1). A study of where the offset comes from, then a fix in the mix.
4. **Rhythm pieces**: ~~rework the demo `15_lorenz_drummer`~~ (done in the listening pass,
   ADR 0044: −17.6 LUFS, no patch is excused from the loudness window any more), a second
   neuron preset (two neurons as a polyrhythm).
5. **The Stage for loops**: voices of a ring on a circle, so the links do not overlap.
6. **Faster drive loops**: hand-written loop kernels per system (a loop costs 1.6–2.4
   times two free voices today).
7. **Real devices**: a phone, a MIDI keyboard, a screen reader and a printed worksheet,
   with the owner.
8. **Release**: batches 1 to 4 were merged into `main` and deployed on 2026-12-22, at the
   owner's request. Still open: the historical photographs, if the owner says yes.

### Verdict on the ideas recorded below

- **Do, promoted:** MIDI/keyboard (2.2), chaotic modulators (2.3), route to chaos (3.6, with
  a study of the tuning first), more boxes (2.1, 2.5), feedback cables (2.4).
- **Do:** brightness knob, relative pitch input (with 2.2), quiet-trap guard, modulator
  properties (with 2.2 and 2.3), more systems, languages, oversampling (low priority).
- **Parked:** the standalone Harmonizer box (the filter plus the tonality knob cover most of
  it; worth it once external audio can enter a patch); one symbolic source for the systems
  (worth it beyond about ten systems).
- **Dropped for now:** per-system resolution (CPU is not a constraint: more than 100 boxes
  run in real time); tuning by unstable periodic orbits (a research risk with no audible gain
  over the peak centroid).

## Future ideas (recorded at the owner's request)

- **Brightness knob** for the tonality resynthesis (re-weight the harmonics); see
  `docs/ideas/tonal-knob.md`. The tonality knob itself is done (ADR 0015).
- **Standalone "Harmonizer" box**: the tonality DSP as an effect for any audio, with its own
  note setting.
- **Route to chaos**: let the parameter range include periodic regimes and period-doubling
  cascades. Open question: how to tune there. A likely answer is to lock to the mean loop time
  (return time to a Poincaré section). That stays continuous through period doubling, so the
  note holds and sub-octaves appear as extra lower partials.
- **Chaotic modulators**: slow chaotic systems used as LFOs.
- **Relative pitch input mode** (± N semitones around the note, for vibrato), with the
  modulator min/max properties.
- **Quiet-trap guard**: detect a voice stuck near a weakly unstable equilibrium and nudge it
  back onto the attractor.
- **Oversampling** for notes above about F#6 (`docs/studies/aliasing.md`).
- **Per-system resolution** (128 steps per period for most systems saves 33–50% CPU;
  `docs/studies/resolution.md`).
- **Modulator properties**: duty cycle, min/max, phase, retrigger, tempo sync.
- **More boxes**: noise generators (white, pink, brown, …), filters, classic effects (delay,
  reverb, distortion), multiply / ring modulation.
- **More systems** from dysts, eventually generated from one symbolic source (sympy →
  TS + Python + LaTeX).
- **Unstable-periodic-orbit-based tuning**: tune to the most visited UPO.
- **Feedback cables** (cycles with an explicit delay).
- **Languages**: Spanish and others (i18n).
- **MIDI / keyboard** input for playing notes.
- **Open-sourcing**: pick a license, and settle the dysts license note (`NOTICE.md`).
