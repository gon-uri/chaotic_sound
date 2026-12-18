<!-- Draft written by an AI agent; facts need human review before publishing. History checked against sources on 2026-12-18 (docs/systems/sources-check.md). Last updated: 2026-12-18 -->

# Duffing oscillator (forced)

> A spring with two resting places, shaken to a steady beat. It never loses the beat, yet its hops between the two places never repeat.

## In plain words

Picture a thin steel ruler hanging between two magnets. Left alone, it bends towards one magnet or the other and stays there, like a ball resting in either of two valleys. Now shake the frame from side to side at a steady tempo. Gentle shaking makes the ruler quiver near one magnet, in time. Shake harder and the pattern repeats only every 2 shakes, then every 4, then every 8. A little harder, and the ruler leaps to the other magnet at moments no one can predict.

Think of a drummer who never loses the tempo but chooses, chaotically, which of two drums to hit. Because the tempo comes from outside, this box is tuned exactly: the shaking *is* the note. The knob sets how hard the system is shaken, and so how wild the playing gets.

## Equations

$$
\begin{aligned}
\dot{x} &= y\\
\dot{y} &= -\delta\,y - \beta\,x - \alpha\,x^{3} + \gamma\cos z\\
\dot{z} &= \omega
\end{aligned}
$$

- $x$ is the displacement and $y$ the velocity. $z = \omega t$ is the drive phase, which makes the forced equation autonomous.
- $\delta = 0.1$ is the damping.
- $\beta = -1$ is the linear stiffness. Because it is negative, $x = 0$ is a hilltop.
- $\alpha = 1$ is the cubic stiffness, which pulls large swings back.
- $\gamma$ is the drive amplitude, the knob (default 0.447; dysts uses 0.35).
- $\omega = 1.4$ is the drive's angular frequency; the drive period is $2\pi/\omega \approx 4.488$.

So $\ddot x + 0.1\,\dot x - x + x^3 = \gamma\cos(1.4\,t)$: a ball in the potential $V(x) = -x^2/2 + x^4/4$, with valleys at $x = \pm 1$ and a hill of height $1/4$ between them. Small swings in a valley have angular frequency $\sqrt{2}$, close to the drive's 1.4.

**dysts [20] compared with other forms.**

- **Lettering.** A common form is $\ddot x + \delta\dot x + \alpha x + \beta x^3 = \gamma\cos\omega t$, with $\alpha$ linear [21]; dysts swaps the two letters. Holmes wrote $-\beta x$ with $\beta > 0$ [9].
- **The original.** Duffing (1918) studied a single-well spring with cubic (stiffening or softening) and quadratic (lopsided) corrections [1, 4, 5]. The double well was made famous in 1979 by Holmes [9] and by Moon and Holmes [10], and is sometimes called the Duffing–Holmes oscillator. dysts' description, "a monochromatically-forced rigid pendulum", fits Duffing's single well better than these values.

## The parameter you control: γ

γ is how hard the system is shaken. Holmes found simple motion for weak and for strong forcing, and complicated motion over a wide range in between [9]. To first order in the damping and forcing, Melnikov's method [11, 12, 14] estimates the forcing above which the paths into and out of the hilltop cross and tangle:

$$
\gamma_c = \frac{4\,\delta\,\cosh(\pi\omega/2)}{3\sqrt{2}\,\pi\,\omega} \approx 0.098.
$$

Beyond $\gamma_c$ a "horseshoe" of chaotic orbits brings chaotic transients and can make the boundary between the two wells' basins fractal [13, 14]. It does not guarantee a lasting chaotic attractor [14]; here one appears only at about $3.5\,\gamma_c$. The landmarks below come from our own simulations, not from the literature, and agree with the project's sweep:

| γ | What happens |
|---|---|
| < 0.31 | Periodic rocking in one well (left or right, as mirror images). From γ ≈ 0.28 a large swing over both wells also exists (see below). |
| ≈ 0.31–0.3404 | Period doubling: the motion repeats every 2, 4 (≈ 0.336), 8 (≈ 0.3396), then 16 (≈ 0.3402) drive cycles. |
| ≈ 0.3404 | Chaos, still confined to one well. |
| ≈ 0.341 | The two one-well attractors merge into one symmetric attractor that hops between wells (probably an attractor-merging crisis). |
| ≈ 0.341–0.355 | A small chaotic island that holds dysts' value, 0.35. |
| ≈ 0.355–0.375 | Period-5 window: two hops every five drive cycles. |
| ≈ 0.375–0.565 | Main chaotic band. The rate of hops between the wells (our measurement) rises from about 0.45 to 0.8 hops per drive cycle. The knob range (0.386–0.508) lies inside it. Narrow windows, about 0.0001 to 0.001 wide, lie near 0.381 (period 7), 0.443 and 0.464 (period 5, each with a short period-doubling cascade at one edge), 0.500 (period 3), 0.5055 (period 7), 0.511 (period 5), 0.514 (period 7) and 0.517 (period 13). At 0.500, 0.5055 and 0.511 the orbit is reached only after a chaotic transient that can last thousands of cycles. |
| ≳ 0.57 | Period-3 subharmonic, while the large one-cycle swing (below) captures more and more starting states. |

The chaotic attractor is not alone. A large period-1 swing over both wells, crossing the hill twice per drive cycle, is stable from about γ ≈ 0.28 upward, so it coexists with the chaos across the whole knob range. Its share of starting states grows steadily with γ. For states drawn uniformly from $|x|, |y| \le 2$ at the start of a drive cycle, about a tenth end on the swing at dysts' value (0.35), nearly a quarter at the knob's default (0.447), about 29% at the top of the knob range (0.508) and about a third near 0.57.

## Properties

- **Attractor:** a strange attractor. Strobed once per drive cycle (a Poincaré section), it is a folded, layered curve.
- **Lyapunov exponents:**
  - At the knob's default, γ = 0.447, long runs give $\lambda_1 \approx 0.18$, matching the catalog's shorter estimate (0.179). At dysts' value, γ = 0.35, a long run gives $\lambda_1 \approx 0.13$; shorter runs of a few hundred cycles scatter between about 0.11 and 0.15 there, and dysts lists 0.140.
  - $\lambda_2 = 0$ along the drive. The exponents sum to $-\delta$, so $\lambda_3 \approx -0.28$ at the default ($-0.23$ at γ = 0.35).
  - Per drive cycle $\lambda_1 P \approx 0.80$ at the default: nearby states separate by a factor $e$ in about 1.25 cycles (0.57 and 1.7 cycles at γ = 0.35). Across the knob range it rises from about 0.6 at the bottom to 0.9 at the top.
- **Dimension:** Kaplan–Yorke $\approx 2.64$ at the default. At γ = 0.35 the exponents give 2.56, the same value dysts lists; dysts also gives a correlation dimension of 2.02 there.
- **Dissipation:** the divergence is a constant $-\delta$. Each drive cycle shrinks Poincaré-section areas by $e^{-2\pi\delta/\omega} \approx 0.64$ [14]. That is far gentler than Lorenz, so transients are long and attractors often coexist.
- **Symmetry:** $(x, y, z) \mapsto (-x, -y, z + \pi)$. Cross-well chaos is symmetric, and one-well motions come in mirror pairs.
- **Phase coherence:**
  - The drive is a perfect clock, so the spectrum has a sharp line at the drive frequency over a broad chaotic floor.
  - $y$ keeps a quarter to a third of its power within ±3% of that line (0.26–0.33 on the chaotic part of the knob range, about 0.30 at the default). $x$ keeps about 0.1, because well hopping feeds low frequencies.
  - Brunsden and Holmes predicted the shape of such spectra by treating the signal as a random train of near-homoclinic pulses, and compared the result with Duffing simulations [15].
- **Boundedness:** on the chaotic attractor $|x|$ stays below about 1.8 across the knob range and below about 1.9 up to γ ≈ 0.57. The coexisting large swing reaches about 2.1 (about 2.15 near 0.57). $z$ grows forever, so the app wraps it modulo $2\pi$.

## History

**Duffing.** Georg Duffing (1861–1944) was born in Waldshut and studied engineering at the Polytechnic School in Karlsruhe. After some months at Westinghouse in the United States in 1910, he worked as an independent inventor and researcher, and in 1913 he moved to Berlin [4, 5]. Observations on machines prompted his 1918 booklet *Erzwungene Schwingungen bei veränderlicher Eigenfrequenz und ihre technische Bedeutung* ("Forced oscillations with variable natural frequency and their technical significance"; Vieweg, Heft 41/42, 134 pages) [1, 2, 4]. The title states the key point: a nonlinear spring's natural frequency changes with amplitude. He compared his approximate solutions with experiments on a driven pendulum [4, 5].

**Kyoto, 1961.** On 27 November 1961, Yoshisuke Ueda, a graduate student in Chihiro Hayashi's laboratory at Kyoto University, was simulating a forced self-oscillator with a Duffing-type cubic spring. He was using a vacuum-tube analog computer built by M. Abe, three years his senior. The equation was $\ddot x - \mu(1-\gamma x^2)\dot x + x^3 = B\cos\nu t$, and its strobed points scattered over what he called a "broken egg" [16]. By 1963 he had seen the same behaviour in the Duffing equation itself [8].

The results fitted no accepted kind of oscillation and became a source of misunderstanding between Ueda and Hayashi. Ueda's 1965 thesis avoided the dispute, and his first chaotic examples appeared in Japanese in 1970 and 1973 [8]. In English, his 1979 paper [6], sent to that journal on David Ruelle's advice, studied $\ddot x + k\dot x + x^3 = B\cos t$ [8]. Ruelle nicknamed the attractor of this equation at $k = 0.1$, $B = 12$ the "Japanese attractor"; the one at $k = 0.05$, $B = 7.5$ is known as Ueda's chaotic attractor [8]. His 1980 paper [7] described the "explosion" of strange attractors. This event later became widely known as an interior crisis through the work of James Yorke and colleagues, who, as H. B. Stewart notes, overlooked Ueda's claim to precedence [8].

**Holmes and the buckled beam, 1979.** Philip Holmes used Melnikov's 1963 method [11] to prove that the double-well equation has complicated motions, and mapped its attractor with analog and digital simulations [9]. That year Francis Moon and Holmes built a physical version [10, 14]: a steel cantilever beam, buckled towards one of two magnets and shaken sinusoidally, which hopped chaotically between them. It became a teaching classic: in 2013 a Princeton student rebuilt it for his senior undergraduate thesis [14].

**Heard before it was understood.** In 1927 van der Pol and van der Mark listened to a driven neon-tube circuit through telephone receivers. Besides subharmonics, they reported that "an irregular noise is heard" before frequency jumps [17], a noise later read as chaos [18, 22]. It was a different oscillator, but forced oscillators were literally heard being chaotic. Amplitude-dependent frequency, Duffing's theme, is musical too. Fletcher showed that a similar nonlinear shift in a shallow curved shell, whose pitch first falls and then rises as the vibration grows, explains the pitch glide of certain Chinese opera gongs [19]. Fletcher modelled a shell, not Duffing's spring; the comparison is ours.

## In chaotic_sound

Numbers are in the system's own time units.

- **What you hear:** by default $y$, the velocity. It is the most pitched variable: on the chaotic attractor it is locked to the drive, and its strongest line is the note $f_0$. $x$ hops between the wells, and subharmonics dominate its spectrum.
- **Tuning:** the app takes $P$ from the drive (the "drive" method), $P = 2\pi/\omega \approx 4.488$, because $y$'s measured period matches it. This period is exact and the same at every γ, so it changes by 0% across the knob range and pitch lock has nothing to correct. With time rescaled by $k = P f_0$, the drive runs at exactly the note; test renders at A2, A3 and A4 come out within about 0.1 cent.
- **Knob range:** γ from 0.386 to 0.508. The default is 0.447, with the knob at 0.5, in the middle, so you can turn it both ways. It is the chaotic point nearest the middle of the range whose sweep neighbours (within about 0.006) are chaotic too.
- **Why the default moved:** it used to be dysts' value, 0.35. That value is now kept only as a reference, and it is not even on the knob. It sits in the small chaotic island just below the period-5 window (0.355–0.375; see the table). Once the direction test (below) cut the range at γ ≈ 0.381, the island and the window were left on a stretch of their own that is mostly periodic, and a playable range must be at least 60% chaotic.
- **Chaos:** nearly the whole range is chaotic. Of the 129 points the app tabulates, 98% have $\lambda P > 0.05$, and so do all 43 points of the coarser sweep that chose the range. $\lambda P$ rises from about 0.6 per drive cycle at the bottom to 0.9 at the top (0.8 at the default), so the chaos is strongest at the top.
- **Periodic windows:** the table flags two single points, γ ≈ 0.4433 (knob ≈ 0.47) and 0.4643 (knob ≈ 0.64). Finer scans show that each is a period-5 window, at about 0.4425–0.4435 and 0.4641–0.4648. Each takes up less than 1% of the knob's travel and has a short period-doubling cascade (5, 10, 20, …) at one edge. The default lies only about 0.004 (3% of the travel) above the first one. Two more windows slip between the table's points: period 3 at about 0.5000–0.5002 (knob ≈ 0.93) and period 7 at about 0.5055–0.5061 (knob ≈ 0.98).
- **What a window sounds like:** inside one the motion repeats exactly, so the chaotic hiss should clear into a steady, buzzy tone. A period-$n$ orbit repeats every $n$ drive cycles, so its true fundamental is $f_0/n$. In the two period-5 windows the note $f_0$ remains $y$'s strongest line, with a third to two-fifths of the power. Next come $3f_0/5$ (a major sixth below), $f_0/5$ (two octaves and a major third below) and $4f_0/5$ (a major third below). So the note stays, with undertones beneath it. At 0.500 more than half of $y$'s power moves to $f_0/3$, an octave and a fifth below, so the pitch may seem to drop. At 0.5055 the power splits between $f_0$ and $3f_0/7$, a little more than an octave below. A turning knob crosses any of these windows in a moment. A knob parked in one may still sound chaotic for a while: near 0.500 and 0.5055 the orbit is reached only after a chaotic transient that can last thousands of drive cycles, several seconds at a mid-range note.
- **Where the range ends:** both ends were set by the direction test. The app sweeps the range upward and then downward and compares the two runs. Where they land on different motions, what you hear would depend on which way you turned the knob, so those spots and their close neighbours are left out. A first selection, which asked only for a bounded, steady, pitched stretch that is mostly chaotic and chaotic at both ends, took 0.342–0.567, the same as the previous version's range. The direction test then trimmed it twice.
  - **Top, 0.508:** at γ ≈ 0.514 the upward run was still chaotic while the downward run had settled on a period-7 orbit. This is the cluster of narrow windows just above the range (period 5 at about 0.510–0.511, period 7 at 0.514 and period 13 at 0.517), each reached after long chaotic transients. The range stops at the last sweep point before it.
  - **Bottom, 0.386:** at γ ≈ 0.381 a hair-thin period-7 window, about 0.0001 wide, coexists with the chaos. The downward run fell into it and the upward run did not. The range starts at the first sweep point above it. Below lie the period-5 window, dysts' value and, under 0.341, the one-well motions.
- **What did not limit it:** the motion never escapes, since the double-well potential keeps it bounded at every γ. $y$ stays pitched everywhere (prominence at least 0.26, above the 0.15 floor), and $P$ never jumps. The level of $y$ grows by about 15% from the bottom of the range to the top, and the app evens that out as the knob moves.
- **A hidden steady tone:** the large one-cycle swing coexists with the chaos across the whole range (see above). A box that lands on it plays a steady, periodic tone at $f_0$ with no chaotic halo. It stays there at every knob position, because the swing is stable across the range. The app starts on the chaotic attractor, though, and in our simulations it never fell off. About 550,000 drive cycles of random knob jumps, smoothed over two drive cycles like the app's parameter slew, plus repeated full sweeps up and down, never landed on the swing. Changing the pitch, by hand or through the pitch input, only rescales time, so it does not change which motion the box is on. This is still untested in the app itself.
- **dysts' period:** dysts lists 7.45, which is not the drive period.
- **No route:** Duffing has a period-doubling cascade too ($\gamma$ from about 0.31 to 0.34), but inside one of its two wells: the box would pick one of two mirror-image orbits by chance, and a crisis across the wells follows straight after, so its box has no Range switch (our own scan).

## Sound notes

To be filled in after listening tests (Phase 1).

Hypotheses (to be tested):

- $y$ should sound clearly pitched, with a breathy, crackling halo: a sharp line at the note over a broad chaotic floor. It is likely less pure than Rössler but steadier in pitch than the autonomous boxes.
- Sweeping γ should change roughness, not pitch, and the top of the range should sound roughest, since the chaos is strongest there. A sweep should pass the narrow windows as brief flashes of a cleaner buzz. Parked in a period-5 window (knob ≈ 0.47 or 0.64), the note should stay, with undertones at $3f_0/5$ and $f_0/5$ beneath it. Parked at knob ≈ 0.93 (period 3), the pitch may seem to drop to $f_0/3$. If the state falls onto the large one-cycle swing, the box should instead hold a steady tone at the note with no chaotic halo.
- $x$ will likely sound like an irregular, lurching sub-bass with only a faint pitch.

## References

1. Duffing, G. (1918). *Erzwungene Schwingungen bei veränderlicher Eigenfrequenz und ihre technische Bedeutung*. Sammlung Vieweg, Heft 41/42. Braunschweig: F. Vieweg & Sohn. VI + 134 pp.
2. Hamel (1921). Georg Duffing, Ingenieur: Erzwungene Schwingungen bei veränderlicher Eigenfrequenz und ihre technische Bedeutung. Sammlung Vieweg. Heft 41/42, Braunschweig 1918. VI+134 S. [Review]. *ZAMM – Zeitschrift für Angewandte Mathematik und Mechanik*, 1(1), 72–73. https://doi.org/10.1002/zamm.19210010109 (this is the DOI that dysts lists for the system)
3. Kovacic, I., & Brennan, M. J. (2011). Background: On Georg Duffing and the Duffing equation. In I. Kovacic & M. J. Brennan (Eds.), *The Duffing Equation: Nonlinear Oscillators and their Behaviour* (pp. 1–23). Wiley. https://doi.org/10.1002/9780470977859.ch1
4. Rimrott, F. P. J. (1994). Georg Duffing (1861–1944). *Technische Mechanik*, 14(1), 77–82. https://journals.ub.ovgu.de/index.php/techmech/article/view/1285
5. Nolte, D. D. (2019, updated 2023). Georg Duffing’s Equation. *Galileo Unbound* (blog). https://galileo-unbound.blog/2019/03/20/georg-duffing-and-his-equation/
6. Ueda, Y. (1979). Randomly transitional phenomena in the system governed by Duffing's equation. *Journal of Statistical Physics*, 20(2), 181–196. https://doi.org/10.1007/BF01011512
7. Ueda, Y. (1980). Explosion of strange attractors exhibited by Duffing's equation. *Annals of the New York Academy of Sciences*, 357, 422–434. https://doi.org/10.1111/j.1749-6632.1980.tb29708.x
8. Ueda, Y. (1992). *The Road to Chaos*. Santa Cruz: Aerial Press. Includes a preface and chronology by R. H. Abraham and technical comments by H. B. Stewart. Front matter: https://repository.kulib.kyoto-u.ac.jp/dspace/handle/2433/71101
9. Holmes, P. (1979). A nonlinear oscillator with a strange attractor. *Philosophical Transactions of the Royal Society of London A*, 292(1394), 419–448. https://doi.org/10.1098/rsta.1979.0068
10. Moon, F. C., & Holmes, P. J. (1979). A magnetoelastic strange attractor. *Journal of Sound and Vibration*, 65(2), 275–296. https://doi.org/10.1016/0022-460X(79)90520-0
11. Mel'nikov, V. K. (1963). On the stability of a center for time-periodic perturbations. *Trudy Moskovskogo Matematicheskogo Obshchestva*, 12, 3–52. English translation: *Transactions of the Moscow Mathematical Society*, 12, 1–56. https://www.mathnet.ru/eng/mmo137
12. Guckenheimer, J., & Holmes, P. (1983). *Nonlinear Oscillations, Dynamical Systems, and Bifurcations of Vector Fields* (§4.5). Springer. https://doi.org/10.1007/978-1-4612-1140-2
13. Moon, F. C., & Li, G.-X. (1985). Fractal basin boundaries and homoclinic orbits for periodic motion in a two-well potential. *Physical Review Letters*, 55(14), 1439–1442. https://doi.org/10.1103/PhysRevLett.55.1439
14. Tam, J. I., & Holmes, P. (2014). Revisiting a magneto-elastic strange attractor. *Journal of Sound and Vibration*, 333(6), 1767–1780. https://doi.org/10.1016/j.jsv.2013.11.022
15. Brunsden, V., & Holmes, P. (1987). Power spectra of strange attractors near homoclinic orbits. *Physical Review Letters*, 58(17), 1699–1702. https://doi.org/10.1103/PhysRevLett.58.1699
16. Ueda, Y. (2010). At the very instant when the author came across an inexperienced behavior. *Proceedings of the 3rd International Conference on Nonlinear Dynamics (ND-KhPI2010)*, Kharkov, 213–218. https://www.kpi.kharkov.ua/archive/Conferences/nonlinear%20dynamics/2010/AT%20THE%20VERY%20INSTANT%20WHEN%20THE%20AUTHOR%20CAME%20ACROSS%20AN%20INEXPERIENCED%20BEHAVIOR.pdf
17. van der Pol, B., & van der Mark, J. (1927). Frequency demultiplication. *Nature*, 120(3019), 363–364. https://doi.org/10.1038/120363a0
18. Kennedy, M. P., & Chua, L. O. (1986). Van der Pol and chaos. *IEEE Transactions on Circuits and Systems*, 33(10), 974–980. https://doi.org/10.1109/TCS.1986.1085855
19. Fletcher, N. H. (1985). Nonlinear frequency shifts in quasispherical-cap shells: Pitch glide in Chinese gongs. *Journal of the Acoustical Society of America*, 78(6), 2069–2073. https://doi.org/10.1121/1.392664
20. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Code: https://github.com/GilpinLab/dysts
21. Wikipedia contributors. Duffing equation. *Wikipedia*. https://en.wikipedia.org/wiki/Duffing_equation (cited only for the common lettering of the coefficients)
22. Kennedy, M. P., & Chua, L. O. (1985). *Van der Pol and chaos* (Memorandum No. UCB/ERL 85/97). Electronics Research Laboratory, University of California, Berkeley. https://www2.eecs.berkeley.edu/Pubs/TechRpts/1985/ERL-85-97.pdf

## Sources

The history and the attributions on this page were checked in December 2026 against the works below. The note after each one says what we could read.

- Hamel (1921). Georg Duffing, Ingenieur: Erzwungene Schwingungen bei veränderlicher Eigenfrequenz und ihre technische Bedeutung. Sammlung Vieweg. Heft 41/42, Braunschweig 1918. VI+134 S. [Review]. *ZAMM – Zeitschrift für Angewandte Mathematik und Mechanik*, 1(1), 72–73. https://doi.org/10.1002/zamm.19210010109 (catalogue record)
- Rimrott, F. P. J. (1994). Georg Duffing (1861–1944). *Technische Mechanik*, 14(1), 77–82. https://journals.ub.ovgu.de/index.php/techmech/article/view/1285 (full text)
- Nolte, D. D. (2019, updated 2023). Georg Duffing’s Equation. *Galileo Unbound* (blog). https://galileo-unbound.blog/2019/03/20/georg-duffing-and-his-equation/ (full text)
- Ueda, Y. (2010). At the very instant when the author came across an inexperienced behavior. *Proceedings of the 3rd International Conference on Nonlinear Dynamics (ND-KhPI2010)*, Kharkov, 213–218. https://www.kpi.kharkov.ua/archive/Conferences/nonlinear%20dynamics/2010/AT%20THE%20VERY%20INSTANT%20WHEN%20THE%20AUTHOR%20CAME%20ACROSS%20AN%20INEXPERIENCED%20BEHAVIOR.pdf (full text)
- Ueda, Y. (1992). *The Road to Chaos*. Santa Cruz: Aerial Press. https://repository.kulib.kyoto-u.ac.jp/dspace/handle/2433/71101 (excerpt)
- Ueda, Y. (1979). Randomly transitional phenomena in the system governed by Duffing's equation. *Journal of Statistical Physics*, 20(2), 181–196. https://doi.org/10.1007/BF01011512 (catalogue record)
- Ueda, Y. (1980). Explosion of strange attractors exhibited by Duffing's equation. *Annals of the New York Academy of Sciences*, 357, 422–434. https://doi.org/10.1111/j.1749-6632.1980.tb29708.x (catalogue record)
- Holmes, P. (1979). A nonlinear oscillator with a strange attractor. *Philosophical Transactions of the Royal Society of London A*, 292(1394), 419–448. https://doi.org/10.1098/rsta.1979.0068 (abstract)
- Moon, F. C., & Holmes, P. J. (1979). A magnetoelastic strange attractor. *Journal of Sound and Vibration*, 65(2), 275–296. https://doi.org/10.1016/0022-460X(79)90520-0 (catalogue record)
- Mel'nikov, V. K. (1963). On the stability of a center for time-periodic perturbations. *Trudy Moskovskogo Matematicheskogo Obshchestva*, 12, 3–52. https://www.mathnet.ru/eng/mmo137 (catalogue record)
- Moon, F. C., & Li, G.-X. (1985). Fractal basin boundaries and homoclinic orbits for periodic motion in a two-well potential. *Physical Review Letters*, 55(14), 1439–1442. https://doi.org/10.1103/PhysRevLett.55.1439 (abstract)
- Tam, J. I., & Holmes, P. (2014). Revisiting a magneto-elastic strange attractor. *Journal of Sound and Vibration*, 333(6), 1767–1780. https://doi.org/10.1016/j.jsv.2013.11.022 (full text)
- Brunsden, V., & Holmes, P. (1987). Power spectra of strange attractors near homoclinic orbits. *Physical Review Letters*, 58(17), 1699–1702. https://doi.org/10.1103/PhysRevLett.58.1699 (abstract)
- van der Pol, B., & van der Mark, J. (1927). Frequency demultiplication. *Nature*, 120(3019), 363–364. https://doi.org/10.1038/120363a0 (excerpt)
- Kennedy, M. P., & Chua, L. O. (1985). *Van der Pol and chaos* (Memorandum No. UCB/ERL 85/97). Electronics Research Laboratory, University of California, Berkeley. https://www2.eecs.berkeley.edu/Pubs/TechRpts/1985/ERL-85-97.pdf (full text)
- Kennedy, M. P., & Chua, L. O. (1986). Van der Pol and chaos. *IEEE Transactions on Circuits and Systems*, 33(10), 974–980. https://doi.org/10.1109/TCS.1986.1085855 (catalogue record)
- Fletcher, N. H. (1985). Nonlinear frequency shifts in quasispherical-cap shells: Pitch glide in Chinese gongs. *Journal of the Acoustical Society of America*, 78(6), 2069–2073. https://doi.org/10.1121/1.392664 (abstract)
- Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. https://github.com/GilpinLab/dysts (excerpt)
