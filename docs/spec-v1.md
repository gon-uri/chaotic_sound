# chaotic_sound: v1 specification

- Status: **v0.9** (2026-12-18), with two additions of batch 5 (2026-12-22, ADR 0046):
  audio cables fade when a running patch is rewired (§6 "Cable fades"), and a Sum may keep
  its level as cables are added (`law`, §4.3). Without them every patch renders
  bit-identically. v0.9 adds the **route to chaos** (ADR 0033): a Dynamical
  box's `range` setting can be `route`, where the knob travels from a period-1 limit cycle
  through the period-doubling cascade into chaos, with the note held (§4.2 "Range"), from
  the catalog's new per-system `route` object (§7). With the default `range` (`chaos`) every
  v0.8 patch renders bit-identically. v0.9 also adds a tenth system that only the Chaos box
  runs, the **Hindmarsh–Rose** bursting neuron (ADR 0038): the catalog's `boxes` field says
  which boxes may use a system, and its period is the time between bursts (`burst`, §7). It adds **drive loops** too (ADR 0039): Dynamical
  boxes may drive each other through `sync` → `drive` cables (two voices, or a ring), and
  the members of a loop are integrated together, stage by stage (§3, §4.2 step 6 "Drive
  loops", §6); a patch without a drive loop renders bit-identically. v0.8 added **coupling** (ADR 0026): one Dynamical box can
  pull another onto its orbit through a `drive` input, a `sync` output, a `coupling` knob and
  a `couple` setting (§4.2), with the catalog field `default_coupling` (§7); and two boxes,
  **Noise** and **Ring modulator** (§4.15, §4.16). A box without a `drive` cable is
  bit-identical to v0.7. v0.7 added playing and "chaos as composer" (ADR 0021): the
  **gate** convention (§3), key presses as **performance events** (§6), and five boxes:
  **Keyboard**, **Envelope**, **Chaos**, **Sample & hold** and **Quantizer** (§4.10–4.14).
  v0.6 added three effect boxes, **Filter**, **Delay** and **Reverb** (§4.6–4.9, ADR 0018). v0.5 added the owner's **tonality** knob and input (harmonic
  resynthesis, §4.2 step 7, ADR 0015) and makes the Output volume perceptual (§4.4). v0.4
  added the live-edit rules, the NaN guards and the document rules found by the TypeScript
  engine review (ADR 0014). v0.3 followed the owner's review, the Phase 1 studies and the
  code review.
- Scope: the behavior of every box in the first version. Every engine (the Python reference
  in `lab/`, the TypeScript engine, a possible future C++ core) must follow this document.
  Golden tests check that they do (ADR 0011).
- Rationale: the "why" behind each choice is in `decisions/` (ADRs) and `math/tuning.md`.

Formulas are exact and are meant to be implemented literally in IEEE-754 float64.
"Implementation-defined" marks the few places where engines may differ.

## 1. What v1 contains

| Box | `type` | Produces | Purpose |
|---|---|---|---|
| **Modulator** | `modulator` | control in [0, 1] | Slow periodic or one-shot movement (LFO / envelope) |
| **Dynamical** | `dynamical` | audio (stereo) | Integrates a chaotic ODE tuned to a note |
| **Sum** | `sum` | audio (stereo) | Adds audio signals |
| **Control Sum** | `control_sum` | control in [0, 1] | Adds control signals explicitly |
| **Output** | `output` | speakers / WAV | Final volume, play/stop, WAV export |
| **Filter** | `filter` | audio (stereo) | Low-pass, band-pass or high-pass with resonance |
| **Delay** | `delay` | audio (stereo) | Echo with feedback, tape-like time changes, ping-pong |
| **Reverb** | `reverb` | audio (stereo) | Room to hall: diffusion and an 8-line feedback delay network |
| **Keyboard** | `keyboard` | control: pitch and gate | Plays notes from key presses (performance events) |
| **Envelope** | `envelope` | control in [0, 1] | Attack, decay, sustain, release, started by a gate |
| **Chaos** | `chaos` | control: x, y, z and a gate | A slow attractor: three modulators and a Poincaré-section clock |
| **Sample & hold** | `sample_hold` | control in [0, 1] | Takes its input at each rise of a gate and keeps it |
| **Quantizer** | `quantizer` | control (a pitch) | Rounds a pitch control to the nearest note of a scale |
| **Noise** | `noise` | audio, and control in [0, 1] | White to pink noise; a new random value per sample |
| **Ring modulator** | `ringmod` | audio (stereo) | Multiplies two audio signals: sum and difference tones |

Systems: **Lorenz, Rössler, Chua, Rikitake dynamo, Duffing (forced), Moore–Spiegel, Aizawa,
Rucklidge, Sprott's jerk** (the last four added by ADR 0029).

Not in v1 (see the roadmap): modulator properties (duty, min/max, phase), effects
other than the three above (chorus, distortion, …), feedback cables, MIDI devices (keys
arrive as performance events with MIDI note numbers, §6; no velocity, no pitch bend),
polyphony (one note per Keyboard box), a step sequencer, oversampling, and languages other
than English.

## 2. Glossary

| Term | Meaning |
|---|---|
| **Patch** | The whole graph: boxes plus cables. |
| **Block / box** | A processing unit. Code says *block*; the UI says *box*. |
| **Port** | A named input or output of a block, typed `audio` or `control`. |
| **Cable** | A directed connection from an output port to an input port of the same type. |
| **Knob** | A user setting in [0, 1]. Some knobs have an input port with the same name that overrides them. |
| **Setting** | A choice that can't be modulated (system, note, shape, mode, …). |
| **System time τ** | The ODE's own time variable. |
| **Real time t** | Seconds of audio. |
| **Time scale k** | System time per second: τ = k·t. |
| **Characteristic period P** | The period of the system's main oscillation, in system time, measured by the lab on the most pitched variable and used whatever variable is heard (ADR 0010). |
| **Observable** | The state variable that becomes the audio. Phase variables (Duffing's z) are never observables. |
| **Normalized parameter u** | The [0, 1] knob, mapped linearly onto the system parameter's range [p_min, p_max]. |
| **Pitch lock** | Adjusting k as the parameter moves, so that the note stays fixed and only the timbre changes. |
| **Catalog** | The generated JSON (`catalog/systems.json`): per system, ranges and tables. |
| **Route to chaos** | (v0.9) A second knob range of a system: from a period-1 limit cycle through the period-doubling cascade into chaos. |
| **Loop time** | The time of one turn of the orbit around its centre: the mean time between upward crossings of the tuning variable's mean. Through a period doubling the orbit's period doubles but the loop time does not. |

## 3. Signal conventions and graph rules

- **Sample rate** fs: any positive rate. The browser uses the device rate divided by the
  smallest whole number that brings it to 96 000 Hz or less (48 000 → 48 000, 192 000 →
  96 000, 352 800 → 88 200); offline renders default to 48 000 Hz. Engines reject
  non-finite or non-positive rates.
- **Audio** is stereo with a nominal range of [-1, 1]. A dynamical box at amp = 1 has an RMS
  of about 0.25 (spec §4.2 step 7; the tonality mix can move it by about ±1.2 dB).
- **Control** signals are mono, in [0, 1].
- **Sanitizing.** Before a control value reaches any block input, NaN → 0, +∞ → 1, −∞ → 0,
  then it is clipped to [0, 1]. This applies to **each cable separately**.
- **Gates.** A gate is a control signal read as off or on; it needs no cable type of its
  own. A gate g is **high** at sample n when g[n] ≥ 0.5. It **rises** at n when g[n] ≥ 0.5
  and g[n−1] < 0.5, with g[−1] = 0 at the block's reset: a gate that starts high rises on
  the first sample. An input without a cable reads as 0 (so a cable connected live while
  its value is high rises on its first sample). Boxes that make a gate (Keyboard, Chaos)
  write exactly 0 or 1; a square Modulator is already a gate.
- **Pitch controls.** A control that carries a pitch maps [0, 1] linearly onto the MIDI
  range of the box that reads it: m = m_min + q·(m_max − m_min), with m_min, m_max the MIDI
  numbers of its `pitch_min`, `pitch_max` (§4.2 step 1). The Keyboard and the Quantizer
  write pitch controls with the same two settings and the same defaults (A1, A5), so their
  notes land exactly when the ranges agree.
- **Cables.**
  - One output may feed any number of inputs.
  - Inputs accept **exactly one cable**, except `sum.in` (audio) and `control_sum.in`
    (control), which accept any number. The engine adds those cables (after sanitizing, for
    control).
  - The same (from, to) pair may appear only once.
  - Cables must join ports of the same type.
- **Override.** A connected cable replaces its knob's value.
- **Graph.**
  - It must be acyclic (no feedback cables in v1; the Delay and Reverb boxes keep their
    feedback inside), except for **drive loops** (v0.9, ADR 0039): a cycle whose boxes are
    all Dynamical and whose cables all go from a `sync` output to a `drive` input. Since
    `drive` takes one cable, such a cycle is a ring: two voices driving each other, or
    three or more each driving the next. A box driving itself is refused, and so is every
    other cycle (through `out`, an effect, a Sum, …).
  - It has exactly one Output block, which may have no cable, in which case it renders
    silence.
  - Block ids are non-empty strings without `.` that have a UTF-8 encoding (no unpaired
    surrogate halves), because step 9 of §4.2 hashes their UTF-8 bytes.
  - A port reference `"block.port"` splits at the first `.`.

## 4. Boxes

### 4.1 Modulator

| Name | Kind | Values | Default |
|---|---|---|---|
| `shape` | setting | `sine`, `triangle`, `square`, `ramp_up`, `ramp_down` | `sine` |
| `period_s` | setting | number ≥ 0.001 (seconds) | 4.0 |
| `mode` | setting | `loop`, `once` | `loop` |
| `out` | output | control | |

For sample i (i = 0 at the start of playback or render), compute in float64:

  t = i / fs,  c = t / T  (T = `period_s`),
  φ = c − floor(c) in `loop` mode,  φ = min(c, 1) in `once` mode,

and output shape(φ):

| Shape | shape(φ) | Value at φ = 0 | Value held at the end of `once` (φ = 1) |
|---|---|---|---|
| sine | (1 − cos 2πφ) / 2 | 0 | 0 |
| triangle | 1 − \|2φ − 1\| | 0 | 0 |
| square | 1 if φ < ½, else 0 | 1 | 0 |
| ramp_up | φ | 0 | 1 |
| ramp_down | 1 − φ | 1 | 0 |

### 4.2 Dynamical

| Name | Kind | Values | Default |
|---|---|---|---|
| `system` | setting | `lorenz`, `rossler`, `chua`, `rikitake`, `duffing`, `moorespiegel`, `aizawa`, `rucklidge`, `sprottjerk` (the systems whose `boxes` include `dynamical`, §7; naming another, such as `hindmarshrose`, is an error) | `rossler` |
| `range` | setting (v0.9) | `chaos` (the chaotic range) or `route` (the route to chaos) | `chaos` |
| `note` | setting | note name, C0 … C8 (grammar below) | `A3` (220 Hz) |
| `cents` | setting | −100 … +100 | 0 |
| `pitch_min`, `pitch_max` | settings | note names, C0 … C8, pitch_min < pitch_max | `A1`, `A5` |
| `observable` | setting | an audible variable of the system | catalog `default_observable` |
| `observable_right` | setting | an audible variable, or omitted (mono) | omitted |
| `pitch_lock` | setting | `true` / `false` | `true` |
| `amp_curve` | setting | `perceptual`, `linear` | `perceptual` |
| `seed` | setting | integer in [0, 2³¹) | stable hash of the block id |
| `param` | knob + control input | [0, 1] | catalog `u_default` |
| `amp` | knob + control input | [0, 1] | 1.0 |
| `pitch` | control input | [0, 1] (no knob: `note` is the manual value) | |
| `tonality` | knob + control input | [0, 1]: 0 = the raw attractor, 1 = fully harmonic | 0.3 |
| `couple` | setting | an audible variable of the system: the one `sync` sends and `drive` pulls | catalog `default_coupling` |
| `coupling` | knob + control input | [0, 1]: how hard `drive` pulls (step 6) | 0.5 |
| `drive` | input (one cable) | audio: another box's `sync` (or any audio) | |
| `out` | output | audio | |
| `sync` | output | audio: the variable `couple`, level-normalized, before tonality, amp and the DC blocker (step 7) | |

**Range** (v0.9, ADR 0033). The setting picks which tables of the catalog entry the box
plays (§7):

- `chaos`: the entry's own tables, as in v0.8. The knob covers the chaotic range.
- `route`: the tables of the entry's `route` object. Knob 0 is a period-1 limit cycle a
  little before the first period doubling; the knob then crosses the cascade (period 2,
  period 4, …) into chaos at knob 1. Wherever the steps below read a catalog quantity
  (`u_grid`, `u_default`, the `period` table, the `mean`, `std` and `peak` tables of the
  observables, `h_max`, `bounds`, `initial_condition`), they read the route's; step 4 maps
  the knob through the route's table `p` instead of the linear map. The entry's
  `default_observable` and `default_coupling` keep their meaning (the route has none of its
  own). The route's `period` table is the **loop time** (glossary), so the component at the
  note stays at the note while the orbit's period doubles: tones one and two octaves below
  it appear, and the note itself does not move.
- A system without a `route` object treats `route` as `chaos` (so a box whose `system`
  changes never becomes invalid). In catalog v2 with routes, Rössler, Chua and Sprott's
  jerk have one (§7).

**Note grammar**: a letter `A`–`G` (either case), at most one accidental (`#` or `♯` sharp,
`b` or `♭` flat), and an octave from −1 to 9, with no spaces. MIDI number
m = 12·(octave + 1) + semitone(letter) ± accidental (C4 = 60, A4 = 69). A box accepts only
notes from C0 (12) to C8 (108).

Per chunk and per sample i:

1. **Pitch.**
   - Without a `pitch` cable: f = 440·2^((m + cents/100 − 69)/12), constant. (Written this
     way, not as a product of two powers, because that is the exact float64 expression both
     engines evaluate.)
   - With a cable: q is smoothed by the control smoother of step 2, with
     y[−1] = the first q value of the cable. If the cable is removed during playback and a
     chunk is processed without it (the box plays its note again), a cable connected later
     starts again from its own first value. A cable swapped for another between two chunks
     is a change of the pitch control: q glides from the old value like any jump. Then
     m(t) = m_min + q_s·(m_max − m_min), with m_min, m_max the MIDI numbers of `pitch_min`,
     `pitch_max` (cents ignored), and f = 440·2^((m(t) − 69)/12).
   - Engines reject f ≥ fs/2 at reset.
2. **Control smoothing**: one-pole filters, output taken after the update:
   y[n] = y[n−1] + α_n·(x[n] − y[n−1]).

   | Signal | α_n | Initial value y[−1] |
   |---|---|---|
   | amp a | α = 1 − exp(−1/(0.005·fs)) | 0, so every box fades in |
   | parameter u (**slew**, ADR 0013) | 1 − exp(−1/(τ_n·fs)), τ_n = max(0.005, 2/f_n) | the first control value (no initial glide) |
   | pitch q | α = 1 − exp(−1/(0.005·fs)) | the first control value (no initial glide) |
   | tonality τ | α = 1 − exp(−1/(0.005·fs)) | the first control value (no initial glide) |
   | coupling c | α = 1 − exp(−1/(0.005·fs)) | 0; the state is also set to 0 in every chunk without a `drive` cable, so coupling always fades in |

   Here x is the cable value if connected, otherwise the knob. A state with |y| < 1e-30 is
   set to 0 (flush-to-zero).
3. **Amp curve.** g = a_s^(1/(2·log₁₀2)) ≈ a_s^1.6609640474436813 (`perceptual`: halving a
   is −10 dB) or g = a_s (`linear`).
4. **Parameter.** p = p_min + clip(u_s, 0, 1)·(p_max − p_min). With `range` = `route`
   (v0.9): p = interp(clip(u_s, 0, 1), route `u_grid`, route `p`), linear interpolation
   between grid nodes as in step 5 (the table is monotone; it may decrease).
5. **Time scale.**
   - With pitch lock: k = P(u_s)·f.
   - Without: k = P(u_default)·f.
   - P(u) is the catalog's `period` table, interpolated linearly in u (clip u to [0, 1];
     linear interpolation between grid nodes).
6. **Integration.**
   - Δτ = k/fs, and n_sub = clamp(⌈Δτ/h_max⌉, 1, 4096).
   - Take n_sub classical RK4 steps of h = Δτ/n_sub, with p held constant within the sample.
   - Wrap phase variables (Duffing's z) to [0, 2π) with the floating-point remainder: r = fmod(x, 2π), plus 2π if r < 0, and −0 becomes +0 (Python's `%`).
   - h_max comes from the catalog.
   - **Sample timing**: the sample's output is the state *after* this advance.
   - **Coupling** (v0.8, ADR 0026). With a `drive` cable, the equation of the variable v =
     `couple` (index j) gains a diffusive term: dv/dτ = f_v(x) + ε·(v★ − v). Per sample,
     before the advance, in this order (u_s from step 2, P(u_s) from step 5, and μ_v, σ_v,
     π_v the catalog tables of v interpolated at u_s as in step 7):
     1. c_s from the step 2 smoother (x = the `coupling` cable if connected, else the knob).
     2. d = 0.5·(L + R), the mean of the cable's two channels; a NaN d becomes 0.
     3. s_v = min(0.25/σ_v, 0.8/π_v) (step 7's scale), δ = d/s_v, then
        δ = clip(δ, −B, B) with B = 1.2·π_v; v★ = μ_v + δ. (So a `sync` signal of another
        box with the same system and knob position comes back as its own v, and any other
        audio, even a full-scale square wave, asks only for values the variable reaches on
        its own attractor: ±1.2 robust peaks. ±∞ is clipped like any large value.)
     4. ε = (C·(c_s·c_s))/P(u_s), with C = 20 (`COUPLING_C`), in 1/system time: κ = ε·P =
        20·c_s² pulls per loop of the attractor, whatever the knob `param` does. With pitch
        lock off P(u_s) is still used (it is the orbit's own loop time).

     Every RK4 stage adds the term after the right-hand side, at the stage's own point:
     k_q[j] ← k_q[j] + ε·(v★ − point_q[j]) for q = 1 … 4 (point_1 = x, point_2,3 = x + h/2·k,
     point_4 = x + h·k3). ε and v★ are held constant during the sample (like p). n_sub is
     unchanged: ε·h ≤ C·h_max/P_min = C/256 < 0.08, far inside RK4's stability limit 2.78.
     Phase variables are never coupled. The safety reset of step 8 applies unchanged.

     The term is **skipped** for a chunk (the v0.7 step runs, bit-identical) when no `drive`
     cable is connected, or when, at the chunk's start, the `coupling` knob is 0, no
     `coupling` cable is connected and c_s = 0. Otherwise it is added on every sample of the
     chunk (also where ε = 0). The leader is processed first (topological order, §6), so
     a follower reads the leader's state of the same sample: there is no delay.
   - **Drive loops** (v0.9, ADR 0039). The members of a drive loop (§3) are processed as
     one unit. Each member runs steps 1–5 alone, and its coupling items 1 and 4 (c_s from
     the smoother in **every** chunk: the skip rule does not apply, a knob at 0 gives
     ε = 0) together with s_v, μ_v and B = 1.2·π_v at u_s. Then, per sample:
     1. every member m sets its parameter, and N = the largest of the members'
        n_sub (computed as above from each member's own Δτ_m and h_max,m); member m takes
        h_m = Δτ_m/N, or h_m = 0 if its Δτ_m is non-finite or negative;
     2. the loop takes N **joint** RK4 steps. In each stage q, first every member
        evaluates its right-hand side at its stage point (point_1 = x, point_2,3 =
        x + (0.5·h)·k, point_4 = x + h·k3, as above); then each member m adds
        ε_m·(v★_m − point_q,m[j_m]) to k_q,m[j_m], with v★_m computed by items 2–3 from
        d = s_v,src·(point_q,src[j_src] − μ_v,src), the `sync` value its source member
        would have **at that stage point** (src = the member whose `sync` cable enters m's
        `drive`; d NaN → 0). So the exchange has no delay: this is classical RK4 of the
        joint system in real time, every member's step spanning the same 1/(N·fs) seconds;
     3. each member then wraps its phases, runs its own safety check and reset (step 8)
        and records its state.

     Each member then runs step 7 alone (its `out` and its `sync`). The `drive` cables of
     a loop carry the members' `sync` like any cable (other boxes may read them), but the
     members do not read them as inputs. ε, s_v, μ_v and B are held for the sample. A
     member's mute (§6) does not touch the exchange.
7. **Audio.**
   - Per channel, the level-normalized signal r = s(u_s) · (x_obs − μ(u_s)), with
     s(u) = min(0.25/σ(u), 0.8/π(u)).
   - μ, σ and π are the catalog's mean, standard deviation and robust peak tables of the
     observable, interpolated as in step 5.
   - **Tonality** (harmonic resynthesis, ADR 0015). It moves the energy of each harmonic band
     of r onto a clean partial, so the sound becomes harmonic while keeping the attractor's
     own balance of harmonics. Per channel, with K = 8 harmonics (they hold more than 99.9%
     of the power of every v1 system over its whole knob range):
     1. The fundamental actually heard: f_a = f with pitch lock, f_a = f·P(u_default)/P(u_s)
        without.
     2. Phase: φ_n = frac(φ_{n−1} + f_a/fs) with φ_{−1} = 0 (frac(v) = v − floor(v)), and
        z = cos(2πφ_n) + i·sin(2πφ_n). The k-th power w_k = w_{k−1}·z, with w_0 = 1, is
        computed by complex multiplication (a + ib)(c + id) = (ac − bd) + i(ad + bc).
     3. Band k (k = 1 … K): the complex baseband signal r·conj(w_k) = (r·Re w_k, −r·Im w_k),
        low-passed: each part goes through the same 4th-order Butterworth low-pass with
        cut-off f_a/2, built as two cascaded state-variable filters in trapezoidal (TPT)
        form, which stay well-behaved when the cut-off moves. With G = tan(π·(f_a/2)/fs)
        and, for Q ∈ {1/(2cos(π/8)), 1/(2cos(3π/8))} in that order, κ = 1/Q,
        a1 = 1/(1 + G·(G + κ)), a2 = G·a1, a3 = G·a2, each section maps its input x and
        states (s1, s2) (zero at reset) to its output v2:
        v3 = x − s2; v1 = a1·s1 + a2·v3; v2 = s2 + a2·s1 + a3·v3; s1 ← 2·v1 − s1;
        s2 ← 2·v2 − s2. The coefficients are recomputed whenever f_a differs from the
        previous sample's; the states are kept. This gives c_k = (c_re, c_im).
     4. Band statistics, both smoothed with the same coefficient: the power
        p_k[n] = p_k[n−1] + β_n·(c_re² + c_im² − p_k[n−1]) and the complex amplitude
        v_k[n] = v_k[n−1] + β_n·(c_k − v_k[n−1]) (real and imaginary parts separately),
        with p_k[−1] = v_k[−1] = 0 and β_n = max(1 − exp(−1/(T_τ·fs)), 1/(n + 1)) (a running
        mean at the start, then exponential). T_τ = 0.002·10^(3·τ_s) seconds: 2 ms at τ = 0
        (the partials follow the attractor's fluctuations) up to 2 s at τ = 1 (steady
        partials). n counts samples since the block's reset. β's exponential part and the
        mix gains of item 7 are recomputed whenever τ_s changes.
     5. Partial weight (stays below Nyquist): q_k = clip((0.45·fs − k·f_a)/(0.05·fs), 0, 1).
     6. The tonal signal: each band becomes one partial with the band's smoothed power and
        smoothed phase, t = Σ_k q_k · 2·√p_k · (Re v_k·Re w_k − Im v_k·Im w_k) / d_k, with
        d_k = max(|v_k|, 0.1·(1 − τ_s)·√p_k) and |v_k| = √(Re v_k² + Im v_k²); a term with
        d_k = 0 is 0. (A sine A·cos(kθ + ψ) comes out unchanged. Following the band's own slowly
        varying phase, instead of a fixed phase kθ, keeps the partials from beating against
        the raw signal. The floor, where |v_k|/√p_k is the band's phase coherence, makes an
        incoherent band fade through zero instead of flipping its phase; it vanishes at
        τ = 1, where 2 s of smoothing makes phase changes slow; ADR 0015.)
     7. Mix: m = (1 − τ_s)^0.75·r + τ_s^0.75·t. The exponent sits between equal amplitude
        (exact for a coherent sum) and equal power (exact for an incoherent one); it keeps
        the level of every v1 system within about ±1.2 dB.

     Evaluate the sums and products left to right as written. At the start of each chunk,
     when the `tonality` knob is 0, no cable is connected and τ_s = 0, m = r and this step
     is skipped for the chunk. When the step runs again after being skipped, both channels'
     tonal state starts from its reset value.
   - Then y = g · m, with g from step 3, and the **DC blocker**
     y_out[n] = y[n] − y[n−1] + R·y_out[n−1], with R = exp(−2π·5/fs), zero initial state and
     flush-to-zero.
   - Mono puts `observable` on both channels; stereo puts `observable` on the left and
     `observable_right` on the right. Each channel has its own tonality state.
   - **`sync`** (v0.8) = s_v·(v − μ_v) on both channels, with v = `couple` after the advance
     and s_v, μ_v at u_s as above: the r of this step for the variable `couple`, computed
     whether or not anything listens. It is the raw orbit, whatever tonality, amp, mute
     (§6) and the DC blocker do to the sound. After a safety reset it carries the reset
     state like every other output.
8. **Safety.**
   - A reset happens if the state becomes non-finite (also through the drive term), leaves the catalog's bounding box
     [`bounds.lo`, `bounds.hi`], or Δτ is non-finite or negative.
   - On a reset, the state goes back to the perturbed initial condition of step 9, and a
     `safety_resets` counter is incremented and reported as diagnostics.
   - Defense in depth: if a DC-blocker state (step 7) becomes non-finite after a chunk, both
     channels' DC-blocker states are set to 0 and `safety_resets` is incremented. Likewise,
     if a channel's tonal band statistics (p_k, v_k) become non-finite, that channel's
     tonal state is reset and `safety_resets` is incremented. (With a valid catalog this
     cannot happen; it keeps one bad sample from silencing a box, or a partial, forever.)
9. **Initial condition and seeding (portable).**
   - seed = CRC-32 (IEEE 802.3, as in zlib) of the block id's UTF-8 bytes, ANDed with
     0x7FFFFFFF, unless `seed` is given.
   - Draw from the **mulberry32** generator, 32-bit arithmetic modulo 2³²:

     ```
     a ← (a + 0x6D2B79F5) mod 2³²
     t ← imul(a ⊕ (a ≫ 15), a ∨ 1)
     t ← ((t + imul(t ⊕ (t ≫ 7), t ∨ 61)) mod 2³²) ⊕ t
     uniform = (t ⊕ (t ≫ 14)) / 2³²
     ```

     Here ≫ is the logical right shift and imul is the low 32 bits of the product.
   - For each state variable j in order, z_j = √(−2·ln(1 − U₁))·cos(2π·U₂) (two uniforms per
     variable).
   - x₀_j = IC_j + 10⁻⁶·σ_j(u_default)·z_j, where σ_j is replaced by 1 for phase variables
     and IC is the catalog's `initial_condition` (with `range` = `route`: the route's IC, σ
     table and `u_default`).

### 4.3 Sum

| Name | Kind | Values | Default |
|---|---|---|---|
| `in` | input (any number of cables) | audio | |
| `gain` | knob | [0, 1] | 1.0 |
| `law` | setting | `sum` (cables add up), `even` (the level stays) | `sum` |
| `out` | output | audio | |

out = g · Σ inputs (0 with nothing connected), with g = `gain` (`sum`) or
g = `gain`/√(max(1, N)) (`even`), where N is the number of cables connected to `in`. N signals
that move independently add in power, so `even` keeps about the level of one of them however
many there are; copies of one signal still grow, by √N. N counts the cables of the patch,
muted sources included. Live, `gain`, `law` and N are all live: g glides to its new value
(§6), beside the fade of the cable itself.

### 4.4 Output

| Name | Kind | Values | Default |
|---|---|---|---|
| `in` | input (one cable) | audio | |
| `volume` | knob | [0, 1] | 0.8 |

- y = softclip(v · in), with the perceptual curve of §4.2 step 3: v = volume^(1/(2·log₁₀2))
  (halving the knob is −10 dB; the default 0.8 is a gain of 0.69). softclip(x) = x for
  |x| ≤ 0.9, and sign(x)·(0.9 + w·tanh((|x| − 0.9)/w)) otherwise, with w = 1 − 0.9 computed in
  float64 (0.09999999999999998, not the literal 0.1). A NaN sample becomes 0, so a broken
  box never reaches the speakers.
- **WAV export**: an offline render of a chosen length (default 10 s) at 48 kHz, stereo.
  The length is round(seconds·fs) frames and the header rate round(fs), rounding half to
  even. 16-bit PCM (round(clip(x, −1, 1)·32767), half to even) by default; 32-bit float is
  available.

### 4.5 Control Sum

| Name | Kind | Values | Default |
|---|---|---|---|
| `in` | input (any number of cables) | control | |
| `gain` | knob | [0, 1] | 1.0 |
| `out` | output | control | |

out = clip(gain · Σ inputs, 0, 1), where each input is sanitized first (§3). With nothing
connected, out = 0. gain = 0.5 averages two inputs.

### 4.6 Effects: common rules

Filter, Delay and Reverb (§4.7–4.9) share these rules (ADR 0018).

- **Ports.** `in` is an audio input (one cable) and `out` an audio output. Without a cable
  the input is silence, and the box keeps running, so a tail goes on after its cable is
  removed. A non-finite input sample is read as 0, per channel.
- **Stereo.** The two channels share every coefficient and have separate states.
- **Knob smoothing.** Every knob except Delay's `time` and Reverb's `size` goes through the
  one-pole of §4.2 step 2, y[n] = y[n−1] + α·(x[n] − y[n−1]) with α = 1 − exp(−1/(0.005·fs)),
  y[−1] = the first control value (no initial glide), and flush-to-zero. Here x is the cable
  value if connected (sanitized, §3), otherwise the knob. A coefficient that depends on
  smoothed values is computed on the first sample and recomputed on every sample where one
  of them differs from the previous sample's value.
- **Dry/wet mix** (Delay and Reverb), from the smoothed `mix` m:
  g_dry = sin(h·(1 − m)), g_wet = sin(h·m), with h = 0.5·π, and out = g_dry·x + g_wet·w per
  channel (x the input, w the wet signal). The law keeps the power of uncorrelated dry and
  wet signals constant; it gives exactly 1 and 0 at both ends.
- **Seconds to samples**: n = floor(t·fs + 0.5).
- **Flush-to-zero**: every filter state and every value written into a delay line is set to 0
  when its magnitude is below 1e-30.
- **Order.** Evaluate every expression left to right as written, sums in index order.
- **Safety.** Each effect reports `safety_resets`, like the dynamical box. When a guard below
  finds a non-finite state after a chunk, the box's state (filter memories, lines) is
  cleared to its reset value and the counter is incremented. With finite input this can only
  happen when the input is close to the float64 limit (about 1e308), where sums overflow.

### 4.7 Filter

| Name | Kind | Values | Default |
|---|---|---|---|
| `mode` | setting | `lowpass`, `bandpass`, `highpass` | `lowpass` |
| `cutoff` | knob + control input | [0, 1]: 20 Hz … 20 kHz, exponential | 0.6 (1262 Hz) |
| `resonance` | knob + control input | [0, 1]: Q from 0.5 (no peak) to 12 | 0.3 (Q = 1.30) |
| `in` | input | audio | |
| `out` | output | audio | |

A 12 dB/octave state-variable filter in trapezoidal (TPT) form, the section of §4.2 step 7
item 3. Per sample:

1. Smooth the cutoff u and the resonance r (§4.6). Because u is already a logarithmic
   frequency, a sweep moves evenly in octaves.
2. Coefficients (recomputed when u_s or r_s changes):
   - f_c = min(20·1000^u_s, 0.45·fs) and G = tan(π·f_c/fs), evaluated as tan((π·f_c)/fs);
   - Q = 0.5·24^r_s and κ = 1/Q;
   - a1 = 1/(1 + G·(G + κ)), a2 = G·a1, a3 = G·a2;
   - level compensation c = 1/√(max(1, √2·Q)), with √2 the nearest float64.
3. Per channel, with input x and states (s1, s2) (zero at reset):
   v3 = x − s2; v1 = a1·s1 + a2·v3; v2 = s2 + a2·s1 + a3·v3; s1 ← 2·v1 − s1;
   s2 ← 2·v2 − s2 (then flush both). The responses are lp = v2, bp = v1 and
   hp = x − κ·v1 − v2.
4. y = c·(w_lp·lp + w_bp·bp + w_hp·hp), with weight 1 for the selected mode and 0 for the
   others (a live mode change glides them, §6).

The responses are the analog prototypes 1/D, s/D and s²/D, with D = s² + κ·s + 1, mapped by
the bilinear transform prewarped at f_c (s = (1/G)·(1 − z⁻¹)/(1 + z⁻¹)). At f_c all three
have gain Q, so without c the peak would reach +21.6 dB at r = 1. The power a 2-pole response passes from white noise grows like Q,
so c keeps a broadband sound at about the same level through the low-pass and band-pass for
Q ≥ 1/√2 (within 0.3 dB). The peak is then
at most 2.92 (+9.3 dB), and the pass band drops by up to 12.3 dB at r = 1, as in analog
ladder filters. (For the high-pass the same c acts on the band near the cut-off, the mirror
image in log frequency; one c for all modes keeps the peak the same when the mode changes.)

**Safety**: if a filter state is non-finite after a chunk, both channels' states are set to 0.

### 4.8 Delay

| Name | Kind | Values | Default |
|---|---|---|---|
| `time` | knob + control input | [0, 1]: T = 0.01·300^u s (10 ms … 3 s) | 0.55 (230 ms) |
| `feedback` | knob | [0, 1]: loop gain 0.9·u | 0.4 |
| `mix` | knob + control input | [0, 1]: dry … wet (§4.6) | 0.35 |
| `ping_pong` | setting | `true` / `false` | `false` |
| `in` | input | audio | |
| `out` | output | audio | |

State: one line per channel (the values written into it, 0 before the start), a delay length
D in samples (a real number), and the feedback low-pass states f_L, f_R (0 at reset). Per
sample:

1. **Target.** T = 0.01·300^u from the time control u (the cable if connected, else the
   knob), and D_t = max(3, T·fs), recomputed when u changes. The 5 ms smoother is not used:
   step 2 smooths the time instead.
2. **Tape slew.** D ← D + clip(β·(D_t − D), −0.5, 0.5), with β = 1 − exp(−1/(0.1·fs)) and
   D[−1] = the first D_t. So D follows the time like a tape head: a 100 ms one-pole whose
   speed is limited to half a sample per sample. A moving time bends the pitch of the echoes
   (by a factor between 0.5 and 1.5) instead of clicking.
3. **Read** each line D samples back with 4-point cubic Hermite (Catmull–Rom)
   interpolation. With k = floor(D) and φ = D − k: if φ = 0, b = k and t = 0; otherwise
   b = k + 1 and t = 1 − φ. Let y₋₁, y₀, y₁, y₂ be the values written b + 1, b, b − 1 and
   b − 2 samples before the current one (b ≥ 3, so all are in the past). Then
   c1 = 0.5·(y₁ − y₋₁), c2 = y₋₁ − 2.5·y₀ + 2·y₁ − 0.5·y₂,
   c3 = 0.5·(y₂ − y₋₁) + 1.5·(y₀ − y₁), and v = ((c3·t + c2)·t + c1)·t + y₀. For an integer
   D, v is exactly the value written D samples ago. (The positions come from D alone, so
   they do not depend on how long the render has been running.)
4. **Feedback low-pass**: f_c ← f_c + a·(v_c − f_c), a = 1 − exp((−2π·4000)/fs).
5. **Line inputs**, with g = 0.9·fb_s (fb the smoothed feedback), p = 1 with ping-pong and 0
   without, and q = 1 − p:
   in_L = q·x_L + p·(0.5·(x_L + x_R)) + g·(q·f_L + p·f_R),
   in_R = q·x_R + g·(q·f_R + p·f_L).
6. **Write** softclip(in_c) (§4.4) into line c, then flush. (So an input above 0.9 is
   already gently saturated in its first echo, as on tape.)
7. **Output**: out_c = g_dry·x_c + g_wet·v_c (§4.6).

So echo k arrives k·T after the sound. Without ping-pong each echo is the previous one times
g, darkened by one more pass through the 4 kHz low-pass. With ping-pong the mono sum enters
the left line and the feedback crosses over: the echoes alternate left, right, left. The soft
clip keeps the lines below 1 whatever the feedback and the input, so a sustained sound that
resonates with the delay saturates gently instead of growing (the comb's peak gain is
1/(1 − g) ≤ 10 below the clip). The wet signal stays below 1.25 (the cubic's overshoot).

A line needs at least 3·fs + 4 samples of memory (engines use a ring buffer).

**Safety**: if a value written during a chunk is non-finite, or a low-pass state is
non-finite after it, both lines and both low-pass states are cleared.

### 4.9 Reverb

| Name | Kind | Values | Default |
|---|---|---|---|
| `size` | knob | [0, 1]: line lengths ×2^(2u − 1) (20–40 ms … 80–160 ms) | 0.5 |
| `decay` | knob | [0, 1]: T60 = 0.3·100^u s (0.3 … 30 s) | 0.5 (3 s) |
| `damping` | knob | [0, 1]: the T60 at Nyquist is 10^(−u)·T60 | 0.4 |
| `mix` | knob + control input | [0, 1]: dry … wet (§4.6) | 0.3 |
| `in` | input | audio | |
| `out` | output | audio | |

A feedback delay network (FDN, Jot and Chaigne 1991) of eight lines with a Hadamard
feedback matrix, fed through input diffusion. Constants and lengths (computed at reset, and
for `size` again on a live change, §6):

- **Diffuser**: four Schroeder all-passes per channel, j = 0 … 3, with lengths
  M_j = max(1, floor(t_j·fs + 0.5)), t = (0.0048, 0.0036, 0.0127, 0.0093) s, and gains
  γ = (0.75, 0.75, 0.625, 0.625) (after Dattorro 1997).
- **Line lengths**: S = 2^(2·size − 1); for i = 0 … 7, d_i = S·(0.040·2^(i/7)) seconds and
  n_i = max(1, floor(d_i·fs + 0.5)). Then, for i in order, while gcd(n_i, n_j) ≠ 1 for some
  j < i, n_i ← n_i + 1. The lengths are mutually prime at every sample rate, so the echo
  patterns of the lines never line up. At 48 kHz and size 0.5: 1920, 2123, 2341, 2587, 2857,
  3151, 3479, 3847 samples.
- **Signs**: input σ = (+1, +1, +1, −1, +1, −1, −1, −1); left output τ_L = (+1, −1, +1, −1,
  +1, −1, +1, −1) and right output τ_R = (+1, +1, −1, −1, +1, +1, −1, −1) (rows 1 and 2 of
  the Hadamard matrix: the outputs are decorrelated); κ = 1/√8, computed as 1/sqrt(8).

Per sample:

1. Smooth `decay`, `damping` and `mix` (§4.6). **Coefficients** (recomputed when the
   smoothed decay or damping changes): T = 0.3·100^decay_s and ρ = 10^(−damping_s). For each
   line, e_i = (−3·n_i)/(fs·T), g0 = 10^(e_i), gN = 10^(e_i/ρ), b_i = (g0 − gN)/(g0 + gN) and
   c_i = (1 − b_i)·g0. The input gain is c_in = √(1 − ḡ·ḡ), with ḡ = 10^((−3·n̄)/(fs·T)) and
   n̄ = (Σ n_i)/8.
2. **Diffuse** each channel: a = x_c; for j = 0 … 3: d = the value stored M_j samples ago in
   all-pass j, v = a + γ_j·d (flushed) is stored, and a ← d − γ_j·v. This gives a_L and a_R.
3. **Read** each line: r_i = the value written n_i samples ago; the absorbent one-pole
   z_i ← c_i·r_i + b_i·z_i (flushed; z_i = 0 at reset), and s_i = z_i.
4. **Outputs**, from the raw reads: o_L = κ·Σ τ_L,i·r_i and o_R = κ·Σ τ_R,i·r_i.
5. **Mix** s with the 8×8 Hadamard matrix (fast Walsh–Hadamard transform): for h = 1, 2, 4,
   for each block start b = 0, 2h, 4h, … < 8, for j = b … b + h − 1:
   (s_j, s_{j+h}) ← (s_j + s_{j+h}, s_j − s_{j+h}).
6. **Write** line i: κ·s_i + (c_in·σ_i)·a_c (flushed), with a_c = a_L for even i and a_R for
   odd i.
7. **Output**: out_c = g_dry·x_c + g_wet·o_c (§4.6).

The feedback matrix κ·H₈ is orthogonal, so the loop loses energy only through the line
filters. Line i's one-pole has gain g0 at 0 Hz and gN at Nyquist: every line loses 60 dB in T
seconds at low frequencies and in ρ·T seconds at Nyquist, whatever its length (Jot's
absorbent filter), so the decay is smooth and nothing rings. Taking the outputs before the
line filters and scaling the input by c_in make the tail of a sustained sound as loud as the
sound itself, whatever the decay (within 1 dB without damping; damping removes highs, so the
tail is darker and up to a few dB quieter). An impulse's tail is weaker for longer decays,
and lasts longer. Diffusion and Hadamard mixing
build up the echo density within about 100 ms.

Each line needs memory for the longest line at any size (engines use the length at size 1
plus a margin).

**Safety**: if a value written into a line during a chunk is non-finite, or a one-pole state
is non-finite after it, every line, all-pass and one-pole state is cleared.

### 4.10 Keyboard

| Name | Kind | Values | Default |
|---|---|---|---|
| `note` | setting | note name, C0 … C8 (§4.2 grammar) | `A3`: the pitch before any key is pressed |
| `pitch_min`, `pitch_max` | settings | note names, C0 … C8, pitch_min < pitch_max | `A1`, `A5` |
| `glide` | knob | [0, 1]: 0 = none, else T_g = 0.002·500^u s (2 ms … 1 s) | 0 |
| `retrigger` | setting | `true` / `false` | `true` |
| `pitch` | output | control (a pitch, §3) | |
| `gate` | output | control (a gate, §3) | |

Keys arrive as **performance events** (§6): `noteOn(m)` and `noteOff(m)`, with m a MIDI
number, an integer in [0, 127] (other values are ignored). One note sounds at a time.

**State**: the **held keys**, a list of at most K = 16 distinct MIDI numbers in the order
they were pressed (the last one is "on top"); the target note m_t; the glide state y; a
**dip** flag; and a **fresh** flag. At reset: no held keys, m_t = the MIDI number of
`note`, y = q(m_t) (below), dip off, fresh on.

**Events** (they apply before the next sample is rendered):

- `noteOn(m)`. Let *held* be true if any key was held before the event. Remove m from the
  list if it is there, then append it on top; if the list then holds more than K keys, the
  oldest (first) one is forgotten. Set m_t = m. If *held* and `retrigger` is true, set
  dip. If fresh: y = q(m_t) (the first note after a reset jumps, it does not glide from
  `note`), and clear fresh.
- `noteOff(m)`. If m is not held, nothing happens. Otherwise remove it; if it was on top
  and keys remain, m_t = the new top (the most recent key still held; no new rise, no
  dip). When no key is left, m_t stays, so the pitch stays and a release tail keeps its
  note.

**Per sample**:

1. The target pitch control q(m_t) = clip((m_t − m_min)/(m_max − m_min), 0, 1), with
   m_min, m_max the MIDI numbers of `pitch_min`, `pitch_max`: the mapping a Dynamical box
   reads (§3), so a key m inside the range plays exactly m on a voice with the same range.
2. Glide: with `glide` = 0, y = q(m_t). Otherwise y ← y + α_g·(q(m_t) − y) with
   α_g = 1 − exp(−1/(T_g·fs)), T_g = 0.002·500^glide, then flush-to-zero (|y| < 1e-30 → 0).
   `pitch` = y.
3. `gate` = 1 if a key is held, else 0. When dip is set, this sample's gate is 0 instead
   and dip is cleared: a new key pressed over a held one makes the gate drop for exactly
   one sample, so an Envelope starts again. With `retrigger` false the gate stays high
   between legato notes.

With no events (an offline render), `pitch` is q(`note`) and `gate` is 0. A key pressed
and released before a single sample is rendered leaves no trace (an adapter that wants
every tap heard holds the release back for a few milliseconds).

### 4.11 Envelope

| Name | Kind | Values | Default |
|---|---|---|---|
| `gate` | input | control (a gate, §3) | |
| `attack` | knob | [0, 1] → T_a = 0.001·10000^u s (1 ms … 10 s) | 0.25 (10 ms) |
| `decay` | knob | same mapping, T_d: the time to fall by 60 dB toward `sustain` | 0.6 (251 ms) |
| `sustain` | knob | [0, 1]: the level held while the gate is high | 0.6 |
| `release` | knob | same mapping, T_r: the time to fall by 60 dB toward 0 | 0.65 (398 ms) |
| `out` | output | control in [0, 1] | |

**Coefficients** (from the knobs; T = 0.001·10000^u for each of the three times):
a = 1 − exp(−ln 6/(T_a·fs)) for the attack, d = 1 − exp(−ln 1000/(T_d·fs)) and
r = 1 − exp(−ln 1000/(T_r·fs)), with ln 6 and ln 1000 the float64 logarithms of 6 and
1000. (A one-pole toward 1.2 started at 0 reaches 1 when 1 − (1 − a)^N = 1/1.2, so after
N = T_a·fs samples; a one-pole loses 60 dB of its distance to the target in N samples when
(1 − d)^N = 1/1000.)

**State**: the level y and the stage: 0 = idle, 1 = attack, 2 = decay (sustain is where
the decay settles), 3 = release; and whether the gate was high on the previous sample. At
reset y = 0, stage idle, gate low.

**Per sample**, with g the gate input (0 without a cable):

1. If g rises (§3), stage = attack (from the current y: a fast re-trigger does not click).
   Otherwise, if g is low and the stage is attack or decay, stage = release.
2. By stage:
   - attack: y ← y + a·(1.2 − y); if y ≥ 1, then y = 1 and stage = decay (the classic
     analog shape: fast start, soft landing at 1);
   - decay: y ← y + d·(`sustain` − y);
   - release: y ← y + r·(0 − y);
   - idle: y stays (it is 0).
3. Flush-to-zero: |y| < 1e-30 → 0. In release, y = 0 makes the stage idle.
4. `out` = y. It stays in [0, 1].

Without a gate cable the output is 0 (a cable removed live starts the release).

### 4.12 Chaos

| Name | Kind | Values | Default |
|---|---|---|---|
| `system` | setting | `lorenz`, `rossler`, `chua`, `rikitake`, `duffing`, `moorespiegel`, `aizawa`, `rucklidge`, `sprottjerk`, (v0.9) `hindmarshrose` (the systems whose `boxes` include `chaos`, §7) | `lorenz` |
| `period_s` | setting | seconds per loop of the attractor (for `hindmarshrose`: per burst), 0.01 … 600 | 1.0 |
| `param` | knob + control input | [0, 1] | catalog `u_default` |
| `section` | setting | the variable the gate watches: `x`, `y` or `z` | `x` |
| `threshold` | knob | [0, 1]: where the section plane sits | 0.5 |
| `seed` | setting | integer in [0, 2³¹) | stable hash of the block id |
| `x`, `y`, `z` | outputs | control in [0, 1] | |
| `gate` | output | control (a gate, §3) | |

The ODE runs exactly as in a Dynamical box, slowly: one characteristic loop takes
`period_s` = T seconds whatever `param` does (the analog of pitch lock). Per sample:

1. **Parameter smoothing**: §4.2 step 2's one-pole with y[−1] = the first control value,
   x the cable if connected, else the knob, and α = 1 − exp(−1/(τ·fs)),
   τ = min(max(0.005, 2·T), 0.25). (This is §4.2's slew with f = 1/T, capped at 0.25 s so
   the knob does not feel dead at slow periods.) Flush-to-zero.
2. **Parameter and time scale**: p = p_min + clip(u_s, 0, 1)·(p_max − p_min), and
   Δτ = (P(u_s)/T)/fs, evaluated in that order (k = P(u_s)/T).
3. **Integration, safety and seeding**: exactly §4.2 steps 6, 8 and 9 (n_sub RK4 steps,
   phase wrapping, the bounding-box reset counted in `safety_resets`, the seeded initial
   condition). The outputs use the state after the advance.
4. **Outputs.** For each variable v in {x, y, z}: if v is an audible variable,
   out_v = clip(0.5 + 0.5·((v − μ_v(u_s))/π_v(u_s)), 0, 1), with μ_v and π_v the catalog's
   mean and robust peak tables of v, interpolated as in §4.2 step 5. So 0.5 is the
   variable's mean and 0 and 1 are its robust extremes. A phase variable (Duffing's z)
   comes out as clip(v/(2π), 0, 1), with 2π = 2·π in float64: a ramp, once per drive
   period. (`section` is validated against the system's variables; every v1 system has
   exactly x, y and z.)
5. **Gate: a Poincaré section with hysteresis.** With s = out_section and θ = `threshold`:
   if the gate was low, it goes high when s ≥ θ; if it was high, it goes low when
   s < θ − 0.01 (evaluated as θ − 0.01). The gate is low at reset, so it can rise on the
   first sample. `gate` = 1 when high, else 0. At θ = 0.5 the plane sits at the variable's
   mean; near 1 only the largest excursions fire; below 0.01 the gate never falls. The
   small hysteresis (1% of the range) makes one clean edge even when the orbit grazes the
   plane, the parameter moves fast, or the knob is turned across the orbit.

**A bursting neuron** (v0.9, ADR 0038). `hindmarshrose` runs exactly as above; only its
catalog differs. Its P is the mean time between burst onsets (§7 `burst`), so `period_s` = T
is the time from one burst to the next (on average: the bursts of a chaotic neuron vary in
length), with a handful of fast, unevenly spaced spikes inside each. Its variables: x is the
membrane potential (one gate per spike with `section` = `x`), y a fast recovery current, and
z the slow adaptation current, which rises during a burst and falls in the silence. With
`section` = `z` and `threshold` ≈ 0.3 the gate rises once per burst (measured 0.96–1.01
times, `docs/studies/bursting.md` Q5).

### 4.13 Sample & hold

| Name | Kind | Values | Default |
|---|---|---|---|
| `in` | input | control | |
| `gate` | input | control (a gate, §3) | |
| `out` | output | control | |

State: the held value h (0 at reset) and the gate's previous sample (low at reset). Per
sample, with x = `in` (0 without a cable):

- With a gate cable: if the gate rises (§3), or this is the first sample since the reset,
  h = x. `out` = h. (So a melody does not start from 0.)
- Without a gate cable: h = x and `out` = x (it follows its input), and the gate reads 0.

### 4.14 Quantizer

| Name | Kind | Values | Default |
|---|---|---|---|
| `in` | input | control (a pitch) | |
| `scale` | setting | see below | `pentatonic_minor` |
| `root` | setting | `C`, `C#`, `D`, `D#`, `E`, `F`, `F#`, `G`, `G#`, `A`, `A#`, `B` | `A` |
| `low`, `high` | knobs | [0, 1]: the part of the pitch range the melody uses | 0.25, 0.75 |
| `pitch_min`, `pitch_max` | settings | note names, C0 … C8, pitch_min < pitch_max | `A1`, `A5` |
| `out` | output | control (a pitch, §3) | |

Scales, as semitones above the root: `chromatic` 0 1 2 3 4 5 6 7 8 9 10 11, `major`
0 2 4 5 7 9 11, `minor` 0 2 3 5 7 8 10, `pentatonic_major` 0 2 4 7 9, `pentatonic_minor`
0 3 5 7 10, `blues` 0 3 5 6 7 10, `dorian` 0 2 3 5 7 9 10, `phrygian` 0 1 3 5 7 8 10,
`lydian` 0 2 4 6 7 9 11, `mixolydian` 0 2 4 5 7 9 10, `harmonic_minor` 0 2 3 5 7 8 11,
`whole_tone` 0 2 4 6 8 10, `fifths` 0 7, `octaves` 0.

The **allowed notes** are the integers k in [m_min, m_max] (the MIDI numbers of
`pitch_min`, `pitch_max`) with (k − r) mod 12 in the scale, r = the root's pitch class
(C = 0 … B = 11). If no note of the scale lies in the range, every integer in it is
allowed (the chromatic scale), so the output is always a note inside the range.

Per sample, with x_in = `in` (0 without a cable):

1. x = `low` + x_in·(`high` − `low`), then m = m_min + x·(m_max − m_min) (both in this
   order; `low` above `high` turns the melody upside down). With the defaults a full swing
   of the input covers two octaves, A2 … A4.
2. L = the largest allowed note ≤ m and U = the smallest allowed note ≥ m (one may not
   exist). The note is n = L if U does not exist or m − L ≤ U − m (a tie goes to the lower
   note), else U.
3. `out` = (n − m_min)/(m_max − m_min).

The output jumps from note to note; the voice that reads it smooths the jump (§4.2 step 1).

### 4.15 Noise

| Name | Kind | Values | Default |
|---|---|---|---|
| `color` | knob + control input | [0, 1]: 0 = white, 1 = pink | 0 |
| `amp` | knob + control input | [0, 1] | 0.5 |
| `seed` | setting | integer in [0, 2³¹) | stable hash of the block id |
| `out` | output | audio (the same signal on both channels) | |
| `rand` | output | control: a new uniform value in [0, 1) every sample | |

At reset: a mulberry32 generator (§4.2 step 9) seeded with `seed` (or the CRC-32 hash of the
block id, as for a Dynamical box), every filter state 0, and the pink gain G (below). Per
sample:

1. Two draws per sample, in this order: U and then V, uniforms of the generator. `rand` = U.
2. White: w = (2·U − 1)·√3, with √3 = sqrt(3) in float64 (unit variance), and likewise
   w' = (2·V − 1)·√3, the pink filter's own input (so w and p are independent).
3. Pink: w' through six first-order sections k = 0 … 5 in series, each
   y = x − b_k·x_prev + a_k·y_prev (then x_prev ← x, y_prev ← y, and y_prev flushed to 0
   below 1e-30), with a_k = exp((−2π·f_p)/fs), b_k = exp((−2π·f_z)/fs),
   f_p = 20·4^k Hz and f_z = 40·4^k Hz (2π = 2·π). A pole every two octaves and a zero an
   octave above it: the slope alternates between −6 and 0 dB per octave, −3 dB per octave
   (pink) on average, within about ±1 dB from 20 Hz to 20 kHz. q = the last section's
   output, p = G·q. G = 1/√E, with E = Σ h[n]² for n = 0 … floor(fs) − 1 (in that order),
   h the cascade's response to a unit impulse: so p has unit variance at every rate.
4. Color: c_s from the 5 ms smoother of §4.6 (y[−1] = the first value). The mix law of §4.6:
   g_w = sin(h·(1 − c_s)), g_p = sin(h·c_s), h = 0.5·π, recomputed when c_s changes; then
   n = g_w·w + g_p·p. (w and p are independent, so the power stays constant: unit variance.)
5. Level: a_s from the 5 ms smoother with y[−1] = 0 (it fades in, like a voice), g =
   a_s^(1/(2·log₁₀2)) (§4.2 step 3, perceptual), and out = g·(0.25·n) on both channels.
   At amp 1 the RMS is 0.25, the nominal level of a voice (§3).

The pink filter runs at every color, so a live change of `color` cross-fades two running
signals. A live change of `seed` rebuilds the box.

### 4.16 Ring modulator

| Name | Kind | Values | Default |
|---|---|---|---|
| `a`, `b` | inputs (one cable each) | audio | |
| `mix` | knob + control input | [0, 1]: 0 = `a` alone, 1 = the product | 1.0 |
| `out` | output | audio | |

Per sample and channel, with x_a and x_b the inputs (0 without a cable; a non-finite sample
is read as 0, as in §4.6):

1. m_s from the 5 ms smoother of §4.6 (y[−1] = the first value) and the §4.6 mix law:
   g_a = sin(h·(1 − m_s)), g_p = sin(h·m_s), recomputed when m_s changes.
2. The product r = 4·x_a·x_b (the factor 4 = 1/0.25 is a power of two, so the order of the
   two multiplications does not matter). Two independent voices at the nominal RMS 0.25
   give a product of RMS 0.25.
3. out = g_a·x_a + g_p·r.

Without a cable on `a` or `b` the product is silence. The product of two tones at f₁ and f₂
holds f₁ + f₂ and |f₁ − f₂|: two attractors give bells and metal.

## 5. Patch format (JSON, version 0)

```json
{
  "format": "chaotic-sound-patch",
  "version": 0,
  "blocks": [
    {"id": "lfo", "type": "modulator", "params": {"shape": "sine", "period_s": 8.0}},
    {"id": "ross", "type": "dynamical", "params": {"system": "rossler", "note": "A3"},
     "ui": {"x": 120, "y": 40}},
    {"id": "out", "type": "output", "params": {"volume": 0.9}}
  ],
  "cables": [
    {"from": "lfo.out", "to": "ross.param"},
    {"from": "ross.out", "to": "out.in"}
  ]
}
```

- **Standard JSON** (RFC 8259): no `NaN` or `Infinity`. A number that is not a finite float64
  (such as `1e400`, or an integer of hundreds of digits) is invalid everywhere.
- **`version`** is the number 0 (`0.0` is the same number; `false` and `"0"` are not).
- **`blocks` and `cables`** may be omitted or `null`, meaning `[]`; any other non-array is an
  error.
- **Defaults.** An omitted param takes its default, and `null` means the same as omission.
  Writers omit defaulted values and never write `null`.
- **Types are checked.** Numbers may be integers or decimals (not booleans), settings are
  strings, `pitch_lock`, `ping_pong` and `retrigger` are booleans, and `seed` is an integer. JSON has a single number
  type, so an integer may be written `7` or `7.0` (not `7.5`).
- **Unknown keys are errors:**
  - at the top level (allowed: `format`, `version`, `blocks`, `cables`, `ui`);
  - in blocks (`id`, `type`, `params`, `ui`);
  - in cables (`from`, `to`);
  - and unknown params, even when their value is `null`, whatever the name (`toString` and
    `__proto__` are unknown params too).
- **The optional `ui` objects**, of the patch and of each block (editor state such as positions),
  are preserved by every engine and otherwise ignored.
- The edge cases are collected in `examples/documents.json`, which both engines' tests read.
- **Block order** in the file does not matter: engines process in topological order.

## 6. Processing model

- Blocks are processed in topological order (Kahn's algorithm, ties broken in file order),
  a chunk of samples at a time. A drive loop (§3, v0.9) is one node of that order, placed
  at its first member in file order, and its members are processed together (§4.2 step 6
  "Drive loops"); without loops the order is unchanged.
- **Output must not depend on the chunk size.** Chunks of 1, 128 or 4096 samples give
  bit-identical output in a given engine.
- All blocks start at t = 0 when playback or a render starts.
- **Determinism**: the same patch, sample rate and length give bit-identical output within an
  engine.
- **Live parameter changes** (real-time engines: `EnginePort.setParam`, or an `edit` with
  `op: "setParams"`, which behave identically; ADR 0014):
  - Knobs (`param`, `amp`, `tonality`, `coupling`, `gain`, `volume`, and every knob of the effect boxes)
    and the pitch settings (`note`, `cents`, `pitch_min`, `pitch_max`, `pitch_lock`,
    `amp_curve`) update inside the running block, which keeps its state.
  - `param`, `amp`, `tonality` and `coupling` move through the step 2 smoothers. `gain`, `volume` and
    `amp_curve` glide with the same one-pole as `amp` (5 ms); the glide snaps to its target
    within 1e-9, and a steady value is applied exactly (so renders without live changes are
    bit-identical to the reference). For `volume` the curve is applied to the gliding
    knob value. For `amp_curve` the glide blends the two laws:
    g = m·a_s^1.661 + (1 − m)·a_s, with m going from 1 to 0 or back.
  - Turning `tonality` to 0 live glides out over 5 ms like any knob; the step is skipped only
    once τ_s has reached 0. Turning it up again starts the tonal state from its reset value.
  - **Coupling** (§4.2 step 6). `couple` is live too: from the next chunk `sync` sends and
    `drive` pulls the new variable (the orbit keeps running; `sync` jumps to the new
    variable's value). Turning `coupling` to 0 glides out like `tonality`; the term is
    skipped once c_s has reached 0. A `drive` cable connected live fades the coupling in
    from 0 over the step 2 smoother; removing it drops the term at the next chunk (the
    orbit stays continuous: only its derivative changes). A cable that closes or opens a
    drive loop (v0.9) changes how the members are processed from the next chunk; they keep
    their state (in a loop the coupling smoother runs in every chunk, so it fades in from
    where it was). Edits of the leader never
    reset the follower, and the other way round.
  - **Noise and Ring modulator** (§4.15, §4.16): `color`, `amp` and `mix` are live knobs
    (their smoothers); the Noise box's `seed` recreates the block.
  - **Sum** (§4.3). `law` is live, and with `even` so is the number of cables: g = `gain` or
    `gain`/√N glides as one value with the 5 ms one-pole of `gain`.
  - `note`, `cents`, `pitch_min`, `pitch_max` and `pitch_lock` take effect from the next
    chunk. They change only how fast the ODE runs, so they do not click.
  - **Effects** (§4.6–4.9). Their knobs move through the §4.6 smoother; Delay's `time`
    through the tape slew (§4.8 step 2). Filter `mode` and Delay `ping_pong` are live too:
    the mode weights w_lp, w_bp, w_hp and the ping-pong blend p glide to their new values
    (0 or 1) with the 5 ms one-pole of `amp_curve` (snapping within 1e-9), so the responses
    and the routings cross-fade. Reverb `size` recomputes the line lengths n'_i (§4.9); the
    read taps then cross-fade linearly over F = max(1, floor(0.05·fs + 0.5)) samples: on
    the k-th sample (k = 1 … F) with λ = k/F, r_i = (1 − λ)·(value n_i ago) + λ·(value n'_i
    ago), and c_i, b_i and c_in are blended the same way from their values for n and n'.
    After the F-th sample n ← n'. A size change during a fade starts when it ends. Moving a
    tap instead of resampling the lines keeps the pitch and does not click.
  - **Playing boxes** (§4.10–4.14). Every setting of the Keyboard, the Envelope, the
    Sample & hold and the Quantizer is live, and so are the Chaos box's `period_s`,
    `param`, `section` and `threshold`. They apply from the next chunk and keep the block's
    state (held keys, envelope level and stage, held value, ODE state). None of them
    clicks: the Keyboard's `glide` changes the coefficient of the glide in progress; its
    `pitch_min` and `pitch_max` move the target, which the pitch then glides (or jumps,
    with `glide` 0) to; its `note` moves the pitch only while no key has been pressed since
    the reset. An Envelope knob changes a coefficient or the sustain level, which the
    one-poles approach smoothly. A Chaos `param` moves through its step 1 smoother;
    `period_s` only changes how fast the ODE runs (and its smoother's τ); a `threshold`
    or `section` change can flip the gate once. The Quantizer's settings change which
    note comes out, which the voice smooths.
  - Other settings (`system`, `range`, `observable`, `observable_right`, `seed`, modulator
    settings) recreate the block from t = 0. (`range` needs other tables and another initial
    condition; moving the knob across a bifurcation inside the route is a knob move like any
    other and does not click.) Every setting of the effect boxes is live. An edit that mixes both kinds recreates the block.
  - Blocks that are not edited are never reset.
  - **Cable fades** (ADR 0046). While a patch sounds, an audio cable that an edit adds fades
    in and one that it removes fades out, in a straight line over F = max(1, floor(0.01·fs +
    0.5)) samples. A cable's gain is k/F with a whole number k: each sample first moves k by
    1 toward F (connected) or 0 (removed), then the cable's signal is multiplied by k/F and
    added to its input. At k = F nothing is multiplied, so a patch that is not rewired is
    bit-identical to an engine without fades. A new cable starts at k = 0; one that is
    removed and connected again before its fade ends turns around at the k it has reached.
    - Control cables do not fade (the boxes smooth their controls, §4.2 step 2), nor do
      cables into `drive`: a pull changes only the derivative of the orbit, and the coupling
      smoother fades it in.
    - A removed cable needs its signal until k = 0, so the engine keeps it as a **ghost**. If
      its source box was removed, or rebuilt by a setting (the new box then fades in while
      the old one fades out), the old box runs on until then with the inputs and the mute it
      had. A ghost is not part of the patch: no probe, no key events, no diagnostics. A
      ghost voice that was in a drive loop runs on alone, without its `drive`.
    - A ghost whose signal would now depend on the input it feeds (new cables closed a cycle
      with it) ends at once: that one can click.
    - Since k only counts samples, ghosts do not pile up: a box rebuilt n samples after it
      was made leaves a ghost of at most n samples.
    - A load and a reset start with every cable at full gain, and so does an edit made before
      the first sample after them. Offline renders therefore never fade a cable, and the
      reference engine, which has no live edits, has no such code.
  - Loads and edits are atomic: an invalid patch, edit or value raises an error and leaves
    the running patch exactly as it was. A `setParams` edit whose final settings are valid is
    accepted whatever the order of its keys; if its values depend on each other (for example
    `pitch_min` and `pitch_max` moved past each other), the block is rebuilt from the final
    settings instead of being changed live.
- **Performance state** (real-time engines). Some things a player does while a patch runs
  are not part of the patch: they are not stored in the document, not undone, and absent
  from offline renders (except scripted key events, below).
  - **Mute** (`EnginePort.setMuted(id, muted)`). A muted block keeps running, so its state
    moves on exactly as if it were heard. Each sample of its audio outputs, except a
    Dynamical box's `sync` (the orbit, not a sound: muting a leader must not let its
    followers go), is multiplied by
    a gain g that moves in a straight line toward 0 (muted) or 1 (not muted) by
    1/(0.005·fs) per sample, clamped at its target: a fade of 5 ms. Control outputs are not
    touched. A block whose gain is 1 and stays 1 is not multiplied at all. The Output
    block, blocks without an audio output and unknown ids are ignored. A mute belongs to
    the block id: edits and resets keep it (also when the block is rebuilt), removing the
    block forgets it, and a load starts with nothing muted. An editor may remember mutes
    in a block's `ui` object (the web editor writes `ui.muted`); engines ignore `ui`, so
    an offline render plays a muted block unless the editor leaves its cables out.
  - **Key events** (`EnginePort.noteOn(id, note)` and `noteOff(id, note)`, with `note` a
    MIDI number). They go to a Keyboard box (§4.10); an unknown id or a block without keys
    ignores them. An event has no time stamp: it applies from the next sample the engine
    renders (a real-time engine applies messages between its 128-sample quanta). The held
    keys belong to the running block: edits that keep the block keep them (every Keyboard
    setting is live), while `reset`, a load and an edit that rebuilds the block forget
    them, so a key still held then sounds again only when it is pressed again.
  - **More systems** (`EnginePort.addSystems(part)`, with `part` a catalog document that
    holds only new systems; ADR 0034). An engine may be loaded with part of the catalog and
    be handed systems later. This changes no sample: only an edit that names a new system
    rebuilds a box, as any change of system does. A system the engine already has is
    ignored; a bad part changes nothing.
  - **Offline renders** have no performance state, except that a renderer may place key
    events on exact frames, for tests and fixtures: an event at frame f applies before
    sample f is rendered (the renderer splits its chunks there), events at the same frame
    apply in their listed order, and an unknown id is ignored as above. Because output does
    not depend on the chunk size, this is the same as a real-time engine receiving the
    event just before sample f.
- **Across engines:**
  - the first samples agree to about 1e-9. In the golden configurations (48 kHz, the
    fixture notes) that holds for about 2000 samples; the window shrinks roughly with f/fs,
    because chaos amplifies last-bit differences of libm functions;
  - over longer times engines must agree statistically: level, pitch, spectral envelope
    and diagnostics. The golden tests make this exact: over 8 s, the level, the level per 2 s
    segment and the octave-band spectrum (of the patch, and of each voice alone) must lie
    within 10 standard deviations of a 13-seed ensemble of the reference (ADR 0016);
  - modulator outputs agree exactly, except the sine shape, which may differ in the last
    bit of cos.

## 7. Systems and catalog

The numbers are generated by `lab/scripts/build_catalog.py` into `catalog/systems.json`
(format `chaotic-sound-catalog`, version 2): per system the range, P(u) and μ, σ, π per
variable, h_max, the bounding box, the initial condition, the reference value, and (v0.8)
`default_coupling`, the variable a Dynamical box couples through by default (chosen by
`docs/studies/coupling.md`: the variable that locks for every knob position and survives
any drive), and (v0.9) for the systems with a route to chaos, an optional `route` object:

```json
"route": {
  "u_grid": [0, 0.0078125, …, 1],      // 129 knob positions
  "p": [2.5, …, 5.7],                   // the parameter at each, strictly monotone
  "u_default": 0,                       // the knob's default with range = route
  "period": […],                        // the loop time on u_grid (system time)
  "period_method": "section_return_time",
  "period_observable": "x",
  "observables": {"x": {"mean": […], "std": […], "peak": […], "prominence": […]}, …},
  "h_max": …, "steps_per_period": 256,
  "bounds": {"lo": […], "hi": […]},
  "initial_condition": […],             // on the period-1 cycle at knob 0
  "landmarks": {
    "first_doubling": {"u": 0.25, "p": …}, "second_doubling": {"u": 0.5, "p": …},
    "third_doubling": {"u": 0.625, "p": …}, "chaos": {"u": 0.75, "p": …},
    "period3": {"u": [start, end], "p": [start, end]}   // only when inside the route
  },
  "info": {…}                           // build diagnostics, not read by the engines
}
```

Every other field of an entry is unchanged by the route. The landmarks are where the
orbit's period first doubles, doubles again and again, where chaos sets in (the end of the
cascade), and the period-3 window past it; the face and the lessons label the route with
them. Engines read only `u_grid`, `p`, `u_default`, `period`, `observables`, `h_max`,
`bounds` and `initial_condition` (§4.2 "Range"). How the route is found:
`math/tuning.md` §9.

**Which boxes, and bursts** (v0.9, ADR 0038; `docs/studies/bursting.md`). An entry may carry

```json
"boxes": ["chaos"]
```

the box types that may run the system: `"dynamical"`, `"chaos"` or both. Without the field
(every system before ADR 0038) both may. A Dynamical box whose `system` is not served by
`"dynamical"` is an error of the document, and so is a Chaos box whose `system` is not served
by `"chaos"`. Engines must know the list without the catalog (to check a document before the
tables load), so each engine's system registry holds the same list and checks it against the
catalog's. The one such system is `hindmarshrose`, `boxes` = `["chaos"]`: its spikes slow
down by one to two octaves inside every burst, so no note fits a voice of it.

Its `period_method` is **`burst`**: P is the mean interval between burst onsets of the
`period_observable` (x, the membrane potential), in system time. The bursts of a record of
x sampled every Δ:

1. **Spikes**: the maxima whose prominence is at least 0.25 of the record's range (max −
   min), each time refined by the parabola through the three samples around it.
2. **Troughs**: the minimum of x between each pair of consecutive spikes (samples nearest
   the two spike times, inclusive of the first).
3. **Gaps**: Otsu's two-class split of the troughs (the split maximizing the between-class
   variance, halfway between the two sorted values it separates). x bursts when the two
   class means are more than 0.03 of the spike height apart (median spike value minus
   median trough) and there are at least 3 deep troughs; an interval whose trough lies
   below the split is a gap. The depth, not the length, of an interval tells a gap: near
   the end of a burst the orbit passes a saddle and the last intervals stretch to a third
   of the silence.
4. A burst starts at the first spike after a gap; P is the mean of the intervals between
   consecutive onsets. A record that does not burst has no P (the builder treats the point
   as unsafe).

For such a system the builder counts a point as chaotic when λ·P_burst > 0.1, with P_burst
measured at the reference value (`info.chaos_period`, `info.chaos_threshold`); skips the
musicality rule (spectral prominence ≥ 0.15), which concerns voices only; records four
times longer (a burst lasts about seven spike times); and tolerates 10 % (not 3 %) between
the up and down sweeps' P in the hysteresis test, because the mean of chaotic burst
intervals is a noisy number. Engines only read `period` as for any entry: the Chaos box's
k = P(u_s)/T (§4.12) then makes T the time from burst to burst.

Engines read all these values from the catalog and never hard-code them. The current
catalog (details in `math/tuning.md` §4, ADR 0012):

| System | State | Modulated parameter | Knob range | Default (dysts value) | Heard by default | Tuned by | Coupled by default |
|---|---|---|---|---|---|---|---|
| Lorenz | x, y, z | ρ | [24.8, 69.45] | 48.03 (28) | z | peak centroid | y |
| Rössler | x, y, z | c | [4.237, 8.815] | 6.562 (5.7) | x | peak centroid | y |
| Chua | x, y, z | α | [13.7, 18.05] | 15.8 (15.6) | y | peak centroid | y |
| Rikitake dynamo | x, y, z | μ | [0.513, 1.8] | 1.153 (1) | z | peak centroid | y |
| Duffing (forced) | x, y, z = drive phase | γ | [0.3858, 0.5083] | 0.4471 (0.35) | y | drive 2π/ω | y |
| Moore–Spiegel | x, y, z | a | [7.5, 19.95] | 13.70 (10) | x | peak centroid | y |
| Aizawa | x, y, z | e | [0.1267, 0.2508] | 0.1867 (0.25) | x | peak centroid (= 2π/d exactly) | z |
| Rucklidge | x, y, z | b | [4.6, 7.6] | 6.1 (6.7) | z | peak centroid | y |
| Sprott's jerk | x, y, z | μ | [2.0263, 2.055] | 2.0413 (2.017, below the knob) | x | peak centroid | y |
| Hindmarsh–Rose (v0.9; Chaos box only) | x, y, z | I | [3.0375, 3.1833] | 3.1083 (3.25, above the knob) | x | burst (P 152–177) | y |

Routes to chaos (v0.9, ADR 0033; `docs/studies/route-to-chaos.md`): knob 0 → 1, and the
parameter at the landmarks.

| System | Route (knob 0 → 1) | 1st doubling (u 0.25) | 2nd (u 0.5) | 3rd (u 0.625) | Chaos (u 0.75) | Period-3 window |
|---|---|---|---|---|---|---|
| Rössler | c: 2.5 → 5.7 | 2.8328 | 3.8383 | 4.1281 | 4.2058 | 5.1850–5.3797 (u 0.851–0.899) |
| Chua | α: 12.6 → 14.05 | 13.1415 | 13.5789 | 13.6695 | 13.7159 | 13.9168–13.9201 (u 0.851–0.899) |
| Sprott's jerk | μ: 2.16 → 2.0265 (downward) | 2.1259 | 2.0713 | 2.0606 | 2.0574 | 2.03005–2.02909 (u 0.851–0.899) |

The others have no route: Lorenz's cascade at ρ ≈ 214–314 starts with a symmetry-breaking
bifurcation and has mirror twins, Duffing's lies in one of two mirror wells, and Rikitake,
Moore–Spiegel, Aizawa and Rucklidge have no clean cascade.

ADR 0029: Sprott's jerk is the one system whose default coupled variable does not survive any
drive. A foreign drive (another system, Noise, an audio output) pushes it out of its thin basin
and the safety reset (§4.2 step 8) catches it; a leader of its own kind, through `sync`, never
does.
