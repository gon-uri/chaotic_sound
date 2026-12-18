# 0018. Effect boxes: Filter, Delay and Reverb (spec v0.6)

- Status: Proposed (made by Claude while the owner was away; listed in `docs/REVIEW.md`)
- Date: 2026-12-18

## Context

Until v0.5 a patch could only add raw voices together. Every sound was a dry drone, with no
way to shape its spectrum or to place it in a space. The three effects that matter most for
that are a filter, an echo and a reverb. They must follow the project's rules like every
other box: normalized and forgiving knobs (`docs/vision.md`), no clicks, block-size
independence, determinism, an exact spec that two engines implement to 1e-9, and live
edits.

## Decision

Three new block types, specified in spec §4.6–4.9. Common rules (§4.6): stereo `in` and
`out`; knobs in [0, 1] smoothed by the 5 ms one-pole of §4.2 step 2 (state starts at the
first value, so static renders have no glide); non-finite input reads as 0; equal-power
dry/wet law; non-finite states are cleared and counted as `safety_resets`.

1. **Filter** (`filter`). The TPT state-variable filter that the tonality step already uses
   (§4.2 step 7), 12 dB/octave, modes `lowpass`, `bandpass`, `highpass`.
   - `cutoff` (knob and input): f = 20·1000^u Hz, at most 0.45·fs. The knob is a log
     frequency, so smoothing it is smoothing in the log domain and sweeps are even.
   - `resonance` (knob and input): Q = 0.5·24^r, from 0.5 (no peak) to 12.
   - **Level compensation** c = 1/√max(1, √2·Q). The noise power a 2-pole response passes
     grows like Q; c cancels that, so a broadband sound keeps its level as the resonance
     grows, and the peak stays below +9.3 dB instead of +21.6 dB. The pass band drops by
     up to 12.3 dB, as in analog ladder filters.
   - Defaults: low-pass, cutoff 0.6 (1.26 kHz), resonance 0.3 (Q 1.3): a voice gets
     warmer at once.
2. **Delay** (`delay`). Stereo echo.
   - `time` (knob and input): T = 0.01·300^u s, 10 ms to 3 s; default 0.55 (230 ms).
   - **Tape slew**: the delay length D follows the target with a 100 ms one-pole whose
     step is limited to ±0.5 samples per sample. A moving time bends the echoes' pitch
     (between ×0.5 and ×1.5) and never clicks; a static time is exact.
   - **Cubic Hermite (Catmull–Rom) reads** (see alternatives). The read position comes
     from D alone, not from the running sample count, so it is exact after hours.
   - `feedback` (knob): loop gain 0.9·u; default 0.4. A one-pole low-pass at 4 kHz in the
     loop darkens each echo. **A soft clip** (§4.4's) at the line input bounds the lines
     below 1 whatever the feedback: a drone whose period divides the delay time (comb gain
     up to 10) saturates gently, like tape, instead of growing.
   - `mix` (knob and input), default 0.35; `ping_pong` (setting): the mono sum enters the
     left line and the feedback crosses, so echoes alternate left and right.
3. **Reverb** (`reverb`). A feedback delay network (Jot and Chaigne 1991) of eight lines.
   - Input diffusion: four Schroeder all-passes per channel (Dattorro's lengths and gains,
     in seconds).
   - Line lengths 40·2^(i/7) ms × S, S = 2^(2·size − 1), so 20–40 ms at size 0 and
     80–160 ms at size 1; turned into samples and made **mutually prime** at any sample
     rate (increment until coprime with the earlier lines).
   - **Hadamard feedback matrix** (1/√8)·H₈, applied by the fast Walsh–Hadamard transform
     (24 additions).
   - **Jot's absorbent one-pole** in each line: gain 10^(−3·n/(fs·T60)) at DC and the same
     with T60·ρ at Nyquist, ρ = 10^(−damping). Every line then decays at the set rate
     whatever its length. `decay` (knob): T60 = 0.3·100^u s, 0.3 to 30 s, default 3 s.
     `damping` (knob): default 0.4 (the highs decay 2.5 times faster).
   - **Level normalization**: the input is scaled by √(1 − ḡ²) (ḡ the gain of a line of
     mean length) and the outputs are taken from the raw line reads, so the tail of a
     sustained sound is as loud as the sound (within 1 dB without damping) at any decay.
   - Outputs: rows 1 and 2 of H₈, orthogonal to each other, so left and right are
     decorrelated. Input signs chosen so that a mono input spreads over half of the
     lines after one pass (no ±1 pattern of length 8 does better).
   - `mix` (knob and input), default 0.3.
   - **`size` is a live knob without an input.** A change recomputes the lengths and
     cross-fades every line's read tap from the old length to the new one over 50 ms
     (spec §6), blending the coefficients the same way. Taps move, the stored sound does
     not, so the pitch never bends and nothing clicks.
4. **Live edits** (spec §6): every effect setting is live. The Filter's mode and the
   Delay's ping-pong cross-fade over 5 ms with the `Glide` of `amp_curve` (weights 0/1,
   one formula for every state, so a steady setting is exact).

## Consequences

- Patches can now be shaped and placed: a modulator sweeping a resonant filter, rhythmic
  echoes from a gated voice, a chord in a hall. Three demos show it (12–14).
- The graph stays acyclic: all feedback is inside the Delay and Reverb boxes.
- The golden contract grows by six fixtures (f09–f14) and three demos. Existing golden
  files are byte-identical: no existing box changed.
- `documents.json` has 24 new cases (11 accepted, 13 rejected).
- Cost is small next to a voice (numbers in the report of the work item and in
  `packages/engine/bench/kernels.ts`).
- Delay `time` and Reverb `decay` are knobs in [0, 1] mapped to seconds, against the
  convention that durations are given in seconds: a knob that a control cable can
  override must share the [0, 1] scale of control signals. The UI should show seconds.

## Alternatives considered

- **Reverb: Dattorro's plate** (a figure-eight tank with modulated all-passes). Sounds
  excellent at 29.8 kHz, but its delay lengths and modulation are tuned in samples at that
  rate; scaling to any rate makes it a different reverb at every rate, its decay is not a
  T60 by construction, and its single tank couples size and density. The FDN's decay is
  exact (Jot), its lengths are defined in seconds, and its density does not depend on the
  rate.
- **Reverb: Householder feedback matrix** (I − (2/N)·11ᵀ, N adds). For N = 8 its
  diagonal is 0.75, so each line mostly feeds itself and rings at its own comb modes
  (metallic). Hadamard spreads every line equally over all eight for 24 additions.
- **Reverb: Freeverb** (parallel combs, then all-passes). Old-fashioned, metallic on
  sustained tones, and its decay is not a T60.
- **Reverb: a plain one-pole low-pass for damping.** The HF loss per second then depends
  on each line's length, so short lines keep their highs longer and the tail colours
  unevenly; it also shortened the broadband decay by about 13 %. The absorbent one-pole
  is exact at DC and at Nyquist for every line.
- **Reverb: size as a setting** that rebuilds the box. Simpler, but the tail is cut off
  when the setting changes. Moving the read taps with a 50 ms cross-fade costs one more
  read per line during the fade and keeps the tail.
- **Reverb: no level normalization.** The tail of a drone would grow by up to 16 dB at a
  30 s decay, which breaks "normalized and forgiving".
- **Delay: linear interpolation.** Cheaper, but at a fractional length it is a low-pass
  whose depth depends on the fraction (up to a zero at Nyquist at 0.5), so the tone would
  change with the delay time, and a moving time modulates the highs. The cubic costs four
  reads and about ten flops and is flat to within a fraction of a dB below fs/4.
- **Delay: no soft clip in the loop**, with a lower maximum feedback. Long, dense echo
  trails need a loop gain near 0.9, where a resonating drone grows by 20 dB; bounding the
  line keeps the long trails and adds only gentle saturation above 0.9.
- **Delay: smoothing the time with the 5 ms one-pole.** A jump of the time knob would
  sweep the read head by thousands of samples in a few ms: a loud chirp. The tape slew
  limits the speed instead.
- **Filter: a biquad (RBJ cookbook).** Its memories overshoot when the cut-off moves fast;
  the TPT form stays well-behaved under modulation, and the project already pins it.
- **Filter: 24 dB/octave (two sections).** Possible later as a setting; 12 dB is the
  classic state-variable sound and keeps the response formula simple.
