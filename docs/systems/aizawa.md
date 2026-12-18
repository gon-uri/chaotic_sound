<!-- Draft written by an AI agent; facts need human review before publishing. History checked against sources on 2026-12-18 (docs/systems/sources-check.md). Last updated: 2026-12-18 -->

# Aizawa attractor

> A ball of thread wound around a spindle: a point circles the vertical axis at a perfectly steady rate while it rides up and down chaotically, so the pitch is exact and only the loudness is wild.

## In plain words

Imagine a bead circling a vertical pole at exactly the same speed forever, like the hand of a clock. Its distance from the pole and its height are another matter: they swell, collapse and drift up and down without ever repeating. The picture is a sphere-like ball with a tube running through its axis, often drawn in glowing colours on posters of strange attractors.

The equations come from a study of what happens near a *torus* bifurcation, where steady circling meets a second, slower oscillation and the motion stops being regular. The mathematician William F. Langford wrote them down in 1984 to watch quasi-periodic motion break down into chaos, a question Ruelle and Takens had brought to the fore [2, 3, 13]. Despite the popular name, they do not come from Yoji Aizawa (see History).

For a musician: $x$ and $y$ are the bead's shadow on two walls. Their pitch is fixed by the circling and cannot wander at all, but their loudness breathes strongly and irregularly. $z$, the height, moves more slowly and more roughly.

## Equations

$$
\begin{aligned}
\dot{x} &= (z - b)\,x - d\,y\\
\dot{y} &= d\,x + (z - b)\,y\\
\dot{z} &= c + a\,z - \frac{z^3}{3} - (x^2 + y^2)(1 + e\,z) + f\,z\,x^3
\end{aligned}
$$

- In polar coordinates $x = r\cos\theta$, $y = r\sin\theta$ the first two lines become $\dot r = (z - b)\,r$ and $\dot\theta = d$ (our algebra): the angle turns at the constant rate $d = 3.5$, and the radius grows while $z > b$ and shrinks while $z < b$.
- $c + a z - z^3/3$: a cubic that, alone, would hold $z$ at one of its stable heights.
- $-(x^2 + y^2)(1 + e z)$: a wide orbit pulls $z$ down; $e$ makes the pull depend on the height.
- $f\,z\,x^3$: the only term that depends on the angle, through $\cos^3\theta$. It makes the motion a *periodically forced* two-variable system in disguise, forced at the turning rate.
- dysts values: $a = 0.95$, $b = 0.7$, $c = 0.6$, $d = 3.5$, $e = 0.25$, $f = 0.1$ [10].

## The parameter you control

$e$ sets how strongly a wide orbit pulls the height down, more so when $z$ is high. All rows are from our own sweeps:

| $e$ | What happens |
|---|---|
| below 0.127 | The motion depends on the direction of the sweep (hysteresis), so the knob stops here. |
| 0.127 | Bottom of the knob. |
| ≈ 0.148 | The strongest chaos, $\lambda \approx 0.18$ per time unit. |
| 0.143, 0.175, 0.184, 0.190, 0.197, 0.206 | Narrow periodic windows (single table points or a few). |
| 0.187 | The chaotic_sound default, mid-knob. |
| 0.221–0.240 | The one wide periodic window: the height settles into a repeating pattern. |
| 0.25 | The dysts value, at 0.99 on the knob; periodic just above, where the knob ends (0.2508). |

The pitch does not move at all: the turning rate $d$ does not depend on $e$.

## Properties

- **An exact pitch.** The angle turns at exactly $d$, so the period of $x$ and $y$ is $2\pi/d = 1.7952$ time units at every setting. The catalog's measured period agrees to all printed digits. No other system in chaotic_sound has this property.
- **Equilibria:** on the axis, at the heights where $c + a z - z^3/3 = 0$: about $z = 1.943$, $-0.838$ and $-1.105$ (ours). Off the axis, $\dot\theta = d \neq 0$, so there are none.
- **Symmetry:** none exact; the $f$ term breaks the rotation symmetry.
- **Dissipation:** the divergence is $2(z - b) + a - z^2 - e\,(x^2 + y^2) + f\,x^3$, which changes sign along the orbit.
- **Lyapunov exponent:** 0.11 per time unit at the default (catalog), about 0.19 per turn; dysts lists 0.13 at $e = 0.25$ and a Kaplan–Yorke dimension of 2.35 [10].
- **Loudness swells.** The peaks of $x$ vary a lot from turn to turn: their spread (standard deviation over mean) is 0.86 at the default (ours).

## History

The equations on this page are William F. Langford's. In a 1984 numerical study of torus bifurcations he started from the normal form of a *cusp–Hopf* bifurcation, where a steady state that starts to oscillate (a Hopf bifurcation) meets a cusp (where three steady states merge), truncated it, and added the small term $f\,z\,x^3$ to break its rotational symmetry, as a generic system would [2, 13]. As the parameters change, a steady state gives birth to a limit cycle, the cycle to a torus, and the torus finally breaks up into a strange attractor [13].

The name is another matter. The equations are widely known as the "Aizawa attractor", and dysts listed them under that name, citing a 1982 paper by Yoji Aizawa and Tatsuya Uezu of Kyoto University, with Langford as a second source [1, 10]. That paper is a short note on topological aspects of chaos and period-doubling cascades, and it studies a forced Lorenz system [1]. Fleurantin and Mireles James (2020) pointed out that the equations do not appear in Aizawa's work and called the name a misnomer [13]; in November 2026 dysts renamed its entry "Langford" for that reason [14]. The app still uses the familiar name.

That route to chaos mattered historically. Landau (1944) had pictured the onset of turbulence as a growing stack of independent frequencies [12]. Ruelle and Takens (1971) argued that such motion is fragile: near a flow with four independent frequencies there are arbitrarily small changes that produce a strange attractor [3]; Newhouse, Ruelle and Takens (1978) brought the number down to three [4]. "Arbitrarily small" is meant in the mathematician's sense: such changes exist, which does not make them likely in a given experiment [15]. Gollub and Swinney's experiment on fluid between rotating cylinders (1975) saw new frequencies appear one at a time and then, at a sharp threshold, broad-band noise: at odds with Landau's picture and consistent with the ideas of Ruelle and Takens [5]. Models like Langford's let mathematicians watch a torus break down on a computer [2, 13].

The attractor's wide fame is recent and visual. By the 2010s it was a favourite of attractor galleries, animators, 3D printers and generative artists, under Aizawa's name and with the parameter values used here [13, 16]. The earliest such page we could open, an attractor tutorial by Jürgen Meier, credits a 2011 blog post that is no longer online [16]. We could not find out who first put Aizawa's name on these equations, or why.

## In chaotic_sound

The knob sweeps $e$ from 0.1267 to 0.2508. The default, 0.1867, sits at $u = 0.483$; the dysts value 0.25 sits at $u = 0.99$. Times are in system units.

- **Tuning.** The app tunes on the peak centroid of $x$ (prominence 0.56 at the default, at least 0.35 across the range). $P = 2\pi/d = 1.7952$ everywhere, so A4 runs about 790 time units per second. Measured tuning errors are below 0.1 cent: the most accurate system in the catalog.
- **Pitch lock does nothing.** The period is the same at every knob position, so the note is the same with pitch lock on or off.
- **How chaotic it is.** $\lambda \approx 0.11$ per time unit at the default, about 0.19 per turn. 75% of the 130 table points are chaotic; the wide window at 0.221–0.240 is the main exception.
- **Level.** $x$ and $y$ are spiky in loudness (robust crest factor up to 3.7) and play at RMS 0.25 at the default, down to 0.21–0.23 at worst. $z$ always plays at 0.25.
- **Coupling.** The default coupled variable is $z$: its lock threshold is $\kappa \approx 1.0$ (0.5–1.3 across the knob), and twins lock at every coupling from 0.3 up. Through $x$ or $y$ followers lock from a lower threshold (0.6), but only for $\kappa$ between 3 and 10; at the strongest pulls (coupling knob above about 0.87) half of them stay apart. Hostile drives cause no safety resets on any variable.
- **Chaos box.** On the $x$ or $y$ section the gate rises exactly once per turn (interval spread 0.00), a perfect clock; on $z$ it rises about four times slower and irregularly.

## Sound notes

To be filled in after listening tests.

## References

1. Aizawa, Y., & Uezu, T. (1982). Topological aspects in chaos and in 2^k-period doubling cascade. *Progress of Theoretical Physics*, 67(3), 982–985. https://doi.org/10.1143/PTP.67.982
2. Langford, W. F. (1984). Numerical studies of torus bifurcations. In *Numerical Methods for Bifurcation Problems* (International Series of Numerical Mathematics, vol. 70, pp. 285–295). Birkhäuser. https://doi.org/10.1007/978-3-0348-6256-1_19
3. Ruelle, D., & Takens, F. (1971). On the nature of turbulence. *Communications in Mathematical Physics*, 20(3), 167–192. https://doi.org/10.1007/BF01646553
4. Newhouse, S., Ruelle, D., & Takens, F. (1978). Occurrence of strange Axiom A attractors near quasi periodic flows on T^m, m ≥ 3. *Communications in Mathematical Physics*, 64(1), 35–40. https://doi.org/10.1007/BF01940759
5. Gollub, J. P., & Swinney, H. L. (1975). Onset of turbulence in a rotating fluid. *Physical Review Letters*, 35(14), 927–930. https://doi.org/10.1103/PhysRevLett.35.927
6. Hopf, E. (1942). Abzweigung einer periodischen Lösung von einer stationären Lösung eines Differentialsystems. *Berichte der Mathematisch-Physischen Klasse der Sächsischen Akademie der Wissenschaften zu Leipzig*, 94, 1–22.
7. Kuznetsov, Yu. A. (2004). *Elements of Applied Bifurcation Theory* (3rd ed.). Springer. https://doi.org/10.1007/978-1-4757-3978-7
8. Guckenheimer, J., & Holmes, P. (1983). *Nonlinear Oscillations, Dynamical Systems, and Bifurcations of Vector Fields*. Springer. https://doi.org/10.1007/978-1-4612-1140-2
9. Strogatz, S. H. (2024). *Nonlinear Dynamics and Chaos* (3rd ed.). CRC Press. https://doi.org/10.1201/9780429398490
10. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Code and metadata: https://github.com/GilpinLab/dysts
11. Pikovsky, A., Rosenblum, M., & Kurths, J. (2001). *Synchronization: A Universal Concept in Nonlinear Sciences*. Cambridge University Press. https://doi.org/10.1017/CBO9780511755743
12. Landau, L. D. (1944). On the problem of turbulence. *Doklady Akademii Nauk SSSR*, 44, 339–342.
13. Fleurantin, E., & Mireles James, J. D. (2020). Resonant tori, transport barriers, and chaos in a vector field with a Neimark–Sacker bifurcation. *Communications in Nonlinear Science and Numerical Simulation*, 85, 105226. https://doi.org/10.1016/j.cnsns.2020.105226 (preprint: arXiv:1905.08828)
14. Gilpin, W. (2026, November 7). Rename Aizawa to Langford and correct its citation [commit 620eaf2]. *dysts*, GitHub. https://github.com/GilpinLab/dysts/commit/620eaf28e62ec5ec81f15abc7291f5600c675a4b
15. Cross, M. C. (n.d.). Ruelle–Takens theorem (Chapter 21 of lecture notes on chaos). California Institute of Technology. https://www.its.caltech.edu/~mcc/Chaos_Course/Lesson21/RTN.pdf
16. Meier, J. (n.d.). 2.2 Aizawa Attraktor. In *Attraktoren* (tutorial for Cinema 4D plugins). http://www.3d-meier.de/tut19/Seite3.html (archived since 2017)

## Sources

The history and the attributions on this page were checked in December 2026 against the works below. The note after each one says what we could read.

- Aizawa, Y., & Uezu, T. (1982). Topological aspects in chaos and in 2^k-period doubling cascade. *Progress of Theoretical Physics*, 67(3), 982–985. https://doi.org/10.1143/PTP.67.982 (abstract)
- Langford, W. F. (1984). Numerical studies of torus bifurcations. In *Numerical Methods for Bifurcation Problems* (International Series of Numerical Mathematics, vol. 70, pp. 285–295). Birkhäuser. https://doi.org/10.1007/978-3-0348-6256-1_19 (catalogue record)
- Fleurantin, E., & Mireles James, J. D. (2020). Resonant tori, transport barriers, and chaos in a vector field with a Neimark–Sacker bifurcation. *Communications in Nonlinear Science and Numerical Simulation*, 85, 105226. https://doi.org/10.1016/j.cnsns.2020.105226 (full text)
- Gilpin, W. (2026, November 7). Rename Aizawa to Langford and correct its citation [commit 620eaf2]. *dysts*, GitHub. https://github.com/GilpinLab/dysts/commit/620eaf28e62ec5ec81f15abc7291f5600c675a4b (full text)
- Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. https://github.com/GilpinLab/dysts (excerpt)
- Ruelle, D., & Takens, F. (1971). On the nature of turbulence. *Communications in Mathematical Physics*, 20(3), 167–192. https://doi.org/10.1007/BF01646553 (full text)
- Newhouse, S., Ruelle, D., & Takens, F. (1978). Occurrence of strange Axiom A attractors near quasi periodic flows on T^m, m ≥ 3. *Communications in Mathematical Physics*, 64(1), 35–40. https://doi.org/10.1007/BF01940759 (catalogue record)
- Cross, M. C. (n.d.). Ruelle–Takens theorem (Chapter 21 of lecture notes on chaos). California Institute of Technology. https://www.its.caltech.edu/~mcc/Chaos_Course/Lesson21/RTN.pdf (excerpt)
- Gollub, J. P., & Swinney, H. L. (1975). Onset of turbulence in a rotating fluid. *Physical Review Letters*, 35(14), 927–930. https://doi.org/10.1103/PhysRevLett.35.927 (abstract)
- Wikipedia contributors. Landau–Hopf theory of turbulence. *Wikipedia*. https://en.wikipedia.org/wiki/Landau%E2%80%93Hopf_theory_of_turbulence (full text)
- Meier, J. (n.d.). 2.2 Aizawa Attraktor. In *Attraktoren*. http://www.3d-meier.de/tut19/Seite3.html (full text)
