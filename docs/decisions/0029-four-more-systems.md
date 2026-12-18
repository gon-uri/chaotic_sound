<!-- Written by an AI agent (batch 3, agent M, 2026-12-18); needs owner review. -->

# 0029. Four more systems: Moore–Spiegel, Aizawa, Rucklidge, Sprott's jerk

- Status: Proposed
- Date: 2026-12-18

## Context

The catalog had five systems (ADR 0012): Lorenz, Rössler, Chua, Rikitake, Duffing. Batch 3
asks for four more, end to end, chosen from more than four candidates by measurement. The
fifth-system screening (`docs/studies/fifth-system-screening.md`) had already ranked many
dysts systems; Rucklidge was its runner-up and Moore–Spiegel was held back by an engine bias
at its low end.

## Method

`lab/scripts/studies/screening/four_more_systems.py` (outputs in
`lab/outputs/studies/screening/four_more/`):

- `scan`: 41-point sweeps of every parameter of each candidate (Lyapunov exponent λP,
  prominence of each variable, escapes).
- `build`: the production catalog builder (`BuildSettings()`), a multi-start check (8 random
  starts at five knob positions) and an engine check (pitch error at the default over 4 seeds
  × 2000 cycles and at u = 0…1; sine, square and ramp LFOs at A1 and A3; quiet windows;
  resets).
- Then the coupling study (`docs/studies/coupling.md`, "Four more systems") for every
  survivor, and the Chaos box study (`docs/studies/chaos-box.md` §4).

## Decision

Add four systems (catalog entries, Python and TypeScript definitions, hand-written kernels,
golden fixtures f24–f27 and four `01_voice_*` demos, pages, presets):

| System | Story | Knob | Default (dysts) | Tuned on | Tuning error | Chaotic | Coupled by |
|---|---|---|---|---|---|---|---|
| Moore–Spiegel | a parcel of gas in a star (1966) | a ∈ [7.5, 19.948] | 13.698 (10) | x, peak centroid | mean −2.7…−3.5 c, worst 8.3 c | 92% | y |
| Aizawa | torus breakdown (1982/1984) | e ∈ [0.12667, 0.25083] | 0.18667 (0.25) | x, P = 2π/d exactly | < 0.1 c | 75% | z |
| Rucklidge | double convection (1992) | b ∈ [4.6, 7.6] | 6.1 (6.7) | z, peak centroid | mean −2.4…−5.1 c, worst 8.9 c | 100% | y |
| Sprott's jerk | the simplest chaotic jerk (1997) | μ ∈ [2.02625, 2.055] | 2.04125 (2.017) | x, peak centroid | mean −0.04…+0.35 c, worst 1.2 c | 89% | y |

Details of each choice:

- **Moore–Spiegel.** Chaos begins near a ≈ 5.1, but with the candidate range (4, 20) the
  builder kept [5.117, 19.88] and the engine played −152 cents at u = 0: x's fundamental sits
  next to the spectral cut-off f_min = 0.25/P_ref (engine issue 5 of the fifth-system
  screening). The low end is set by hand at 7.5 instead of changing the builder (that would
  change every existing entry). Its coupling threshold through y is high: κ_th 8.5 at the
  default (2.3–10.3 across the knob), so a twin locks only from a coupling knob of about 0.7.
  It needs the most sub-steps in the catalog: 9 per sample at A4, about 80 at C8.
- **Aizawa.** In polar form θ' = d exactly, so the period is 2π/d at every knob position:
  pitch lock does nothing and the tuning is exact. The fifth-system screening rejected it
  ("no chaotic range") because it explored only e ∈ [0.24, 0.25]; the wider candidate (0.1,
  0.3) gives 75% chaotic, with one wide window (0.221–0.240). Coupled through z, not x: x
  and y have a lower threshold (0.6) but lose half their followers at κ ≥ 15 and at 1.5–2;
  z locks 6/6 from κ = 1.5 to 30, with a conditional exponent only just below 0 (−0.01 per
  loop).
- **Rucklidge.** Both ends by hand, as recommended by the fifth-system screening (below
  b ≈ 4.4 the pitch is an octave off and starts disagree; above 7.6 prominence < 0.3). Every
  table point is chaotic, no windows; P(u) smooth (largest step 1.3%). Rucklidge and Lorenz
  are both convection; Rucklidge adds the "second effect" (magnetic field or salt) story.
- **Sprott's jerk.** A boundary crisis at μ ≈ 2.0167 sits just below the dysts value 2.017.
  The escape margin is 3% of the candidate width, so the candidate range is wide on purpose,
  (2.0, 2.3): with (2.016, 2.1) the knob started at 2.0196 and a square LFO at A1 took 2
  resets in 8 s; with (2.0, 2.3) the knob starts at 2.02625 and the LFO tests take none. The
  knob spans only 1.4% of μ, and the pitch moves 53 cents across it.

**Sprott's jerk does not survive hostile drives.** No variable does (A4 at c = 1: 4,399–5,699
resets per 10 s from a square into any variable). In the engine at the default coupling, any
foreign leader causes resets (115–440 in 2 s at A3); a leader of its own kind through
`sync` causes none at any coupling. The safety reset keeps the output finite (no NaN in any
test), but each reset is a click. `tests/test_coupling.py` exempts it from "the default
variable survives any drive" (`THIN_BASIN`) and pins both facts instead. **Recommendation:
keep it** (it is the purest tone in the catalog, prominence 0.91, and the best "simplest
chaos" story), and flag it here for review. If the owner prefers a catalog where every
system is safe under any drive, drop it; Thomas (below) is not a substitute.

## Candidates dropped, with numbers

| Candidate (parameter) | Why dropped |
|---|---|
| Halvorsen (a) | Built well ([1.2892, 1.4992], 91% chaotic, prominence ≥ 0.29, engine −7.3…+5.4 c) but fails coupling: every variable escapes for κ 1.5–10 (y: 6/6 escapes at κ 2–10, locks only from κ = 15, κ_th 10–15 across the knob); a square into any variable gives 4,000–6,600 resets per 10 s; 2 of 8 random starts escape. No physical story. |
| Lorenz-84 (a) | Range [1.671, 2.108] by return time, 35 c span, but multistable: at u = 0 half of the random starts land on another attractor 1,352 cents off. And Lorenz is already in the catalog. |
| Thomas (a) | Only 9 of 42 scan points chaotic; the build gives [1.8817, 1.8875] (0.3% wide) by return time, engine −25…−6 c at the default. Thomas was already dropped by ADR 0012. |
| Nosé–Hoover (a) | λP 0.02 at the reference; prominence 0.06–0.10; build: "no playable range". |
| Hindmarsh–Rose (c, and every other parameter) | At most 2 of 41 scan points chaotic; prominence 0.12 (y); build: "no playable range". |
| Chen | Unpitched: prominence 0.04–0.13. |
| Rucklidge with a instead of b | +791 cents at u = 1: b is the parameter to modulate. |

## Consequences

- The catalog grows from 5 to 9 entries; the five existing entries, all existing golden files
  and demos are byte-identical (only `metadata.generated` changes).
- The web app's first load grows by about 81 kB gzip (372.7 kB measured), because the
  catalog is bundled. The JS budget in `apps/web/scripts/check-budget.ts` was raised from
  300 to 385. **For review:** loading the catalog after the first paint would bring the
  first load back under 300 kB; that is a change to the web app's loading, outside this
  batch.
- `MAX_SUBSTEPS` stays 4096 (Moore–Spiegel needs about 80 at C8).
- Kernel cost per 128-sample quantum (A3, default knob, free → coupled): Moore–Spiegel 51 →
  60 µs, Aizawa 57 → 66 µs, Rucklidge 47 → 55 µs, Sprott's jerk 46 → 55 µs (Lorenz 47 → 57).
  Aizawa's RK4 step is the slowest (66 ns against about 25 for the others: four divisions by
  3 per step, which must stay divisions to match the Python reference bit for bit).
- Two existing engine tests got per-system bounds, each with its measurement: the loudness
  test allows 1.2× for Sprott's jerk (it plays at 1.16× the target RMS; Rössler at 1.14×),
  and the coupling test's "free twins differ" bound is 0.05 for Aizawa (0.073 measured).
- History statements on the four pages that could not be checked without the sources are
  marked "needs checking".
