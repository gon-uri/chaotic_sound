<!-- Draft written by an AI agent; facts need human review before publishing. History checked against sources on 2026-12-18 (docs/systems/sources-check.md). Last updated: 2026-12-18 -->

# Moore–Spiegel oscillator

> A small parcel of fluid on a spring bobs through a layer that is unstable to convection, trading heat with its surroundings: a toy model for pulsating stars, and one of the earliest equations seen to oscillate forever without repeating.

## In plain words

Picture a small parcel of fluid, wrapped in a thin membrane and tied to a spring, inside a layer of fluid whose temperature changes with height. The spring pulls it back towards its resting place, so it bobs up and down like a weight on a spring. But the parcel also trades heat with its surroundings, slowly, and in the middle of the layer, where the fluid is unstable to convection, that lagging exchange makes each swing a little bigger than the last: the swings grow. Above and below, the layer is stable and takes the energy back out. Derek Moore and Edward Spiegel built this toy in 1966 to show how heat exchange can drive oscillations, a process at work in pulsating stars, and to see what the oscillations do once they grow large [1].

The answer surprised them: in a band of settings the parcel never settles into a repeating swing. Each bob is a little different from the last, and a tiny disturbance eventually changes the motion completely, so it cannot be predicted far ahead [1, 2]. They suggested that this might be why some variable stars pulse irregularly [1].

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
- $-b\,x$: the pull of the spring.
- $\varepsilon\,y - y\,x^2$: the push of the unstable middle of the layer, which feeds the motion near the middle ($x^2 < \varepsilon$) and damps it farther out, where the layer is stable, like the negative damping of a van der Pol oscillator (our reading).
- $-z$: the thermal lag, the parcel's slow heat exchange; Moore and Spiegel took its cooling time as the unit of time [1]. Without it the system would be second order and could not be chaotic.

Eliminating $y$ and $z$ gives one third-order equation for the height (our algebra):
$$x''' + x'' - a\,(\varepsilon - x^2)\,x' + a\,b\,x = 0.$$
The knob $a$ multiplies both the pumping and the spring, so it sets how hard the parcel is pushed relative to its thermal lag.

**dysts compared with the original.** dysts (class `MooreSpiegel`) uses $a = 10$, $b = 4$, $\varepsilon = 9$ and cites Moore and Spiegel [1, 12]. Moore and Spiegel wrote the equation as $z''' + z'' + (T - R + R\,z^2)\,z' + T\,z = 0$, with time in units of the cooling time and height in units of the half-thickness of the unstable layer [1]. $R$ is the squared ratio of the cooling time to the free-fall time under buoyancy (they likened it to the Rayleigh number times the Prandtl number), and $T$ the squared ratio of the cooling time to the free period of the spring. Scaling the height by $\sqrt{b + \varepsilon}$ turns their equation into the dysts form with $T = a\,b$ and $R = a\,(b + \varepsilon)$ (our algebra). The dysts values give $T = 40$, $R = 130$; the chaotic_sound default gives $T \approx 54.8$, $R \approx 178$. So the knob $a$ moves along a line of fixed $T/R = 4/13$. Moore and Spiegel found aperiodic solutions at $R = 100$ for $T$ from 26 up to just below 40, and none for $R$ below about 11 [1].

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

- **Equilibrium:** only the origin. At the default its eigenvalues are about $-11.82$, $10.37$ and $0.45$ (ours): a saddle with a two-dimensional unstable side, which throws orbits outwards in every swing. The eigenvalues stay real across the whole knob (ours), so here the origin is a plain saddle, not a saddle-focus. In Moore and Spiegel's linear theory the origin becomes a saddle-focus, an outward spiral (their "overstability"), only when the spring is strong enough compared with the buoyancy [1].
- **Symmetry:** $(x, y, z) \mapsto (-x, -y, -z)$. Up and down are equivalent.
- **Dissipation:** constant divergence $-1$: volumes shrink by a factor $e$ per time unit.
- **Lyapunov exponent:** 0.12 per time unit at the default (catalog), about 0.12 per swing. It ranges from 0.05 to 0.28 across the knob, highest near $a \approx 18.3$. dysts estimates 0.70 at $a = 10$, with its own time scaling of the estimate; we have not reconciled the two.
- **Dimension:** dysts lists a Kaplan–Yorke dimension of 2.32 at $a = 10$ [12].
- **Where the irregularity comes from:** Moore and Spiegel traced it to orbits that pass close to the unstable origin, where neighbouring orbits part ways [1]. Arneodo, Coullet and Tresser later proved chaos organized by Shilnikov's mechanism, an orbit that leaves a saddle-focus and spirals back into it, in a family of third-order oscillators [5, 6]. Their paper cites Moore and Spiegel, but the system that bears their names, $x''' = a\,x - b\,x' - c\,x'' - x^3$, has a cubic force instead of the $x^2 x'$ term [15], and at the settings used here the Moore–Spiegel origin is not a saddle-focus, so the theorem does not apply directly.
- **Starting point matters a little:** in our screening, different random starts at $a \approx 10.6$ settled on pitches up to 26 cents apart. The engine always starts on the catalog's attractor.

## History

In 1966 Edward A. Spiegel was in the physics department of New York University and worked on convection and radiation in stars; Derek W. Moore, an applied mathematician trained in fluid dynamics at Cambridge, was a research fellow at the Goddard Institute for Space Studies in New York [1, 16]. Moore had also been a jazz clarinettist and tenor saxophonist in his Cambridge days [16]. Their paper in the *Astrophysical Journal*, "A thermally excited non-linear oscillator", set out to explain *overstability*: in a fluid that is unstable to convection but also has a restoring force (rotation, a magnetic field, or compressibility), heat exchange can turn the motion into growing oscillations [1]. They modelled it with a small fluid element on a spring in a stratified layer, cooling by radiation, and obtained a third-order equation with two parameters. Integrating it numerically, they found relaxation oscillations and, in a band of parameters, solutions with no recognizable period, even over runs of a thousand cooling times; adding a tiny random disturbance changed the later solution completely [1]. They suggested that such behaviour might explain irregular variable stars, in particular the semiregular variables [1].

Lorenz had found the same kind of behaviour in a convection model three years earlier [9]. Moore and Spiegel's paper does not cite it; colleagues later said that Spiegel had come upon chaos at about the same time as Lorenz [17].

Baker, Moore and Spiegel returned to the oscillator in 1971: they computed its periodic solutions, found when these become unstable, and took that instability to be the cause of the aperiodic behaviour [2]. Marzec and Spiegel (1980) placed it in a family of third-order equations, a particle moving in a potential whose shape changes slowly in time, which also contains the Lorenz equations, and tied its aperiodicity to a strange attractor [3]. In the early 1980s Arneodo, Coullet and Tresser, citing Moore and Spiegel among others, used third-order oscillators to illustrate Shilnikov's theorem, which explains chaos near an orbit that leaves a saddle-focus and returns to it [5, 6]. Later the oscillator became a test bed for synchronizing chaos: Balmforth and Craster (1997) studied its bifurcations and how one copy can drive another into step [4], in the sense that Pecora and Carroll had introduced [13]. Spiegel, who later moved to Columbia University [17], gave the title "Cosmic arrhythmias" to a 1985 review in a book on chaos in astrophysics [14].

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
4. Balmforth, N. J., & Craster, R. V. (1997). Synchronizing Moore and Spiegel. *Chaos*, 7(4), 738–752. https://doi.org/10.1063/1.166271
5. Arneodo, A., Coullet, P., & Tresser, C. (1982). Oscillators with chaotic behavior: an illustration of a theorem by Shil'nikov. *Journal of Statistical Physics*, 27(1), 171–182. https://doi.org/10.1007/BF01011745
6. Shil'nikov, L. P. (1965). A case of the existence of a denumerable set of periodic motions. *Soviet Mathematics Doklady*, 6, 163–166.
7. Guckenheimer, J., & Holmes, P. (1983). *Nonlinear Oscillations, Dynamical Systems, and Bifurcations of Vector Fields*. Springer. https://doi.org/10.1007/978-1-4612-1140-2
8. Sprott, J. C. (2010). *Elegant Chaos: Algebraically Simple Chaotic Flows*. World Scientific. https://doi.org/10.1142/7183
9. Lorenz, E. N. (1963). Deterministic nonperiodic flow. *Journal of the Atmospheric Sciences*, 20(2), 130–141. https://doi.org/10.1175/1520-0469(1963)020<0130:DNF>2.0.CO;2
10. Pikovsky, A., Rosenblum, M., & Kurths, J. (2001). *Synchronization: A Universal Concept in Nonlinear Sciences*. Cambridge University Press. https://doi.org/10.1017/CBO9780511755743
11. Strogatz, S. H. (2024). *Nonlinear Dynamics and Chaos* (3rd ed.). CRC Press. https://doi.org/10.1201/9780429398490
12. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Code and metadata: https://github.com/GilpinLab/dysts
13. Pecora, L. M., & Carroll, T. L. (1990). Synchronization in chaotic systems. *Physical Review Letters*, 64(8), 821–824. https://doi.org/10.1103/PhysRevLett.64.821
14. Spiegel, E. A. (1985). Cosmic arrhythmias. In *Chaos in Astrophysics* (pp. 91–135). Springer Netherlands. https://doi.org/10.1007/978-94-009-5468-7_3
15. Weisstein, E. W. (n.d.). Arneodo–Coullet–Tresser system. *MathWorld*, Wolfram Research. https://mathworld.wolfram.com/Arneodo-Coullet-TresserSystem.html
16. Batten, P. (2009). Emeritus Professor Derek Moore (Applied Mathematics) [obituary, first published in *The Guardian*, 22 December 2008]. Imperial College London. https://www.imperial.ac.uk/news/53754/emeritus-professor-derek-moore-applied-mathematics/
17. Woods Hole Oceanographic Institution. (2020). Edward Spiegel [obituary]. https://www.whoi.edu/who-we-are/about-us/people/obituary/edward-spiegel/

## Sources

The history and the attributions on this page were checked in December 2026 against the works below. The note after each one says what we could read.

- Moore, D. W., & Spiegel, E. A. (1966). A thermally excited non-linear oscillator. *The Astrophysical Journal*, 143, 871–887. https://doi.org/10.1086/148562 (full text)
- Baker, N. H., Moore, D. W., & Spiegel, E. A. (1971). Aperiodic behaviour of a non-linear oscillator. *The Quarterly Journal of Mechanics and Applied Mathematics*, 24(4), 391–422. https://doi.org/10.1093/qjmam/24.4.391 (abstract)
- Marzec, C. J., & Spiegel, E. A. (1980). Ordinary differential equations with strange attractors. *SIAM Journal on Applied Mathematics*, 38(3), 403–421. https://doi.org/10.1137/0138034 (abstract)
- Balmforth, N. J., & Craster, R. V. (1997). Synchronizing Moore and Spiegel. *Chaos*, 7(4), 738–752. https://doi.org/10.1063/1.166271 (full text)
- Arneodo, A., Coullet, P., & Tresser, C. (1982). Oscillators with chaotic behavior: an illustration of a theorem by Shil'nikov. *Journal of Statistical Physics*, 27(1), 171–182. https://doi.org/10.1007/BF01011745 (catalogue record)
- Weisstein, E. W. (n.d.). Arneodo–Coullet–Tresser system. *MathWorld*, Wolfram Research. https://mathworld.wolfram.com/Arneodo-Coullet-TresserSystem.html (full text)
- Lorenz, E. N. (1963). Deterministic nonperiodic flow. *Journal of the Atmospheric Sciences*, 20(2), 130–141. https://doi.org/10.1175/1520-0469(1963)020<0130:DNF>2.0.CO;2 (catalogue record)
- Pecora, L. M., & Carroll, T. L. (1990). Synchronization in chaotic systems. *Physical Review Letters*, 64(8), 821–824. https://doi.org/10.1103/PhysRevLett.64.821 (catalogue record)
- Spiegel, E. A. (1985). Cosmic arrhythmias. In *Chaos in Astrophysics* (pp. 91–135). Springer Netherlands. https://doi.org/10.1007/978-94-009-5468-7_3 (catalogue record)
- Batten, P. (2009). Emeritus Professor Derek Moore (Applied Mathematics) [obituary, first published in *The Guardian*, 22 December 2008]. Imperial College London. https://www.imperial.ac.uk/news/53754/emeritus-professor-derek-moore-applied-mathematics/ (full text)
- Woods Hole Oceanographic Institution. (2020). Edward Spiegel [obituary]. https://www.whoi.edu/who-we-are/about-us/people/obituary/edward-spiegel/ (full text)
- Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. https://github.com/GilpinLab/dysts (excerpt)
