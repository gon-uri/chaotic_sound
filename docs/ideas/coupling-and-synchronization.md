<!-- Design written by an AI lead (2026-12-18) for batch 3. Accepted as the brief for spec v0.8; the numbers marked "study" are fixed by docs/studies/coupling.md. Needs owner review. -->

# Coupling: hearing chaos synchronize

Two chaotic systems that start a hair apart drift away from each other: that is the
butterfly effect, and the app already shows it (Butterfly Twins). The opposite surprise is
that one chaotic system can **pull another onto its own orbit**. Pecora and Carroll showed
it in 1990, and it started a field (secure communication, neuron models, power grids).
Nobody can hear it in this app yet. This page is the design.

## What the user does

1. Two Lorenz voices on the same note. They sound like two instruments: the orbits differ.
2. A cable from the first voice's **sync** output to the second voice's **drive** input.
3. Turn the second voice's **Coupling** knob up. Below a threshold nothing much happens.
   Above it the second orbit falls onto the first: the two screens draw the same curve, the
   beating stops, and two voices sound like one.
4. Change the coupled variable from x to z: Lorenz stops synchronizing. Which variable
   carries the coupling matters, and that is a lesson by itself.

## The rule (spec v0.8, §4.2)

The Dynamical box gains one input, one output and two settings.

| Name | Kind | Values | Default |
|---|---|---|---|
| `drive` | audio input (one cable) | | |
| `sync` | audio output | | |
| `coupling` | knob + control input | [0, 1] | 0.5 |
| `couple` | setting | a variable of the system | catalog `default_coupling` (study) |

- **`sync` out** carries the coupled variable v = `couple`, level-normalized exactly like
  the audio of step 7 but **before** tonality, amp and the DC blocker:
  sync = s_v(u_s)·(v − μ_v(u_s)), on both channels. So it is the raw orbit, whatever the
  voice's own knobs do to its sound.
- **`drive` in** is turned back into the variable's own units with this box's tables:
  v★ = μ_v(u_s) + d/s_v(u_s), with d the mean of the cable's two channels. For two boxes
  with the same system and parameter this is the exact inverse of `sync`.
- **Coupling** adds one term to the equation of v, in the system's own time τ:
  dv/dτ = f_v(x) + ε·(v★ − v). The drive is held constant during a sample (like the
  parameter, step 6). It is *diffusive* coupling: it vanishes when the two orbits agree, so
  a synchronized state is a true orbit of the free system.
- **Strength.** ε = C·c_s²/P(u_s), with c_s the smoothed knob (the 5 ms control smoother)
  and C one constant for all systems, in "pulls per loop". The study chooses C so that the
  threshold for two identical systems lies near c = 0.3 for every system that can
  synchronize. Dividing by the period P makes the knob mean the same thing at every
  parameter value. Without a cable, or at c = 0, the box is bit-identical to v0.7.
- **Stability.** RK4 needs ε·h < 2.78. The engine raises n_sub so that ε·h ≤ 1 (study:
  confirm the bound and its cost at the top note).
- **Safety.** Any audio may enter `drive` (another system, a filtered voice, noise). The
  safety reset of step 8 still applies. The study checks every system against a full-scale
  square wave and noise at c = 1: no NaN, and how many resets.
- **Live probe**: `sync_error`, the mean of |v★ − v|/π_v over the last frame (0 when
  locked, about 1 when free), and `drive` (the peak of d). The face's lock meter reads it.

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

## Two small boxes that come along

- **Noise** (`noise`): white noise, and pink through a `color` knob; an audio output and a
  control output (a new uniform value per sample, for Sample & hold). Seeded and
  bit-identical across engines (mulberry32, spec §4.2 step 9). It is also the honest
  comparison for the lessons: noise and chaos can sound alike, but only chaos has a shape.
- **Ring modulator** (`ringmod`): out = a·b of two audio inputs, with a `mix` knob. Two
  attractors multiplied give sum and difference tones: bells and metal.

## Left for later

Mutual coupling and feedback cables; coupling inside the Chaos box (slow synchronization of
modulators); a "detune" of the follower's parameter as a performance control.
