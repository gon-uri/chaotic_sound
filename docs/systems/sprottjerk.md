<!-- Draft written by an AI agent; facts need human review before publishing. History checked against sources on 2026-12-18 (docs/systems/sources-check.md). Last updated: 2026-12-18 -->

# Sprott's jerk

> The answer to a puzzle: how few terms can an equation have and still be chaotic? One equation for a moving point, one squared term, one parameter, balanced on a knife-edge.

## In plain words

Newton's laws relate force to acceleration, so most of physics is written with second derivatives. Go one step further and you get the *jerk*, the rate of change of acceleration [8]: the lurch you feel when a lift starts or a driver stamps on the brake. A rule that sets the jerk from the position, velocity and acceleration is a *jerk equation*, and many chaotic systems can be rewritten as one [5, 6].

In 1996 the physicist H. P. W. Gottlieb asked in the *American Journal of Physics* what the simplest jerk function that gives chaos might be [4]. The physicist J. C. (Clint) Sprott, who had been searching for simple chaotic flows by computer [3], answered in 1997 with an equation whose jerk has only three terms, one of them squared: five terms in all when it is written as three first-order equations [1, 2]. It is chaotic only in a sliver of its parameter, and just below that sliver the motion runs away to infinity.

For a musician: $x$ is a position swinging back and forth at an almost fixed pitch, a pure, strongly pitched tone with a very slow, gentle wobble.

## Equations

$$
\dddot{x} = -\mu\,\ddot{x} + \dot{x}^2 - x
$$

or, as three first-order equations with $y = \dot x$ (velocity) and $z = \dot y$ (acceleration):

$$
\begin{aligned}
\dot{x} &= y\\
\dot{y} &= z\\
\dot{z} &= -x + y^2 - \mu\,z
\end{aligned}
$$

- $-x$: a spring pulling back to the origin.
- $-\mu\,\ddot x$: damping, but of the acceleration rather than of the velocity.
- $\dot x^2$: the only nonlinear term. It pushes the same way whichever way the point moves.
- $\mu$ is the only parameter; dysts uses Sprott's 2.017 [1, 11].

## The parameter you control

$\mu$ damps the acceleration. All rows are from our own sweeps, except the dysts value:

| $\mu$ | What happens |
|---|---|
| below ≈ 2.0167 | Orbits run away to infinity: the chaotic attractor no longer exists (a boundary crisis [10]). |
| 2.017 | Sprott's value and dysts' default: chaotic, but only 0.0003 above the escape. Not on the knob. |
| 2.0263 | Bottom of the knob, kept away from the escape by the lab's safety margin. |
| 2.0285–2.0298, 2.0382, 2.0424, 2.0507–2.0512, 2.0537 | Narrow periodic windows. |
| 2.0413 | The chaotic_sound default, mid-knob. |
| 2.055 | Top of the knob: periodic just above. |

The whole knob spans only 1.4% of the value. The period hardly moves: 11.75 to 12.11 time units (53 cents).

## Properties

- **Equilibrium:** only the origin. Its eigenvalues solve $\lambda^3 + \mu\lambda^2 + 1 = 0$: at the default, $-2.24$ and $0.10 \pm 0.66i$ (ours), a saddle-focus whose slow outward spiral (period about 9.5) sets the rhythm of the swings.
- **Symmetry:** none.
- **Dissipation:** constant divergence $-\mu$.
- **Lyapunov exponent:** 0.031 per time unit at the default (catalog), about 0.36 per swing. dysts lists 0.088 at $\mu = 2.017$ and a Kaplan–Yorke dimension of 2.03 [11]; Sprott's own estimate at that value was 0.055, with a dimension of 2.0265 [2].
- **Small basin.** Most random starting points escape to infinity; only those near the attractor stay. dysts warns that the attractor is "extremely sensitive to the initial conditions" [11]. The engine always starts on the attractor.

## History

Sprott, a physicist at the University of Wisconsin–Madison, ran a computer search through about a hundred million randomly chosen quadratic systems, and in 1994 reported nineteen chaotic flows, labelled A to S, with five or six terms each, against seven for the Lorenz and Rössler systems [3, 14]. His search found no chaotic case with five terms and a single nonlinearity [3]. Gottlieb (1996) then pointed out that a single variable needs a third-order equation to be chaotic, and asked for the simplest jerk function that gives chaos [2, 4]. Sprott answered with two papers in 1997: a survey of simple chaotic jerk functions in the *American Journal of Physics* [2], and, in *Physics Letters A*, "Simplest dissipative chaotic flow", the equation on this page [1]. With five terms and one nonlinearity, it is exactly the kind of flow the 1994 search had failed to find; Sprott put that down to the very narrow range of the parameter in which it is chaotic [1, 2].

Others took up the question at the same time. In the same issue of the *American Journal of Physics*, Linz (1997) showed that the Rössler and Lorenz models can be rewritten as jerky motion [5]. Eichhorn, Linz and Hänggi (1998) worked out when a three-dimensional flow can be turned into a jerk equation, and ordered the jerk forms of Sprott's minimal flows by increasing complexity [6]. Malasoma (2000) found a jerk equation with a cubic term, as simple as Sprott's, that is unchanged under $x \to -x$, and suggested it is the simplest such example [7, 15].

Sprott did not prove that his equation is the simplest possible. He called it what "appears to be" the algebraically simplest dissipative chaotic flow, because it has the fewest terms that still leave an adjustable parameter and only one quadratic nonlinearity [1]. Part of the claim was proved at about the same time: Fu and Heidel (1997) showed that three-dimensional dissipative flows with quadratic nonlinearities and fewer than five terms cannot be chaotic [15, 16]. Five terms is therefore the minimum for such flows.

Sprott also turned simple jerk equations into electronics. In 2000 he described chaotic circuits made only of resistors, capacitors, diodes and operational amplifiers, which solve $\dddot x + A\ddot x + \dot x = G(x)$ with a piecewise-linear $G$ such as an absolute value, scaled into the audio range so that the bifurcations and the chaos can be heard [12, 15]. The circuit does not solve the equation on this page: in place of the square of the velocity, its nonlinearity is a piecewise-linear function of the position, which diodes provide easily [12]. He later surveyed the whole family of algebraically simple flows in a book, *Elegant Chaos* (2010) [9].

## In chaotic_sound

The knob sweeps $\mu$ from 2.02625 to 2.055, a range only 1.4% wide. The default, 2.04125, sits at $u = 0.52$; the dysts value 2.017 is below the knob ($u = -0.32$). Times are in system units.

- **Tuning.** The app tunes on the peak centroid of $x$, the most clearly pitched variable in the catalog: prominence 0.91 at the default and at least 0.84 everywhere. At the default $P = 11.78$, so A4 runs about 5,180 time units per second. Measured tuning errors average −0.04 to +0.35 cents (worst single render 1.2 cents).
- **An almost fixed pitch.** $P$ moves by only 53 cents across the knob (largest step 1.2%); with pitch lock off the note stays within half a semitone of the target (0.17 and 0.11 semitone flat at the two ends).
- **How chaotic it is.** $\lambda \approx 0.031$ per time unit, 0.36 per swing at the default. 89% of the 130 table points are chaotic.
- **Level.** All three variables play at RMS 0.25 (0.24 at worst for $z$).
- **A fragile follower.** The default coupled variable is $y$: a twin pulled through its leader's `sync` locks at every coupling from 0.25 up ($\kappa \approx 0.9$), with no resets. But a *foreign* drive (another system, noise, or a box's audio output) pushes it out of its small basin: at the default coupling, a Lorenz leader caused about 300 safety resets in 2 s. The resets keep the sound finite, but they click. This is the one system in the catalog that is not safe under hostile drives (ADR 0029).
- **Chaos box.** Every section gives a steady clock, one rise per swing; as a melody source it gives only two notes.
- **The route (Range: Route).** A second range gives the knob $\mu$ from 2.16 down to 2.0265, the bottom of the chaotic range: here the knob turns $\mu$ down, because the jerk is chaotic for the smaller values. The landmarks sit where they do on every system with a route: one loop up to 0.25 ($\mu \approx 2.126$), two up to 0.5 ($\mu \approx 2.071$), four up to 0.625 ($\mu \approx 2.061$), chaos from 0.75 ($\mu \approx 2.057$), and the period-3 window over 0.851–0.899 ($\mu \approx 2.0301$–2.0291). In our own measurements (tonality 0) $f_0/2$ sits about 19 dB under the note with two loops, $f_0/4$ about 35 dB under with four, and $f_0/3$ about 18 dB under in the window. Of the three routes this one is the easiest to hear, and its chaos the roughest: at 0.95 only about 20% of the power stays on those lines (our measure).

## Sound notes

To be filled in after listening tests.

## References

1. Sprott, J. C. (1997). Simplest dissipative chaotic flow. *Physics Letters A*, 228(4–5), 271–274. https://doi.org/10.1016/S0375-9601(97)00088-1
2. Sprott, J. C. (1997). Some simple chaotic jerk functions. *American Journal of Physics*, 65(6), 537–543. https://doi.org/10.1119/1.18585
3. Sprott, J. C. (1994). Some simple chaotic flows. *Physical Review E*, 50(2), R647–R650. https://doi.org/10.1103/PhysRevE.50.R647
4. Gottlieb, H. P. W. (1996). What is the simplest jerk function that gives chaos? *American Journal of Physics*, 64(5), 525. https://doi.org/10.1119/1.18276
5. Linz, S. J. (1997). Nonlinear dynamical models and jerky motion. *American Journal of Physics*, 65(6), 523–526. https://doi.org/10.1119/1.18594
6. Eichhorn, R., Linz, S. J., & Hänggi, P. (1998). Transformations of nonlinear dynamical systems to jerky motion and its application to minimal chaotic flows. *Physical Review E*, 58(6), 7151–7164. https://doi.org/10.1103/PhysRevE.58.7151
7. Malasoma, J.-M. (2000). What is the simplest dissipative chaotic jerk equation which is parity invariant? *Physics Letters A*, 264(5), 383–389. https://doi.org/10.1016/S0375-9601(99)00819-1
8. Schot, S. H. (1978). Jerk: the time rate of change of acceleration. *American Journal of Physics*, 46(11), 1090–1094. https://doi.org/10.1119/1.11504
9. Sprott, J. C. (2010). *Elegant Chaos: Algebraically Simple Chaotic Flows*. World Scientific. https://doi.org/10.1142/7183
10. Grebogi, C., Ott, E., & Yorke, J. A. (1983). Crises, sudden changes in chaotic attractors, and transient chaos. *Physica D*, 7(1–3), 181–200. https://doi.org/10.1016/0167-2789(83)90126-4
11. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Code and metadata: https://github.com/GilpinLab/dysts
12. Sprott, J. C. (2000). A new class of chaotic circuit. *Physics Letters A*, 266(1), 19–23. https://doi.org/10.1016/S0375-9601(00)00026-8
13. Strogatz, S. H. (2024). *Nonlinear Dynamics and Chaos* (3rd ed.). CRC Press. https://doi.org/10.1201/9780429398490
14. Rössler, O. E. (1976). An equation for continuous chaos. *Physics Letters A*, 57(5), 397–398. https://doi.org/10.1016/0375-9601(76)90101-8
15. Sprott, J. C., & Linz, S. J. (2000). Algebraically simple chaotic flows. *International Journal of Chaos Theory and Applications*, 5(2), 3–22. https://plasma2.physics.wisc.edu/pub_files/journal/Sprott126.pdf
16. Fu, Z., & Heidel, J. (1997). Non-chaotic behaviour in three-dimensional quadratic systems. *Nonlinearity*, 10(5), 1289–1303. https://doi.org/10.1088/0951-7715/10/5/014 (erratum: *Nonlinearity*, 12(3), 739, 1999)

## Sources

The history and the attributions on this page were checked in December 2026 against the works below. The note after each one says what we could read.

- Sprott, J. C. (1997). Simplest dissipative chaotic flow. *Physics Letters A*, 228(4–5), 271–274. https://doi.org/10.1016/S0375-9601(97)00088-1 (full text)
- Sprott, J. C. (1997). Some simple chaotic jerk functions. *American Journal of Physics*, 65(6), 537–543. https://doi.org/10.1119/1.18585 (full text)
- Sprott, J. C. (1994). Some simple chaotic flows. *Physical Review E*, 50(2), R647–R650. https://doi.org/10.1103/PhysRevE.50.R647 (full text)
- Gottlieb, H. P. W. (1996). What is the simplest jerk function that gives chaos? *American Journal of Physics*, 64(5), 525. https://doi.org/10.1119/1.18276 (catalogue record)
- Linz, S. J. (1997). Nonlinear dynamical models and jerky motion. *American Journal of Physics*, 65(6), 523–526. https://doi.org/10.1119/1.18594 (abstract)
- Eichhorn, R., Linz, S. J., & Hänggi, P. (1998). Transformations of nonlinear dynamical systems to jerky motion and its application to minimal chaotic flows. *Physical Review E*, 58(6), 7151–7164. https://doi.org/10.1103/PhysRevE.58.7151 (abstract)
- Malasoma, J.-M. (2000). What is the simplest dissipative chaotic jerk equation which is parity invariant? *Physics Letters A*, 264(5), 383–389. https://doi.org/10.1016/S0375-9601(99)00819-1 (catalogue record)
- Fu, Z., & Heidel, J. (1997). Non-chaotic behaviour in three-dimensional quadratic systems. *Nonlinearity*, 10(5), 1289–1303. https://doi.org/10.1088/0951-7715/10/5/014 (abstract)
- Sprott, J. C., & Linz, S. J. (2000). Algebraically simple chaotic flows. *International Journal of Chaos Theory and Applications*, 5(2), 3–22. https://plasma2.physics.wisc.edu/pub_files/journal/Sprott126.pdf (full text)
- Sprott, J. C. (2000). A new class of chaotic circuit. *Physics Letters A*, 266(1), 19–23. https://doi.org/10.1016/S0375-9601(00)00026-8 (full text)
- Schot, S. H. (1978). Jerk: the time rate of change of acceleration. *American Journal of Physics*, 46(11), 1090–1094. https://doi.org/10.1119/1.11504 (abstract)
- Sprott, J. C. (2010). *Elegant Chaos: Algebraically Simple Chaotic Flows*. World Scientific. https://doi.org/10.1142/7183 (catalogue record)
- Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. https://github.com/GilpinLab/dysts (excerpt)
