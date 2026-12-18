# 0021. Playing notes, and chaos as composer (spec v0.7)

- Status: Proposed (made by Claude for batch 2; to be listed in `docs/REVIEW.md` by the lead)
- Date: 2026-12-18

## Context

Until v0.6 a voice held one note forever, or followed a control cable. Nobody could play
it, and nothing in a patch made a rhythm or a melody. The design page
`docs/ideas/playing-and-composing.md` (accepted for batch 2) proposes two additions: play a
voice like an instrument (keys, an envelope, glide), and let slow chaos write the music,
so the same systems that make the timbre at 100–1000 Hz also act, at 0.1–10 Hz, as
modulators, clocks and melody sources. That page fixes the names; this ADR records the
exact rules chosen for spec v0.7 and why.

The project's rules apply as for every box: knobs in [0, 1] and forgiving, no clicks,
block-size independence, determinism, two engines that agree to 1e-9 (in practice to the
last bits), live edits, and no allocation in the real-time path.

## Decision

1. **The gate** (spec §3) is a convention, not a new cable type: a control signal is high
   at ≥ 0.5; it rises at n when g[n] ≥ 0.5 and g[n−1] < 0.5, with g[−1] = 0 (a gate that
   starts high rises on the first sample); no cable reads 0. Boxes that make gates write
   exactly 0 or 1. A square Modulator is already a clock.
2. **Key events are performance state** (spec §6), like mutes: `EnginePort.noteOn(id,
   note)` and `noteOff(id, note)`, MIDI numbers, integers 0 … 127 (a float that is an
   integer is accepted; anything else is ignored, as are unknown ids and boxes without
   keys). No time stamp: an event applies from the next sample rendered (the worklet
   applies messages between 128-sample quanta, about 2.7 ms). `reset`, `load` and an edit
   that rebuilds the box forget the held keys; live edits keep them. Offline renders may
   place scripted events on exact frames: the renderer splits its chunks there, so the
   result does not depend on the chunk size. Engines expose this as an optional block hook
   (`noteOn`/`noteOff` on `BlockRuntime`), so the engine needs no list of box types.
3. **Keyboard** (§4.10): monophonic, last key wins; a release falls back to the newest key
   still held, without a new rise (legato), and the pitch stays after the last release (an
   envelope's release needs it). It remembers 16 held keys (the oldest is forgotten).
   `retrigger` (default on) drops the gate to 0 for exactly one sample when a key is
   pressed over a held one, so an envelope restarts. `glide`: T_g = 0.002·500^u s (2 ms to
   1 s, log), 0 means none; a one-pole with α = 1 − exp(−1/(T_g·fs)). The first key after a
   reset jumps (a glide from the `note` setting would be a surprise).
4. **Envelope** (§4.11): the classic analog shape. The attack is a one-pole toward 1.2 that
   stops at 1 (coefficient from ln 6, so the attack time is exactly T_a); decay and release
   are one-poles that lose 60 dB in their time (ln 1000). Times T = 0.001·10000^u s (1 ms to
   10 s, log). A rise restarts the attack from the current level (no click); a fall in
   attack or decay starts the release. The order per sample (stage decision, update, flush
   to zero, idle when the release reaches 0) is fixed so that both engines agree bitwise.
   Knobs are live without smoothing: they only change a coefficient or the level the
   one-pole approaches.
5. **Chaos** (§4.12): a Dynamical box's ODE (same integration, safety resets and seeding),
   run at the time scale k = P(u)/T so one characteristic loop takes `period_s` = T seconds
   whatever `param` does: pitch lock, at sub-audio rates. T ∈ [0.01, 600] s.
   - The parameter smoother is §4.2's with f = 1/T, capped: τ = min(max(5 ms, 2T), 0.25 s).
     Uncapped, a 60 s period would make the knob take 2 minutes to respond.
   - Outputs clip(0.5 + 0.5·(v − μ)/π, 0, 1) with the catalog's mean and robust peak
     tables: 0.5 is the mean, 0 and 1 the robust extremes (the study measured ≈ 0.1%
     clipping at the default parameter). A phase variable (Duffing z) is a ramp v/2π.
   - The gate is a **Poincaré section with hysteresis**: high when the `section` output
     reaches `threshold`, low again only below threshold − 0.01. One clean edge per
     crossing, even when the orbit grazes the plane or the knob moves. Low at reset.
   - Live: `period_s`, `param`, `section`, `threshold`; `system` and `seed` rebuild.
6. **Sample & hold** (§4.13): takes its input at each gate rise and on the first sample
   after a reset (so a melody does not start from 0); without a gate cable it follows its
   input.
7. **Quantizer** (§4.14): x = low + in·(high − low) chooses a MIDI number in the pitch range;
   the output is the nearest allowed note (a tie goes down) as a pitch control in the same
   range. 14 scales (chromatic to octaves) × 12 roots. Allowed notes come from lookup
   tables (largest allowed ≤ k, smallest ≥ k), built when a setting changes, so the
   per-sample work is two reads. A range with no note of the scale allows every semitone
   (never silence). `low` > `high` inverts the melody.
8. **Golden contract.** Golden files gain two optional tiers, written only where needed so
   every existing file stays byte-identical: `events` (key events on exact frames, played
   by every render of the file) and `controls` (the first PREFIX samples of every output
   of every playing box; the TypeScript engine matches them to 1e-12, gates exactly). Chaos boxes join
   `initial_states`, and the ensemble reseeds them like voices. Five fixtures (f15–f19)
   and four demos (15–18) cover every new box and rule, every system in Chaos, several
   scales and roots, inverted ranges, non-default pitch ranges, 32 and 44.1 kHz and odd
   chunk sizes.

## Consequences

- A patch can now be played (Keyboard → voice pitch, gate → Envelope → amp) and can
  compose (Chaos → Sample & hold → Quantizer → voice pitch). Demos: `15_lorenz_drummer`,
  `16_endless_melody`, `17_one_orbit_three_hands`, `18_keyboard_voice` (silent offline
  without a key script; the demo renderer and the golden vectors play a scripted phrase).
- Lesson value: a Poincaré section and the return map become something you hear. The study
  (`docs/studies/chaos-box.md`) found that sampling a variable at its own section gives a
  constant (the gate rises exactly at the threshold), so the melody patch samples x at the
  y section, which is the classical return map. That is a patch choice, explained on the
  box's help page; no name changed.
- The editor gets five new box types with generic faces (no faces in this batch) and a
  worklet message `{type: "noteOn" | "noteOff", blockId, note}`.
- Costs per 128-sample quantum (M1 Pro, Node 24): Keyboard, Envelope, Sample & hold and
  Quantizer under 1 µs; Chaos 12–15 µs whatever the period (the RK4 runs at least one
  sub-step per sample), about the cost of an effect box and far below a voice.
- Real-time safety: the allocation probe covers the four new demos. Two findings outside
  the new boxes were fixed or noted: the Filter destructured an array per chunk (fixed),
  and the Output allocates a little while the soft clipper is busy (noted; demo 17 runs at
  the default volume).
- `Engine.outputBuffer("block.port")` exposes a port's latest chunk for offline taps and
  tests (not part of `EnginePort`).

## Alternatives considered

- **Polyphonic Keyboard.** Needs voice allocation and several voices per key, which the
  patch model (one box, one sound) does not have. Monophonic with legato and glide is the
  classic synth lead and enough for the lesson; polyphony can come as a separate box.
- **Time-stamped key events** (sample-accurate MIDI). The worklet's quantum is 2.7 ms, below
  what a player notices; time stamps would need a clock shared between threads. Offline
  renders get exact frames anyway.
- **Linear ADSR segments.** Simpler, but a linear decay sounds abrupt and a linear attack
  clicks less naturally; the one-pole shapes are what analog envelopes do and keep the
  arithmetic to one multiply-add per sample (and bitwise portable).
- **Envelope times in seconds as settings.** A knob in [0, 1] that a cable can drive keeps
  the convention of ADR 0018 (durations that can be modulated are knobs; the UI shows
  seconds).
- **Chaos period as a [0, 1] knob with an input.** Modulating the speed of a slow orbit from
  another box is tempting, but a seconds setting from 10 ms to 10 minutes reads better
  and stays live; a cable on the parameter already changes the music.
- **Chaos outputs scaled by the standard deviation** (like the voice's level). With 3σ the
  Lorenz x would clip about 1% of the time and Rössler z far more; the robust peak gives
  each variable its whole swing in [0, 1].
- **A gate without hysteresis.** A slow orbit that grazes the plane, or a knob moved across
  it, chatters and fires bursts of edges. 1% of the range is below what changes the music
  and removes them.
- **Quantizer rounding in Hz, or to the nearest note of the whole scale outside the
  range.** MIDI rounding matches how pitch is heard and how the voice maps its pitch
  input; restricting to the range keeps the output a valid pitch control.
