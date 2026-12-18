# 0031. Coupling faces, a lock lamp, Noise and Ring mod faces, and two lessons on synchronization

- Status: Proposed
- Date: 2026-12-18

## Context

ADR 0026 (spec v0.8) gave the dynamical box a `drive` input, a `sync` output, a `coupling`
knob and a `couple` setting, a `sync_error` probe, and two new boxes, Noise and Ring
modulator. `docs/studies/coupling.md` measured what coupling does: which variable locks,
from how many pulls per loop κ = 20·c², how small the error of a locked pair is, and what
happens between different systems or notes. The editor showed none of it: a generic face,
no way to see whether two voices were locked, and no lesson. Synchronization of chaos
(Pecora and Carroll 1990) is one of the most striking facts in the field, and the app can
now let people hear it and do it.

Constraints: the first load was 291.4 of 300 kB gzip and was allowed to grow by 2 kB at
most; the patch JSON is the single source of truth; three themes; no sound in tests.

## Decision

1. **The voice's Drive row.** A dynamical box shows a compact Drive row (its `drive` port,
   "no cable" or "from X"). When a cable is in `drive`, the row opens (lazily, from the
   playing faces' chunk) with:
   - the Coupling knob, its readout in percent and in pulls per loop (`45 % · 4.1
     pulls/loop`), live when a cable drives it;
   - the coupled variable (x / y / z; choosing the catalog's `defaultCoupling` stores
     nothing);
   - one line per variable from the study's first table (`ui/lock.ts`, `COUPLE_TABLE`,
     pinned by `test/coupling.test.ts`): "locks from about 30 %", "may lock between 22 % and
     50 %, never above", "never locks", "throws the voice out below …", with "try y" when
     the variable is poor;
   - a lock meter: `sync_error` on a log bar from 0.1 % to 100 %, a tick at the lamp's
     level, a LOCKED lamp and a word.
   The outputs `out` and `sync` are labelled. Layout reserves the extra height
   (`blockSize`, `DRIVE_OPEN_HEIGHT`).
2. **The lock rule.** The lamp lights when `sync_error ≤ 0.03` for 250 ms and goes out when
   it is `≥ 0.05` for 250 ms. Sources (study): a copy reads 0.003–0.005 at A3 and 0.024 at
   C7 (Q2); generalized synchronization 0.005–0.07 (Q3); phase locks and captures 0.1–0.2
   (Q4, Q5); free pairs 0.1–1. Measured in this engine at Lorenz A3 through y: 0.40 (c ≤
   0.25), bursts with median 0.025 at c = 0.3, 0.003 from c = 0.35. So 0.03 is above every
   copy and below every phase lock, and the gap plus the hold keep the lamp steady near the
   threshold. A mirror lock (−x, −y, z) reads as far apart: the lamp stays dark, which is
   honest (it is not a copy). Lock changes are announced once to screen readers.
3. **The ghost.** When the leader runs the same system, the follower's screen draws the
   leader's live trail as a dashed line behind its own: two curves while free, one when
   locked. Different systems share no picture, so no ghost.
4. **The Stage** draws a line between each leader and follower that brightens with
   closeness and shines when locked (`stage/links.ts`).
5. **Refused loops in words.** The engine refuses every cycle; a voice driving itself or
   two voices driving each other now say why in a toast (`editor/refusal.ts`, loaded on the
   first refusal).
6. **Noise and Ring mod faces.** Noise: its spectrum (white flat, pink −3 dB per octave)
   tilting with `color`, a live level, outputs `out` and `rand` labelled, color, amp and
   seed. Ring mod: rows for `a`, `b` and `mix`, and a 20 ms scope of A and of the mix of A
   and A·B, drawn from the sources' live pitches. Both load lazily with the playing faces.
7. **Two lessons.**
   - "Two become one" (lesson 5): free beating; a cable; a weak pull that does nothing; a
     lock past a third of the way; letting go; z at 80 %, no lock; the name.
   - "Chaos or noise?" (lesson 6): two melodies on one clock, one from Noise's `rand`, one
     from a Rössler orbit's x at the y section; the learner guesses; then two return maps,
     a cloud and a curve.
   Every claim is measured in `test/lessons.experiments.test.ts` (both lessons' conditions
   run against the engine's live probes, decoded with the worklet's own decoder).
8. **Format extensions.** `probe` and `distance` conditions take `for` (seconds the level
   must hold while playing; leaving the range restarts the count); `probe` takes `below`;
   a step may be a **choice** (2–4 answers, one marked correct, each with a reply; answering
   marks the step done, right or wrong; skipping leaves it undone); widgets `returnMap`
   (the Chaos box is now optional), `returnMaps` (several maps side by side, any sampled
   signal) and `syncError` (the lock error on a log axis with the lamp's level). The Chaos
   box's rows are named (`period`, `section`, `threshold`), so lesson 3 targets rows, not
   CSS.
9. **Presets.** Held Unison (a held key pulls a second voice into unison through an
   envelope on Coupling; release lets it drift) and Captured Choir (three Lorenz followers
   captured one by one by a 40 s triangle through three gains). Metadata for examples 19–23.
   The welcome's four cards are unchanged: they are one each of play, chord, compose and a
   lesson, and coupling is reached through lesson 5 and the gallery.

## Consequences

- People can see and hear a lock, and learn it in four minutes.
- The first load grew by about 1.3 kB gzip (labels, the compact Drive row, row names, layout
  sizes); the open Drive row, the ghost, the Stage links, the refusal words, the Noise and
  Ring faces, the new lessons and presets are all lazy.
- The hint table is a copy of the study's numbers at the default knob and A3. A new system
  shows no hint until measured; a change of the study must update `COUPLE_TABLE` (a test
  pins it).
- The lock lamp reads only "copy". Generalized synchronization between different systems
  (Leader and Choir) and capture across notes (Captured) keep it dark; their meters still
  move.

## Alternatives considered

- **A threshold from the knob (κ ≥ the table's value).** Rejected: the lamp must say what
  happens, not what should happen; near the threshold the lock is intermittent.
- **One lamp threshold (no hysteresis).** It flickered at c = 0.3, where the error comes in
  bursts.
- **A lesson patch from example 22.** Its lead samples x at Lorenz's own x section, so it
  repeats one note (the same effect as lesson 3). The lesson has its own patch.
