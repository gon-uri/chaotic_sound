# 0020. Learn more as an exhibit: hero attractor, twins, orbit-diagram scrubber, fact cards

- Status: Proposed
- Date: 2026-12-18

## Context

A Learn-more page was a narrow modal: a small 3D line, one sentence, then about 3000 words of
Markdown. The content is good and sourced, but few readers will read it in that form. The
owner asked for a concise, interactive page that engages both audiences, physics students and
musicians, and that stays scientifically honest: every number on screen must come from the
same engine code that makes the sound.

## Decision

1. **A full-screen exhibit** (`apps/web/src/learn/`) replaces the modal. It has three states,
   all from `useUiStore`: bound to a box (`learnMoreBlock`), a system alone
   (`learnMoreSystem`), and the **Atlas** (`atlasOpen`), a gallery of all systems with live
   miniatures. It stays one lazy chunk.
2. **Hero.** The attractor in 3D (react-three-fiber), in the theme's audio colour: three
   layered lines with additive blending in the dark themes (light on glass), one line of ink
   in Paper. Brightness follows the speed along the orbit. A tracer with a comet tail runs
   along the computed orbit; when the box publishes a live trail (`audio/probes.ts`), the
   tracer is that trail.
3. **Twins (the butterfly effect).** Two tracers start 10⁻⁶ apart from the tracer's current
   point, fly in the hero, and their distance is plotted on a log scale. A least-squares fit
   of ln d against time, from one period in until the distance reaches 1% of the attractor's
   RMS size, gives the e-folding time in words, next to the catalog's long-run Lyapunov
   exponent at that knob position (stated as "one pair" against "the long-run average").
   Twin A is drawn in `--audio`, twin B in `--control`: the two signal colours, used here for
   "two copies of one signal". This bends identity rule 3 a little (see Consequences).
4. **Scrubber over an orbit diagram.** The knob's slider sits on the system's orbit diagram:
   for 200 knob positions, the parabola-refined local maxima of the heard variable after a
   150-period transient, started from the catalog's initial condition like a fresh box, with
   the audio path's RK4 kernel. A Web Worker computes the columns coarse to fine. A strip
   under it shows the catalog's λ·P per table point. The diagram extends up to 35% of the
   range beyond each end, shaded and labelled "Beyond the knob", but only inside the
   catalog's `candidate_range` (what the lab swept) and only up to the first column whose
   integration needed a safety reset. In practice: Lorenz extends only upwards (the sweep
   started at the knob's bottom); Chua stops at the escape near α ≈ 18.45; Rikitake only
   downwards. Below the knob it shows the period-doubling cascades of Rössler and Chua and
   Duffing's period-5 window and dysts' value.
5. **What you hear.** The heard variable's waveform over four periods and its Welch spectrum,
   with ticks at the harmonics of 1/P(u) from the catalog, and one sentence that ties the
   peak to the note through k = P·f₀ (and states the offset when pitch lock is off).
6. **Text by structure.** The system pages are cut at their `##` headings into tabs (Story,
   Equations with the knob's parameter highlighted through KaTeX `\htmlClass`, In the synth
   as an accordion keyed by the bold lead-ins, Deep dive, References). "Sound notes" is hidden
   while it says "To be filled". Pipe tables are rendered by the exhibit (no GFM plugin).
   The pages themselves are unchanged.
7. **Fact cards** in a new `docs/systems/facts.json`: who, year, field, a summary of at most
   40 words, four key numbers and two to four "Try it" experiments per system. Every entry
   names its source: reference numbers of the page, or the page section for the project's
   own measurements. Sound claims not yet checked by listening carry a "Prediction" label.
   Tests check the 40-word limit, that cited references exist, that every experiment's value
   is on the knob and its observable is audible.
8. **Engine helpers** in `packages/engine/src/core/trajectory.ts` (pure, tested):
   `integrateOrbit` (initial state, parameter override), `twinOrbits`, `attractorScale`,
   `growthRate`, `localMaxima`, `orbitDiagramColumn`, `fft`, `welchSpectrum`.

## Consequences

- The reader can see, hear and play the central ideas (sensitivity, routes to chaos,
  periodic windows, tuning by time rescaling) on the box they are playing.
- The orbit diagram's extension beyond the knob is honest only within the lab's swept range
  and as long as the integration is safe; it is computed, not curated. Coexisting attractors
  (Duffing's large swing, Chua's twin scrolls) show whichever one the catalog's initial
  condition reaches.
- Using `--control` for twin B gives the control colour a second meaning inside the
  exhibit. The alternative (a neutral) would make a "signal" that does not glow.
- facts.json is a second place where facts live. It quotes the pages and cites them; if a
  page changes after review, its card must be checked too.

## Alternatives considered

- **Keep the long page and add a table of contents.** Cheaper, but does not make the ideas
  playable.
- **A precomputed orbit diagram in the catalog.** Faster to show, but a second data product
  to regenerate; the worker computes one in about 2 s with the very kernel that plays.
- **remark-gfm for tables.** A new dependency for one table per page.
- **drei `<Html>` for axis labels.** It mounts one React root per label and raised unmount
  errors under React 19 when the view changed; the labels are canvas-texture sprites.
