# 0039. Mutual coupling (drive loops) and the phase probe

- Status: Proposed
- Date: 2026-12-18

## Context

ADR 0026 (spec v0.8) let one Dynamical box pull another through a `drive` input and a
`sync` output. Coupling went one way only: the graph had to be acyclic, so two voices could
not pull each other, and the editor refused the second cable with words (ADR 0031). Yet
mutual coupling is the oldest story in synchronization (Huygens' two clocks, 1665) and the
one that makes the point best: neither voice leads, and they still agree.

A cycle in a block graph normally means a delay: one box reads the other's previous chunk.
`docs/math/synchronization.md` §5 already warned that a chunk of delay (128 samples, a
quarter of a loop at A3) would change the effect and make the sound depend on the chunk
size. The study `docs/studies/mutual-coupling.md` measured it: a 128-sample delay puts two
Rössler cycles 100 cents apart 80–130 cents below the lower note instead of 35 cents above
it, half a period out of phase.

The displays also had no way to tell "in step" apart from "copying" or "free": the
`sync_error` probe (ADR 0026) only sees copies.

Constraints: no existing patch or golden file may change; block-size independence; a muted
member keeps driving; the V8 real-time rules of `packages/engine/CLAUDE.md`; the allocation
budget (32 bytes per quantum).

## Decision

1. **Drive loops** (spec v0.9 §3, §4.2 step 6 "Drive loops", §6). A cycle of cables is
   allowed when it consists only of Dynamical boxes joined `sync → drive` (`drive` takes one
   cable, so such a cycle is a ring: a pair, three voices, …). Every other cycle is still
   refused, and so is a box driving itself. The order is computed on the condensation:
   strongly connected components (Kosaraju), then Kahn's order of the units, a loop placed
   at its first member in file order. A patch without a loop gets exactly the order it had.
2. **The joint integrator.** The members of a loop are integrated together, per sample:
   N = the largest member sub-step count, member m steps by h_m = Δτ_m/N in its own time;
   in every RK4 stage all right-hand sides are evaluated first, then each member adds
   ε_m·(v★_m − point_m[j_m]) with v★_m from its source's point **of the same stage**. This is
   exactly RK4 on the 3N-dimensional system, with no delay. With ε = 0, a member whose
   sub-step count is the loop's is bit-identical to the plain kernel (the others take
   smaller steps and differ by RK4's own error). Each member keeps its own knob, note, coupling
   variable and safety reset; the coupling smoother runs in every chunk (no skip rule in a
   loop). Python: `make_rhs_dispatch`, `rk4_step_loop`, `render_loop` (`integrate.py`) and
   `process_loop` (`blocks/dynamical.py`). TypeScript: `core/dsp/loop.ts` (`renderLoop`) and
   `core/blocks/drive-loop.ts` (`DriveLoop`), one unit of the compiled graph.
3. **Evidence that it is faithful.** Against DOP853 on the joint system (rtol 10⁻⁹) the
   kernel agrees within 10⁻⁵ of the bounding box (RK4's own error); the lock thresholds of
   the engine and the reference are equal at A3, C6 and C7 (0.0539 at 20 cents in chaos,
   0.1242 at 100 cents on the route cycle), and so is the common pitch (+35.24 cents both).
   A one-sample-delay scheme moves the threshold to 0.1195–0.1148 and the common pitch by
   4–40 cents. The TypeScript engine matches the Python reference to 2.2·10⁻¹⁶ (f30) and
   3.8·10⁻¹⁵ (f31) on the golden prefixes.
4. **The phase probe** (`core/phase.ts`). Every Dynamical box keeps, while probing, a clock
   of its loops (upward crossings of the catalog's `period_observable` through μ(u_s),
   armed at μ − 0.1·σ, crossing times interpolated, a ring of 4096). A voice whose `drive`
   comes from another voice's `sync` (one-way or in a loop) compares its clock with that
   voice's over the last 0.5 s and reports three new probe values after `drive`:
   - `ratio`: f_self/f_leader (loops over the time they span);
   - `coherence`: |⟨e^{2πi·p·φ_leader(t_k)}⟩| over its own loop times t_k, p/q the simplest
     fraction (p, q ≤ 4) near the ratio: 1 in step, about 0.1 free;
   - `phase`: the angle of that mean, in turns.
   NaN without such a drive, or with fewer than three loops of either voice in the window.
   It is computed in `readProbe` (between chunks), from typed arrays; it only reads
   signals, and the audio is bit-identical with probes on or off (tested).
   The levels for a face (study §f, 1,818 windows of 0.5 s): **in step** when coherence ≥
   0.9 (enter; leave below 0.8) and the ratio within 3 cents of a simple fraction;
   **copying** when in step and `sync_error` ≤ 0.03; **free** otherwise. In-step windows:
   coherence median 1.00, 5th percentile 0.936, ratio error 95th percentile 1.5 cents;
   free windows: median 0.12; drifting: median 0.35. A copy is not just a low `sync_error`:
   Aizawa (coupled through z) reads `sync_error` < 0.03 while its rotation runs free
   (coherence about 0.2).
5. **The tongue table** for faces and lessons is **precomputed data**, not a runtime helper:
   a lock takes seconds of two voices to measure. `core/mutual.ts` (`MUTUAL_TONGUES`,
   `mutualTongue(system, range, cents)`) carries, per system and range at A3, the lowest c
   that locks, the lowest c from which it stays in step, the lowest c at which both voices
   stop (amplitude death), and whether the safety rule reset them; a test pins it to
   `docs/studies/mutual-tongues.json`.
6. **The editor.** Two voices may now be cabled into each other. The words of a refused
   drive cable say why a voice cannot drive itself, and why a cable that would bring a
   voice's own sound back through other boxes is refused (`couplingLoopFeedback`, EN and
   ES). The faces of the probe and the lesson are left to the next agent.
7. **Demos and fixtures.** `25_huygens_clocks` (two Rössler cycles 15 cents apart; a
   triangle moves both knobs 0 → 0.1 → 0: free, in step from c ≈ 0.05, free again) and
   `26_who_gives_way` (40 cents apart, knobs 0.1 and 0.4: they meet near the stubborn
   voice; reworked in batch 4's listening pass, ADR 0044: a 12 s sine moves both couplings
   through Control sums 0.05 and 0.2, so the two are heard apart and then agreeing). Golden fixtures `f30_mutual` (a route pair, Lorenz ↔ Rössler with unequal knobs,
   a ring of three Chua voices) and `f31_mutual_44k1` (Duffing ↔ Rikitake with a knob on a
   triangle, a Rössler pair with a pitch cable and a one-way follower, a Lorenz pair).

## Consequences

- Patches without a drive loop are unchanged to the bit: every existing golden file
  passes untouched. Loops are block-size independent (Python: chunks 128, 4096, 1001, 1;
  TypeScript: 1, 7, 100, 1001, 4096 against 128).
- A muted member keeps driving: mute is applied after the loop, so its partner hears the
  same pull (tested).
- A cable that closes or opens a loop takes effect from the next chunk; the members keep
  their state (spec §6).
- The loop's cost is the sum of its members' (each member's kernel is replaced by the
  joint one; the right-hand sides go through a dispatch on the system: Python a numba
  `if/elif` chain, TypeScript the member's `rhs` function). The allocation test covers loops
  with probes on and off, within the 32-byte budget.
- **Amplitude death** is now possible: far apart (≥ 400 cents) and pulled hard (c ≥
  0.2–0.3), both voices stop. Faces should say so; presets and lessons must avoid it.
- **Sprott's jerk** in a loop escapes and is reset hundreds of times a second at c ≥ 0.2;
  keep it out of loops in presets and lessons.
- The probe frame of every Dynamical box grows by three numbers (24 bytes).

## Alternatives considered

- **A chunk of delay** (the generic way to allow cycles): simplest, but wrong. The meeting
  pitch moves by 80–130 cents, the pair locks half a period out of phase, and the sound
  depends on the chunk size (128 in the browser, other sizes offline).
- **A one-sample delay** (Jacobi exchange): block-size independent, but it moves the lock
  threshold by 4–8 % and the common pitch by 4–40 cents, growing with the note. It would
  also need a special order of sample loops across boxes, which is as much work as the
  joint kernel.
- **Specialized kernels per pair of systems** (like the hand-written single-system
  kernels): fastest, but 81 pairs, and rings would need more. The dispatch costs little
  next to the right-hand sides.
- **A pure-Python dispatch over systems** in the reference: too slow for the study (a
  Python call per stage). `make_rhs_dispatch` generates a numba chain once.
- **Measuring the tongue at runtime** for the faces: it takes seconds of two voices per
  point; the table is small and stable.
- **The phase probe from zero crossings of the audio**: the audio goes through tonality,
  the amp and the DC blocker; the loop variable is what the pitch is tuned by, and its
  tables give μ and σ at every knob position.
