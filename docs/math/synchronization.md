<!-- Written by an AI agent (batch 3, 2026-12-18) for spec v0.8 and ADR 0026; section 6 added in batch 4 for spec v0.9 drive loops and ADR 0039; needs owner review. -->

# Synchronization of chaos: the math behind Coupling

This note explains the rule of spec §4.2 step 6 (the `drive` input, the `sync` output, the
Coupling knob and the `couple` setting) and why it is built the way it is. The numbers come
from `docs/studies/coupling.md`.

## 1. The surprise

Two copies of a chaotic system that start a hair apart separate exponentially: the distance
grows like e^{λt}, with λ > 0 the largest Lyapunov exponent. That is the butterfly effect,
and demo `07_twins` lets you hear it.

Pecora and Carroll (1990) showed the opposite surprise: if one copy (the **leader**) feeds
one of its variables into the other (the **follower**), the follower can fall onto the
leader's orbit and stay there forever, although both are still chaotic. Two voices become
one.

## 2. The coupling term

Let the system be dx/dτ = f(x) in its own time τ, and let v = x_j be the coupled variable
(the box's `couple` setting). The follower solves

  dv/dτ = f_j(x) + ε·(v★ − v),  the other components unchanged,

where v★ is the leader's value of the same variable. This is **diffusive** coupling: the
term vanishes when v = v★, so if the follower equals the leader, the leader's orbit is also
a solution of the follower's equations. Synchronization is then a question of **stability**
of that solution.

### How the cable carries v★

Between boxes, signals are audio: about ±0.8 at the peaks. The leader's `sync` output is its
variable v normalized with the leader's own tables (spec §4.2 step 7, the same scale as its
sound):

  sync = s_v·(v − μ_v),  s_v = min(0.25/σ_v, 0.8/π_v),

with μ_v, σ_v and π_v the mean, standard deviation and robust peak of v at the box's knob
(catalog tables). The follower inverts it with its own tables:

  v★ = μ_v + clip(d/s_v, −1.2·π_v, +1.2·π_v),  d = (L + R)/2 of the `drive` cable.

For two boxes with the same system and knob the inverse is exact (up to the clip, which the
leader's own orbit never reaches: |v − μ|/π stays below 1.27). The clip is a safety rule: a
drive from anything else (a square wave, noise, another system) can only ask for values the
variable reaches on its own, so it cannot throw the follower out of its basin.

### The strength in pulls per loop

ε has units of 1/τ. One loop of the attractor takes P(u) units of τ, so

  κ = ε·P  (pulls per loop)

is the dimensionless strength: how many relaxation times 1/ε fit in a loop. The knob c sets

  ε = C·c²/P(u),  C = 20,  so κ = 20·c².

c² gives the knob a gentle start (the interesting region, κ ≈ 1–5, spans c ≈ 0.22–0.5);
dividing by P makes the knob mean the same thing at every knob position, at every note, and
with pitch lock on or off (the engine always uses the follower's own P(u_s)).

## 3. When does it lock? The conditional Lyapunov exponent

Write the follower as leader + small error e. Linearizing,

  de/dτ = (Df(x_L) − ε·E_j)·e,

where E_j is the matrix with a single 1 at (j, j). Its largest Lyapunov exponent λ_c(κ),
computed along the leader's orbit, is the **conditional Lyapunov exponent**. If λ_c < 0 the
error shrinks and the follower locks; if λ_c > 0 it never does. At κ = 0, λ_c is the
system's own λ > 0.

The term −ε·E_j damps only the direction j. Whether that is enough depends on how the
instability of the free system passes through v:

- **Lorenz** (σ(y − x), x(ρ − z) − y, xy − βz). Through **y**: with y slaved to the leader,
  the remaining (x, z) subsystem is contracting, and λ_c turns negative at κ ≈ 1.8.
  Through **x**: the same holds in the limit of a strong pull (the classic Pecora–Carroll
  result), from κ ≈ 6.8. Through **z**: the (x, y) subsystem is not contracting, and the
  symmetry (x, y, z) → (−x, −y, z) means z cannot tell the two wings apart: the follower
  may lock onto the **mirror image** of the leader, and above κ ≈ 7 not at all.
- **Rössler** through **z** never locks: z is a short spike once per loop and carries almost
  no information about the slow rotation in (x, y).
- **Chua** through **x** first throws the follower out of its bounds box for κ ≈ 1–15
  and locks only beyond κ ≈ 20. A likely reason (not checked): x is the argument of the
  piecewise-linear nonlinearity, and a moderate pull drags the follower across a
  breakpoint into the outer region, where the free system diverges.

**y locks in all five systems from κ ≈ 1–2**, without escapes or mirror images, so the
catalog's `default_coupling` is y everywhere, and C = 20 puts the threshold at c ≈ 0.3.

## 4. When the two are not identical

- **Different parameter (Q3).** The follower cannot copy the leader. With a strong pull it
  still becomes a *function* of the leader's state: two followers driven by the same leader
  agree exactly with each other while differing from the leader by a few percent. This is
  **generalized synchronization**, tested by the auxiliary-system method (Abarbanel, Rulkov
  and Sushchik 1996).
- **Different systems (Q5).** The amplitudes stay chaotic and different, but the phases
  lock: **phase synchronization** (Rosenblum, Pikovsky and Kurths 1996). The phase-locking
  value reaches 0.9–0.99 at c = 0.7–1.
- **Different notes (Q4).** A follower an octave or a fifth away does not lock 2:1 or 3:2.
  Instead, from c ≈ 0.3–0.5 it is **captured**: it gives up its own time scale and follows
  the leader's frequency. The pull acts on every sample, so it competes directly with the
  follower's own speed; a harmonic lock would need a drive that runs at the follower's time
  scale (a frequency divider in the cable).

## 5. Numerics

- **Where the term enters.** In every RK4 stage, after the right-hand side, at that stage's
  point: k_s[j] ← k_s[j] + ε·(v★ − point_j). ε and v★ are held for the whole sample (as the
  parameter is). Holding v★ leaves a small residual error in a locked pair that grows with
  the note (0.0008 at A1, 0.003 at A3, 0.024 at C7, relative to the peak): about the
  distance the leader moves in one sample times the fraction of it that the pull corrects.
- **Stability.** The term adds an eigenvalue −ε. RK4 is stable on the real axis for
  ε·h < 2.78. The catalog's h_max is P_min/256, so ε·h ≤ κ/256 ≤ 20/256 < 0.08 at the top
  of the knob: no extra sub-steps are ever needed.
- **Skip rule and parity.** Without a drive cable, or with the knob at 0, no coupling cable
  and the smoother at 0, the engines run the plain v0.7 kernel, so an uncoupled box is
  bit-identical to v0.7. The coupling smoother starts at 0 and is set back to 0 whenever
  the drive cable is gone, so a new cable always fades in over about 5 ms.
- **One way, then both ways.** A follower is computed after its leader in the same chunk
  (the graph orders boxes by their cables), so a one-way drive is sample-exact. Two voices
  that drive each other form a cycle; with a chunk of delay (128 samples, a quarter of a
  loop at A3) the pair would meet at the wrong pitch, half a period out of phase, and the
  sound would depend on the chunk size (`docs/studies/mutual-coupling.md` §c). So spec v0.9
  integrates a drive loop as one system (section 6).

## 6. Two voices that pull each other (spec v0.9, ADR 0039)

When a cycle of cables is made only of Dynamical boxes joined `sync → drive` (a **drive
loop**: a pair, or a ring), the members are integrated together. With N_m the sub-step
count of member m, N = max N_m, and every member steps by h_m = Δτ_m/N in its own time.
One RK4 step of the joint system:

  for each stage s: evaluate every member's right-hand side at its stage point, then add
  ε_m·(v★_m − point_m[j_m]) to component j_m, with v★_m computed from its source's point
  **of the same stage**.

This is exactly RK4 on the 3N-dimensional system

  dx_m/dτ_m = f_m(x_m) + ε_m·(v★_m(x_src(m)) − x_m[j_m])·e_{j_m},

so its error is RK4's own (checked against DOP853 on the joint system; the lock thresholds
agree to the last bisection step). Each member keeps its own time scale, knob, sync scale
and coupling variable; if every ε is 0, a member whose sub-step count is the loop's N is bit-identical to a lone
voice (the others take more, smaller steps).

What happens (`docs/studies/mutual-coupling.md`):

- **Arnold tongues.** Two voices Δ cents apart keep step when the pull is strong enough.
  For periodic orbits the phase difference ψ follows Adler's equation
  dψ/dt = Δω − K·sin ψ, which has a fixed point (a lock) when K ≥ |Δω|: the coupling
  needed grows with the detuning, and K ∝ κ ∝ c². At the edge of the tongue the locked
  phase offset approaches a quarter turn. Rössler and the route cycles of Rössler and Chua
  have clean tongues (c ≈ 0.025 at 5 cents, 0.1 at 50, 0.2 at 200); Lorenz, Rucklidge and
  Moore–Spiegel lock from a threshold (c ≈ 0.2–0.3) almost regardless of Δ, by complete
  synchronization.
- **A common pitch.** A locked pair meets between its notes, at a fraction
  λ ≈ c_A²/(c_A² + c_B²) of the way from A: the voice pulled less keeps its pitch. A one-way
  leader is the limit c_A = 0.
- **Amplitude death.** Far apart and pulled hard, both voices fall onto a steady state and
  stop (Bar-Eli 1985; Aronson, Ermentrout and Kopell 1990): each pull cancels the other's
  motion. Rössler, Lorenz and Chua die at 400–700 cents from c ≈ 0.2–0.3; Rikitake almost
  everywhere above c ≈ 0.1.
- **Simple ratios.** A pair a few cents sharp of an octave or a fifth can lock 2:1 or 3:2,
  narrowly (c ≈ 0.125–0.15); a flat pair does not. Stronger pulls drag the interval into
  death and then into unison.
- **Rings.** Three voices each pulling the next lock together from c ≈ 0.1 at ±20 cents.

The phase probe (ADR 0039) shows the state live: the frequency ratio of a voice to the voice
that drives it, and the coherence of their phases over the last half second.

### History: Huygens's clocks (for the lesson "Huygens' clocks", ADR 0041)

In 1665, while recovering from an illness, Christiaan Huygens noticed that two pendulum
clocks in his room swung in step, and that they came back to that pattern however they
were started or disturbed. They were attached to a common support, which he guessed the
swinging moved "imperceptibly"; the pendulums swung in opposite directions (anti-phase).
He described it in a letter to his father, often called the first recorded observation of
synchronized oscillators. In 2000 Bennett, Schatz and Wiesenfeld at Georgia Tech rebuilt
the setup (two pendulum clocks on a platform rolling on a track): it synchronized only in
anti-phase, and it also showed amplitude death, one or both pendulums stopping, more likely
as weight was removed from the platform (a stronger coupling) [Georgia Tech 2000;
Bennett et al. 2002].

Our voices are not Huygens's clocks: the pull of a `drive` cable draws each voice toward
the other's state, so a locked pair settles nearly in phase (measured on the lesson's
patch: `phase` 0.01–0.08 turn), not in opposite directions. What carries over is the
story: two oscillators that only nudge each other agree on one rhythm, and pulled too hard
across too large a difference they can stop.

Sources opened for this paragraph (ADR 0037): the Georgia Tech release of 25 September
2000, via ScienceDaily (www.sciencedaily.com/releases/2000/09/000921072258.htm); and the Scientific
American article "Swinging through time" (anti-phase only; the letter to his father). The
2002 paper below was not opened (the publisher's page refused access); it is listed as
the team's publication, and no claim rests on it alone.

## References

- R. Adler, Proc. IRE 34, 351 (1946).
- K. Bar-Eli, Physica D 14, 242 (1985).
- D. G. Aronson, G. B. Ermentrout and N. Kopell, Physica D 41, 403 (1990).
- M. Bennett, M. F. Schatz, H. Rockwood and K. Wiesenfeld, Proc. R. Soc. Lond. A 458, 563
  (2002) (Huygens's clocks).

- L. M. Pecora and T. L. Carroll, Phys. Rev. Lett. 64, 821 (1990).
- H. D. I. Abarbanel, N. F. Rulkov and M. M. Sushchik, Phys. Rev. E 53, 4528 (1996).
- M. G. Rosenblum, A. S. Pikovsky and J. Kurths, Phys. Rev. Lett. 76, 1804 (1996).
- A. Pikovsky, M. Rosenblum and J. Kurths, *Synchronization: a universal concept in
  nonlinear sciences*, Cambridge University Press (2001).
