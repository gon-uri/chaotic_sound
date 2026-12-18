<!-- Draft written by an AI agent (batch 3, 2026-12-18); numbers come from lab/scripts/studies/coupling.py and need owner review. -->

# Coupling: when does one chaotic voice pull another onto its orbit?

> **Provenance.** Spec v0.8 (ADR 0026), package `chaotic_sound` 0.1.0, catalog
> `catalog/systems.json` regenerated for v0.8 (only `default_coupling` added; every number
> of v0.7 is unchanged). Systems: Lorenz, Rössler, Chua, Rikitake, Duffing. Script:
> `lab/scripts/studies/coupling.py` (about 10 minutes):
> `caffeinate -is uv run python scripts/studies/coupling.py > outputs/coupling.md`.
> Its full output is the source of every table below.

## Question

The design (`docs/ideas/coupling-and-synchronization.md`) adds one-way diffusive coupling
to the Dynamical box: dv/dτ = f_v(x) + ε·(v★ − v), where v is the variable `couple`, v★ the
leader's value of it (read from the `drive` cable) and ε = C·c²/P(u) with c the Coupling
knob. It left six questions:

1. For each system and variable, does a follower with the same parameter lock, and from
   which knob position? This fixes `default_coupling` and C.
2. How fast does it lock, and what does the lock do to pitch and level?
3. With different parameters, how large is the remaining error?
4. With different notes (an octave, a fifth), does the follower lock 2:1 or 3:2?
5. With different systems, is there anything musical?
6. What does the extra term cost, and what is the worst number of sub-steps?

## Method

The strength is measured as **κ = ε·P, "pulls per loop"**: how many relaxation times
1/ε fit into one loop of the attractor. Dividing by P makes κ mean the same thing at every
knob position and note.

- **Part A (kernels alone, at audio rate: 48 kHz, A3).** The coupled RK4 step of the
  reference engine, with v★ held for a sample exactly as the engine holds it.
  - *Conditional Lyapunov exponent* λ_c(κ)·P: the largest exponent of the follower given
    the drive (two followers 1e-8 apart; 300 loops). A follower can lock only where it is
    negative (Pecora and Carroll 1990). κ_th is where it crosses 0.
  - *Lock test*: 6 followers started elsewhere on the attractor; after 250 loops, locked if
    the error max_j mean|x_L,j − x_F,j|/π_j < 0.02. For Lorenz and Rikitake through z,
    the mirror image (−x, −y, z) is also an orbit of the coupled system ("m": a mirror lock).
  - *Safety*: a full-scale square wave (110 Hz and 5 Hz), white noise and silence into
    `drive` at c = 1, 10 s, counting safety resets.
- **Part B (real patches, final C = 20).** A leader and a follower rendered by the
  reference engine, the drive cable connected after 1 s of free running so that the two
  orbits start unrelated. Pitch: the main spectral peak; phase locking: the phase-locking
  value PLV_mn = |mean e^{i(m·φ_F − n·φ_L)}| from Hilbert phases around each peak.

## Answers

### Q1. Which variable, and how strong (fixes `default_coupling` and C)

κ_th (pulls per loop where λ_c crosses 0) at the default knob; "window" means the
follower locks only in a band of κ; "esc" means it leaves the bounds box (safety resets).

| System | x | y | z |
|---|---|---|---|
| Lorenz | 6.8 | **1.8** | locks only for κ ≈ 1–5 (half of them mirror locks), never from 7 |
| Rössler | 1.0 (escapes at 30) | **1.0** | never (λ_c > 0 at every κ) |
| Chua | escapes for κ 1–15, locks from 20 | **2.1** | locks for κ 2–7, escapes from 10 |
| Rikitake | 3.8 | **1.2** | 0.2, but a third of the followers lock onto the mirror image |
| Duffing | 1.8 | **1.9** | (z is the forcing phase: never coupled) |

**y is the right variable for all five systems**: it locks in every system, from κ ≈ 1–2,
up to the strongest pull, without escapes or mirror images. Lorenz's x (κ 6.8) and z
(no lock above 5) reproduce the classic result (Pecora and Carroll: Lorenz synchronizes
through x and y, not z); Rössler's z never locks, also as known. So
`default_coupling` = **y** for all five systems.

Across the knob range (A3), κ_th for y stays within 0.2–3.9 except Rikitake at u = 0
(5.3):

| System | u = 0 | 0.25 | 0.5 | 0.75 | 1 |
|---|---|---|---|---|---|
| Lorenz | 2.0 | 1.9 | 1.9 | 1.8 | 1.7 |
| Rössler | 0.2 | 0.2 | 0.9 | 0.9 | 1.1 |
| Chua | 0.2 | 2.9 | 1.6 | 3.9 | 3.6 |
| Rikitake | 5.3 | 0.5 | 1.2 | 1.5 | 3.7 |
| Duffing | 1.4 | 1.4 | 1.8 | 1.9 | 2.1 |

**C = 20**: κ = 20·c², so the knob's threshold c_th = √(κ_th/20) is about 0.3 for every
system at its default knob (Lorenz 0.30, Rössler 0.22, Chua 0.32, Rikitake 0.24, Duffing
0.31), as the design asked. The default knob 0.5 gives κ = 5, above every threshold in the
second table except Rikitake at u = 0, and c = 1 gives κ = 20, still below the escapes of
the non-default variables in Rössler (30).

### Q2. How fast, and what does it do to the sound

An identical follower (default knob, A3, tonality 0.3), drive connected after 1 s:

| System | c = 0.3 | 0.4 | 0.6 | 0.8 | 1 | error when locked |
|---|---|---|---|---|---|---|
| Lorenz | no lock | 5 loops | 2 | 2 | 1 | 0.003 |
| Rössler | 6 | 4 | 3 | 2 | 2 | 0.005 |
| Chua | 659 | 19 | 6 | 5 | 5 | 0.005 |
| Rikitake | 33 | 15 | 4 | 3 | 2 | 0.004 |
| Duffing | no lock | 879 | 794 | 4 | 4 | 0.004 |

At the default (0.5) a pair locks within a few loops (a few tens of milliseconds at A3),
except Duffing, which needs about 800 loops (4 s at A3) below c = 0.8. Duffing has a
long transient near the threshold: its orbit spends long stretches in one well, where the
conditional exponent is positive.

The lock does not move the follower's pitch (within 0.3 Hz of the free voice; Rikitake's
free segment is short and reads 1 Hz off) or its level (within 0.3 dB; Rikitake 1.3 dB, the
same short-segment effect). The tonality resynthesis follows: it reads the follower's own
pitch, which does not change.

**The residual error** of a locked pair grows with the note, because v★ is held for a whole
sample while the leader moves: at c = 1, Lorenz, 0.0008 at A1, 0.0027 at A3, 0.011 at A5 and
0.024 at C7. It is inaudible at every note (the two voices are equal to about −40 dB at C7),
and the `sync_error` probe reads it. A drive interpolated across the sample (the leader's
value at the RK4 midpoints) would remove it; it is left for later (gap 1 of ADR 0026).

### Q3. Different parameters: generalized synchronization

The follower's knob is u_L + δ. Mean error leader→follower, then between two followers
(seeds 2 and 3) driven by the same leader, last second of 4 s:

| System | c | δ = 0.02 | δ = 0.05 | δ = 0.1 | δ = 0.2 |
|---|---|---|---|---|---|
| Lorenz | 0.6 | 0.005 / 0.000 | 0.007 / 0.000 | 0.004 / 0.000 | 0.014 / 0.000 |
| Lorenz | 1 | 0.003 / 0.000 | 0.003 / 0.000 | 0.003 / 0.000 | 0.006 / 0.000 |
| Rössler | 0.6 | 0.011 / 0.000 | 0.018 / 0.000 | 0.007 / 0.000 | 0.007 / 0.000 |
| Chua | 0.6 | 0.020 / 0.000 | 0.041 / 0.000 | 0.042 / 0.000 | 0.048 / 0.000 |
| Rikitake | 0.6 | 0.017 / 0.000 | 0.036 / 0.000 | 0.034 / 0.000 | 0.067 / 0.000 |
| Duffing | 0.6 | 0.006 / 0.000 | 0.013 / 0.000 | 0.024 / 0.000 | 0.044 / 0.000 |

(c = 1 halves every error; full table in the script output.) Two followers always agree
with each other to 0.000 while they differ from the leader by up to 7%: that is
**generalized synchronization** (the auxiliary-system test of Abarbanel, Rulkov and
Sushchik 1996). The follower becomes a function of the leader's state, not a copy. It
sounds like one voice with a slightly different timbre on top: a chorus that moves with
the leader. A detune knob for the follower is a natural performance control (left for
later).

### Q4. Different notes: no m:n locking, but capture

Leader at A3; follower at A2, E4 or A4. PLV_mn near 1 would mean an m:n lock; PLV_11 near 1
with the follower's peak at 220 Hz means it gave up its note.

- **No system locks 2:1 or 3:2.** PLV_mn stays below 0.7 everywhere (Rössler and Duffing
  octaves reach 0.5–0.68 because their free spectra already hold the octave).
- **Instead the follower is captured**: from about c = 0.3 (Rössler, Chua) to c = 0.5
  (Lorenz) the follower's main peak jumps to the leader's 220 Hz and PLV_11 reaches
  0.93–1.00. The diffusive term pulls v toward the leader's value at every sample, so a
  strong enough pull replaces the follower's own time scale by the leader's: the note knob
  of a captured follower stops mattering.
- Rikitake and Duffing resist longest (PLV_11 0.73–0.96 at c = 1, and Duffing keeps its own
  note at E4 and A4 up to c = 0.7), since their periods are less sensitive to the pull.

**Musically**: not a harmonizing machine, but a capture effect: turn Coupling up and a voice
a fifth away slides into unison with the leader (demo `21_captured`: Rössler E4 → A3 within
2 s of a ramp, after which the error falls steadily). That is a lesson about phase
capture (Huygens' clocks, Arnold tongues) and a playable gesture. Harmonic locking (2:1)
would need a drive at the follower's own time scale: a frequency divider or multiplier in
the cable, left for later.

### Q5. Different systems: phase synchronization

Same note (A3), default coupled variables:

| leader → follower | c = 0 | 0.4 | 0.7 | 1 |
|---|---|---|---|---|
| Lorenz → Rössler | 0.16 | 0.86 | 0.93 | 0.98 |
| Rössler → Lorenz | 0.03 | 0.77 | 0.96 | 0.99 |
| Lorenz → Chua | 0.09 | 0.91 | 0.90 | 0.94 |
| Chua → Duffing | 0.11 | 0.73 | 0.97 | 0.99 |
| Rikitake → Lorenz | 0.02 | 0.62 | 0.96 | 0.99 |
| Duffing → Rössler | 0.10 | 0.84 | 0.94 | 0.97 |

(PLV_11 between the follower and the leader.) Different systems cannot copy each other,
but their phases lock: **phase synchronization** (Rosenblum, Pikovsky and Kurths 1996).
Each keeps its own timbre (the follower's spectrum keeps its shape), its level moves by at
most 6 dB (mostly 1–2 dB at c = 1), and no follower resets. It sounds like an ensemble
that breathes together: demo `20_leader_and_choir` (Lorenz leading Rössler, Chua and
Duffing at A2, c = 0.7). Two quirks: Rössler → Lorenz at c ≥ 0.7 moves Lorenz's main peak
to a sub- or super-harmonic (62 Hz, 439 Hz) while its phase stays locked, and the
amplitudes stay chaotic.

### Q6. Cost and stability

- **Cost** (reference kernels, numba): the coupled RK4 step costs 1.01–1.24× the plain
  one (Lorenz 62 → 71 ns). In the TypeScript engine a coupled box costs 1.17–1.21× a free
  one per 128-sample quantum (`packages/engine/bench/kernels.ts`, last table), and a box
  without a drive cable is unchanged (Lorenz 46.6 → 47.1 µs per quantum, within noise).
- **Stability: no extra sub-steps are needed.** Per sub-step, ε·h = κ·h/P. The engine's
  sub-step is h ≤ h_max, and the catalog chooses h_max ≤ P/256 for every system, so
  ε·h ≤ 20/256 < 0.08, far below RK4's real-axis limit 2.78. The design's rule "raise
  n_sub so that ε·h ≤ 1" can never fire with C = 20, so the spec has no such rule and
  n_sub is unchanged (the worst n_sub is the v0.7 one).

### Safety: any audio into `drive`

Square waves, noise and silence into `drive` at c = 1, 10 s at A3, resets per 10 s:

| System | var | square 110 Hz | square 5 Hz | white noise | silence |
|---|---|---|---|---|---|
| all five | **y (default)** | 0 | 0 | 0 | 0 |
| Lorenz, Rikitake, Duffing | x, z | 0 | 0 | 0 | 0 |
| Rössler | x | 3299 | 3448 | 0 | 0 |
| Rössler | z | 11000 | 11449 | 962 | 0 |
| Chua | x | 0 | 0 | 142 | 166 |
| Chua | z | 5407 | 8123 | 3656 | 3720 |

This is with **v★ clipped to μ_v ± 1.2·π_v** (`DRIVE_LIMIT`): a drive can only ask for
values the variable reaches on its own (the leader's own |v − μ|/π reaches 1.0–1.27).
Without the clip a full-scale square asked for values far outside the attractor and the
followers escaped even through y. With it, every default variable is safe against
anything, and the remaining resets are in variables whose free dynamics leave the box
when held still (Rössler's z, Chua's z; Chua's x even with silence). The safety reset of
spec §4.2 step 8 catches them, as for any other box; no NaN anywhere.

## Four more systems (ADR 0029)

The same script, run for the new systems and for the dropped candidate Halvorsen
(`COUPLING_SYSTEMS=moorespiegel,sprottjerk,aizawa caffeinate -is uv run python
scripts/studies/coupling.py a a3 a4 a6`, and likewise for `rucklidge,halvorsen`; catalog with
the four new entries; Halvorsen from its screening build).

**κ_th at the default knob** (A1; bold: the chosen `default_coupling`), with the lock test
(A2: locked of 6 followers):

| System | x | y | z |
|---|---|---|---|
| Moore–Spiegel | escapes at every κ ≥ 0.5 | **8.5**; 6/6 only from κ = 10 | 12.7; 6/6 from κ = 20 |
| Aizawa | 0.6; 6/6 for κ 3–10, 3/6 at 1.5–2 and at 15–30 | 0.6; the same as x | **1.0** (λ_c·P only −0.01); 6/6 for κ 1.5–30 |
| Rucklidge | 3.3; 6/6 from κ = 5 | **2.1**; 6/6 from κ = 3 | 28.8; mostly mirror locks (−x, −y, z) |
| Sprott's jerk | 6/6 for κ 1–5, escapes from 7 | **0.9**; 6/6 for κ 1–30 | escapes below κ = 7, 6/6 at 10–15 |
| Halvorsen (dropped) | 30; escapes for κ 1.5–7 | 15.0; escapes for κ 1–10 | escapes; never 6/6 |

Rules as before: the variable that locks from the lowest κ without escapes. For Aizawa, x
and y cross 0 earlier, but lose half their followers above κ = 15 (coupling knob ≥ 0.87), so
z, which locks at every κ, is the default.

**κ_th of the default variable across the knob** (A3):

| System | u = 0 | 0.25 | 0.5 | 0.75 | 1 |
|---|---|---|---|---|---|
| Moore–Spiegel (y) | 2.3 | 7.0 | 7.8 | 9.6 | 10.3 |
| Aizawa (z) | 1.0 | 0.5 | 0.5 | 1.3 | 0.5 |
| Rucklidge (y) | 3.0 | 2.2 | 2.1 | 2.4 | 2.3 |
| Sprott's jerk (y) | 1.3 | 1.0 | 0.7 | 0.8 | 0.7 |
| Halvorsen (y, dropped) | 15.0 | 15.0 | 15.0 | 10.0 | 10.0 |

Moore–Spiegel is the one system whose threshold lies above the default coupling knob
(κ = 5 at c = 0.5): a twin needs c ≈ 0.7 (κ ≈ 10) to lock. C stays 20; the system pages and
the presets say so.

**Safety** (A4, resets per 10 s at c = 1, A3):

| System | var | square 110 Hz | square 5 Hz | white noise | silence |
|---|---|---|---|---|---|
| Moore–Spiegel | **y** | 0 | 0 | 0 | 0 |
| Moore–Spiegel | x | 0 | 0 | 3193 | 3356 |
| Moore–Spiegel | z | 2196 | 900 | 0 | 0 |
| Aizawa | all | 0 | 0 | 0 | 0 |
| Rucklidge | all | 0 | 0 | 0 | 0 |
| Sprott's jerk | **y** | 4399 | 5098 | 0 | 0 |
| Sprott's jerk | x | 5499 | 5699 | 0 | 0 |
| Sprott's jerk | z | 4399 | 4450 | 1001 | 781 |
| Halvorsen (dropped) | x / y / z | 4399 / 4404 / 5504 | 4007 / 4144 / 6619 | 0 | 0 |

**Sprott's jerk breaks the rule "the default variable survives any drive".** No variable
does: its attractor sits 1.4% above a boundary crisis and has a thin basin. In the
engine, at the default coupling 0.5 (A3, 2 s), a foreign leader through `out` causes
115–440 resets (Lorenz, Rössler, Chua, Moore–Spiegel, Aizawa, Rucklidge, and its own kind
through `out`), and through Lorenz's `sync` still 41–129. A leader of its own kind through
`sync` causes none, at every coupling (`lab/tests/test_coupling.py`,
`test_thin_basin_locks_to_its_own_kind`). The three other new systems take no resets from
any of those leaders at c = 0.3, 0.5 and 1. ADR 0029 keeps Sprott's jerk and flags this for
review.

**Cost** (A6, numba): the coupled step costs 1.00–1.26× the plain one. In the TypeScript
engine (A3, default knob, `packages/engine/bench/kernels.ts`): Moore–Spiegel 51.4 → 59.9,
Aizawa 57.1 → 66.2, Rucklidge 47.2 → 55.3, Sprott's jerk 46.3 → 55.4 µs per quantum
(1.16–1.20×).

## Decisions

- `default_coupling` = y for all five systems (Q1); ADR 0029: y for Moore–Spiegel,
  Rucklidge and Sprott's jerk, z for Aizawa.
- C = 20 pulls per loop at Coupling 1; default Coupling 0.5 (κ = 5).
- v★ clipped to μ ± 1.2·π (safety; a departure from the design).
- No stability rule on n_sub (Q6; a departure from the design).
- Left for later: a drive interpolated within the sample (the residual error at high
  notes), m:n locking through a frequency-dividing cable, a follower detune knob, mutual
  coupling.

## References

- L. M. Pecora and T. L. Carroll, "Synchronization in chaotic systems", Phys. Rev. Lett.
  64, 821 (1990).
- H. D. I. Abarbanel, N. F. Rulkov and M. M. Sushchik, "Generalized synchronization of
  chaos: the auxiliary system approach", Phys. Rev. E 53, 4528 (1996).
- M. G. Rosenblum, A. S. Pikovsky and J. Kurths, "Phase synchronization of chaotic
  oscillators", Phys. Rev. Lett. 76, 1804 (1996).
- A. Pikovsky, M. Rosenblum and J. Kurths, *Synchronization: a universal concept in
  nonlinear sciences*, Cambridge University Press (2001).
