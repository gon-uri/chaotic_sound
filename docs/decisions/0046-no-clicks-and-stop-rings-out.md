# 0046. No clicks: cables fade, loads cross silence, and Stop rings out

- Status: Proposed
- Date: 2026-12-22

## Context

Plugging a cable into a playing patch jumped by up to 46 times the normal step between two
samples (Strange Attractor Choir: 0.309 when a cable was pulled, 0.441 when it was plugged,
against 0.021 normally). Loading a preset while another one played, and Stop, cut the sound
and the picture in one sample.

## Decision

1. **Cable fades** (spec §6 "Cable fades", `core/fades.ts`). In a running engine an audio
   cable fades in or out in a straight line over 10 ms. A removed cable, and the removed or
   rebuilt box behind it, runs on as a ghost until its fade ends. The engine compiles the
   patch as before (the *plain* graph) and, only for those 10 ms, plays a second graph with
   the ghosts on top; then it returns to the plain one. So the steady path is unchanged and
   offline renders are bit-identical. The fade counts whole samples, so it does not depend on
   the chunk sizes.
2. **Cables into `drive` do not fade**, whatever they carry (the brief exempted only `sync`):
   a fading drive would pull the orbit toward its mean for 10 ms, and a pull cannot click.
3. **A voice taken out of a drive loop fades out alone**, without its drive, instead of
   ending at once: its state is continuous, so it does not click. Only a ghost that would
   close a feedback cycle ends at once.
4. **A load while something sounds crosses silence**: 30 ms out, the load, 30 ms in
   (`adapters/worklet/player.ts`, tested without a browser; `processor.ts` is only its
   shell). Messages that arrive in between wait and are applied after the load, in order. A
   second load replaces the first and drops what waited for it, except the last Play or Stop.
   A load from rest is not faded: a patch starts as its export does.
5. **Stop rings out over 600 ms.** The engine goes on and its output falls with the square of
   a straight line (−12 dB halfway, no corner at zero), then the worklet answers `silent` and
   rests. Play during it fades to silence in 30 ms at most, starts from a load as always,
   and comes up in 30 ms.
6. **The picture falls with the sound.** Each probe frame carries the output's gain; the bridge
   multiplies `level`, `level_l` and `level_r` by it (`fadeLevels`), so a display needs to know
   nothing about Stop (it must follow the probes, not `playing`; the Stage then takes 300 ms to
   settle into its stopped look). The gain comes with the frame, not from a clock in the page,
   so the two cannot drift apart. `playing` is false at once; the probes are cleared on
   `silent` (or after 1 s, if the audio was suspended and cannot answer).
7. **A recording ended by Stop keeps the ring-out**, so its file does not end in a cut.
   Ending the recording alone (R) still ends it at once.
8. **A Sum may keep its level** (spec §4.3, both engines, fixture `f32_sum_even`): `law` =
   `even` divides the gain by √(number of cables). Independent voices add in power, so five
   of them measure within 1 dB of one. The default stays `sum`, so no patch changes; the
   editor chooses `even` for the Sums it adds. Muted cables count (muting a voice must not
   raise the others), so the export, which unplugs muted boxes, lowers the gain to match.
9. **The Param smoother stays one pole.** Two equal poles in series that reach 99 % of a step
   at the same time as today's one (each with 0.694 of its time constant) were measured on
   the level above 3 kHz in the 20 ms after a step of the whole knob (median of 59 steps,
   tonality 0, square control at 1 Hz):

   | System | A2: one pole → two | A3 (the default note) | A4 |
   |---|---|---|---|
   | Chua | −65.2 → −72.6 (7.4 dB) | −57.7 → −63.1 (5.4) | −55.8 → −57.0 (1.2) |
   | Lorenz | −78.9 → −87.9 (9.0) | −73.8 → −77.7 (3.9) | −68.8 → −70.1 (1.3) |
   | Rössler | −76.9 → −84.4 (7.4) | −68.1 → −69.1 (1.0) | −49.1 → −49.9 (0.8) |

   The bar was 4 dB. At the default note only Chua passes (mean 3.4 dB), an octave above none
   does, an octave below all do. That does not pay for changing the sound of every patch that
   moves Param. A shorter pair (0.5 to 0.63) gained less, and at 0.5 nothing on Chua and
   Rössler. What is left is mostly the orbit itself being pushed to another shape, which no
   smoother of this length removes.

## Consequences

- A stopped engine costs its usual time for 600 ms more.
- A load while playing starts 30 ms later.
- The reference engine has no live edits, so nothing checks the cable fades across engines:
  `test/fades.test.ts` checks them against the formula in the spec.
- A new engine that plays patches live must implement the cable fades; the transport fades
  belong to the host, not to the spec.
