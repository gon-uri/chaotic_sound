<!-- Draft written by an AI agent; facts need human review before publishing. Last updated: 2026-12-18 -->

# Rucklidge system

> Convection that two effects fight over: heat drives the rolls, and a second effect (a magnetic field, or salt) tries to stop them. The rolls rock back and forth and flip their sense of rotation at random.

## In plain words

Heat a layer of fluid from below and it starts to turn over in rolls, warm fluid rising on one side and cool fluid sinking on the other. That is plain convection, and Lorenz's famous model is a cartoon of it [5]. In *double* convection a second effect joins in: a magnetic field threading an electrically conducting fluid (as in the Sun), or a dissolved salt whose concentration changes with depth (as in the ocean). The second effect resists the overturning, and the competition can make the rolls oscillate instead of turning steadily [6].

In 1992 Alastair Rucklidge reduced such a system to three equations [1]. In them the rolls rock in one direction, swing wider and wider, and then, at an unpredictable moment, start rocking the other way round.

For a musician: $z$ rises and falls once per rock, a clearly pitched pulse; $x$ and $y$ carry the flips of direction and sound rough and barely pitched.

## Equations

$$
\begin{aligned}
\dot{x} &= -a\,x + b\,y - y\,z\\
\dot{y} &= x\\
\dot{z} &= -z + y^2
\end{aligned}
$$

- $y$: the strength and sense of the overturning (its sign says which way the rolls turn); $x = \dot y$ is its rate of change.
- $z$: a mode driven by the square of the motion, so it does not care about the sense of turning (like Lorenz's $z$). It feeds back through $-y\,z$ and limits the growth.
- $a = 2$: damping. $b$: the driving; the knob.
- Exact identification of $x$, $y$, $z$ with fluid modes in Rucklidge's derivation needs checking against the paper.

Writing $y$ alone gives $\ddot y = -a\,\dot y + b\,y - y\,z$: an oscillator pushed away from rest ($+b\,y$) and pulled back by $z$, which lags behind $y^2$.

**A relative.** Rescaling time by $\sqrt b$ and the variables accordingly turns these equations into the Shimizu–Morioka system $\dot X = Y$, $\dot Y = X - \lambda Y - X W$, $\dot W = -\alpha W + X^2$ with $\lambda = a/\sqrt b$ and $\alpha = 1/\sqrt b$ (our algebra). At the default, $\lambda = 0.81$ and $\alpha = 0.40$, close to the values Shimizu and Morioka studied in 1980 [3] (needs checking: which values they used).

## The parameter you control

$b$ is the driving, with $a = 2$ fixed. The first two rows are exact; the rest are from our own sweeps:

| $b$ | What happens |
|---|---|
| below 3 | The rolls settle into steady overturning, one way or the other: the equilibria $(0, \pm\sqrt b, b)$ attract. |
| 3 | Hopf bifurcation: the steady rolls start to oscillate. |
| ≈ 4.0–4.4 | Different starting points give different periods (5.2 to 12.4 time units at 4.02), and the pitch would be an octave off. |
| 4.6 | Bottom of the knob, set by hand. |
| 6.1 | The chaotic_sound default, mid-knob. |
| 6.7 | The dysts value, at 0.70 on the knob. |
| 7.6 | Top of the knob, set by hand: above it the pitch of $z$ fades (prominence below 0.3). |
| ≈ 10 | Barely pitched: prominence of $z$ about 0.1. |

Turning $b$ up shortens the rocking: the period falls from 4.82 to 3.17 time units across the knob.

## Properties

- **Equilibria:** the origin (no motion), a saddle for every $b > 0$; and $(0, \pm\sqrt b, b)$, steady rolls turning either way. Their characteristic polynomial is $\lambda^3 + 3\lambda^2 + 2\lambda + 2b$ (with $a = 2$; ours), so they are stable for $b < 3$. At the default the eigenvalues are $-3.45$ and $0.22 \pm 1.87i$: each is a saddle-focus that orbits spiral away from.
- **Symmetry:** $(x, y, z) \mapsto (-x, -y, z)$: turning the other way is just as good.
- **Dissipation:** constant divergence $-(a + 1) = -3$.
- **Lyapunov exponent:** 0.15 per time unit at the default (catalog), about 0.57 per rock: the strongest chaos per period of the four systems added in ADR 0029. dysts lists 0.19 at $b = 6.7$ and a Kaplan–Yorke dimension of 2.06 [11].
- **Flips:** in our run at the default, the sign of $x$ held for 1.4 rocks on average.
- **Shilnikov mechanism:** the origin's homoclinic orbits organize the chaos, as in Shilnikov's theory [4, 9] (needs checking: which homoclinic bifurcation Rucklidge identified).

## History

Rucklidge's model came out of the Cambridge school of astrophysical fluid dynamics, where Nigel Weiss and Michael Proctor had studied magnetoconvection (needs checking: Rucklidge's affiliation and advisers in 1992) [6]. His 1992 paper in the *Journal of Fluid Mechanics*, "Chaos in models of double convection", derived the three equations as a model of two-dimensional convection in a horizontal layer with lateral constraints, valid near a special point in parameter space where two instabilities meet (needs checking) [1]. He followed it with a study of chaos in a low-order model of magnetoconvection [2].

The equations had a forerunner. Shimizu and Morioka (1980) had studied a model that our rescaling shows to be equivalent, and found that a symmetric oscillation can lose its symmetry [3] (needs checking: whether Rucklidge pointed out the equivalence). The Lorenz equations (1963), also a cartoon of convection, stand at the start of this line [5]; convection in a layer heated from below had been studied since Rayleigh (1916) [12].

Rucklidge's analysis showed that the chaos in his model is organized by orbits that leave the motionless state and return to it, the mechanism that Shilnikov described in the 1960s [4]. Glendinning and Sparrow (1984) had worked out what happens near such homoclinic orbits in detail [9].

## In chaotic_sound

The knob sweeps $b$ from 4.6 to 7.6, both ends set by hand from the screening. The default, 6.1, sits at $u = 0.5$; the dysts value 6.7 sits at $u = 0.7$. Times are in system units.

- **Tuning.** The app tunes on the peak centroid of $z$ (prominence 0.49 at the default, at least 0.29 across the range); $x$ and $y$ are barely pitched (0.04 and 0.08). At the default $P = 3.660$, so A4 runs about 1,610 time units per second. Measured tuning errors average −2.4 to −5.1 cents (worst single render 8.9 cents): a steady flat bias of about 3.6 cents.
- **How the period moves.** $P$ falls smoothly from 4.820 to 3.175 (723 cents; no step above 1.3%). With pitch lock off, the note is 4.8 semitones flat at the bottom and 2.5 sharp at the top.
- **How chaotic it is.** $\lambda \approx 0.15$ per time unit at the default, 0.57 per rock. Every one of the 130 table points is chaotic: no periodic windows on the knob.
- **Level.** $y$ and $z$ play at RMS 0.25 everywhere; the spikier $x$ (robust crest factor up to 3.8) drops to 0.21 at worst.
- **Coupling.** The default coupled variable is $y$: lock threshold $\kappa \approx 2.1$ at the default (2.1–3.0 across the knob), twins lock from a coupling of about 0.4, with no escapes. Hostile drives cause no safety resets.
- **Chaos box.** On the $y$ section the gate rises only about 3.6 times per 10 periods (once per flip of direction, irregularly); on $z$, once per rock.

## Sound notes

To be filled in after listening tests.

## References

1. Rucklidge, A. M. (1992). Chaos in models of double convection. *Journal of Fluid Mechanics*, 237, 209–229. https://doi.org/10.1017/S0022112092003392
2. Rucklidge, A. M. (1993). Chaos in a low-order model of magnetoconvection. *Physica D*, 62, 323–337. (Not checked.)
3. Shimizu, T., & Morioka, N. (1980). On the bifurcation of a symmetric limit cycle to an asymmetric one in a simple model. *Physics Letters A*, 76(3–4), 201–204. https://doi.org/10.1016/0375-9601(80)90466-1
4. Shil'nikov, L. P. (1965). A case of the existence of a denumerable set of periodic motions. *Soviet Mathematics Doklady*, 6, 163–166.
5. Lorenz, E. N. (1963). Deterministic nonperiodic flow. *Journal of the Atmospheric Sciences*, 20(2), 130–141. https://doi.org/10.1175/1520-0469(1963)020<0130:DNF>2.0.CO;2
6. Proctor, M. R. E., & Weiss, N. O. (1982). Magnetoconvection. *Reports on Progress in Physics*, 45(11), 1317–1379. https://doi.org/10.1088/0034-4885/45/11/003
7. Guckenheimer, J., & Holmes, P. (1983). *Nonlinear Oscillations, Dynamical Systems, and Bifurcations of Vector Fields*. Springer. https://doi.org/10.1007/978-1-4612-1140-2
8. Sprott, J. C. (2010). *Elegant Chaos: Algebraically Simple Chaotic Flows*. World Scientific. https://doi.org/10.1142/7183
9. Glendinning, P., & Sparrow, C. (1984). Local and global behavior near homoclinic orbits. *Journal of Statistical Physics*, 35(5–6), 645–696. https://doi.org/10.1007/BF01010828
10. Strogatz, S. H. (2024). *Nonlinear Dynamics and Chaos* (3rd ed.). CRC Press. https://doi.org/10.1201/9780429398490
11. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Code and metadata: https://github.com/GilpinLab/dysts
12. Rayleigh, Lord (1916). On convection currents in a horizontal layer of fluid, when the higher temperature is on the under side. *Philosophical Magazine*, 32(192), 529–546. https://doi.org/10.1080/14786441608635602
