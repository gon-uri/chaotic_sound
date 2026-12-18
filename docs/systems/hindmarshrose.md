<!-- Draft written by an AI agent; facts need human review before publishing. History checked against sources on 2026-12-18 (see the Sources section). Last updated: 2026-12-18 -->

# Hindmarsh–Rose neuron

> A model nerve cell that fires in bursts: a handful of fast spikes, then a silence, then another burst. In chaotic_sound it does not sing; it keeps time, in the Chaos box.

## In plain words

A nerve cell keeps a voltage across its membrane. Pushed hard enough, the voltage leaps up and falls back in a millisecond or two: a spike, the cell's one word. Many cells do not fire spike after spike forever. They fire a few spikes close together, fall silent, and start again: they *burst*.

In 1984 J. L. Hindmarsh and R. M. Rose wrote down three equations that do this [1]. Two fast variables make the spikes. A third, slow one keeps count: every spike nudges it up, and once it is high enough it silences the cell; in the silence it slowly drains away, and the cell starts firing again. With a steady current flowing in, the cell bursts again and again [1].

The spikes and the silences are two clocks running at very different speeds, and in a range of the current the hand-over between them becomes chaotic: the number of spikes in a burst and the length of the silence change from burst to burst, never repeating.

For a musician: each burst is a beat, and the spikes are a roll on the drum. Inside a burst the spikes slow down, by one to two octaves if you heard them as a pitch, so the neuron has no note. What it has is rhythm.

## Equations

$$
\begin{aligned}
\dot{x} &= y - a\,x^3 + b\,x^2 - z + I\\
\dot{y} &= c - d\,x^2 - y\\
\dot{z} &= r\,\bigl(s\,(x - x_R) - z\bigr)
\end{aligned}
$$

- $x$: the membrane potential (the voltage), in the model's own units [1].
- $y$: a fast recovery current, which pulls the voltage back down after a spike.
- $z$: a slow adaptation current. It rises while the cell fires and falls while it rests; it is the burst counter.
- $I$: the current injected into the cell; the knob.
- $a = 1$, $b = 3$, $c = 1$, $d = 5$, $s = 4$, $x_R = -1.6$: the textbook constants. $r = 0.006$ makes $z$ about a hundred times slower than the spikes; the chaotic bursting is wide only for $r$ near 0.006 to 0.008 (our sweeps over $r$).

The fast pair $(x, y)$ alone, with $z$ frozen, either rests or spikes, depending on $z$. Hindmarsh and Rose's point was that for the same input it can do both: a saddle separates a region that settles to rest from one that circles a limit cycle, so a brief push switches a silent cell into firing, and the slow $z$ switches it back [1].

dysts lists a Hindmarsh–Rose system with other constants and a rescaled time [13]; chaotic_sound uses the standard form above.

## The parameter you control

$I$ is the injected current, with $r = 0.006$ fixed. The rows are from our own sweeps:

| $I$ | What happens |
|---|---|
| below 1.3 | Rest: the cell is silent. |
| 1.32–1.54 | One spike per slow cycle. |
| 1.56–3.30 | Regular bursts; the number of spikes per burst grows with $I$, one step at a time. |
| 2.92–3.34 | Chaotic bursting, mixed with regular bursts at the low end. |
| 3.0375 | Bottom of the knob: below it the burst period jumps (a regular window). |
| 3.1083 | The chaotic_sound default, mid-knob. |
| 3.1833 | Top of the knob: above it the burst period jumps again. |
| 3.25 | The reference value (the knob's tick), above the knob. |
| above 3.40 | Tonic spiking: the cell fires without pause. |

The knob changes the detail of the rhythm more than its pace. The time from one burst to the next stays between about 152 and 177 time units across the knob, without a trend (162 at the bottom, 164 at the top), and a burst holds 4.5 to 5.2 spikes on average, with the longest bursts at 8 to 13 (ours: the catalog's period table and the lesson's measurements).

## Properties

- **Two time scales.** The spikes come about every 24 time units at the reference value (the catalog's reference scale); a burst and its silence last about 167 (ours). The slow variable moves about a hundred times more slowly than the fast pair, set by $r$.
- **Equilibrium:** with these constants the equilibria solve $x^3 + 2x^2 + 4x + 5.4 - I = 0$, which has a single root for every $I$; across the knob it sits at $x \approx -0.75$ with two unstable directions (eigenvalues about 0.16 and 0.014, and −7.3), so the cell never settles (our algebra).
- **Dissipation:** the divergence is $-3a\,x^2 + 2b\,x - 1 - r$, which is positive near the top of a spike and negative elsewhere: the spikes stretch the flow, the silences squeeze it (our algebra).
- **Lyapunov exponent:** 0.012 per time unit at the default (catalog), about 2.0 per burst. Measured per burst, every point of the knob is chaotic: at least 0.13 per burst, at most 2.4.
- **Spikes slow down inside a burst.** As the burst ends, the orbit passes close to a saddle, and the last intervals between spikes stretch to a third of the silence (ours). Heard as a pitch, the spikes of one burst glide down by 1100 to 2100 cents.
- **How the chaos is born:** on the staircase of regular bursts, between one spike count and the next; for $r$ near 0.006 the steps merge into one chaotic band (ours). Wang related the onset of bursting in this model to a chaotic saddle [9], and González-Miranda followed a sudden but continuous change of the chaotic attractor where bursting turns into spiking [11].

## History

Hodgkin and Huxley's 1952 quantitative description of the membrane current of nerve is where quantitative models of the nerve impulse start [3]. Simpler models followed: FitzHugh studied impulses in theoretical models of nerve membrane in 1961 [4], and Nagumo, Arimoto and Yoshizawa built an electronic transmission line that simulates the nerve axon in 1962 [5].

In 1982 J. L. Hindmarsh and R. M. Rose published a model of the nerve impulse with two first-order equations, in *Nature* [2]. In 1984, in the *Proceedings of the Royal Society B*, they extended it [1]. Their abstract tells the idea: two more equilibrium points, one of them a saddle whose separatrices divide the phase plane, so that on one side every orbit goes to a limit cycle (the cell fires) and on the other to a stable rest; a brief depolarizing pulse can then turn a silent cell into one that fires repetitively; a third equation limits the firing to an isolated burst or to a depolarizing afterpotential; and with a steady current the model bursts periodically. Built to explain isolated, triggered bursts, they wrote, the equations are among the simplest models of oscillatory burst discharge in general [1]. The paper is indexed under the pond snail *Lymnaea* [1]. In 2005 Hindmarsh and Philip Cornelius, both at the School of Mathematics of Cardiff University, told the story of the model's development in a book on bursting [6].

Bursting became a field of its own. Chay and Rinzel found bursting, beating and chaos in an excitable membrane model in 1985 [8]; Rinzel proposed a formal classification of bursting mechanisms in 1987 [7]; Izhikevich surveyed neural excitability, spiking and bursting in 2000 [10]. The Hindmarsh–Rose equations became a test bed: for the birth of bursting from a chaotic saddle [9], for crises of its chaotic attractor [11], and as a canonical model of bursting in studies of how a bursting cell responds to its inputs [12].

## In chaotic_sound

The neuron runs only in the Chaos box (its catalog entry says so: `boxes` = chaos). The knob sweeps $I$ from 3.0375 to 3.1833; the default 3.1083 sits at $u = 0.49$. Times are in system units.

- **Tuning.** The catalog measures its period as the mean time between the starts of bursts, found from how deep the voltage falls between two spikes (the `burst` method). $P$ stays between 151.9 and 176.5 across the knob, without a trend (no step above 5.4%), so the Chaos box's `period_s` is the time from one burst to the next, whatever the knob does.
- **How chaotic it is.** 2.0 per burst at the default; every one of the 130 table points is chaotic, counted per burst.
- **Not a voice.** The spikes glide down inside every burst, so no note fits: the Dynamical box refuses the system. Played as a voice in our study anyway, at A3 its strongest partial sits 268 cents off the note, and only 34% of its power lies on the harmonics; the tonality knob at 1 makes it 98% harmonic, but by then the bursts are gone and it is a plain tone. At A1 it never gets past 42% (`docs/studies/bursting.md`).
- **The gates.** On the $z$ section at threshold 0.5 the gate rises about 11 times per 10 bursts; at 0.3 it rises once per burst (0.96 to 1.01 times). On $x$ it rises once per spike, about 49 times per 10 bursts.
- **Coupling.** The default coupled variable is $y$: in our study a twin locked bursts and spikes from a pull of $\kappa = 1$.

## Sound notes

To be filled in after listening tests.

## References

1. Hindmarsh, J. L., & Rose, R. M. (1984). A model of neuronal bursting using three coupled first order differential equations. *Proceedings of the Royal Society of London. Series B*, 221(1222), 87–102. https://doi.org/10.1098/rspb.1984.0024
2. Hindmarsh, J. L., & Rose, R. M. (1982). A model of the nerve impulse using two first-order differential equations. *Nature*, 296(5853), 162–164. https://doi.org/10.1038/296162a0
3. Hodgkin, A. L., & Huxley, A. F. (1952). A quantitative description of membrane current and its application to conduction and excitation in nerve. *The Journal of Physiology*, 117(4), 500–544. https://doi.org/10.1113/jphysiol.1952.sp004764
4. FitzHugh, R. (1961). Impulses and physiological states in theoretical models of nerve membrane. *Biophysical Journal*, 1(6), 445–466. https://doi.org/10.1016/S0006-3495(61)86902-6
5. Nagumo, J., Arimoto, S., & Yoshizawa, S. (1962). An active pulse transmission line simulating nerve axon. *Proceedings of the IRE*, 50(10), 2061–2070. https://doi.org/10.1109/JRPROC.1962.288235
6. Hindmarsh, J., & Cornelius, P. (2005). The development of the Hindmarsh–Rose model for bursting. In *Bursting: The Genesis of Rhythm in the Nervous System* (pp. 3–18). World Scientific. https://doi.org/10.1142/9789812703231_0001
7. Rinzel, J. (1987). A formal classification of bursting mechanisms in excitable systems. In *Mathematical Topics in Population Biology, Morphogenesis and Neurosciences*, Lecture Notes in Biomathematics 71 (pp. 267–281). Springer. https://doi.org/10.1007/978-3-642-93360-8_26
8. Chay, T. R., & Rinzel, J. (1985). Bursting, beating, and chaos in an excitable membrane model. *Biophysical Journal*, 47(3), 357–366. https://doi.org/10.1016/S0006-3495(85)83926-6
9. Wang, X.-J. (1993). Genesis of bursting oscillations in the Hindmarsh–Rose model and homoclinicity to a chaotic saddle. *Physica D*, 62(1–4), 263–274. https://doi.org/10.1016/0167-2789(93)90286-A
10. Izhikevich, E. M. (2000). Neural excitability, spiking and bursting. *International Journal of Bifurcation and Chaos*, 10(6), 1171–1266. https://doi.org/10.1142/S0218127400000840
11. González-Miranda, J. M. (2003). Observation of a continuous interior crisis in the Hindmarsh–Rose neuron model. *Chaos*, 13(3), 845–852. https://doi.org/10.1063/1.1594851
12. Sherwood, W. E., & Guckenheimer, J. (2010). Dissecting the phase response of a model bursting neuron. *SIAM Journal on Applied Dynamical Systems*, 9(3), 659–703. https://doi.org/10.1137/090773519
13. Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. arXiv:2110.05266. Code and metadata: https://github.com/GilpinLab/dysts

## Sources

The history and the attributions on this page were checked in December 2026 against the works below. The note after each one says what we could read.

- Hindmarsh, J. L., & Rose, R. M. (1984). A model of neuronal bursting using three coupled first order differential equations. *Proceedings of the Royal Society of London. Series B*, 221(1222), 87–102. https://doi.org/10.1098/rspb.1984.0024 (abstract)
- Hindmarsh, J. L., & Rose, R. M. (1982). A model of the nerve impulse using two first-order differential equations. *Nature*, 296(5853), 162–164. https://doi.org/10.1038/296162a0 (catalogue record)
- Hindmarsh, J., & Cornelius, P. (2005). The development of the Hindmarsh–Rose model for bursting. In *Bursting: The Genesis of Rhythm in the Nervous System* (pp. 3–18). World Scientific. https://doi.org/10.1142/9789812703231_0001 (catalogue record)
- Hodgkin, A. L., & Huxley, A. F. (1952). A quantitative description of membrane current and its application to conduction and excitation in nerve. *The Journal of Physiology*, 117(4), 500–544. https://doi.org/10.1113/jphysiol.1952.sp004764 (catalogue record)
- FitzHugh, R. (1961). Impulses and physiological states in theoretical models of nerve membrane. *Biophysical Journal*, 1(6), 445–466. https://doi.org/10.1016/S0006-3495(61)86902-6 (catalogue record)
- Nagumo, J., Arimoto, S., & Yoshizawa, S. (1962). An active pulse transmission line simulating nerve axon. *Proceedings of the IRE*, 50(10), 2061–2070. https://doi.org/10.1109/JRPROC.1962.288235 (catalogue record)
- Chay, T. R., & Rinzel, J. (1985). Bursting, beating, and chaos in an excitable membrane model. *Biophysical Journal*, 47(3), 357–366. https://doi.org/10.1016/S0006-3495(85)83926-6 (catalogue record)
- Rinzel, J. (1987). A formal classification of bursting mechanisms in excitable systems. In *Mathematical Topics in Population Biology, Morphogenesis and Neurosciences*, Lecture Notes in Biomathematics 71 (pp. 267–281). Springer. https://doi.org/10.1007/978-3-642-93360-8_26 (catalogue record)
- Izhikevich, E. M. (2000). Neural excitability, spiking and bursting. *International Journal of Bifurcation and Chaos*, 10(6), 1171–1266. https://doi.org/10.1142/S0218127400000840 (catalogue record)
- Wang, X.-J. (1993). Genesis of bursting oscillations in the Hindmarsh–Rose model and homoclinicity to a chaotic saddle. *Physica D*, 62(1–4), 263–274. https://doi.org/10.1016/0167-2789(93)90286-A (catalogue record)
- González-Miranda, J. M. (2003). Observation of a continuous interior crisis in the Hindmarsh–Rose neuron model. *Chaos*, 13(3), 845–852. https://doi.org/10.1063/1.1594851 (abstract)
- Sherwood, W. E., & Guckenheimer, J. (2010). Dissecting the phase response of a model bursting neuron. *SIAM Journal on Applied Dynamical Systems*, 9(3), 659–703. https://doi.org/10.1137/090773519 (excerpt)
- Gilpin, W. (2021). Chaos as an interpretable benchmark for forecasting and data-driven modelling. *NeurIPS Datasets and Benchmarks Track*. https://github.com/GilpinLab/dysts (excerpt)
