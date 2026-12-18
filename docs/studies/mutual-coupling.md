<!-- Written by an AI agent (batch 4, 2026-12-18) for spec v0.9 "Drive loops" and ADR 0039; needs owner review. -->

# Mutual coupling: two voices that pull each other (Huygens' clocks)

In 1665 Christiaan Huygens, ill in bed, noticed that the two pendulum clocks on his wall
always ended up swinging in opposite phase, however he started them: they "felt" each other
through the beam they hung from. This study measures what happens when two (or more)
Dynamical boxes of chaotic_sound pull each other, `a.sync → b.drive` and `b.sync → a.drive`,
with the drive-loop rule of spec v0.9 §4.2 step 6 (ADR 0039). It decided the scheme, the
phase probe's levels and the data the faces and the lesson use.

- Script: `lab/scripts/studies/mutual.py` (parts `a` … `h`, cached in
  `lab/outputs/studies/mutual/`), helpers in `mutual_core.py`.
  `caffeinate -is uv run python scripts/studies/mutual.py [part …]` from `lab/`; all parts
  take about 25 minutes on 8 cores.
- Data for the faces: `docs/studies/mutual-tongues.json` (part `g`).
- Figures: `docs/figures/mutual-tongues.png`, `mutual-common-pitch.png`,
  `mutual-ratios.png`, `mutual-scheme.png`.

## Method

Every run uses the engine's own kernel (`render_loop`, the Python reference of the drive
loop) on two or three voices at 48 kHz, 3 s, measured over the last 1.5 s:

- **loop times**: upward crossings of the catalog's `period_observable` (the variable the
  pitch is tuned by) through its mean μ(u), with a Schmitt trigger at μ − 0.1·σ;
- **frequency** of each voice: loops over the time they span;
- **phase coherence**: |⟨e^{2πi·p·φ_B(t_k)}⟩| over A's loop times t_k, φ_B the phase of B
  (linear between B's loop times), p/q the simplest fraction (p, q ≤ 4) near the measured
  ratio. 1: B is always at the same phase when A completes a loop; 0: the phases slide;
- **locked**: coherence ≥ 0.9 and the two frequencies within 2 cents of each other (or of
  the simple fraction);
- **amplitude death**: fewer than 3 loops in the window (both voices fell to a steady
  state: silence).

The grid: Δ = 0, 5, 10, 20, 35, 50, 100, 200, 400, 700 cents above A3; c = 0 … 1 on both
knobs; the nine systems in their chaotic range and the three with a route in their
period-1 cycle (knob 0 of `range = "route"`).

## a. Arnold tongues per system

![Tongues](../figures/mutual-tongues.png)

`lock_from_c` in `mutual-tongues.json` (the lowest c of the grid that locks), A3, equal
knobs:

| System | 0 | 5 | 10 | 20 | 35 | 50 | 100 | 200 | 400 | 700 cents | Both stop from |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Rössler (route, cycle) | 0.025 | 0.025 | 0.05 | 0.075 | 0.075 | 0.1 | 0.15 | 0.2 | 0.3 | 0.5 | c 0.25 at ≥ 400 |
| Chua (route, cycle) | 0.025 | 0.05 | 0.05 | 0.075 | 0.1 | 0.1 | 0.15 | 0.2 | 0.4 | 0.7 | c 0.2 at ≥ 400 |
| Rössler | 0.075 | 0.075 | 0.075 | 0.075 | 0.075 | 0.1 | 0.15 | 0.2 | 0.3 | 0.4 | c 0.25 at ≥ 400 |
| Moore–Spiegel | 0.2 | 0.15 | 0.15 | 0.2 | 0.15 | 0.15 | 0.25 | 0.25 | 0.4 | 0.5 | — |
| Lorenz | 0.25 | 0.3 | 0.25 | 0.25 | 0.25 | 0.25 | (0.25) | 0.3 | — | — | c 0.2 at ≥ 400 |
| Rucklidge | 0.25 | 0.25 | (0.25) | (0.25) | (0.25) | (0.25) | (0.25) | 0.3 | 0.5 | 0.5 | c 0.4 at 700 |
| Chua | 0.15 | 0.15 | 0.15 | 0.15 | 0.25 | 0.15 | 0.25 | (0.3) | (0.4) | 0.7 | c 0.25–0.3 at ≥ 400 |
| Rikitake | 0.1 | 0.2 | 0.1 | 0.4 | 0.5 | 0.7 | 1.0 | — | — | — | c 0.075–0.1 at ≥ 5 |
| Duffing | 0.25 | (0.7) | (0.7) | (0.7) | (0.7) | (0.7) | (0.7) | 1.0 | — | — | — |
| Aizawa | 0.05 | — | — | — | — | — | — | — | — | — | — |
| Sprott's jerk | 0.05 | 0.05 | 0.075 | 0.1 | 0.15 | 0.15 | 0.15 | 0.2 | 0.5 | 1.0 | resets |

Values in parentheses are `step_from_c` (the lowest c from which every larger c keeps
coherence ≥ 0.9; the loop counts of Lorenz, Rucklidge and chaotic Chua are noisy, so the
2-cent rule misses some locked cells). "—": no lock up to c = 1.

What the table says:

1. **Classic tongues** for Rössler and the route cycles of Rössler and Chua: the coupling
   needed grows with the detuning, roughly c ≈ 0.075 + 0.0013·Δ (c² ∝ Δ for the cycles at
   small Δ, as Adler's equation predicts: the pull per loop κ = 20·c² must exceed the
   frequency difference). These are the systems for the lesson.
2. **A threshold, not a tongue** for Lorenz, Rucklidge and Moore–Spiegel: they lock from c
   ≈ 0.2–0.3 almost independently of Δ up to 200 cents. Their loops are irregular (the
   wing switches), so they lock by complete synchronization (the conditional Lyapunov
   exponent turns negative, `docs/math/synchronization.md` §3) or not at all.
3. **Aizawa** locks only in unison: its default coupling variable is z, and the rotation
   about the z axis (which carries the pitch) is not pulled at all. Its x keeps rotating
   freely (coherence about 0.2) while z copies (sync_error < 0.03). The face must not call
   this "in step".
4. **Duffing** keeps its own clock (its drive phase is a state variable): it locks in unison
   from 0.25, detuned only from c ≈ 0.7.
5. **Rikitake** mostly dies (next section) at any detuning above 0.1.
6. **Sprott's jerk** locks, but its loops escape and the safety rule resets them: up to 770
   resets in 3 s at c = 0.4–0.7. Keep it out of drive loops in presets and lessons.

## Amplitude death

With a large detuning and a strong pull **both voices stop**: they fall onto a steady state
and the sound goes silent (grey cells with red crosses in the figure). Seen for Rössler,
Lorenz and Chua at 400–700 cents from c ≈ 0.2–0.3, and for Rikitake at nearly every
detuning above c ≈ 0.1. This is a known effect of diffusively coupled oscillators
(Bar-Eli 1985; Aronson, Ermentrout and Kopell 1990): when the two frequencies differ
enough, each voice's pull cancels the other's motion. It is not a bug, but a face should
say so ("both stopped: too far apart for this pull"), and lessons and presets must avoid
it. It ends as soon as the knobs come down.

## b. Unequal knobs and the common pitch

![Common pitch](../figures/mutual-common-pitch.png)

Two Rössler voices 50 cents apart, knobs c_A and c_B. When they lock, they meet at a common
pitch between their notes. The fraction λ of the way A moves toward B:

| c_A \ c_B | 0.1 | 0.15 | 0.2 | 0.3 | 0.5 |
|---|---|---|---|---|---|
| 0.1 | 0.27 | 0.21 | 0.14 | 0.07 | 0.03 |
| 0.2 | 0.71 | 0.54 | 0.41 | 0.24 | 0.11 |
| 0.3 | 0.86 | 0.74 | 0.62 | 0.42 | 0.22 |
| 0.5 | 0.95 | 0.90 | 0.83 | 0.69 | 0.46 |

(route cycles; the chaotic range gives the same within 0.05.) λ follows
c_A²/(c_A² + c_B²) (the share of the pull, κ ∝ c²) to within 0.1, a little below it with
equal knobs (0.42–0.46 instead of 0.5: the upper voice gives way slightly less). **The
voice pulled less keeps its pitch**: with c_A = 0 it is a one-way leader (λ = 0, ADR 0026).
`26_who_gives_way` plays the ratio 1 : 4 (c = 0.05 against 0.2 at the top of a 12 s sine; it was 0.1 against 0.4 held still): locked, the stubborn voice moves up 1.6 cents and the pliant one down 38 (λ ≈ 0.04).

## c. The scheme: joint RK4 against the true 6-D system

The drive loop integrates the members together: in every RK4 stage, all right-hand sides
are evaluated first, then every member adds ε·(v★ − v) with v★ from its source's point of
the same stage (spec §4.2 step 6, "Drive loops"). That is exactly RK4 on the joint system
of dimension 3N. With ε = 0 and equal sub-step counts it is bit-identical to the single-voice kernel
(`lab/tests/test_mutual.py`), and against DOP853 on the joint system (rtol 10⁻⁹) it agrees
within 10⁻⁵ of the bounding box over 2000 samples (the same as RK4's own error).

Thresholds by bisection (7 steps), Rössler, two voices Δ apart:

| Case | DOP853 (6-D) | Engine | One-sample delay |
|---|---|---|---|
| chaos, 20 cents, A3 | 0.0539 | 0.0539 | 0.0539 |
| route, 100 cents, A3 | 0.1242 | 0.1242 | 0.1195 |
| route, 100 cents, C6 | 0.1242 | 0.1242 | 0.1195 |
| route, 100 cents, C7 | 0.1242 | 0.1242 | 0.1148 |

The engine's thresholds equal the reference's in every case. A scheme that exchanges the
values one sample late (each voice advances a sample alone, Jacobi style) moves the route
threshold by 4–8 %, more at high notes.

Inside the tongue the difference is plainer. Where two Rössler cycles 100 cents apart meet
(c = 0.3, cents above the lower note):

![Scheme](../figures/mutual-scheme.png)

| Note | DOP853 | Engine | One-sample delay | 128-sample delay (an AudioWorklet chunk) |
|---|---|---|---|---|
| A3 | +35.2 | +35.2 | +31.2 | −81.5 |
| C6 | +35.2 | +35.2 | +15.2 | −130.1 |
| C7 | +35.2 | +35.2 | −6.4 | −11.1 |

The engine matches the reference to 0.01 cent at every note (the chaotic range: within
1 cent). A one-sample delay pulls the common pitch down by 4–40 cents, growing with the
note; a chunk delay (the naive way: one voice reads the other's previous chunk) puts it
80–130 cents below the *lower* note, locked half a period out of phase (mean phase 0.47
instead of −0.04), and makes the sound depend on the chunk size. Hence the joint kernel.

## d. Simple ratios (an octave, a fifth)

![Ratios](../figures/mutual-ratios.png)

- **Exact intervals.** Two route cycles tuned exactly an octave or a fifth apart are
  already in step without any coupling (coherence 1): both are the same periodic orbit at
  tuned speeds, so their phases keep a fixed relation. Coupling does not change that.
- **Near intervals (part h).** A mutual 2:1 or 3:2 lock exists, but narrowly, around
  c ≈ 0.125–0.15, and only when the upper voice is a few cents *sharp*:
  - 1208 cents snaps to 1200.0 (Rössler route and Chua route, c = 0.15); 1215 cents to
    1200.2 (Rössler chaos);
  - 710 and 717 cents snap to about 702 (Rössler chaos, Chua route at 717).
  - A flat upper voice (1185, 687 cents) never locks.
- **Stronger coupling** drags the interval down instead: first into amplitude death, then
  (from c ≈ 0.5–0.7) into unison capture, both voices at about +233 cents for a fifth and
  +485 for an octave above the lower note. With chaotic voices (Lorenz) no interval locks.

So harmonic locks are possible but fragile: a lesson should stay at unison and small
detunings, and a face may report "2:1" or "3:2" when the probe finds them.

## e. Different systems and rings

- **Rössler ↔ Chua** phase-lock in unison from c ≈ 0.2–0.3 (coherence 0.87–0.99), also 50
  cents apart.
- **Duffing ↔ Rössler** lock 1:1 from c ≈ 0.3 (in unison) or 0.4 (50 cents apart),
  coherence 1.
- **Lorenz ↔ Rucklidge** lock from c = 0.3 (coherence 0.9–1).
- **Lorenz ↔ Rössler** do not lock 1:1: from c ≈ 0.5 the Rössler voice settles near half
  the Lorenz voice's loop rate (ratio 0.44–0.5, coherence about 0.9).
- **Rössler ↔ Aizawa** never lock (the z coupling of Aizawa again) and die at c = 0.3–0.4.
- **Sprott's jerk ↔ Rössler** lock from c = 0.2 with 670–760 safety resets in 3 s.
- **Rings of three** (0, +20 and −20 cents, each pulling the next): all three lock from c =
  0.1 (coherence 0.92–0.94 in the chaotic range, 1.0 on the route cycle); at 0.05 they do
  not.

## f. The phase probe's levels

The phase probe (ADR 0039) reports, for a voice whose `drive` comes from another voice's
`sync`, `ratio`, `coherence` and `phase` over the last 0.5 s. Its levels were set on 1,818
windows of 0.5 s (Lorenz, Rössler, Chua, Aizawa and Rucklidge; route cycles; Δ = 0, 20,
100 cents; c = 0 … 0.8; one-way and mutual; A3 and A5), classified by the 1.5 s measure:

| Class | Windows | Coherence median | Coherence 5 % | Ratio error 95 % |
|---|---|---|---|---|
| in step (locked over 1.5 s) | 470 | 1.00 | 0.936 | 1.5 cents |
| drifting (coupled, not locked) | 844 | 0.35 | — | — |
| free (c = 0) | 504 | 0.12 | — | — |

About 17 % of the free windows reach coherence ≥ 0.8: mostly identical periodic orbits at
Δ = 0, which keep step by construction. Recommended states for a face:

- **in step**: coherence ≥ 0.9 (enter) and stays on until it falls below 0.8 (leave), and
  the ratio within 3 cents of a simple fraction (1:1, 2:1, 3:2, …);
- **copying**: in step **and** `sync_error` ≤ 0.03 (ADR 0031's lamp). A phase lock without a
  copy reads `sync_error` 0.15–0.6 (measured in `25_huygens_clocks`);
- **free**: anything else. Coherence 0.3–0.8 with a ratio drifting toward 1 means "almost";
  `phase` approaching ±0.25 turn means the knobs are at the edge of the tongue (Adler:
  the phase offset reaches a quarter turn where the lock is lost).

## References

- C. Huygens, letter to the Royal Society (1665); M. Bennett, M. F. Schatz, H. Rockwood and
  K. Wiesenfeld, "Huygens's clocks", Proc. R. Soc. Lond. A 458, 563 (2002).
- R. Adler, "A study of locking phenomena in oscillators", Proc. IRE 34, 351 (1946).
- K. Bar-Eli, "On the stability of coupled chemical oscillators", Physica D 14, 242 (1985).
- D. G. Aronson, G. B. Ermentrout and N. Kopell, "Amplitude response of coupled
  oscillators", Physica D 41, 403 (1990).
- A. Pikovsky, M. Rosenblum and J. Kurths, *Synchronization: a universal concept in
  nonlinear sciences*, Cambridge University Press (2001).
