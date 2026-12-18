# 0033. The route to chaos: one knob through period doubling, with the note held

- Status: Proposed
- Date: 2026-12-18

## Context

Every Dynamical box plays its system's chaotic range (ADR 0012): the knob moves the
parameter within the stretch where the system is chaotic and pitched. The most famous road
*into* chaos, Feigenbaum's period-doubling cascade, was therefore out of reach, although it
is exactly what an educational synthesizer should let people hear: a cycle doubles its
period, again and again, then turns chaotic. In sound, each doubling is a tone one octave
lower that fades in under the note.

The roadmap (batch 4) asked for one knob that carries a voice from a period-1 cycle through
period 2 and 4 into chaos, with the note held, without changing anything for existing
patches. `docs/math/tuning.md` §7 had already sketched the tuning: lock to the mean loop
time, which stays continuous through the doublings. `docs/studies/route-to-chaos.md`
measured everything below.

## Decision

### An opt-in setting

The Dynamical box gets a setting `range`, `"chaos"` (default) or `"route"` (spec v0.9 §4.2
"Range"). With `"chaos"` nothing changes, to the last bit: no existing golden file changed,
and every v0.8 field of the catalog is byte-identical (`test_old_fields_of_every_entry_are_unchanged`
checks SHA-256 hashes). Changing `range` recreates the block, like `system` (spec §6): the
voice restarts. Moving the knob along the route is live and does not click.

### A `route` object in the catalog

An entry may carry `route` (spec §7): its own `u_grid`, a monotone parameter table `p`,
`u_default` (0), `period`, `observables`, `h_max`, `steps_per_period`, `bounds`,
`initial_condition`, `landmarks` and `info`. Both engines build a *route view* of the entry
(`CatalogEntry.for_range` in Python, `forRange` in TypeScript): the same entry with the
route's tables, whose `param_value(u)` interpolates `p` instead of the linear map. The
Dynamical block simply plays the view, so the whole audio path (tuning, level, bounds,
coupling, probes) is unchanged code. A system without a route treats `"route"` as
`"chaos"`, so a patch never becomes invalid when its system changes.

### Three systems

Rössler (c: 2.5 → 5.7), Chua (α: 12.6 → 14.05, tuned on y) and Sprott's jerk
(μ: 2.16 → 2.0265, downward) have a clean cascade and ship. Lorenz (ρ ≈ 314 → 215) and
Duffing (γ ≈ 0.31 → 0.34) have a cascade too, but behind a symmetry-breaking bifurcation:
the box would land on one of two mirror-image cycles at random, and the x/y tables would be
off-centre by a random sign. Rikitake, Moore–Spiegel, Aizawa and Rucklidge have no clean
cascade. A system declares its route with `SystemDef.route_interval`; the catalog builder
does the rest (`build_route`).

### Tuning on the loop time

The route's `period` table is the loop time, `period_method = "section_return_time"`: the
mean time between upward crossings of the tuning variable's mean. It is exact on a periodic
orbit, defined in chaos, and continuous through every doubling, so the note holds while
sub-octaves appear below it. Measured: within 0.1 cent in the periodic stretches, mean
error within 5.3 cents in chaos; the first sub-octave arrives 16–23 dB below the note.
The peak centroid and the mean time between maxima agree with it within 2.3 cents.

### Landmarks place the knob

The landmarks (first, second and third doubling, the onset of chaos, the period-3 window)
are found by continuation scans that count the distinct section values, refined by
bisection, and stored in the catalog. The knob map is piecewise linear in the parameter
through anchors: knob 0.25 = first doubling, 0.5 = second, 0.625 = third, 0.75 = chaos,
the period-3 window (with 15 % margins) at 108/128–116/128. Period 1 and period 2 get a
quarter of the knob each, period 4 an eighth. The builder checks the section counts on the
grid against this layout, and the usual hysteresis test (ADR 0012) runs on the route.

### A bifurcation-diagram helper

`bifurcationDiagram(catalog, system, range, knobs, options)` in the pure core
(`packages/engine/src/core/bifurcation.ts`) returns the section values of each knob column,
normalized to [0, 1], by continuation with the audio kernel. 200 columns take 0.13–0.33 s
on an M1 Pro (loaded machine). It is for the editor's face and the lessons; no audio path
uses it.

### The demo

`examples/patches/24_route_to_chaos.json` ("Route to Chaos", "Ruta al caos"): a 40 s
`ramp_up` once carries a Rössler route voice at A2 across the whole knob, tonality 0.

## Consequences

- The catalog grows by about 52 kB per routed system (uncompressed JSON). In the web app the
  route lives in the system's own chunk (ADR 0032); the first load does not change.
- Demos and lessons should use tonality 0 on a route: the tonality resynthesis is built on
  the harmonics of f₀ and partly hides the sub-octaves.
- The editor's readouts that compute the parameter from the knob linearly (for example
  `orbitDiagramColumn` in `trajectory.ts`) show the chaotic range's numbers for a route box
  until they read the route view. That is UI work for a later step.
- A new system should be screened for a route (the add-dynamical-system skill has a step).

## Rejected

- **A linear knob map.** Chua's period 4 would get 6 % of the knob and Sprott's jerk's
  period 8 about 2 %: nobody would find them.
- **Tuning on the orbit's period** (n loops). The note would drop an octave at every
  doubling, the opposite of the effect.
- **Tuning on the peak centroid** (the chaotic ranges' estimate). It agrees within 2.3
  cents, but it is noisier on the periodic stretches and has no simple meaning there.
- **A separate box type** ("Route box"). Everything but the tables is the Dynamical box;
  a setting keeps patches, coupling and the faces in one place.
- **Lorenz and Duffing with symmetrized tables.** Possible later; it needs a choice of
  mirror twin that the visitor can understand, and is left as an open question.
- **`u_default` at a doubling.** Knob 0 (a clean period-1 tone) is the clearer start: the
  visitor hears the first doubling arrive.
