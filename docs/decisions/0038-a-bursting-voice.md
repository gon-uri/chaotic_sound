<!-- Written by an AI agent (batch 4, agent H, 2026-12-18); needs owner review. -->

# 0038. A bursting neuron: Hindmarsh–Rose for the Chaos box, not as a voice

- Status: Accepted (Chaos box only); integrated in batch 4 phase 2 (see "Integration" below)
- Date: 2026-12-18

## Context

The Hindmarsh–Rose neuron failed the catalog builder in batch 3 (ADR 0029, screening batch
B). A neuron would bring biology, rhythm and a picture everyone knows (a spike train). Batch
4 asked for a study (`docs/studies/bursting.md`, script `lab/scripts/studies/bursting.py`):
why it fails, what its two time scales are, how it would sound, how to tune it, where it fits
(a voice in the Dynamical box, a system for the Chaos box, or both), how two neurons couple,
and whether another burster is better. This ADR records what the study proposes. No code of
the engine, spec or catalog changed in this phase.

## Findings that decide

1. **Why the builder rejects it.** In dysts' scaling the default is a chaotic sliver (1 of 41
   sweep points chaotic). In the standard form (I knob, r = 0.006) the chaos is wide, but every
   chaotic point fails the musicality rule `min_prominence` = 0.15 (prominence 0.126–0.144 on
   z, the builder's tuning variable), and its period (z's return time, 42–55) is neither the
   spike (≈ 17) nor the burst (≈ 160).
2. **Inside every burst the spikes slow down by one to two octaves** (last interval over first:
   1100–2100 cents), the homoclinic end of the burst. Rendered with the engine's kernel and
   tuned on the median spike interval, the voice has spectral prominence 0.02–0.04 and its
   strongest peak sits −1460 to +860 cents from the note.
3. **Chaotic bursting is wide only at r ≈ 0.006–0.008** (at r = 0.006: I = 2.917–3.348,
   about 5 spikes per burst). Long bursts (18 spikes at r = 0.002, 3.5–7 bursts per second at
   A2–A3) are chaotic only in slivers of I about 0.02 wide.
4. **The Chaos box's gate turns the two time scales into two rhythms** with no change to the
   box: section x fires once per spike (rolls of 3–12 hits), section z at θ ≈ 0.3 fires once
   per burst (0.96–1.01 rises per burst, interval CV 0.29–0.58).
5. **Coupling through y** locks a twin from κ = 1 and a neuron with ±0.02 of current from
   κ = 2–5; x needs κ = 20; z shares the slow wave but the follower skips bursts (the fast
   subsystem is bistable).
6. Chay's excitable cell (dysts) is worse: chaotic at 13 of 321 points, and stiff (about
   30000 RK4 steps per spike).

## Decision (proposed)

1. **Form (b): add Hindmarsh–Rose (standard form) as a system of the Chaos box only.**
2. **Period: the burst.** P(u) is the mean interval between burst onsets, a new builder period
   method `burst`. Bursts are found by the depth of the trough between consecutive spikes
   (Otsu's split of the troughs; classes at least 3 % of the spike height apart), because
   inter-spike intervals cannot separate the slow last spikes of a burst from the gap. Chaos
   is tested per burst: λ·P_burst > 0.1.
3. **Knob: I ∈ [2.96, 3.2125]** (the builder's own range selection on the study's scan: 99 %
   chaotic, one one-point window at 3.205), default near 3.09. **Fixed**: r = 0.006 and the
   textbook constants (a = 1, b = 3, c = 1, d = 5, s = 4, x_R = −1.6). `h_max` from the
   builder's existing rule (min(P_ref, P_min)/256 with P_ref ≈ 24, the shortest scale).
4. **A catalog field for the boxes a system serves** (proposed name `boxes`, values
   `"dynamical"`, `"chaos"`; absent = both, so every existing entry and patch is unchanged).
   A Dynamical box rejects a system whose `boxes` lacks `"dynamical"`. Spec §4.2, §4.12 and §7
   and both engines change for this rule only; tuning, integration and the gate do not.
5. `default_coupling` = y (needed by the catalog; it matters only if the neuron becomes a
   voice, since the Chaos box has no `drive`).
6. The face: a two-trace oscilloscope (x as spikes with each burst shaded; z as a slow
   sawtooth; the section line on the chosen trace) and a counter of the last spike counts. A
   lesson "A neuron that keeps time" and a preset "Neuron drummer" (sketches in the study).

## Consequences

- A new kind of entry: a system that is not a voice. The editor's System menus must filter
  per box, and the Atlas must say why the neuron is not in the voice's menu.
- `period_s` of a Chaos box with the neuron means "seconds per burst", on average (burst
  intervals vary by a CV of 0.19–0.42 across the knob).
- The builder gains a code path (the burst detector) that only this system uses at first.
- `tests/test_systems.py` cannot cross-check against dysts (dysts' `HindmarshRose` is the
  Marhl–Perc scaling, a different set of equations); the system needs a hand-coded reference.

## Rejected

- **(a) A voice in the Dynamical box.** No pitch: prominence 0.02–0.04 and a two-octave glide
  per burst. It would need the musicality rule waived and a new idea of what a voice is. One
  untested idea is kept open: the tonality knob (§4.2 step 7) might rebuild a pitched, pulsing
  voice at f₀; to be measured with the real engine once the system exists.
- **(c) Both.** It inherits (a)'s problems; lifting the `boxes` restriction later costs nothing
  if the tonality idea works.
- **Tuning on the spikes** (median intra-burst interval, M1). It is the only smooth spike
  estimator and lands the median spike rate on the note (±50 cents at 10 of 12 points), but
  there is no pitch for it to be right about. The mean return time to a spike section (M2)
  averages the gaps in; the spectral peak above the burst rate (M3) jumps between the spike
  band and the burst harmonics (36 jumps of > 15 % along the knob).
- **r as the knob.** It sets the burst length (3 to 24 spikes at I = 3.1) while barely moving
  the spike period, but its chaos is in slivers.
- **A small r for a slow rhythm in a voice.** Chaotic only in slivers of I 0.013–0.018 wide.
- **dysts' scaling of Hindmarsh–Rose** (chaos a sliver in every parameter), **Chay's cell**
  (stiff; 13 chaotic points of 321), **Izhikevich** (a reset, not a smooth ODE), **Rulkov** (a
  map).
- **ISI-based burst detection** (Otsu on log ISI): it splits a Hindmarsh–Rose burst before its
  slow last spike (measured: bursts of 7 spikes read as 6 + 1).

## Integration (batch 4 phase 2)

What the integration settled, where it differs from the proposal above:

- **`boxes`.** A system declares the boxes that may run it (`SystemDef.boxes`; `None`, the
  default, means both). The catalog entry carries `"boxes": ["chaos"]` only for the neuron
  (the field is left out when unset, so the nine old entries stayed byte-identical; the test
  checks it). A Dynamical box naming a Chaos-only system is an error in both engines (spec
  v0.9 §4.2 `system`, §7 "Which boxes, and bursts"); the editor's voice menu does not list it.
- **The `burst` period method** (spec §7): spikes by prominence, burst gaps by Otsu on the
  troughs between spikes, P = mean time between burst onsets; chaos per burst
  (λ·P_burst > 0.1). Two settings the study did not foresee: records four times longer for a
  burster (`burst_record_factor`), and a 10 % hysteresis tolerance on P instead of 3 %: the
  burst period of a chaotic record wanders ±4 %, and with 3 % the range search found every
  point "direction-dependent".
- **The range is the builder's, narrower than the study's:** I ∈ [3.0375, 3.1833], default
  3.1083 (u = 0.49), against [2.96, 3.2125]. Both ends are period jumps (17 % and 21 %) that
  the longer records resolve. P 151.9–176.5, steps ≤ 5.4 %, all 130 points chaotic per burst.
- **Names.** System `hindmarshrose`, shown as "Hindmarsh–Rose neuron" / "Neurona de
  Hindmarsh–Rose"; default coupling y; golden fixture `f38_neuron_chaos`; preset "Neuron
  Drummer" (`neuron_drummer`).
- **Learn more for a system that is not a voice.** The exhibit asks `servesBox(def,
  "dynamical")`: for the neuron the sound panel is titled "Its rhythm" and says why it is not
  a voice, and "Add to patch" adds a Chaos box (section z, threshold 0.3) instead of a voice.
  The Atlas miniature and the hero scale each axis on its own (z spans a twentieth of y).
- **As a voice, measured and rejected** (study, part `tonality`): at A3 the raw voice is 0.34
  harmonic with its strongest partial 268 cents off the note; the tonality knob reaches 0.98
  at τ = 1 only by flattening the bursts away (level wobble 0.00); at A1 it never passes 0.42.
  The `boxes` rule stands.

