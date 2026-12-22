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
6. **The picture falls with the sound.** Each probe frame carries the output's gain; the
   bridge multiplies `level`, `level_l` and `level_r` by it (`fadeLevels`), so a display needs
   to know nothing about Stop. The gain comes with the frame, not from a clock in the page,
   so the two cannot drift apart. `playing` is false at once; the probes are cleared on
   `silent` (or after 1 s, if the audio was suspended and cannot answer).
7. **A recording ended by Stop keeps the ring-out**, so its file does not end in a cut.
   Ending the recording alone (R) still ends it at once.
