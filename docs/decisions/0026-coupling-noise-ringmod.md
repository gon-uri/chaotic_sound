<!-- Written by an AI agent (batch 3, agent J, 2026-12-18); needs owner review. -->

# 0026. Coupling (synchronization of chaos), Noise and Ring modulator

- Status: Proposed
- Date: 2026-12-18

## Context

The app shows the butterfly effect (two voices that drift apart) but not its opposite:
one chaotic system pulling another onto its orbit (Pecora and Carroll 1990). Batch 3 asks
for that, as one-way diffusive coupling between Dynamical boxes, following the brief
`docs/ideas/coupling-and-synchronization.md`, plus two small boxes: Noise and a Ring
modulator. The open numbers were fixed by a study (`docs/studies/coupling.md`); the math is
in `docs/math/synchronization.md`.

## Decision

Spec v0.8 (`docs/spec-v1.md`).

### Coupling (§4.2, step 6 and 7; §6; §7)

1. The Dynamical box gains a `drive` audio input, a `sync` audio output, a `coupling` knob
   with a control input (default 0.5) and a `couple` setting (default: the catalog's new
   `default_coupling`).
2. `sync` = s_v·(v − μ_v) of the variable `couple`, on both channels, after the advance and
   before tonality, amp and the DC blocker.
3. With a drive cable, every RK4 stage adds ε·(v★ − v) to component j = `couple` at that
   stage's point; ε and v★ are held for the sample:
   - d = (L + R)/2 of the cable, NaN read as 0;
   - v★ = μ_v + clip(d/s_v, ±1.2·π_v) (`DRIVE_LIMIT` = 1.2);
   - ε = C·c_s²/P(u_s), C = 20 (`COUPLING_C`): κ = ε·P = 20·c² pulls per loop. P is the
     follower's own period, also with pitch lock off.
4. The coupling smoother is the 5 ms control smoother, but its state starts at 0 and is set
   to 0 in every chunk without a drive cable: coupling always fades in.
5. **Skip rule**: with no drive cable, or with the knob at 0, no coupling cable and c_s = 0
   at the chunk start, the plain v0.7 kernel runs. An uncoupled box is bit-identical to v0.7.
6. `default_coupling` = **y** for all five systems (study Q1: y locks from κ ≈ 1–2 in every
   system, without escapes or mirror images).
7. `coupling` and `couple` are live settings. **The mute does not apply to `sync`**: muting
   a leader must not free its followers.
8. Probes (ADR 0017), appended to the Dynamical box's list: `coupling` (c_s in use, 0
   without a drive), `sync_error` (mean |v★ − v|/π_v since the last read; NaN without a
   drive) and `drive` (peak |d| after the clip).

### Noise (§4.15)

`noise`: inputs `color`, `amp` (control); outputs `out` (audio, mono on both channels) and
`rand` (control: a new uniform in [0, 1) every sample). Params `color` (0 white … 1 pink,
default 0), `amp` (default 0.5) and `seed` (default: from the block id).

- mulberry32, **two draws per sample**: U gives `rand` and the white noise w = (2U − 1)·√3;
  V feeds the pink filter. White and pink are then independent, so the equal-power color
  mix keeps the level (one shared draw made them correlated, ρ ≈ 0.58, and color 0.5 was
  1.9 dB too loud).
- Pink: six first-order sections, a pole every two octaves from 20 Hz and a zero an octave
  above each; normalized to unit energy over one second of its impulse response.
- out = a_s^AMP_EXPONENT·0.25·(g_w·w + g_p·p): RMS 0.25 at amp 1 (a voice's level), the
  perceptual amp curve, amp fading in from 0.
- `color` and `amp` are live; `seed` rebuilds the box.

### Ring modulator (§4.16)

`ringmod`: inputs `a`, `b` (audio), `mix` (control); output `out`. out = g_a·a + g_p·(4·a·b)
per channel with the equal-power mix of §4.6 (`mix` default 1: the pure product). The gain
4 makes two voices at RMS 0.25 give a product of about the same level. Non-finite inputs
read as 0; a missing cable is 0.

### Not changed

n_sub (study Q6: ε·h ≤ 20/256 < 0.08); every v0.7 number of the catalog; every existing
golden file (byte-identical); mutual coupling stays out (a cycle needs a chunk of delay).

## Consequences

- Two voices can now be heard synchronizing (demos 19–21), different systems lock their
  phases (demo 20), and a follower a fifth away is captured into unison (demo 21). Noise
  gives the lessons an honest comparison: random against chaotic (demo 22).
- A coupled voice costs 1.17–1.21× a free one in the TypeScript engine; a free voice is
  unchanged.
- The web editor must show the new ports and settings (`drive`, `sync`, `coupling`,
  `couple`) and the two new boxes; the engine's interface for it is in the batch-3 report.

## Departures from the brief

1. **v★ is clipped to μ ± 1.2·π.** Not in the brief. Without it a full-scale square into
   `drive` made followers escape even through y; with it every default variable has zero
   resets against squares, noise and silence (study, Safety).
2. **No n_sub rule.** The brief asked to raise n_sub so that ε·h ≤ 1. With C = 20 and the
   catalog's h_max = P_min/256, ε·h < 0.08 always, so the rule could never fire.
3. **`sync_error` is averaged since the last probe read**, not over "the last frame".
4. **Noise takes two draws per sample** (see above), and its default amp is 0.5, not 1
   (noise at the level of a voice is harsh; 0.5 is 10 dB below).

## Gaps (left for later)

1. The residual error of a locked pair grows with the note (0.003 at A3, 0.024 at C7)
   because v★ is held for a sample; interpolating the drive at the RK4 midpoints would
   remove it.
2. Duffing locks slowly near its threshold (about 800 loops at c = 0.4–0.6).
3. No m:n locking: it would need a frequency-dividing cable or box.
4. Mutual coupling, coupling inside the Chaos box, a follower detune control.
