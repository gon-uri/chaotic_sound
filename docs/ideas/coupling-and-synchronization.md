<!-- Design written by an AI lead (2026-12-18) for batch 3. Accepted as the brief for spec v0.8; the numbers marked "study" are fixed by docs/studies/coupling.md. Needs owner review. Updated by agent J (2026-12-18) to what was built: spec v0.8, ADR 0026. -->

# Coupling: hearing chaos synchronize

Two chaotic systems that start a hair apart drift away from each other: that is the
butterfly effect, and the app already shows it (Butterfly Twins). The opposite surprise is
that one chaotic system can **pull another onto its own orbit**. Pecora and Carroll showed
it in 1990, and it started a field (secure communication, neuron models, power grids).
Nobody could hear it in this app. This page is the design; it is now built (spec v0.8,
ADR 0026), and the notes marked **Built** say where the result differs from the first
design. The numbers are in `docs/studies/coupling.md`, the math in
`docs/math/synchronization.md`.

## What the user does

1. Two Lorenz voices on the same note. They sound like two instruments: the orbits differ.
2. A cable from the first voice's **sync** output to the second voice's **drive** input.
3. Turn the second voice's **Coupling** knob up. Below a threshold nothing much happens.
   Above it the second orbit falls onto the first: the two screens draw the same curve, the
   beating stops, and two voices sound like one.
4. Change the coupled variable from y to z: Lorenz stops synchronizing (or locks onto the
   mirror image of the leader). Which variable carries the coupling matters, and that is a
   lesson by itself. **Built**: the default is y for every system; Lorenz through x needs
   a stronger pull (κ ≈ 7, Coupling ≈ 0.6), through z it locks only in a window.

## The rule (spec v0.8, §4.2)

The Dynamical box gains one input, one output and two settings.

| Name | Kind | Values | Default |
|---|---|---|---|
| `drive` | audio input (one cable) | | |
| `sync` | audio output | | |
| `coupling` | knob + control input | [0, 1] | 0.5 |
| `couple` | setting | a variable of the system | catalog `default_coupling`: y for all five |

- **`sync` out** carries the coupled variable v = `couple`, level-normalized exactly like
  the audio of step 7 but **before** tonality, amp and the DC blocker:
  sync = s_v(u_s)·(v − μ_v(u_s)), on both channels. So it is the raw orbit, whatever the
  voice's own knobs do to its sound.
- **`drive` in** is turned back into the variable's own units with this box's tables:
  v★ = μ_v(u_s) + d/s_v(u_s), with d the mean of the cable's two channels. For two boxes
  with the same system and parameter this is the exact inverse of `sync`. **Built**: d/s_v
  is clipped to ±1.2·π_v (a drive asks only for values the variable reaches itself), and a
  NaN drive reads as 0.
- **Coupling** adds one term to the equation of v, in the system's own time τ:
  dv/dτ = f_v(x) + ε·(v★ − v). The drive is held constant during a sample (like the
  parameter, step 6). It is *diffusive* coupling: it vanishes when the two orbits agree, so
  a synchronized state is a true orbit of the free system.
- **Strength.** ε = C·c_s²/P(u_s), with c_s the smoothed knob (the 5 ms control smoother)
  and C one constant for all systems, in "pulls per loop". **Built**: C = 20, which puts
  the threshold for two identical systems near c = 0.3 in all five systems (c = 0.22–0.32). Dividing by the period P makes the knob mean the same thing at every
  parameter value. Without a cable, or at c = 0, the box is bit-identical to v0.7.
- **Stability.** RK4 needs ε·h < 2.78. **Built**: no rule is needed. The catalog's h_max is
  P_min/256, so ε·h ≤ 20/256 < 0.08 at Coupling 1, and n_sub is unchanged.
- **Safety.** Any audio may enter `drive` (another system, a filtered voice, noise). The
  safety reset of step 8 still applies. The study checks every system against a full-scale
  square wave and noise at c = 1: no NaN, and how many resets. **Built**: with the clip,
  zero resets for every default variable; some non-default variables (Rössler z, Chua x
  and z) still escape and are reset.
- **Live probe**: `sync_error`, the mean of |v★ − v|/π_v since the last probe read (about
  0.003–0.02 when locked, 0.1–1 when free; NaN without a drive cable), `drive` (the peak of
  |d| after the clip) and `coupling` (the smoothed knob in use). The face's lock meter
  reads `sync_error`.
- **Built**: the mute does not apply to `sync` (muting a leader keeps its followers locked).

## One way only, for now

The cable goes from a leader to a follower. Mutual coupling (each pulls the other) needs a
cycle in the graph, and a cycle needs a delay of at least one chunk: at 128 samples that is
a quarter of a loop at A3, which destroys the effect, and it would make the sound depend
on the chunk size (spec §6 forbids that). The right way is a box that integrates both
systems in one kernel. It is left for later, with feedback cables.

A leader may drive many followers, and a follower may drive another (a chain).

## Questions for the study (`docs/studies/coupling.md`)

1. For each system and each variable: does a follower with the same parameter synchronize,
   and from which knob position? (Known: Lorenz locks through x and y, not through z;
   Rössler through y, and through x only in a window.) This fixes `default_coupling` and C.
2. How fast does it lock (loops), and what does the lock do to the follower's pitch and
   level? Does the tonality resynthesis of the follower stay stable?
3. **Different parameters**: the follower cannot copy the leader exactly. How large is the
   remaining error, and does it sound (generalized synchronization)?
4. **Different notes**: a follower an octave or a fifth away. Does it lock 2:1 or 3:2? If
   it does, that is a new instrument: chaos that harmonizes itself.
5. **Different systems**: a Rössler driven by a Lorenz. Anything musical?
6. Cost per sample of the extra term, and the worst n_sub.

**Built: the answers** (details in the study). (1) y locks in every system from κ ≈ 1–2;
C = 20. (2) A few loops at the default 0.5 (Duffing: about 800 near its threshold); pitch
and level unchanged. (3) Generalized synchronization: errors of 0.3–7%, two followers agree
exactly. (4) No 2:1 or 3:2 locking; instead the follower is captured into unison
(demo `21_captured`). (5) Phase synchronization, PLV 0.9–0.99 at c = 0.7–1 (demo
`20_leader_and_choir`). (6) 1.04–1.14× per coupled voice; no extra sub-steps.

## Two small boxes that come along

- **Noise** (`noise`): white noise, and pink through a `color` knob; an audio output and a
  control output (a new uniform value per sample, for Sample & hold). Seeded and
  bit-identical across engines (mulberry32, spec §4.2 step 9). It is also the honest
  comparison for the lessons: noise and chaos can sound alike, but only chaos has a shape.
  **Built** (spec §4.15): two mulberry32 draws per sample (white and pink independent),
  RMS 0.25 at amp 1, default amp 0.5; demo `22_noise_or_chaos`.
- **Ring modulator** (`ringmod`): out = a·b of two audio inputs, with a `mix` knob. Two
  attractors multiplied give sum and difference tones: bells and metal. **Built** (spec
  §4.16): out = g_a·a + g_p·4·a·b, mix default 1; demo `23_ring_of_two`.

## Left for later

Mutual coupling and feedback cables; coupling inside the Chaos box (slow synchronization of
modulators); a "detune" of the follower's parameter as a performance control.
