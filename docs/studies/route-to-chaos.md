<!-- Draft written by an AI agent (batch 4, 2026-12-18); numbers come from lab/scripts/studies/route.py and the catalog build, and need owner review. -->

# The route to chaos: one knob from a cycle to chaos, with the note held

> **Provenance.** Spec v0.9 (ADR 0033), package `chaotic_sound` 0.1.0, catalog
> `catalog/systems.json` rebuilt with routes (every field of v0.8 byte-identical; a test
> checks the hashes). Systems: all nine. Script: `lab/scripts/studies/route.py`, parts
> `scan`, `periods`, `pitch`, `click`, `coupling`, `cost`, `orbits` (about 3 minutes in all
> on an idle M1 Pro; the machine was heavily loaded when these numbers were taken):
> `caffeinate -is uv run python scripts/studies/route.py > outputs/route.md`.
> Its output is the source of every table below.

## Question

Feigenbaum's period-doubling cascade is the most famous road into chaos: a stable cycle
doubles its period, doubles again, faster and faster, and after infinitely many doublings
the orbit is chaotic. The doublings come at parameter values whose spacings shrink by a
universal ratio, δ ≈ 4.669. In sound, a doubling is a tone one octave below the note that
fades in. Could one knob take a visitor along the whole road while the note stays put?

1. Which of the nine systems have a clean cascade, inside a range the engine can play?
2. Where are the landmarks (doublings, onset of chaos, the period-3 window), and how should
   the knob be mapped so that each period gets travel a hand can find?
3. Which period estimate keeps the note held through the doublings, and how well does it hold?
4. Is crossing a bifurcation with a moving knob silent (no click)? Does coupling still work?
   What does it cost?

## Method

- **Section values.** Along an orbit, the local maxima of the tuning variable above its mean
  (refined by a parabola through three samples). A period-n orbit gives n distinct values;
  chaos gives a cloud. `count_distinct` clusters them with a tolerance of 2·10⁻³ of the
  variable's range and caps the count at 64 ("many").
- **Scans.** A continuation (each parameter value starts from the last state of the
  previous one) with 300 transient loops and 256 recorded loops per point
  (`analysis/route.py`, `scan_route`). The landmarks are the first parameter values where
  the count reaches 2, 4 and 8, and where it exceeds 32 (the end of the cascade, "chaos");
  each is refined by 14 bisection steps with 1500 transient loops. The period-3 window is
  the stretch past chaos where the count is 3.
- **Knob map.** Piecewise linear in the parameter between anchors on the 129-point knob
  grid: knob 0 = the route's start, 0.25 = first doubling, 0.5 = second, 0.625 = third,
  0.75 = chaos, the period-3 window widened by 15 % on each side placed at
  108/128–116/128, and knob 1 = the route's end.
- **Period.** Three estimates on each grid point, on the tuning variable: the **loop time**
  (the mean time between upward crossings of its mean, `section_return_time`), the peak
  centroid of the spectrum (the catalog's estimate for the chaotic ranges), and the mean
  time between maxima.
- **Pitch.** 297 renders per system through the real Dynamical box (A3, tonality 0,
  pitch lock on): at 33 knob positions, 9 seeds. In each: the frequency of the strongest
  line within 0.8–1.25 f₀ (spectral centroid of that line, in cents from the note), and the
  level of the lines at f₀/2 and f₀/4 (±3 % bands) against the f₀ line, in dB.
- **Click.** A 40 s ramp 0 → 1 of the knob: the largest sample-to-sample step against the
  99.9th percentile of all steps (1 means no outlier at all).
- **Coupling.** A chaos-range leader and a route follower (and the other way round, and
  two route boxes), coupling 0.8: the correlation of the two `sync` signals over the last
  2 s of a 6 s render.

## Results

### 1. Which systems have a route

![Bifurcation diagrams of the nine systems](../figures/route_bifurcation_all.png)

| System | Scan | 1st | 2nd | 3rd | chaos | period-3 window | (d2−d1)/(d3−d2) |
|---|---|---|---|---|---|---|---|
| Lorenz | ρ 330 → 205 | 313.709 | 229.348 | 218.12 | 215.003 | none | 7.51 |
| Duffing (forced) | γ 0.29 → 0.4 | 0.308471 | 0.335825 | 0.339591 | 0.340648 | none | 7.26 |
| Rössler | c 2.5 → 5.7 | 2.8328 | 3.83784 | 4.12513 | 4.20588 | 5.18506–5.3797 | 3.50 |
| Chua | α 12.6 → 14.05 | 13.1415 | 13.5789 | 13.6695 | 13.7084 | 13.9169–13.9198 | 4.83 |
| Sprott's jerk | μ 2.16 → 2.0265 | 2.12654 | 2.07133 | 2.06029 | 2.05741 | 2.03005–2.02909 | 5.00 |

(The ratio of the first two spacings approaches δ ≈ 4.669 only later in the cascade; with
three doublings it is a rough check, not a measurement of δ.)

- **Rössler, Chua and Sprott's jerk** have a textbook cascade within a few percent of
  their dysts parameters, a period-3 window just past the onset of chaos, and nothing else
  in the way: they ship.
- **Lorenz** (ρ from 330 down): the first "doubling" at ρ ≈ 313.7 is a symmetry-breaking
  pitchfork, not a period doubling. The symmetric cycle splits into two mirror-image
  cycles, the sub-octave appears only later, and which twin the box lands on depends on the
  history, so x and y are off-centre by a random sign. Not shipped.
- **Duffing**: the cascade happens inside one of the two wells, and a cross-well crisis
  (γ ≈ 0.341) follows straight after; again the heard variable is off-centre and its mirror
  twin is a coin toss. Not shipped.
- **Rikitake, Moore–Spiegel, Aizawa and Rucklidge** show no clean cascade in the scanned
  windows (see the figure): their way into chaos is abrupt, or crowded with windows and
  coexisting attractors.

### 2. Landmarks and the knob map (final catalog)

| System | Route | 1st (u 0.25) | 2nd (u 0.5) | 3rd (u 0.625) | chaos (u 0.75) | period-3 window |
|---|---|---|---|---|---|---|
| Rössler | c: 2.5 → 5.7 | 2.83280 | 3.83835 | 4.12807 | 4.20575 | 5.18505–5.37970 (u 0.851–0.899) |
| Chua | α: 12.6 → 14.05 | 13.14148 | 13.57893 | 13.66945 | 13.71589 | 13.91679–13.92005 (u 0.851–0.899) |
| Sprott's jerk | μ: 2.16 → 2.0265 | 2.12587 | 2.07133 | 2.06055 | 2.05741 | 2.030053–2.029090 (u 0.851–0.899) |

The section counts in the catalog's `info.section_counts` follow the map: 1 up to u 0.25,
2 to 0.5, 4 to 0.625, 8 to 0.75, then many, 3 in the window, many again. A linear map
would have given Chua's period 4 only 6 % of the knob and Sprott's jerk's period 8 about
2 %; the anchored map gives period 1 and period 2 a quarter each, period 4 an eighth.
The landmarks differ from the scan's by up to 0.007 in Chua's onset of chaos (13.7084 in
the scan, 13.7159 in the build) because the build refines with longer transients; both
are within the cascade's last, very short stretch.

![Rössler's orbits at four knob positions](../figures/route_rossler_orbits.png)

### 3. Tuning: the loop time holds the note

![Period estimates against the knob](../figures/route_periods.png)

| System | estimator | largest step between grid points (cents) | range vs the loop time (cents) |
|---|---|---|---|
| Rössler | loop time | 6.8 | 0 |
| Rössler | peak centroid | 7.3 | −0.1 … +0.8 |
| Rössler | time between maxima | 6.9 | −0.1 … +0.1 |
| Chua | loop time | 22.2 | 0 |
| Chua | peak centroid | 22.7 | −0.0 … +2.2 |
| Chua | time between maxima | 22.1 | −0.1 … +0.0 |
| Sprott's jerk | loop time | 28.9 | 0 |
| Sprott's jerk | peak centroid | 27.2 | −0.1 … +2.3 |
| Sprott's jerk | time between maxima | 28.8 | −0.1 … +0.1 |

All three estimates agree within 2.3 cents. The orbit's true period jumps an octave at
every doubling (dashed line); tuning on it would drop the note by an octave at each, which
is the opposite of the effect we want. The catalog uses the loop time: it is exact on a
periodic orbit, defined in chaos, and continuous through the doublings. The steps of up to
29 cents between grid points are where the knob map is steep (around the period-3 window);
the tables are interpolated linearly, so the pitch moves smoothly there.

**What "holds" means.** The strongest line near the note (within 0.8–1.25 f₀) stays within
a few cents of the note while the knob crosses the cascade, and the sub-octaves appear at
f₀/2 and f₀/4 below it, never above. Measured:

![The note and its sub-octaves against the knob](../figures/route_pitch.png)

| System | knob stretch | mean error | worst single render | f₀/2 vs f₀ | f₀/4 vs f₀ |
|---|---|---|---|---|---|
| Rössler | period 1 | −0.0 … +0.1 c | 0.1 c | −122 dB | −137 dB |
| Rössler | period 2 | −0.0 … +0.1 c | 0.1 c | −17 dB | −130 dB |
| Rössler | period 4 | −0.1 … +0.1 c | 0.1 c | −16 dB | −41 dB |
| Rössler | cascade end | −0.0 … +0.1 c | 0.1 c | −16 dB | −38 dB |
| Rössler | chaos | −0.4 … +0.0 c | 1.1 c | −37 dB | −58 dB |
| Chua | period 1 | −0.0 … +0.1 c | 0.1 c | −122 dB | −136 dB |
| Chua | period 2 | −0.0 … +0.1 c | 0.1 c | −23 dB | −134 dB |
| Chua | period 4 | −0.0 … +0.0 c | 0.0 c | −20 dB | −46 dB |
| Chua | cascade end | −0.0 … +0.1 c | 0.1 c | −20 dB | −44 dB |
| Chua | chaos | −1.3 … +1.2 c | 5.0 c | −32 dB | −52 dB |
| Sprott's jerk | period 1 | −0.1 … −0.0 c | 0.1 c | −122 dB | −137 dB |
| Sprott's jerk | period 2 | −0.1 … +0.1 c | 0.1 c | −19 dB | −131 dB |
| Sprott's jerk | period 4 | −0.0 … +0.1 c | 0.1 c | −16 dB | −33 dB |
| Sprott's jerk | cascade end | −0.0 … +0.0 c | 0.0 c | −16 dB | −30 dB |
| Sprott's jerk | chaos | −5.3 … +1.1 c | 13.2 c | −29 dB | −42 dB |

In none of the 3 × 297 renders was the strongest component an octave or more below the
note. In the periodic stretches the note holds to 0.1 cent; in chaos the line broadens and
the mean error stays within 5.3 cents (Sprott's jerk just past its period-3 window, at
u ≈ 0.97, is the worst: one render 13 cents off). The first sub-octave arrives 16–23 dB
below the note, the second 30–46 dB below: clearly audible, and the note stays the loudest
line. Inside the period-3 window the sub-octaves vanish (−56 dB and below); the window's own
lines (at thirds of f₀) were not measured.

![Spectrogram of a 40 s ramp across Rössler's route](../figures/route_rossler_ramp.png)

### 4. Clicks, coupling and cost

| System | ramp | largest step / 99.9th percentile of steps | safety resets |
|---|---|---|---|
| Rössler | 0 → 1 in 40 s | 1.10 | 0 |
| Chua | 0 → 1 in 40 s | 1.01 | 0 |
| Sprott's jerk | 0 → 1 in 40 s | 1.04 | 0 |

A bifurcation changes the orbit continuously (a doubling starts as an infinitesimal split),
so crossing one with the knob does not click.

| Leader | Follower | knob | correlation of `sync` (last 2 s) | resets |
|---|---|---|---|---|
| chaos | route | 0.4 | 0.999 | 0 |
| chaos | route | 0.9 | 0.997 | 0 |
| route | chaos | 0.4 | 0.999 | 0 |
| route | chaos | 0.9 | 0.997 | 0 |
| route | route | 0.4 | 1.000 | 0 |
| route | route | 0.9 | 1.000 | 0 |

(Rössler, coupling 0.8, the default coupled variable y; at the same knob position the two
ranges play different values of c, so the pairs are not identical systems.) A route box locks to a leader of
its kind in either range: the drive term does not care which tables tuned the follower.

| System | loop time across the route | h_max | sub-steps per sample at A4 |
|---|---|---|---|
| Rössler | 5.749–5.856 | 0.02246 | 3 |
| Chua | 1.4916–1.5312 | 0.005827 | 3 |
| Sprott's jerk | 11.76–12.135 | 0.04594 | 3 |

h_max is the shortest loop time over 256, as for the chaotic ranges; the cost is that of a
chaotic-range voice. The catalog grows by about 52 kB per routed system (uncompressed
JSON); the web app downloads it with the system's own chunk.

## Conclusions

- Ship a route for **Rössler, Chua and Sprott's jerk** (setting `range = "route"`).
  Lorenz and Duffing have a cascade, but behind a symmetry-breaking bifurcation, with a
  mirror twin the box would pick at random; the other four have none.
- Tune on the **loop time**: the note holds to 0.1 cent in the periodic stretches and to a
  few cents in chaos, while the sub-octaves fade in 16–23 dB below it at the first doubling.
- Map the knob through the landmarks: a quarter of the knob for period 1 and for period 2,
  an eighth for period 4, and the period-3 window between 0.84 and 0.91.
- Demos and lessons should use **tonality 0**: the tonality resynthesis is built on the
  harmonics of f₀, so above 0 it partly hides the sub-octaves (the effect the route is about).

## Open questions

- The tables for x and y of a route are as off-centre as the orbit is: harmless for
  Rössler, Chua and Sprott's jerk (one cycle, no twin), but this is why Lorenz and Duffing
  stay out. A route for them would need the tables symmetrized, or a choice of twin.
- Listening tests: is the first sub-octave at −16 to −23 dB heard as "a lower note fades
  in", or as a change of timbre? (Our ears' answer depends on the register.)
- The ratio δ is not measured here (three doublings are too few); a lesson that shows it
  would need the fourth and fifth doublings, which come roughly 0.06 and 0.01 apart in
  Rössler's c (a geometric guess from δ), within the knob's last eighth before chaos.
