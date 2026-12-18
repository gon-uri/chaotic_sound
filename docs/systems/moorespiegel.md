<!-- Draft written by an AI agent; facts need human review before publishing. Last updated: 2026-12-18 -->

# Moore–Spiegel oscillator

> A blob of hot gas in a star bobs up and down, losing and gaining heat as it goes: one of the earliest equations seen to oscillate forever without repeating.

## In plain words

Picture a small parcel of gas inside a star. If it rises, the layer around it pushes it back down, so it bobs about its resting height, like a weight on a spring. But the parcel also trades heat with its surroundings, and in some layers that exchange feeds the bobbing instead of calming it: the swings grow. Far from the middle, the parcel meets surroundings that damp it again. Derek Moore and Edward Spiegel wrote down a model of this parcel in 1966 to ask how such thermal effects could make stars pulse irregularly [1].

The answer was surprising for its time: for a wide range of settings the parcel never settles into a repeating swing. Each bob is a little different from the last, and small differences grow, so the motion cannot be predicted far ahead [1, 2].

For a musician: $x$ is the parcel's height, a steady, clearly pitched oscillation whose loudness and shape wobble from swing to swing; $y$ (its velocity) and $z$ (its acceleration) carry the same pitch with more edge.

## Equations

$$
\begin{aligned}
\dot{x} &= y\\
\dot{y} &= a\,z\\
\dot{z} &= -z + \varepsilon\,y - y\,x^2 - b\,x
\end{aligned}
$$

- $x$: the height of the parcel above its resting place; $y$ its velocity; $z$ its acceleration, divided by $a$.
- $-b\,x$: the restoring push of the stable layer (the spring).
- $\varepsilon\,y - y\,x^2$: heat exchange that feeds the motion near the middle ($x^2 < \varepsilon$) and damps it far out, like the negative damping of a van der Pol oscillator.
- $-z$: the thermal lag. Without it the system would be second order and could not be chaotic.

Eliminating $y$ and $z$ gives one third-order equation for the height (our algebra):
$$x''' + x'' - a\,(\varepsilon - x^2)\,x' + a\,b\,x = 0.$$
The knob $a$ multiplies both the pumping and the spring, so it sets how hard the parcel is pushed relative to its thermal lag.

**dysts compared with the original.** dysts (class `MooreSpiegel`) uses $a = 10$, $b = 4$, $\varepsilon = 9$ and cites Moore and Spiegel [1, 12]. Moore and Spiegel wrote the equation with their own dimensionless numbers; how those map onto dysts' $a$, $b$, $\varepsilon$ needs checking against the paper.

## The parameter you control

$a$ scales the pumping and the restoring force together, with $b = 4$ and $\varepsilon = 9$ fixed. All rows are from our own sweeps:

| $a$ | What happens |
|---|---|
| 4–5.1 | Not chaotic in our sweep ($\lambda P < 0.05$). |
| ≈ 5.1 | Chaos sets in. The lab's automatic range started here, but the tuning measurement is biased at that end (−150 cents), so the knob starts higher. |
| 7.5 | Bottom of the knob, set by hand. |
| 10 | The dysts value, at 0.20 on the knob. |
| 13.70 | The chaotic_sound default, mid-knob. |
| 7.8–18.7 | Ten isolated periodic points on the 130-point table, each narrower than one table step (about 0.1 in $a$). |
| 19.95 | Top of the knob: periodic just above. |

Turning $a$ up shortens the swing: the period falls from 1.41 to 0.86 time units across the knob.

## Properties

- **Equilibrium:** only the origin. At the default its eigenvalues are about $-11.82$, $10.37$ and $0.45$ (ours): a saddle with a two-dimensional unstable side, which throws orbits outwards in every swing.
- **Symmetry:** $(x, y, z) \mapsto (-x, -y, -z)$. Up and down are equivalent.
- **Dissipation:** constant divergence $-1$: volumes shrink by a factor $e$ per time unit.
- **Lyapunov exponent:** 0.12 per time unit at the default (catalog), about 0.12 per swing. It ranges from 0.05 to 0.28 across the knob, highest near $a \approx 18.3$. dysts estimates 0.70 at $a = 10$, with its own time scaling of the estimate; we have not reconciled the two.
- **Dimension:** dysts lists a Kaplan–Yorke dimension of 2.32 at $a = 10$ [12].
- **Shilnikov chaos:** the equation belongs to a family (third-order equations with a single saddle-focus) in which Arneodo, Coullet and Tresser found chaos organized by Shilnikov's homoclinic mechanism [5, 6]. Whether their example is literally the Moore–Spiegel equation needs checking.
- **Starting point matters a little:** in our screening, different random starts at $a \approx 10.6$ settled on pitches up to 26 cents apart. The engine always starts on the catalog's attractor.

## History

Edward A. Spiegel worked on convection and pulsation in stars; Derek W. Moore was an applied mathematician working on fluids. Their 1966 paper in the *Astrophysical Journal*, "A thermally excited non-linear oscillator", reduced a parcel of fluid in a thermally relaxing, stratified layer to a third-order equation and found aperiodic oscillations in it [1]. The context was the irregular variability of some stars (needs checking: which stars the paper had in mind).

Lorenz had found the same kind of behaviour in a convection model three years earlier [9], but his paper was then little known outside meteorology. Moore and Spiegel's result is often listed among the independent early sightings of chaos in a simple differential equation (needs checking: whether they knew of Lorenz's work in 1966).

Baker, Moore and Spiegel returned to the oscillator in 1971 and studied its aperiodic behaviour in detail [2]. Marzec and Spiegel (1980) surveyed a family of ordinary differential equations with strange attractors that includes it [3]. In the early 1980s Arneodo, Coullet and Tresser used equations of this third-order kind to illustrate Shilnikov's theorem, which explains chaos near an orbit that leaves a saddle-focus and returns to it [5, 6]. Later the oscillator became a test bed for synchronizing chaos: Balmforth and Craster studied coupled Moore–Spiegel oscillators in 1997 [4], in the line of work that Pecora and Carroll had opened [13]. Spiegel is credited with the phrase "cosmic arrhythmias" for irregular astrophysical rhythms (needs checking).

## In chaotic_sound

The knob sweeps $a$ from 7.5 (set by hand) to 19.948. The default, 13.698, sits at $u = 0.498$; the dysts value 10 sits at $u = 0.20$. Times are in system units.

- **Tuning.** The app tunes on the peak centroid of $x$, whose prominence is 0.77 at the default and at least 0.32 across the range. At the default $P = 1.003$, so A4 runs about 441 time units per second. Measured tuning errors average −2.7 to −3.5 cents (worst single render 8.3 cents, over 6 starts × A2/A3/A4 × 44.1 and 48 kHz).
- **How the period moves.** $P$ falls from 1.414 at the bottom to 0.856 at the top (869 cents), with steps of up to 5.7% between neighbouring table points. With pitch lock off, the note is 5.95 semitones flat at the bottom of the knob and 2.7 semitones sharp at the top.
- **How chaotic it is.** $\lambda \approx 0.12$ per time unit at the default, about 0.12 per swing ($\lambda P \approx 0.12$): gentle chaos, so the tone is steady with a slow wobble. 92% of the 130 table points are chaotic.
- **Level.** $x$ and $y$ play at the normal RMS 0.25 everywhere. $z$, whose peaks reach 4 times its standard deviation, is held to 0.20 at the default (0.19 at worst).
- **Cost.** The fastest scale is short: at A4 and 48 kHz the engine takes 9 RK4 steps per sample (about 80 at C8), the most of any system in the catalog.
- **Coupling.** The default coupled variable is $y$. Its lock threshold is high, $\kappa \approx 8.5$ at the default (2.3–10.3 across the knob): a twin locks reliably only from a coupling knob of about 0.7. Through $x$, followers escape. Hostile drives into $y$ cause no safety resets.

## Sound notes

To be filled in after listening tests.

## References

1. Moore, D. W., & Spiegel, E. A. (1966). A thermally excited non-linear oscillator. *The Astrophysical Journal*, 143, 871–887. https://doi.org/10.1086/148562
2. Baker, N. H., Moore, D. W., & Spiegel, E. A. (1971). Aperiodic behaviour of a non-linear oscillator. *The Quarterly Journal of Mechanics and Applied Mathematics*, 24(4), 391–422. https://doi.org/10.1093/qjmam/24.4.391
3. Marzec, C. J., & Spiegel, E. A. (1980). Ordinary differential equations with strange attractors. *SIAM Journal on Applied Mathematics*, 38(3), 403–421. https://doi.org/10.1137/0138034
4. Balmforth, N. J., & Craster, R. V. (1997). Synchronizing Moore and Spiegel. *Chaos*, 7(4), 738–752. https://doi.org/10.1063/1.166272
5. Arneodo, A., Coullet, P., & Tresser, C. (1982). Oscillators with chaotic behavior: an illustration of a theorem by Shil'nikov. *Journal of Statistical Physics*, 27(1), 171–182. https://doi.org/10.1007/BF01011745
6. Shil'nikov, L. P. (1965). A case of the existence of a denumerable set of periodic motions. *Soviet Mathematics Doklady*, 6, 163–166.
7. Guckenheimer, J., & Holmes, P. (1983). *Nonlinear Oscillations, Dynamical Systems, and Bifurcations of Vector Fields*. Springer. https://doi.org/10.1007/978-1-4612-1140-2
8. Sprott, J. C. (2010). *Elegant Chaos: Algebraically Simple Chaotic Flows*. World Scientific. https://doi.org/10.1142/7183
9. Lorenz, E. N. (1963). Deterministic nonperiodic flow. *Journal of the Atmospheric Sciences*, 20(2), 130–141. https://doi.org/10.1175/1520-0469(1963)020<0130:DNF>2.0.CO;2
10. Pikovsky, A., Rosenblum, M., & Kurths, J. (2001). *Synchronization: A Universal Concept in Nonlinear Sciences*. Cambridge University Press. https://doi.org/10.1017/CBO9780511755743
11. Strogatz, S. H. (2024). *Nonlinear Dynamics and Chaos* (3rd ed.). CRC Press. https://doi.org/10.1201/9780429398490
12. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Code and metadata: https://github.com/GilpinLab/dysts
13. Pecora, L. M., & Carroll, T. L. (1990). Synchronization in chaotic systems. *Physical Review Letters*, 64(8), 821–824. https://doi.org/10.1103/PhysRevLett.64.821
