# Architecture decision records (ADRs)

Each file records one decision: its context, the options considered, the choice made and its
consequences. ADRs are never rewritten once accepted. To change one, write a new ADR that
*supersedes* it and update the status of the old one.

**Status values**
- **Proposed**: drafted, but the owner hasn't approved it yet.
- **Accepted**: approved; follow it.
- **Superseded by NNNN**: replaced by a newer ADR.

When Claude makes a decision while the owner is away, it is written as *Proposed* (or
*Accepted (provisional)* when work had to build on it) and listed in `../REVIEW.md`.

| # | Decision | Status |
|---|---|---|
| [0001](0001-client-side-audio.md) | All sound is generated in the browser; the site is static | Accepted |
| [0002](0002-engine-language.md) | Real-time engine in TypeScript first; Python lab as the reference | Accepted |
| [0003](0003-python-lab-and-catalog.md) | Python lab generates a JSON catalog that engines consume | Accepted |
| [0004](0004-single-engine-graph.md) | One engine runs the whole patch (not one Web Audio node per box) | Accepted |
| [0005](0005-signal-conventions.md) | Signal ranges, normalization and modulation semantics | Accepted; points 4–5 superseded by 0013 |
| [0006](0006-tuning-by-time-rescaling.md) | Tuning by time rescaling; pitch lock | Accepted; refined by 0010 |
| [0007](0007-own-system-definitions.md) | Own system definitions, dysts as data source and test oracle | Accepted |
| [0008](0008-modulators-v1.md) | v1 modulators: separate entity, 5 shapes, loop/once | Accepted |
| [0009](0009-python-tooling.md) | Python tooling: uv, Python 3.14, numba, ruff, mypy, pytest | Accepted (provisional) |
| [0010](0010-period-estimation-and-ranges.md) | One period per system (peak centroid / return time / drive) | Accepted; range rules superseded by 0012 |
| [0011](0011-hexagonal-architecture.md) | Hexagonal architecture (ports and adapters), seam for a C++ core | Accepted |
| [0012](0012-playable-ranges-and-rikitake.md) | Playable ranges: stability and musicality first; default mid-range; Rikitake replaces Thomas | Accepted |
| [0013](0013-controls-v03.md) | Single-cable inputs + Control Sum, perceptual amp, pitch input, slew, peak-limited level | Accepted |
| [0014](0014-live-edits-and-robustness.md) | One live-edit path, atomic loads/edits, gliding gain/volume, NaN guards (spec v0.4) | Proposed |
| [0015](0015-tonality-harmonic-resynthesis.md) | Tonality knob and input: phase-tracked harmonic resynthesis, default 0.3 (spec v0.5) | Accepted |
| [0016](0016-conformance-kernels-and-document-rules.md) | Golden contract, per-system kernels, shared document rules, real-time budget | Proposed |
| [0017](0017-engine-probe.md) | Live probes: data-only values and ODE trails on `EnginePort`, recycled worklet frames | Proposed |
| [0018](0018-effects-filter-delay-reverb.md) | Effect boxes: TPT filter, tape-slewed delay, 8-line Hadamard FDN reverb (spec v0.6) | Proposed |
| [0019](0019-visual-identity-and-instrument-ui.md) | Visual identity and the instrument UI: rack-module boxes, rotary knobs, live screens, cables | Proposed |
| [0020](0020-learn-more-exhibit.md) | Learn more as an exhibit: hero attractor, twins, orbit-diagram scrubber, fact cards | Proposed |
| [0021](0021-playing-and-chaos-as-composer.md) | Playing and chaos as composer: gates, key events, Keyboard, Envelope, Chaos, Sample & hold, Quantizer (spec v0.7) | Proposed |
| [0022](0022-editor-ergonomics.md) | Editor ergonomics: quick-add palette, clipboard, shortcuts, mute and solo, minimap, export length, recording | Proposed |
| [0023](0023-first-run-presets-and-sharing.md) | First run and sharing: welcome, preset gallery, a patch in a link, attractor poster | Proposed |
| [0024](0024-stage-e2e-and-pwa.md) | The Stage, end-to-end browser tests, installable and offline (PWA), an initial-load budget | Proposed |
| [0025](0025-playing-faces-and-key-input.md) | Faces of the playing boxes; computer keys, on-screen keys and MIDI play one armed Keyboard box | Proposed |
| [0026](0026-coupling-noise-ringmod.md) | Coupling: one-way diffusive drive between voices (`drive`, `sync`, κ = 20·c² pulls per loop, y by default); Noise and Ring modulator (spec v0.8) | Proposed |
| [0027](0027-guided-lessons.md) | Guided lessons: lessons as data, a rail beside the patch, conditions read from the stores, live widgets | Proposed |
| [0028](0028-touch-accessibility-and-load.md) | Touch and narrow screens (compact layout, tap to connect, focus gesture), accessibility (contrast test, keyboard cables), lighter first load | Proposed |
| [0029](0029-four-more-systems.md) | Four more systems: Moore–Spiegel, Aizawa, Rucklidge, Sprott's jerk; the candidates that were dropped and why | Proposed |
| [0030](0030-spanish-and-the-language-mechanism.md) | Spanish, and the language mechanism: typed sibling tables, a pack loaded only for Spanish readers, the choice of language | Proposed |
| [0031](0031-coupling-faces-and-lessons.md) | The coupling on a voice's face (Drive row, lock meter and lamp, the leader's ghost orbit), Noise and Ring modulator faces, the lessons "Two become one" and "Chaos or noise?" | Proposed |
| [0032](0032-catalog-off-the-first-load.md) | The catalog off the first load: a small index generated at build time and one chunk per system, downloaded when a patch needs it | Proposed |
| [0033](0033-route-to-chaos.md) | The route to chaos: a `range` setting on the voice (`chaos` or `route`), loop-time tuning below the chaotic range, a knob map anchored at the doublings, for Rössler, Chua and Sprott's jerk (spec v0.9) | Proposed |
| [0034](0034-systems-into-a-running-engine.md) | Systems handed to a running engine (`addSystems`) without restarting the voices; Learn more and the Atlas load one system at a time | Proposed |
| [0035](0035-teachers-page-and-the-curtain.md) | A page for teachers (a plan and a worksheet per lesson, a course view, print layout) and the curtain that hides the wiring | Proposed |
| [0036](0036-an-ear-by-numbers.md) | An ear by numbers: every patch rendered and measured (`npm run audit`), a loudness window for presets with a guard test, and a listening booth for the owner (`?booth`, development only) | Proposed |
| [0037](0037-sources-for-the-history.md) | Sources for the history: no open "needs checking" marks, a Sources section per system page, a test that keeps it so | Proposed |
| [0038](0038-a-bursting-voice.md) | A bursting neuron (Hindmarsh–Rose) as a system of the Chaos box, tuned on the burst period; not a voice | Proposed |
| [0039](0039-mutual-coupling-and-the-phase-probe.md) | Mutual coupling: drive loops between voices integrated as one joint system, and a phase probe (ratio, coherence, phase) that tells free, in step and copying apart | Proposed |
| [0040](0040-the-face-of-the-route.md) | The face of the route: a chaos/route switch, a live bifurcation diagram that is a slider, the ladder of sub-tones, the lesson "The road to chaos", slimmer system chunks | Proposed |
| [0041](0041-the-faces-of-mutual-coupling.md) | The faces of mutual coupling: four states (free, in step, copying, silent), two pendulums for the phase, the common pitch from a `loop_hz` probe, hints from the tongue table, the lesson "Huygens' clocks" | Proposed |
| [0042](0042-the-face-of-the-neuron.md) | The face of the neuron: a scrolling spike train in the Chaos box (a denser probe trail for bursters), the lesson "A neuron that keeps time", burst histograms in Learn more | Proposed |
| [0043](0043-the-first-thing-a-visitor-hears.md) | The first thing a visitor hears: Butterfly Sings as welcome card 1 (chosen by a panel of four designs and three judges), the five quiet presets reworked into the loudness window | Proposed |
| [0044](0044-what-the-first-listening-pass-changed.md) | What the first listening pass changed: the booth played the previous patch (fixed), a measuring tool (`npm run tune`), Butterfly Sings holds one note per swing, Doubling Staircase and Road on the Keys reworked, three demos and a lesson, the two plain lessons kept | Proposed |
| [0045](0045-motion-that-follows-the-sound.md) | The editor moves with the sound: a voice's screen is as bright as its level, cables carry their real signal and one pulse per gate, the mark's dot follows the Output | Proposed |
| [0046](0046-no-clicks-and-stop-rings-out.md) | No clicks: audio cables fade in 10 ms, a load crosses silence, Stop rings out in 600 ms; the Sum's law "even"; Param's tick measured and left | Proposed |
| [0047](0047-a-stage-that-reacts.md) | A Stage that reacts: hits swell the orbit, gates throw sparks to the voice they play, labels say the note that sounds, rings of voices stand on a circle | Proposed |
| [0048](0048-light-drawing.md) | Light drawing for a computer without a graphics card, chosen by the app or the visitor | Proposed |
| [0049](0049-work-is-never-lost-and-cables-land-anywhere.md) | A load is an undo step, one undo per gesture, unreadable patches are kept, cables land on a box's body, boxes go into cables | Proposed |
| [0050](0050-now-playing-and-readable-openings.md) | A lasting now-playing card, short things to try, presets that open readable on computers and phones | Proposed |
| [0051](0051-a-fault-in-one-part-and-a-page-that-travels.md) | A fault stays in its part, exports never save silence, shared links show a picture, publishing waits for a browser test | Proposed |
| [0052](0052-every-visit-starts-at-the-welcome.md) | Every visit starts at the welcome, which holds every preset; a phone opens the whole patch and one tap opens a box | Proposed |
| [0053](0053-the-play-view.md) | The Play view: a full-screen pad and big switches for every preset; playing never changes the patch | Proposed |

Template:

```markdown
# NNNN. Title
- Status: Proposed | Accepted | Superseded by NNNN
- Date: YYYY-MM-DD
## Context
## Decision
## Consequences
## Alternatives considered
```
