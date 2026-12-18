<!-- Draft written by an AI agent; facts need human review before publishing. History checked against sources on 2026-12-18 (docs/systems/sources-check.md). Last updated: 2026-12-18 -->

# Rucklidge system

> Convection that two effects fight over: heat drives the rolls, and a vertical magnetic field (or the rotation of the layer) holds them back. The rolls rock back and forth and flip their sense of rotation at random.

## In plain words

Heat a layer of fluid from below and it starts to turn over in rolls, warm fluid rising on one side and cool fluid sinking on the other. That is plain convection, and Lorenz's famous model is a cartoon of it [5]. In *double* convection a second effect joins in: a magnetic field threading an electrically conducting fluid (as in the Sun), a dissolved salt whose concentration changes with depth (as in the ocean), or the rotation of the layer. The second effect resists the overturning, and the competition can make the rolls oscillate instead of turning steadily [1, 6].

In 1992 Alastair Rucklidge showed that convection in tall, narrow rolls, with a vertical magnetic field or in a rotating layer, reduces to these three equations close to the point where steady and oscillating convection set in together [1]. In them the rolls rock back and forth around one sense of turning and, at unpredictable moments, flip to the other. In the mildest chaos, Rucklidge noted, the size of the swings hardly changes; only the sense of the overturning is unpredictable [1].

For a musician: $z$ rises and falls once per rock, a clearly pitched pulse; $x$ and $y$ carry the flips of direction and sound rough and barely pitched.

## Equations

$$
\begin{aligned}
\dot{x} &= -a\,x + b\,y - y\,z\\
\dot{y} &= x\\
\dot{z} &= -z + y^2
\end{aligned}
$$

- $y$: the amplitude of the convection rolls (the stream function is proportional to it), so its sign says which way they turn; $x = \dot y$ is its rate of change [1, 2].
- $z$: the horizontally averaged temperature, which is driven by the square of the motion and so does not care about the sense of turning (like Lorenz's $z$) [2]. It feeds back through $-y\,z$ and limits the growth.
- $a = 2$: damping. $b$: the driving; the knob. Rucklidge wrote the equations as $\dot u = \kappa u - \lambda v - v w$, $\dot v = u$, $\dot w = -w + v^2$, so $a = -\kappa$ and $b = -\lambda$ [1]. In his identification $R = R_C + \kappa - \lambda$, where $R$ is the Rayleigh number (the heating) and $R_C$ its value at the special point [2], so raising $b$ means heating harder (our reading). The dysts values $a = 2$, $b = 6.7$ are those of a chaotic trajectory that Rucklidge plotted, $(\kappa, \lambda) = (-2.0, -6.7)$ [1].

Writing $y$ alone gives $\ddot y = -a\,\dot y + b\,y - y\,z$: an oscillator pushed away from rest ($+b\,y$) and pulled back by $z$, which lags behind $y^2$.

**A relative.** Rescaling time by $\sqrt b$ and the variables accordingly turns these equations into the Shimizu–Morioka system $\dot X = Y$, $\dot Y = X - \lambda Y - X W$, $\dot W = -\alpha W + X^2$ with $\lambda = a/\sqrt b$ and $\alpha = 1/\sqrt b$ (our algebra); at the default, $\lambda = 0.81$ and $\alpha = 0.40$. Rucklidge pointed out the equivalence himself: Shimizu and Morioka had proposed the equations in 1980 as an ad hoc model of the Lorenz equations, but had looked only at very large values of what is $b$ here, while he studied values of order 1 [1, 3].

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

- **Equilibria:** the origin (no motion) and $(0, \pm\sqrt b, b)$, steady rolls turning either way. The origin is a saddle for every $b > 0$, with real eigenvalues ($1.66$, $-1$ and $-3.66$ at the default; ours). The characteristic polynomial of the steady rolls is $\lambda^3 + 3\lambda^2 + 2\lambda + 2b$ (with $a = 2$; ours), so they are stable for $b < 3$. At the default their eigenvalues are $-3.45$ and $0.22 \pm 1.87i$: the two steady-roll equilibria are saddle-foci, which orbits leave in a spiral; the origin is not.
- **Symmetry:** $(x, y, z) \mapsto (-x, -y, z)$: turning the other way is just as good.
- **Dissipation:** constant divergence $-(a + 1) = -3$.
- **Lyapunov exponent:** 0.15 per time unit at the default (catalog), about 0.57 per rock: the strongest chaos per period of the four systems added in ADR 0029. dysts lists 0.19 at $b = 6.7$ and a Kaplan–Yorke dimension of 2.06 [11].
- **Flips:** in our run at the default, the sign of $x$ held for 1.4 rocks on average.
- **How the chaos is born:** Rucklidge found two routes [1]. In a *homoclinic explosion*, orbits that leave the saddle at the origin and return to it give way to infinitely many irregular ones, the same mechanism as in the Lorenz equations. And for $\lambda$ below about $-6$ ($b$ above about 6 here), a complete period-doubling cascade. Shilnikov's mechanism, a return to a saddle-focus [4, 9], appears in his model only farther out, as a line of homoclinic connections to the steady rolls [1].

## History

Rucklidge did this work in the Department of Applied Mathematics and Theoretical Physics at Cambridge, under the supervision of Nigel Weiss [1]. Weiss and Michael Proctor had reviewed magnetoconvection, the interplay of convection and magnetic fields in the Sun and other stars, in 1982 [6]. Rucklidge's 1992 paper in the *Journal of Fluid Mechanics*, "Chaos in models of double convection", derived low-order models for two-dimensional convection in a horizontal layer with lateral constraints, in four settings: with salt, with a vertical or a horizontal magnetic field, and in a rotating layer [1]. The models hold near a Takens–Bogdanov point, where the onset of steady and of oscillating convection coincide, and they are exact in the limit of tall, thin rolls [1, 2]. For salt and for a horizontal field he recovered equations that Proctor and Weiss had studied; for a vertical field and for rotation he found these new ones and showed that they are chaotic, which establishes chaos in the full equations of that kind of convection, in that limit [1]. He followed it with a detailed study of the bifurcations of this model in 1993 [2].

The equations had a forerunner, which Rucklidge pointed out. Shimizu and Morioka (1980) had put forward an equivalent set as an ad hoc model of the Lorenz equations at large Rayleigh number, and studied how a symmetric oscillation can turn into an asymmetric one [1, 3]. A. L. Shil'nikov also studied the equations independently [2]. The Lorenz equations (1963), also a cartoon of convection, stand at the start of this line [5]; unlike them, Rucklidge's equations describe the fluid accurately in the range where their chaos appears [1]. Convection in a layer heated from below had been analysed since Rayleigh (1916) [12].

Rucklidge's analysis showed that the chaos in his model starts, as in the Lorenz equations, with orbits that leave the motionless state, a saddle, and return to it, rather than through Shilnikov's mechanism around a saddle-focus, which drives the chaos of the related salt model [1]. Glendinning and Sparrow (1984) had worked out what happens near such homoclinic orbits [9].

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
2. Rucklidge, A. M. (1993). Chaos in a low-order model of magnetoconvection. *Physica D*, 62(1–4), 323–337. https://doi.org/10.1016/0167-2789(93)90291-8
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

## Sources

The history and the attributions on this page were checked in December 2026 against the works below. The note after each one says what we could read.

- Rucklidge, A. M. (1992). Chaos in models of double convection. *Journal of Fluid Mechanics*, 237, 209–229. https://doi.org/10.1017/S0022112092003392 (full text)
- Rucklidge, A. M. (1993). Chaos in a low-order model of magnetoconvection. *Physica D*, 62(1–4), 323–337. https://doi.org/10.1016/0167-2789(93)90291-8 (excerpt)
- Shimizu, T., & Morioka, N. (1980). On the bifurcation of a symmetric limit cycle to an asymmetric one in a simple model. *Physics Letters A*, 76(3–4), 201–204. https://doi.org/10.1016/0375-9601(80)90466-1 (catalogue record)
- Proctor, M. R. E., & Weiss, N. O. (1982). Magnetoconvection. *Reports on Progress in Physics*, 45(11), 1317–1379. https://doi.org/10.1088/0034-4885/45/11/003 (abstract)
- Glendinning, P., & Sparrow, C. (1984). Local and global behavior near homoclinic orbits. *Journal of Statistical Physics*, 35(5–6), 645–696. https://doi.org/10.1007/BF01010828 (catalogue record)
- Lorenz, E. N. (1963). Deterministic nonperiodic flow. *Journal of the Atmospheric Sciences*, 20(2), 130–141. https://doi.org/10.1175/1520-0469(1963)020<0130:DNF>2.0.CO;2 (catalogue record)
- Rayleigh, Lord (1916). On convection currents in a horizontal layer of fluid, when the higher temperature is on the under side. *Philosophical Magazine*, 32(192), 529–546. https://doi.org/10.1080/14786441608635602 (catalogue record)
- Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. https://github.com/GilpinLab/dysts (excerpt)
