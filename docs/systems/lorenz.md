<!-- Draft written by an AI agent; facts need human review before publishing. History checked against sources on 2026-12-18 (docs/systems/sources-check.md). Last updated: 2026-12-18 -->

# Lorenz system

> Three short equations for a heated fluid that never repeats itself: the system most often linked to the "butterfly effect".

## In plain words

Picture a pan of water heated from below. Warm water rises, cool water sinks, and the fluid turns over in slow rolls. In 1963 the meteorologist Edward Lorenz boiled this picture down to three numbers: how fast the roll turns, how much warmer the rising side is than the sinking side, and how far the temperature from bottom to top departs from a straight line. With enough heating the roll never settles: it turns one way for a while, flips, turns the other way, and no two stretches are ever the same.

Plotted in 3D, the motion traces two looping "wings". The path circles one wing a few times, crosses to the other, and keeps going. Nothing in it is random, yet two starts that differ by a hair soon go completely different ways. Think of a player who keeps circling a short riff and then, without warning, switches to its mirror image: the loops give a pulse, the switches can't be predicted.

## Equations

$$
\begin{aligned}
\dot{x} &= \sigma\,(y - x)\\
\dot{y} &= x\,(\rho - z) - y\\
\dot{z} &= x\,y - \beta\,z
\end{aligned}
$$

- $x$ is proportional to the strength of the convective roll; its sign gives the direction of turning.
- $y$ is proportional to the temperature difference between rising and sinking fluid.
- $z$ is proportional to how far the vertical temperature profile departs from a straight line.
- $\sigma = 10$: the Prandtl number (viscosity over heat diffusivity).
- $\rho = 28$: the Rayleigh number over its value at the onset of convection, i.e. how hard the layer is heated.
- $\beta = 2.667$: a geometric factor set by the width-to-height ratio of the rolls.

**dysts vs. the original.** The form is exactly that of Lorenz (1963) [1], who wrote $X, Y, Z$ and $\sigma, r, b$. dysts [18] uses $\beta = 2.667$ instead of $8/3 \approx 2.6667$, which shifts the landmarks below only slightly (the Hopf value moves from 24.737 to 24.739). Keeping only three Fourier modes is a drastic simplification: the model is the classic paradigm of chaos, but Lorenz himself warned that, in view of the extreme truncation, its solutions cannot be expected to resemble real convection once the convection is strong [1].

## The parameter you control

$\rho$ is the heating knob. Classical landmarks for $\sigma = 10$, $\beta = 8/3$ [3, 7, 13]:

| $\rho$ | What happens |
|---|---|
| $< 1$ | The fluid stays still: every trajectory goes to the origin. |
| $1$ | Convection starts (pitchfork bifurcation): two steady rolls $C^\pm$ appear and are stable. |
| $\approx 13.93$ | A "homoclinic explosion" creates a non-attracting chaotic set: trajectories wander chaotically, then settle onto a steady roll (transient chaos). |
| $\approx 24.06$ | A chaotic attractor appears, coexisting with the still-stable steady rolls. |
| $\approx 24.74$ | $\rho_H = \sigma(\sigma+\beta+3)/(\sigma-\beta-1)$: the rolls lose stability in a subcritical Hopf bifurcation; chaos is the only attractor left. |
| $24.8$–$69.45$ | The range of the chaotic_sound knob, ending just below the window at 69.72. Its default, 48.03, sits near the middle; Lorenz's classical value 28 sits near the bottom. |
| $69.72$–$69.84$, $71.41$–$71.52$ | Two of many thin periodic windows (stable orbits of period 8 and 4 in symbolic terms) [13]. |
| $\approx 99.5$–$100.8$, $\approx 146$–$166$ | Wider periodic windows, with period-doubling cascades at their lower edges [3, 13]. |
| above $\approx 229$ | Published tables list a stable periodic orbit throughout, up to $\rho = 10\,000$ [13]. |

Above 24.74 chaos is the rule, but many periodic windows, most extremely thin, are scattered through it [13]. Turning $\rho$ up also makes the attractor bigger (the wing centres sit at $z = \rho - 1$) and the loops faster.

## Properties

- **Attractor:** a two-lobed strange attractor; Kaplan–Yorke dimension ≈ 2.06 (Sprott [10]; dysts lists 2.08), correlation dimension ≈ 2.05 [11]. Smale's 14th problem [9] asked whether the equations really behave like the idealized "geometric Lorenz attractor", and so have a genuine strange attractor. Warwick Tucker's computer-assisted proof, published in full in 2002 for the classical parameters ($\sigma = 10$, $\beta = 8/3$, $\rho = 28$), answered yes and showed that the attractor survives small changes to the equations [8].
- **Equilibria:** the origin (a saddle) and $C^\pm = (\pm\sqrt{\beta(\rho-1)},\ \pm\sqrt{\beta(\rho-1)},\ \rho-1)$, at $\rho = 28$ unstable saddle-foci spinning at ≈ 10.2 rad per time unit.
- **Symmetry:** $(x,y,z)\mapsto(-x,-y,z)$; the attractor as a whole is symmetric.
- **Dissipation:** constant divergence $-(\sigma+1+\beta) \approx -13.67$: volumes shrink about a millionfold per time unit, so transients die fast.
- **Lyapunov exponents:** $(0.906,\ 0,\ -14.57)$ (Sprott [10]); dysts estimates $(1.09,\ 0.03,\ -14.9)$ and, separately, $\lambda_{\max} \approx 0.892$.
- **Phase coherence:** mixed, which matters for pitch. Random wing switching smears the spectra of $x$ and $y$; $z$ rises and falls once per loop on either wing, so its peak is much sharper. Pikovsky and co-workers contrasted Lorenz with the more coherent Rössler system and defined a phase from the projection $(\sqrt{x^2+y^2},\, z)$ [12].
- **Boundedness:** all trajectories enter a bounded ellipsoid [1], so integration is safe. On the attractor $z$ stays positive (mean ≈ 23.5 at $\rho = 28$).

## History

Edward Norton Lorenz (1917–2008) was a meteorologist at MIT [23]. In the late 1950s he ran a 12-variable weather model on a Royal McBee LGP-30, a desk-sized vacuum-tube computer [6, 22]. One day he restarted a run from a printout that showed three decimals while the machine kept six (0.506 instead of 0.506127, in the usual telling [23]). After about two simulated months the new run bore no resemblance to the old one [6, 22]. The episode is often dated to 1961, but Lorenz described the effect at a symposium in Tokyo in November 1960 [6], and a 2024 history places the run in 1959 [22].

Seeking a simpler system with this behaviour, in 1961 Lorenz looked at a seven-mode convection model by his colleague Barry Saltzman [2, 22]. In one solution that refused to settle down, four of the seven variables soon became very small; Lorenz kept the other three [1, 22]. *Deterministic Nonperiodic Flow* (1963) [1] showed sensitivity to tiny changes in the starting point, motion on a thin, infinitely layered set, and a simple one-dimensional map linking successive maxima of $z$. Its conclusion: forecasting the sufficiently distant future is impossible in practice. The paper thanks Ellen Fetter for the numerical computations [1]; before her, Margaret Hamilton, later head of the team that wrote Apollo's on-board flight software, had programmed the LGP-30 for Lorenz [6].

Recognition was slow: outside meteorology the paper was cited only three times in its first decade [23]. In a 1963 paper Lorenz quoted an unnamed meteorologist: if the theory were right, one flap of a sea gull's wings would be enough to change the weather forever [4]. The butterfly arrived on 29 December 1972, at the AAAS meeting in Washington, D.C., when the session convener, the meteorologist Philip Merilees, chose the title of Lorenz's talk: *Predictability: Does the Flap of a Butterfly's Wings in Brazil Set Off a Tornado in Texas?* [5, 23]. That talk drew on Lorenz's 1969 study of flows with many scales of motion [20] rather than on the three-variable model, a distinction the popular story usually skips [21].

Li and Yorke's 1975 paper *Period three implies chaos* is usually credited with giving the word "chaos" its mathematical sense [15]; the same year Haken showed that the equations of an idealized single-mode laser are equivalent to Lorenz's [16]. In music, Diana Dabby used pairs of nearby Lorenz trajectories to generate variations of existing pieces [17].

## In chaotic_sound

Numbers are in the system's own time units.

- **What you hear:** by default $z$, the most pitched variable. The app finds $z$'s strongest spectral peak and takes its period $P$ at the peak's power-weighted centre (the "peak centroid"). A chaotic peak is broad and lumpy; the centroid averages over the lumps, so it is steadier than the single highest point. $z$ rises and falls once per loop on either wing, so its peak stands out (prominence 0.30–0.52 across the range, 0.43 at the default). $x$ and $y$ are dominated by the slow, random switching between wings and are barely pitched (prominence 0.01–0.09). Your note is played with time scale $k = P\cdot f_0$: at the default $P = 0.549$, so for A4 = 440 Hz the equations run at about 241 time units per second.
- **Knob range:** $\rho$ from 24.8 to 69.45. The default is 48.03, with the knob at 0.52, near the middle, so you can turn it both ways. Lorenz's classical 28, which is also dysts' value, is kept only as a reference: the app measures its reference time scale there ($z$'s mean time between maxima, 0.752), and the knob still reaches it at about 0.07. The default is the chaotic point nearest the middle of the first range the app selected, 24.8–71.26. A second, more accurate pass later lowered the top to 69.45 but kept the default, which is why the knob sits at 0.52 rather than 0.5. So a fresh box does not start on Lorenz's famous picture: at 48 the attractor is larger (the wing centres sit at $z = \rho - 1 = 47$) and its loops are faster.
- **Pitch drift:** $P$ falls steadily as $\rho$ rises, from 0.831 at the bottom to 0.4465 at the top: a factor of 1.86, about 10.8 semitones. The curve is smooth (neighbouring table points differ by at most 1.1%). At $\rho = 28$ it is 0.764; dysts lists a period of 1.50, nearly twice that (about an octave lower). We tune to the faster loop of $z$ because it carries the clearest peak. Pitch lock compensates for the drift, so the note stays put and only the timbre changes. Without it, the period stays at the default's 0.549, so the note is exact only at the default: it is about 7.2 semitones flat at the bottom (5.5 flat at $\rho = 28$) and 3.6 semitones sharp at the top.
- **How chaotic it is:** at $\rho = 28$ the lab measures $\lambda \approx 0.90$–0.93 per time unit (four runs), in line with dysts (0.892) and Sprott (0.906, for $\beta = 8/3$). At the default $\lambda \approx 1.25$ (the table points around it scatter between 1.18 and 1.32): nearby trajectories separate by a factor $e$ every 0.8 time units, about 1.5 loops. Across the range $\lambda$ grows from 0.79 at the bottom to about 1.4 at the top, but the loops shorten at nearly the same rate. So the divergence per loop, $\lambda P$, stays between 0.62 and 0.72 at all but one of the 130 table points. The exception, 0.48 at $\rho \approx 64.56$, sits right beside a periodic window.
- **Periodic windows:** all 130 points of the app's table (0.35 apart) are chaotic, so the catalog reports 100% chaos and no windows. Windows do exist, but they are far thinner than that spacing. Hao and co-workers list many in this stretch, for example 58.700–58.715 and 64.895–64.898 [13]; they used $\beta = 8/3$, and their list is not exhaustive and starts only at $\rho = 28$. Spot checks for this page (steps of 0.01 in $\rho$, refined around each hit) found five windows inside the range: 58.69–58.71, 59.23–59.25, 64.565–64.571, 64.888–64.894 and 67.479–67.481. The first and fourth lie within 0.01 of the published ones. Together the five cover about 0.06 of the 44.6-wide range, about 0.1% of the knob's travel; the widest is 0.05%. In a window the motion settles onto a loop that repeats exactly after several turns, so the spectrum turns into sharp lines, including undertones below the note. In four of the five, the strongest line moves 3 semitones or more below the note. Pitch lock does not see the windows (its table runs smoothly across them), so the box's time scale stays put. A sweep crosses them almost at once: during a 10-second sweep of the whole range, the widest takes about 5 ms, roughly one cycle of A3. So you should hear one only by parking the knob inside it (for example at about 0.759, for 58.70).
- **Where the range starts:** the app only searched from 24.8 up (its explored range is 24.8–80), so the bottom of the knob is simply the edge of the search. That edge was set by hand just above $\rho_H \approx 24.74$, the value where the steady rolls lose their stability. Below it they are stable: from 24.06 to 24.74 they coexist with the chaos, and below 24.06 any chaos is only a transient that ends on a roll. A box turned down there could fall onto a steady roll, a fixed point that the app's DC blocker turns into silence. At 24.8 the chaos is already fully developed: $\lambda = 0.79$, or 0.66 per loop.
- **Where it stops:** at a periodic window, 69.72–69.84 (period 8 in the symbolic terms of [13]). There the measured period is about 31% longer than just below it (0.584 against 0.447): the strongest spectral line jumps, and pitch lock would glitch if it tried to follow (the app's limit is 15% between neighbouring points). The first sweep (points 0.23 apart) stepped over this window. It stopped at 71.26, just below a 32% jump at 71.49, inside the next published window, 71.41–71.52 [13]. The table pass, with fewer points (0.36 apart) but longer runs, then landed a point at 69.81, inside the 69.72 window, and pulled the top back to the last point before it, 69.45.
- **What did not limit it:** the motion stays bounded everywhere (every trajectory is trapped inside an ellipsoid [1]) and stationary. Turning the knob up or down leads to the same sound (a two-way sweep found no hysteresis). $z$ stays pitched everywhere: its prominence is lowest at the top, 0.30, still well above the 0.15 floor. And $P$ changes smoothly (at most 1.1% between neighbouring points, against the 15% limit).
- **Level:** the app plays every box at the same RMS level (0.25) unless its robust peak (the level the signal stays under 99.9% of the time) would pass 0.8. Lorenz's variables are not spiky: their robust peaks are at most 3.0 standard deviations, below the 3.2 at which that limit starts. So $x$, $y$ and $z$ all play at the standard level.
- **No route:** Lorenz has a period-doubling cascade too ($\rho$ from about 314 down to 215), but before it a symmetry-breaking bifurcation splits the symmetric loop into two mirror-image loops, and the box would pick one of them by chance, so its box has no Range switch (our own scan).

## Sound notes

To be filled in after listening tests (Phase 1).

Hypotheses, to be tested:

- *Hypothesis:* $z$ should sound clearly pitched but slightly unsteady, while $x$ and $y$ (prominence 0.01–0.09) should sound like a rumbling, barely pitched texture whose polarity flips at random moments. $z$ may sound a little less pitched near the top, where its prominence falls to 0.30 (0.47 at the bottom).
- *Hypothesis:* with pitch lock on, turning $\rho$ up should change the timbre more than the roughness, since the divergence per cycle stays near 0.6–0.7 throughout. With it off, bottom to top raises the pitch about 11 semitones (from about 7 below the default's note to 3.6 above) and the divergence per second about 1.8×.
- *Hypothesis:* parking the knob inside one of the thin windows (for example 58.69–58.71, knob ≈ 0.759) should snap the sound to a steady tone with undertones, since the pattern repeats only every few loops. A sweep should cross the windows unheard.

## References

1. Lorenz, E. N. (1963). Deterministic nonperiodic flow. *Journal of the Atmospheric Sciences*, 20(2), 130–141. https://doi.org/10.1175/1520-0469(1963)020<0130:DNF>2.0.CO;2
2. Saltzman, B. (1962). Finite amplitude free convection as an initial value problem—I. *Journal of the Atmospheric Sciences*, 19(4), 329–341. https://doi.org/10.1175/1520-0469(1962)019<0329:FAFCAA>2.0.CO;2
3. Sparrow, C. (1982). *The Lorenz Equations: Bifurcations, Chaos, and Strange Attractors*. Applied Mathematical Sciences 41. Springer. https://doi.org/10.1007/978-1-4612-5767-7
4. Lorenz, E. N. (1963). The predictability of hydrodynamic flow. *Transactions of the New York Academy of Sciences*, 25(4), 409–432. https://doi.org/10.1111/j.2164-0947.1963.tb01464.x
5. Lorenz, E. N. (1993). *The Essence of Chaos*. University of Washington Press. (Appendix 1 reprints the 1972 AAAS talk.)
6. Sokol, J. (2019, May 20). The hidden heroines of chaos. *Quanta Magazine*. https://www.quantamagazine.org/hidden-heroines-of-chaos-ellen-fetter-and-margaret-hamilton-20190520/
7. Strogatz, S. H. (2024). *Nonlinear Dynamics and Chaos* (3rd ed.), ch. 9. Chapman and Hall/CRC. https://doi.org/10.1201/9780429398490
8. Tucker, W. (2002). A rigorous ODE solver and Smale's 14th problem. *Foundations of Computational Mathematics*, 2(1), 53–117. https://doi.org/10.1007/s002080010018
9. Smale, S. (1998). Mathematical problems for the next century. *The Mathematical Intelligencer*, 20(2), 7–15. https://doi.org/10.1007/BF03025291
10. Sprott, J. C. Lyapunov exponent spectrum software (values for the Lorenz attractor). https://sprott.physics.wisc.edu/chaos/lespec.htm
11. Grassberger, P., & Procaccia, I. (1983). Measuring the strangeness of strange attractors. *Physica D*, 9(1–2), 189–208. https://doi.org/10.1016/0167-2789(83)90298-1
12. Pikovsky, A., Rosenblum, M., Osipov, G., & Kurths, J. (1997). Phase synchronization of chaotic oscillators by external driving. *Physica D*, 104(3–4), 219–238. https://doi.org/10.1016/S0167-2789(96)00301-6
13. Hao, B.-L., Liu, J.-X., & Zheng, W.-M. (1998). Symbolic dynamics analysis of the Lorenz equations. *Physical Review E*, 57(5), 5378–5396. https://doi.org/10.1103/PhysRevE.57.5378 (arXiv:chao-dyn/9710014)
14. Siegfried, T. (2013, September 16). Born half a century ago, chaos theory languished for years. *Science News*. https://www.sciencenews.org/article/born-half-century-ago-chaos-theory-languished-years
15. Li, T.-Y., & Yorke, J. A. (1975). Period three implies chaos. *The American Mathematical Monthly*, 82(10), 985–992. https://doi.org/10.1080/00029890.1975.11994008
16. Haken, H. (1975). Analogy between higher instabilities in fluids and lasers. *Physics Letters A*, 53(1), 77–78. https://doi.org/10.1016/0375-9601(75)90353-9
17. Dabby, D. S. (1996). Musical variations from a chaotic mapping. *Chaos*, 6(2), 95–107. https://doi.org/10.1063/1.166171
18. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Code: https://github.com/GilpinLab/dysts
19. Gleick, J. (1987). *Chaos: Making a New Science*. Viking.
20. Lorenz, E. N. (1969). The predictability of a flow which possesses many scales of motion. *Tellus*, 21(3), 289–307. https://doi.org/10.3402/tellusa.v21i3.10086
21. Palmer, T. (2024). The real butterfly effect and maggoty apples. *Physics Today*, 77(5), 30–35. https://doi.org/10.1063/pt.eike.hsbz
22. Lewis, J. M., & Lakshmivarahan, S. (2024). The Saltzman–Lorenz exchange in 1961: Bridge to chaos theory. *Bulletin of the American Meteorological Society*, 105(7), E1388–E1398. https://doi.org/10.1175/BAMS-D-23-0157.1
23. Dizikes, P. (2011, February 22). When the butterfly effect took flight. *MIT Technology Review*. https://www.technologyreview.com/2011/02/22/196987/when-the-butterfly-effect-took-flight/

## Sources

The history and the attributions on this page were checked in December 2026 against the works below. The note after each one says what we could read.

- Lorenz, E. N. (1963). Deterministic nonperiodic flow. *Journal of the Atmospheric Sciences*, 20(2), 130–141. https://doi.org/10.1175/1520-0469(1963)020<0130:DNF>2.0.CO;2 (full text)
- Lorenz, E. N. (1963). The predictability of hydrodynamic flow. *Transactions of the New York Academy of Sciences*, 25(4), 409–432. https://doi.org/10.1111/j.2164-0947.1963.tb01464.x (excerpt)
- Lorenz, E. N. (1969). The predictability of a flow which possesses many scales of motion. *Tellus*, 21(3), 289–307. https://doi.org/10.3402/tellusa.v21i3.10086 (catalogue record)
- Lorenz, E. N. (1993). *The Essence of Chaos*. University of Washington Press. https://barrypopik.com/blog/does_the_flap_of_a_butterflys_wings_in_brazil_set_off_a_tornado_in_texas (excerpt)
- Sokol, J. (2019, May 20). The hidden heroines of chaos. *Quanta Magazine*. https://www.quantamagazine.org/hidden-heroines-of-chaos-ellen-fetter-and-margaret-hamilton-20190520/ (full text)
- Lewis, J. M., & Lakshmivarahan, S. (2024). The Saltzman–Lorenz exchange in 1961: Bridge to chaos theory. *Bulletin of the American Meteorological Society*, 105(7), E1388–E1398. https://doi.org/10.1175/BAMS-D-23-0157.1 (full text)
- Dizikes, P. (2011, February 22). When the butterfly effect took flight. *MIT Technology Review*. https://www.technologyreview.com/2011/02/22/196987/when-the-butterfly-effect-took-flight/ (full text)
- Palmer, T. (2024). The real butterfly effect and maggoty apples. *Physics Today*, 77(5), 30–35. https://doi.org/10.1063/pt.eike.hsbz (full text)
- Ghys, É. (2012). The butterfly effect. Lecture at the *12th International Congress on Mathematical Education*, Seoul. https://perso.ens-lyon.fr/ghys/articles/butterflyeffect.pdf (full text)
- Tucker, W. (2002). A rigorous ODE solver and Smale's 14th problem. *Foundations of Computational Mathematics*, 2(1), 53–117. https://doi.org/10.1007/s002080010018 (excerpt)
- Hao, B.-L., Liu, J.-X., & Zheng, W.-M. (1998). Symbolic dynamics analysis of the Lorenz equations. *Physical Review E*, 57(5), 5378–5396. https://doi.org/10.1103/PhysRevE.57.5378 (full text)
- Li, T.-Y., & Yorke, J. A. (1975). Period three implies chaos. *The American Mathematical Monthly*, 82(10), 985–992. https://doi.org/10.1080/00029890.1975.11994008 (catalogue record)
- Wikipedia contributors. James A. Yorke. *Wikipedia*. https://en.wikipedia.org/wiki/James_A._Yorke (full text)
- Haken, H. (1975). Analogy between higher instabilities in fluids and lasers. *Physics Letters A*, 53(1), 77–78. https://doi.org/10.1016/0375-9601(75)90353-9 (catalogue record)
- Dykstra, R., Li, M. Y., & Heckenberg, N. R. (1997). Route to chaos in the 15NH3 far infrared ring laser. arXiv:chao-dyn/9708012. https://arxiv.org/abs/chao-dyn/9708012 (excerpt)
- Dabby, D. S. (1996). Musical variations from a chaotic mapping. *Chaos*, 6(2), 95–107. https://doi.org/10.1063/1.166171 (excerpt)
