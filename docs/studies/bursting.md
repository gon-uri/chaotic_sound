<!-- Study written by an AI agent (batch 4, agent H, 2026-12-18); numbers from lab/scripts/studies/bursting.py. Needs owner review. -->

# A bursting neuron: voice, rhythm, or neither?

> **Provenance.** Spec v0.8, package `chaotic_sound` 0.1.0, catalog of batch 3 (nine
> systems; not used: the neuron is not in it). Script: `lab/scripts/studies/bursting.py`,
> run from `lab/` with `caffeinate -is uv run python scripts/studies/bursting.py all`
> (about 15 minutes on a 10-core M1 Pro; the run time of each part is in the script's
> docstring). Every table below is copied from its output; its JSON is in
> `lab/outputs/studies/bursting/` (not committed), and so are the WAVs (not listened to:
> every claim about sound is a measurement).

## Verdict (details at the end)

**Go, as form (b): Hindmarsh–Rose as a system of the Chaos box only, not as a voice.**

- As a voice (a) it fails on pitch, not on chaos: the spike frequency falls by one to two
  octaves inside every burst, so the spectrum has no peak (prominence 0.02–0.04; the builder
  asks for 0.15 and every catalog voice has at least that).
- As a Chaos box system (b) it is a good, new thing: a chaotic rhythm with a grammar, and two
  time scales on two outputs. With the gate on z (θ = 0.3) the box fires once per burst
  (0.96–1.01 rises per burst, interval CV 0.29–0.58); with the gate on x it fires once per
  spike: chaotic rolls of 3 to 12 hits.
- Tuning: P = the mean interval between burst onsets (a new period method of the builder).
  Knob I ∈ [2.96, 3.2125] with r = 0.006 fixed (99 % chaotic, 1 one-point window).
- Default coupling variable: y.
- It needs a new system (the usual work of `/add-dynamical-system`), one new builder method,
  and one small rule in the spec and both engines: a system the Dynamical box does not offer.
  The engines' tuning code is untouched.

## The model

Hindmarsh & Rose (*Proc. R. Soc. B* 221, 87, 1984), the standard three-variable form:

x' = y − a x³ + b x² − z + I,  y' = c − d x² − y,  z' = r (s (x − x_R) − z),

with a = 1, b = 3, c = 1, d = 5, s = 4, x_R = −1.6. x is the membrane potential, y a fast
recovery current, z a slow adaptation current, I the injected current. r ≪ 1 makes z slow:
while the cell fires, z creeps up until the firing stops; while it rests, z creeps down until
it fires again. That is a burst.

Definitions (in the script's docstring): a **spike** is a maximum of x with prominence ≥ 0.8;
a **gap** between bursts is an interval in which x falls to its silent level (the troughs
between consecutive spikes split in two classes, deep and shallow, by Otsu's threshold).
**P_spike** is the median intra-burst inter-spike interval (ISI), **P_burst** the mean
interval between burst onsets, **spb** the number of spikes per burst. λ is the largest
Lyapunov exponent, quoted per spike (λ·P_spike, the builder's convention, chaotic above
0.05) and per burst (λ·P_burst, chaotic above 0.1 when the burst pattern also varies).

A first finding about method: **inter-spike intervals alone cannot find the bursts.** Near
the end of a burst the orbit passes close to a saddle (a homoclinic ending), and the last
intervals grow to a third of the silent gap (at I = 3.2, r = 0.004: 10.7, 11.9, 13.5, 16.0,
20.3, 33.2, then a gap of 96.1). An ISI threshold splits such a burst in two. The depth of
the trough between two spikes does the job: −0.93 to −0.97 inside a burst, −1.1 to −1.5 in a
gap. A builder that tunes on this neuron needs this detector.

## Q1. Why the builder rejects Hindmarsh–Rose

The script calls the builder's own functions (`reference_scale`, `analyze_point`,
`choose_tuning_observable`, `choose_period_method`, `sweep`, `select_playable_range`) on
41-point sweeps, as the screening of batch B did.

**dysts' form** (Marhl & Perc 2005 scaling, the one batch B screened; knob c):

- P_ref = 1.286 (the return time of x). The most pitched variable is y with prominence
  0.121, below the 0.25 of ADR 0010, so the period method is `return_time` on y.
- λ·P_ref = 0.369 at the dysts default, but the default is a chaotic sliver: **1 of 41**
  points of c ∈ [0.008, 0.056] is chaotic. Its neighbours are periodic and very pitched
  (prominence 0.5–1.0).
- 6 steps of the sweep jump by more than 15 % in period (largest 74 %).
- Result: `RuntimeError: no playable range: no run of safe points is chaotic enough`.

**The standard form** (r = 0.006, knob I ∈ [2.6, 3.6]):

- P_ref = 23.98, the return time of y: neither the spikes (≈ 14–21) nor the bursts (≈ 160).
- The tuning observable is z, the slow variable (prominence 0.134, still below 0.25), so P is
  the return time of z's maxima: 42–55 in the chaotic stretch. That is neither a spike nor
  a burst either: z's maxima include the small ripple each spike leaves on it.
- 18 of 41 points are chaotic (λ·P_ref > 0.05): I ≈ 2.95–3.25 and a few above.
- **The check that kills it is the musicality rule `min_prominence = 0.15`** (ADR 0012):
  every chaotic point has prominence 0.126–0.144 ("not pitched"), and every pitched point
  (3.3–3.6, prominence 0.37–0.82) is periodic or tonic spiking. No run of safe points is
  chaotic, so `select_playable_range` raises the same error.
- 4 steps jump by more than 15 % (largest 43 %) on top of that.

So: in dysts' form the chaos is a sliver; in the standard form the chaos is wide but
unpitched, and the builder's period lands on neither time scale.

## Q2. The two time scales

### Regimes over (I, r)

![Regimes of the Hindmarsh–Rose neuron over (I, r), and λ per burst along I](../figures/bursting-map.png)

1359 points (I from 1 to 4 in steps of 0.02, nine values of r), each 80/r of system time
after a transient of 20/r. The I range of each regime (points of step 0.02):

| r | quiescent | slow spiking | regular bursting | chaotic bursting | chaotic spiking | tonic spiking |
|---|---|---|---|---|---|---|
| 0.0005 | 1.00–1.24 (13) | — | 1.26–3.18 (97) | — | — | 3.20–4.00 (41) |
| 0.001 | 1.00–1.24 (13) | — | 1.26–3.24 (99) | 3.20–3.20 (1) | — | 3.26–4.00 (38) |
| 0.002 | 1.00–1.26 (14) | — | 1.28–3.24 (98) | 3.20–3.28 (3) | 3.30–3.30 (1) | 3.32–4.00 (35) |
| 0.003 | 1.00–1.26 (14) | 1.28–1.30 (2) | 1.32–3.26 (95) | 3.12–3.30 (5) | 3.32–3.34 (2) | 3.36–4.00 (33) |
| 0.004 | 1.00–1.28 (15) | 1.30–1.36 (4) | 1.38–3.20 (87) | 3.06–3.32 (11) | 3.34–3.36 (2) | 3.38–4.00 (32) |
| 0.006 | 1.00–1.30 (16) | 1.32–1.54 (12) | 1.56–3.30 (70) | 2.92–3.34 (20) | 3.36–3.38 (2) | 3.40–4.00 (31) |
| 0.008 | 1.00–1.32 (17) | 1.34–1.72 (20) | 1.74–3.34 (57) | 2.80–3.36 (25) | 3.38–3.40 (2) | 3.42–4.00 (30) |
| 0.012 | 1.00–1.36 (19) | 1.38–2.00 (32) | 2.02–3.44 (57) | 2.64–3.32 (15) | — | 3.46–4.00 (28) |
| 0.016 | 1.00–1.42 (22) | 1.44–2.24 (41) | 2.26–3.48 (62) | — | — | 3.50–4.00 (26) |

("Slow spiking" is one spike per slow cycle, the 1-spike end of the bursting family; "tonic
spiking" is the fast, depolarized firing above it. A span can contain other regimes.)

- The picture is the textbook one. Rest below I ≈ 1.3; then bursting, whose spikes per burst
  grow with I (period adding: one more spike each time a step is crossed); tonic spiking
  above I ≈ 3.2–3.5.
- **Chaos lives on the steps of the period-adding staircase**, just below tonic spiking.
  For small r the steps are narrow and the chaos is a set of slivers: at r = 0.002 the 24
  chaotic points of the fine scan (step 0.0025) are scattered over 3.095–3.29, between
  regular bursts of 10, 11, 12, 13 spikes. For r ≈ 0.006–0.008 the steps merge into one
  chaotic band: at r = 0.006, **163 of the fine points between I = 2.917 and 3.348 are
  chaotic bursting**, a band 0.43 wide (13 % of I).
- r ≤ 0.0005 and r ≥ 0.016: no chaotic bursting on this grid.

### Time scales at the chosen points

The points are the classic one (I = 3.25, r = 0.006) and, for each r, the middle of the knob
range of Q4. Long runs (400/r):

| point | I | r | λ·P_spike | λ·P_burst | P_spike | ISI min–max | P_burst | P_burst/P_spike | spb mean (min–max) | IBI CV | drift last/first (median, max) | drift without the last ISI | first ISI → median |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| classic | 3.25 | 0.006 | 0.262 | 2.03 | 21.0 | 12.3–60.2 | 163 | 7.8 | 4.8 (3–16) | 0.43 | 1088, 1914 c | 473 c | 455 c |
| r=0.002 | 3.28 | 0.002 | 0.159 | 5.03 | 17.8 | 10.4–151 | 563 | 31.6 | 17.8 (10–42) | 0.36 | 2094, 2281 c | 1610 c | 845 c |
| r=0.003 | 3.3025 | 0.003 | 0.319 | 5.33 | 21.7 | 11.8–88.0 | 364 | 16.7 | 10.5 (5–40) | 0.54 | 1628, 1908 c | 1180 c | 739 c |
| r=0.004 | 3.305 | 0.004 | 0.36 | 3.67 | 23.4 | 13.0–67.9 | 238 | 10.2 | 6.8 (4–27) | 0.48 | 1297, 1703 c | 709 c | 804 c |
| r=0.006 | 3.1125 | 0.006 | 0.2 | 1.9 | 17.6 | 11.1–72.3 | 167 | 9.5 | 5.0 (3–11) | 0.28 | 1951, 2473 c | 818 c | 590 c |

- **The spikes slow down a lot inside a burst**: the last interval is 1100–2100 cents (one
  to almost two octaves) longer than the first, and even without the last interval the drift
  is 470–1600 cents. That is the homoclinic ending: the period diverges as the orbit nears
  the saddle. It is the one fact that decides most of this study.
- The burst is 8–32 spike periods long, and smaller r gives longer bursts (5 spikes at
  r = 0.006, 18 at r = 0.002).
- Chaos per burst is strong everywhere (1.9–5.3 nats per burst); chaos per spike is 0.16–0.36
  nats, above the builder's 0.05, so these points count as chaotic for the builder too.

## Q3. What would it sound like?

### Burst rate if the spikes are tuned to a note

With k = P_spike·f₀ the spikes sound at f₀ and the bursts come at f₀·P_spike/P_burst:

| point | spb mean | P_burst/P_spike | A1 | A2 | A3 | A4 |
|---|---|---|---|---|---|---|
| classic | 4.8 | 7.8 | 7.1 Hz, rhythm | 14.2 Hz, flutter | 28.4 Hz, roughness | 56.7 Hz, roughness |
| r=0.002 | 17.8 | 31.6 | 1.7 Hz, rhythm | 3.5 Hz, rhythm | 7.0 Hz, rhythm | 13.9 Hz, flutter |
| r=0.003 | 10.5 | 16.7 | 3.3 Hz, rhythm | 6.6 Hz, rhythm | 13.2 Hz, flutter | 26.3 Hz, roughness |
| r=0.004 | 6.8 | 10.2 | 5.4 Hz, rhythm | 10.8 Hz, flutter | 21.6 Hz, roughness | 43.1 Hz, roughness |
| r=0.006 | 5.0 | 9.5 | 5.8 Hz, rhythm | 11.6 Hz, flutter | 23.2 Hz, roughness | 46.4 Hz, roughness |

(Bands: rhythm ≤ 10 Hz, flutter 10–20 Hz, roughness 20–300 Hz, after Zwicker and Fastl.)

So **yes, a small r gives a real rhythm at an audible pitch**: at r = 0.002 the bursts come
3.5 times per second at A2 and 7 at A3, with 10 to 42 spikes each, and it is chaotic (0.16
nats per spike, 5 per burst). **But only in slivers of I**: at r = 0.002 the builder's
range around that point is I ∈ [3.27, 3.288], 0.018 wide (Q4). Where the chaos is wide
(r = 0.006), bursts have 5 spikes and come at 12–46 Hz from A2 to A4: a flutter or a
roughness, not a rhythm.

### Offline renders

The engine's integration kernel (`render_tuned`, spec §4.2 steps 5–6) at 48 kHz, 30 s,
k = P_spike·f₀, h_max = P_spike/256, x level-normalized as in step 7:

| point | note | median spike rate vs note (c) | spectral peak (c), prominence | `measure_pitch` centroid (c) | glide first→last ISI (c) | bursts/s | IBI CV | IBI range (s) | return-map predictability |
|---|---|---|---|---|---|---|---|---|---|
| classic | A3 | +40.7 | −329, 0.04 | −319 | +1090 | 28.8 | 0.42 | 0.021–0.136 | 0.91 |
| r=0.002 | A2 | +5.1 | +856, 0.04 | +825 | +2095 | 3.53 | 0.36 | 0.168–0.777 | 1.26 |
| r=0.002 | A3 | +0.0 | +858, 0.04 | +824 | +2093 | 6.93 | 0.38 | 0.084–0.411 | 1.28 |
| r=0.002 | A4 | +5.5 | +854, 0.04 | +704 | +2051 | 14.4 | 0.37 | 0.043–0.215 | 1.27 |
| r=0.003 | A3 | −59.8 | +260, 0.03 | +616 | +1645 | 12.3 | 0.56 | 0.037–0.290 | 1.32 |
| r=0.004 | A3 | +21.1 | −7, 0.03 | +3 | +1276 | 22.1 | 0.42 | 0.026–0.158 | 1.08 |
| r=0.006 | A2 | +2.1 | −1450, 0.02 | −1440 | +1973 | 11.6 | 0.29 | 0.058–0.236 | 0.74 |
| r=0.006 | A3 | +4.2 | −1463, 0.02 | −1439 | +1973 | 23.6 | 0.26 | 0.028–0.118 | 0.69 |
| r=0.006 | A4 | +15.3 | −1451, 0.03 | −1433 | +1812 | 48.1 | 0.26 | 0.014–0.055 | 0.59 |

(The full table, with A2 and A4 for every point, is in the script's output.)

![A chaotic burst train tuned to A3, the glide inside a burst, and the burst intervals](../figures/bursting-voice.png)

- **Spectrum: no pitch.** The prominence of the strongest peak is 0.02–0.04 (a sine is 1;
  every catalog voice is at least 0.15 by the builder's rule). The strongest peak lands anywhere
  from −1460 to +860 cents from the note, and the project's own pitch measure follows it.
- **Glide.** Inside a burst the spikes start 700–900 cents above the note and end
  1000–1500 cents below it (figure, bottom left: r = 0.002, A3, mean frequency of the k-th
  interval over 207 bursts: +918, +837, +749, +653, +547, +429, +295, +139, −49, −281, −603,
  −1054, −2129 cents). Every burst is a falling chirp of about two octaves. The median spike
  rate does sit on the note (+0 to ±60 cents), but a listener has no reason to hear it.
- **Rhythm.** Burst intervals vary by a CV of 0.26–0.56, between 0.08 and 0.41 s at
  r = 0.002, A3. The number of spikes per burst takes 10–40 different values.
- **Is the irregularity interesting?** The nearest-neighbour prediction error of the next
  burst interval from the current one (0 = a curve, 1.4 = no memory) is 0.6–0.9 at
  r = 0.006: the return map has a shape, like Lorenz's map of successive maxima. At
  r = 0.002–0.004 it is 1.05–1.4: close to memoryless at this resolution (the next interval
  depends on more than the last one). The figure's return map (r = 0.002) shows the shape that
  remains: a floor at the shortest interval and a cloud above.

## Q4. Which period carries the pitch (a tuning method for two time scales)

Three candidates along the knob I at fixed r, on long runs (300/r). "Heard" is what the
project's pitch measure (the spectral peak centroid above f₀/4) would report if the voice were
tuned with that period: 0 cents means it agrees.

r = 0.006, knob I ∈ [2.96, 3.268] (124 points):

| estimator | P range | max step | steps > 15 % | heard vs note: median, worst (c) | prominence median |
|---|---|---|---|---|---|
| M1 median intra-burst ISI | 14.7–21.0 | 10.4 % | 0 | −555, −2307 | 0.03 |
| M2b mean intra-burst ISI | 18.6–26.5 | 17.9 % | 1 | −1969, −2376 | 0.03 |
| M2 mean return time to a spike section (all spikes) | 32.3–35.6 | 4.9 % | 0 | −2283, −2349 | 0.04 |
| M3 spectral peak above 3× the burst rate | 11.7–42.9 | 265 % | 36 | −1924, −2329 | 0.04 |

r = 0.002, knob I ∈ [3.27, 3.288] (8 points): M1 16.4–19.5 (max step 7.5 %), M2b 22.8–25.8,
M2 30.6–32.9 (3.2 %), M3 161–177 (it finds the burst rate's harmonics, not the spikes). The
tables for r = 0.003 and 0.004 (ranges 0.013–0.018 wide) are in the script's output.

![The three estimators along the knob](../figures/bursting-tuning.png)

- **M1, the median intra-burst ISI, is the only usable one**: smooth (steps ≤ 10–15 %), and
  the median spike rate of an engine render lands on the note: within ±50 cents at 10 of 12
  (r, I) points, ±113 cents at the worst (I = 3.288, r = 0.002, the edge of a sliver), the same
  at A2, A3 and A4 (time rescaling is exact; the notes differ by integration error and the
  chaos, under 50 cents).
- M2 is the smoothest but is not a spike period: it averages the gaps in (it is
  P_burst/spb). M3 jumps between the spike band and the burst harmonics (36 jumps).
- **No estimator gives a pitch a listener would agree with**, because there is none to
  agree with (prominence 0.03). The accuracy question has no good answer for a voice.
- **The knob.** I is the natural one (the current you inject: more current, longer bursts,
  then tonic firing), and it is the only one with a chaotic stretch wide enough to play. r is
  a striking second control: at I = 3.1, lowering r from 0.012 to 0.0008 lengthens the
  bursts from 3 to 24 spikes (P_burst/P_spike from 4.8 to 44) while M1 stays within
  13.8–14.5 for r ≤ 0.0043 (60 cents). But along r the chaos is in slivers (the map), so r
  should stay fixed: **r = 0.006**, the value of Hindmarsh and Rose's chaotic example.

For the Chaos box (Q5) the period that matters is the burst: **P = P_burst**, the mean
interval between burst onsets. With the builder's own range selection (15 % jump rule,
chaos per burst > 0.1) the r = 0.006 scan gives **I ∈ [2.96, 3.2125], 99 % chaotic, one
one-point window (3.205)**. Along it P_burst = 140–175 (max step 14.3 %, just inside the
rule), spb 4.1–5.2, λ·P_burst 1.6 median (0.03 at the window, up to 2.4). The two ends are
period jumps of the step structure (78 % below 2.96, 24 % above 3.2125). With P = P_spike
the same selection gives [2.96, 3.268]; for every r ≤ 0.004 both give slivers 0.013–0.05
wide or nothing.

## Q5. Where does it fit in the instrument?

### (b) A system for the Chaos box: the evidence

The spec's gate (§4.12 step 5) on the spec's scaled outputs, μ and π from a long run:

| point | section | θ | rises per burst | rises per spike | interval CV |
|---|---|---|---|---|---|
| r=0.006 | x | 0.5 | 5.03 | 1.00 | 0.82 |
| r=0.006 | y | 0.5 | 6.22 | 1.24 | 0.78 |
| r=0.006 | z | 0.3 | 0.99 | 0.20 | 0.29 |
| r=0.006 | z | 0.5 | 1.18 | 0.23 | 0.27 |
| classic | z | 0.3 | 0.97 | 0.20 | 0.48 |
| r=0.002 | x | 0.5 | 17.72 | 1.00 | 1.12 |
| r=0.002 | z | 0.3 | 1.01 | 0.06 | 0.34 |
| r=0.004 | z | 0.3 | 0.96 | 0.14 | 0.58 |

(Clipping 0.10 % on every output. x at θ = 0.3 never fires: the gate stays high, because x
never goes below 0.29 on the scaled output.)

- **Section x is a spike gate**: exactly one rise per spike (1.00), so a burst is a roll of
  3–12 hits (r = 0.006) and the silences between rolls are chaotic. Into an Envelope and a
  noise burst, that is a drummer with a human-sounding, irregular roll.
- **Section z at θ = 0.3 is a burst clock**: 0.96–1.01 rises per burst, interval CV
  0.29–0.58, a chaotic beat. At θ = 0.5 the per-spike ripple on z adds rises (1.07–1.79 per
  burst), so the face's hint should say "z, low threshold: one per burst".
- **Two time scales on two outputs**: x carries the spikes, z the bursts. No other catalog
  system has that; it is the neuron's lesson in one box.
- With P = P_burst, `period_s` means "seconds per burst": the default 1 s gives about one
  burst per second with 5 spikes in it. Since the burst interval is chaotic (CV 0.19–0.42 over
  the knob range), that is one burst per second on average.

**What has to change for (b):**

1. The catalog builder: a period method `burst` (the trough-based burst detector and the mean
   interval between burst onsets), chosen by the system definition, and a per-burst chaos
   test (λ·P_burst). The range selection, tables and everything else are reused as they are.
2. The spec and both engines: one new catalog field saying which boxes may use a system (for
   example `boxes: ["chaos"]`), and the rule that a Dynamical box rejects a system without
   `"dynamical"`. The engines' tuning, integration and gate code is untouched (P is read from
   the table as for every system). `h_max` must come from the spike scale: the builder
   already takes min(P_ref, P_min)/256 and P_ref (≈ 24, the shortest time scale) is the
   smaller one, so 256 steps per y return time, about 190 per spike.
3. A new system: Python definition and kernel tests, TypeScript kernel, catalog entry, golden
   fixture, system page in English and Spanish, presets, a lesson (the skill
   `/add-dynamical-system`, minus the voice parts). dysts' `HindmarshRose` is a different
   scaling, so `tests/test_systems.py` cannot compare against it: the test needs a hand-coded
   reference.

### (a) A voice in the Dynamical box: the evidence against

- Prominence 0.02–0.04 at every point (Q3), against the builder's 0.15.
- A falling glide of about two octaves inside every burst; the spectral pitch lands
  −1460…+860 cents from the note.
- Where it would give a rhythm (r ≤ 0.003), the chaotic knob range is 0.013–0.018 wide in I.
- What would have to change: the builder's period (M1 and the burst detector) **and** the
  musicality rule (a voice exempt from `min_prominence`), plus a decision that an unpitched
  voice is acceptable. Not tested: the tonality knob (§4.2 step 7) would put clean partials at
  f₀ with the burst envelope, which might make a pitched, pulsing voice; that needs the full
  engine and a catalog entry, so it is left for the integration phase.

### (c) Both

Not now: (c) carries all of (a)'s problems. If the tonality idea above works, (c) costs only
lifting the `boxes` restriction later.

## Q6. Coupling: do neurons synchronize?

The engine's one-way coupling (§4.2 step 6) at audio rate, A3, κ = ε·P_spike pulls per spike
period (κ = 20·c² on the knob), leader and follower, about 100 bursts measured after 40.
"Bursts": the share of burst onsets that have a partner within 10 % of a burst period, both
ways (the smaller share); "spikes": the same for spikes within 10 % of a spike period.

![Burst and spike locking against κ, through x, y and z](../figures/bursting-coupling.png)

At r = 0.006, I = 3.1125 (bursts / spikes locked):

| κ | via x, twin | via y, twin | via z, twin | via y, I + 0.02 | via y, I − 0.02 | via z, I − 0.02 |
|---|---|---|---|---|---|---|
| 0.5 | 0.16 / 0.12 | 0.70 / 0.33 | 0.82 / 0.42 | 0.68 / 0.30 | 0.73 / 0.29 | 0.78 / 0.40 |
| 1 | 0.25 / 0.12 | **0.99 / 0.98** | 0.86 / 0.53 | 0.91 / 0.74 | 0.82 / 0.52 | 0.75 / 0.30 |
| 2 | 0.38 / 0.18 | 1.00 / 1.00 | 0.52 / 0.25 | **0.99 / 1.00** | 0.88 / 0.74 | 0.62 / 0.14 |
| 5 | 0.33 / 0.25 | 1.00 / 1.00 | 0.40 / 0.23 | 1.00 / 1.00 | **1.00 / 1.00** | 0.44 / 0.22 |
| 20 | **1.00 / 1.00** | 1.00 / 1.00 | 0.40 / 0.31 | 0.98 / 1.00 | 1.00 / 1.00 | 0.35 / 0.26 |

(Uncoupled: 0.19–0.25 / 0.11, chance coincidences.)

- **y couples best**: a twin locks completely from κ = 1 (coupling knob c ≈ 0.22), a neuron
  with a slightly different current from κ = 2–5 (c ≈ 0.3–0.5). At r = 0.002 a twin locks from
  κ = 5. So `default_coupling = y`, as for most catalog systems.
- **x (the membrane potential, the "electrical synapse") needs κ = 20 (c = 1)**. Below that
  it never holds the bursts together.
- **z, the slow current, shares the slow wave but not the bursts one for one**: the
  correlation of the two z's reaches 0.95–1.00 from κ ≈ 2, but the follower bursts only
  0.4–0.5 times as often (it fires straight through some of the leader's gaps). The reason is
  the fast subsystem's bistability: for the same z, the cell can be resting or firing, and
  forcing z does not say which. At r = 0.002 with a mismatched current, z coupling makes the
  follower stop bursting altogether.
- **Burst synchronization without spike synchronization** exists, but only in a band: via z
  at κ = 0.5–1 (bursts 0.75–0.86 locked, spikes 0.30–0.53), and via y at κ = 0.5 (0.68–0.73 /
  0.29–0.33). Then, as κ grows, y locks the spikes as well. It is a real but modest effect;
  it could be a lesson step ("the bursts agree before the spikes do"), not a headline.
- Note for (b): the Chaos box has no `drive` input, so none of this is playable there. The
  catalog still needs `default_coupling` (y), and it is the answer if the neuron ever becomes
  a voice.

## Q7. Alternatives

- **Chay's excitable cell** (dysts `ExcitableCell`, Chay 1985, a reduced Hodgkin–Huxley
  model of a pancreatic β-cell; knob g_KC from 4 to 20, 321 points, 8 minutes):
  - chaotic bursting at only 13 points scattered over g_KC = 10.95–15.15; regular bursting at
    162; the builder's range selection gives [10.9, 11.2] with either period;
  - spikes per burst 2–10 (median 6), P_burst/P_spike ≈ 12, intra-burst drift 840–3180
    cents (median 1370): the same chirp, worse;
  - it is stiff: it needs h = 2·10⁻⁵ s for spikes 0.6 s apart, about 30000 steps per spike
    against Hindmarsh–Rose's 190. A poor engine citizen. Rejected.
- **dysts' Hindmarsh–Rose** (Marhl & Perc scaling) is a chaotic burster at its default (7.75
  spikes per burst, 3–27; P_burst/P_spike 9.4; λ 0.24 per spike, 2.3 per burst; drift 741
  cents, the smallest of all), but its chaos is a sliver in every parameter (Q1). Rejected.
- **Not in dysts, not measured**: Izhikevich's model (a reset rule, not a smooth ODE: RK4
  across a reset needs event handling the engines do not have), Rulkov's map (a map, not a
  flow), and the conductance-based bursters (Plant, Sherman–Rinzel–Keizer, Morris–Lecar
  with a slow calcium current): more parameters and stiff like Chay's.
- The standard Hindmarsh–Rose is the best burster for this instrument: the simplest
  equations (polynomials), cheap, a wide chaotic band at r ≈ 0.006–0.008, and the model
  people meet in textbooks.

## Verdict

- **Go, form (b)**: Hindmarsh–Rose as a system of the Chaos box only.
- **Tuning method**: P = mean interval between burst onsets, bursts found by the depth of the
  trough between spikes (new builder period method `burst`). Chaos test per burst
  (λ·P_burst > 0.1).
- **Knob**: I ∈ [2.96, 3.2125] (99 % chaotic, one one-point window at 3.205), default near the
  middle (3.09). **Fixed**: r = 0.006, a = 1, b = 3, c = 1, d = 5, s = 4, x_R = −1.6.
- **Default coupling**: y. **Default section** for the face's hints: x = every spike (rolls),
  z with θ ≈ 0.3 = every burst.
- **Files that would change**:
  - lab: `systems/hindmarshrose.py` (new), `systems/__init__.py`, `systems/base.py` (a field
    for the boxes and the period method), `analysis/catalog_builder.py` and
    `analysis/sweep.py` (burst detector, `burst` method, per-burst chaos), `catalog.py` (the
    `boxes` field), `blocks/dynamical.py` (reject chaos-only systems), `scripts/build_catalog.py`,
    `tests/test_systems.py` (hand reference, not dysts), `tests/test_catalog*.py`,
    `scripts/export_golden.py` (a Chaos box fixture);
  - `catalog/` (regenerated), `examples/golden/` (one new fixture), `examples/documents.json`
    (a Dynamical box naming the neuron: reject);
  - `docs/spec-v1.md` §4.2, §4.12, §7 (system lists, the new field, the rule),
    `docs/math/tuning.md` (a section on two time scales), `docs/systems/hindmarshrose.md` and
    `docs/systems/es/hindmarshrose.md`;
  - `packages/engine/`: the TS kernel, the system registry, catalog reading, the Dynamical
    box's validation, tests;
  - `apps/web/`: the System menus filtered per box, the Chaos box face's hints
    (`SECTION_TABLE` in `ui/playing.ts`), the face drawing below, a preset, a lesson, the
    Atlas page, Spanish strings.
- **Risks**:
  - P_burst steps by up to 14.3 % between table points, just under the 15 % rule; a finer or
    longer table pass could cut the range.
  - The burst detector's threshold (classes 3 % of the spike height apart) is tuned on this
    model; a second bursting system may need another.
  - "One burst per `period_s`" holds only on average (CV 0.19–0.42).
  - The window at I = 3.205 is a periodic burst pattern (λ·P_burst 0.03): a short regular
    stretch on the knob.
  - A box-restriction field is a new kind of catalog rule; old patches are unaffected, but
    both engines and the editor must agree on it (a documents.json case).
  - The voice question (a) is closed only for the raw signal; the tonality idea is untested.
- **The face (sketch)**: a two-trace oscilloscope. Top, x as a membrane potential: spikes as
  thin vertical strokes that crowd together and then thin out, each burst shaded faintly from
  its first to its last spike. Bottom, z as a slow sawtooth (rising while the cell fires,
  falling while it rests), with the gate's section line drawn across the chosen trace. A
  small counter under the traces shows the last few spike counts ("5 · 3 · 7 · 4"): the
  chaotic sequence made visible.
- **The lesson (sketch)**: "A neuron that keeps time".
  1. One Chaos box with Hindmarsh–Rose, section x, into an Envelope and a noise voice: every
     spike is a hit. "A neuron fires in bursts: listen to the rolls."
  2. Switch the section to z and lower the threshold: one hit per burst. "z is a slow current
     that ends each burst and starts the next."
  3. Turn the knob (the injected current I) up: longer bursts, then, past the end of the
     range, a steady firing (the face shows it; the preset stops at the range's end).
  4. Show the counter: the number of spikes per burst never repeats exactly, yet the sequence
     has a shape (the return map). "This is chaos in a living cell: Hindmarsh and Rose, 1984."
  A preset, "Neuron drummer": x gate → Envelope → Noise → Filter (hi-hat rolls), z gate →
  Envelope → a low Dynamical voice (a kick on every burst).

## Phase 2: the catalog's answer and the neuron as a voice

The neuron is in the catalog (ADR 0038, spec v0.9 §7). Two measurements belong here.

**The builder's range is narrower than this study's.** With the `burst` period method the
catalog builder (records four times longer for a burster, hysteresis tolerance 10 % on P)
selects I ∈ [3.0375, 3.1833], default 3.1083 (u = 0.49), against [2.96, 3.2125] above
(Q4). Both ends are period jumps (17 % at 3.0333 below a regular window at 3.0375, where
P_burst is about 187; 21 % at 3.1875), which the longer records resolve and the study's
coarser scan missed. On the table grid P grows from 151.9 to 176.5 with no step above
5.4 %; every one of the 130 points is chaotic per burst (λ·P_burst from 0.13 to 2.4,
2.0 at the default). Taken as the builder gives it.

**As a voice** (part `tonality`): the committed entry played by a real Dynamical block, the
`boxes` rule lifted for the script only; 3 s at 48 kHz, first second dropped, three seeds.

| note | τ | harmonicity | strongest partial | its offset (cents) | wobble | flatness |
|---|---|---|---|---|---|---|
| A1 | 0.0 | 0.33 | 1 | +107 | 0.04 | 0.003 |
| A1 | 0.3 | 0.31 | 1 | +107 | 0.07 | 0.002 |
| A1 | 0.5 | 0.31 | 1 | +5 | 0.07 | 0.002 |
| A1 | 0.7 | 0.35 | 1 | +5 | 0.08 | 0.001 |
| A1 | 1.0 | 0.42 | 1 | +21 | 0.02 | 0.000 |
| A3 | 0.0 | 0.34 | 1 | +268 | 0.01 | 0.319 |
| A3 | 0.3 | 0.37 | 1 | +5 | 0.03 | 0.279 |
| A3 | 0.5 | 0.48 | 1 | −2 | 0.04 | 0.221 |
| A3 | 0.7 | 0.68 | 1 | −2 | 0.05 | 0.128 |
| A3 | 1.0 | 0.98 | 1 | −2 | 0.00 | 0.000 |

(Harmonicity: share of the power within ±1 % of the harmonics of f0; every voice reaches
0.85 at τ = 1 in `tests/test_tonality.py`. Wobble: std/mean of the level in 50 ms windows.)

Tuned by its bursts, the box puts the burst rate on the note: at A3 the bursts come 220
times a second, far too fast to hear as a pulse, and the spikes inside them make an
inharmonic buzz (harmonicity 0.34 raw, the strongest partial 268 cents off the note). The
tonality knob pulls the strongest partial onto the note from τ = 0.3 and reaches 0.98 at
τ = 1, but then the level is steady (wobble 0.00): a plain tone, with nothing of the
bursting left. At A1 the harmonic resynthesis never takes over (0.42 at τ = 1), because
most of the power is in the spikes, not at the burst rate. A pulse one can hear needs a
burst rate of a few per second, which is the Chaos box's range, not a voice's. So the
answer to "a pitched, pulsing voice?" is no: pitched only once the pulsing is gone. The
`boxes` rule stands.
