# 0041. The faces of mutual coupling: keeping step, a tongue, and the lesson "Huygens' clocks"

- Status: Proposed
- Date: 2026-12-18

## Context

ADR 0039 let two voices drive each other (A's Sync into B's Drive and B's Sync into A's
Drive, integrated as one joint system) and added a phase probe (`ratio`, `coherence`,
`phase`) and a tongue table (`MUTUAL_TONGUES`, `mutualTongue`). The editor still showed
only ADR 0031's lock meter, whose lamp lights for a copy (`sync_error ≤ 0.03`). On a loop
that is the wrong question: two periodic clocks 15 cents apart fall into step long before
(and often without ever) copying each other's orbit, and two voices can also stop
altogether (amplitude death). REVIEW G4 asked for the faces to say free, in step and
copying apart, for one-way coupling too. The lesson plan (`docs/design/lessons.md`) had a
slot for "Huygens' clocks".

Constraints: the first load (213.5 kB gzip before this work) may grow by about 1 kB; three
themes, a 375 px screen, a text alternative; every visitor text in Spanish; history only
from a source we opened (ADR 0037); no sound in tests.

## Decision

1. **A `loop_hz` probe** (engine, probe only). Each voice reports its loop rate in Hz from
   the phase probe's loop clock (`loopRate` in `core/phase.ts`: crossings in the window over
   their span; NaN with fewer than three crossings). It gives the common pitch of a locked
   pair and "no loops" (amplitude death) without guessing from the knobs. Measured: a free
   route voice reads its note within 2 cents; a 20-cent pair at c 0.3 reads one pitch
   within 1 cent, between the two notes.
2. **Three states and silence** (`ui/mutual.ts`, `stepUpdate`, pure and tested):
   - *in step* when `coherence ≥ 0.9` and `ratio` is within 3 cents of a fraction p/q
     (p, q ≤ 4), held 300 ms; *free* again below 0.8 (hysteresis, the study's §f levels);
   - *copying* = in step and ADR 0031's lamp lit (`lockStep`, unchanged);
   - *silent* when `loop_hz` is NaN for 400 ms while the voice plays;
   - a voice with no probe (stopped) reads "–".
   The 300 ms entry hold is there because the phase probe reads coherence ≈ 0.99 for the
   first 0.1 s of a pair started from the same state.
   The probe frame drops NaN values, so `readingOf` turns a missing value into NaN only for
   a voice that plays (otherwise "no loops" would look like "stopped").
3. **The lamp and its words.** The lamp is a ring for *in step* and full for *copying*. The
   word LOCKED becomes COPYING (Spanish COPIA), and ADR 0031's variable hints say "copies
   from about 30 %" instead of "locks", because on loops of periodic voices "lock" now
   means keeping step, which needs far less pull than copying. This also closes G4 for
   one-way coupling: a follower that keeps step without copying shows the ring.
4. **A Step row** under the lock meter of a voice whose drive comes from another voice's
   Sync (`nodes/stepFace.tsx`, lazy with the coupling faces):
   - two **pendulums** (the partner faint and dashed, this voice bright) swinging at a calm
     0.7 Hz; their angle apart drifts at the beat rate while free (capped at 1.5 Hz so it
     stays readable), settles on the measured `phase` while in step, and both hang still
     when silent; fixed under reduced motion;
   - a sentence a musician reads: "beating: 15 ¢ below right", "1:1 with right · both on
     A3 +7 ¢", "near 3:2, 4 ¢ off", "both stopped (amplitude death)";
   - a hint from the tongue table, for a pair of the same system and range: "more coupling:
     in step from about 8 %", "too far apart to keep step", "they fall silent before they
     keep step", "less coupling brings the sound back". It uses the mean of the two knobs
     (the table is measured with equal knobs);
   - the row's label is the text alternative ("Keeping step: in step. 1:1 with …"), and a
     change of state is announced once (`announce`).
   `blockSize` reserves `STEP_ROW_HEIGHT` (52 px).
5. **Partners and the ghost.** `partnerOf` follows the drive cables back and names the
   partner and whether it is a loop. In a loop the ghost's legend says "┄ partner" instead
   of "┄ leader".
6. **The Stage** merges a pair that drives both ways into one link and brightens it by the
   best state of its two ends (copying 0.95, in step 0.7, free by closeness, silent 0.04).
7. **Refusals.** A cable that closes a loop through any box now says why ("only voices
   pulling each other, Sync into Drive, may loop"), not only a drive cable; the words
   appear only when the loop is the reason (without the cables leaving the target box the
   cable would be allowed).
8. **The index knows `hasRoute`** (`systemFacts`), so the Chaos/Route switch shows before a
   system's tables arrive.
9. **The lesson "Huygens' clocks"** (`huygens-clocks`, seven steps, after "The road to
   chaos"): two route Rössler voices at c = 2.5 (one loop, a plain tone), 15 cents apart,
   cabled both ways with Coupling 0. Play (beating), pull left until it keeps step (left
   moves all 15 cents), who gave way (a choice), pull right too (they meet near +7 cents),
   let left go (right moves to left's note), the tongue, and Huygens. A **tongue widget**
   draws the table's region for the pair (x: cents apart, y: Coupling) with a dot at the
   live state. Every claim is measured in `test/lessons.experiments.test.ts`. One-way
   first because "who moves" is clearest when only one is pulled.
10. **History** only as far as the sources opened: the Georgia Tech release of 2000 (via
    ScienceDaily) and Scientific American's "Swinging through time"
    (`docs/math/synchronization.md` §6). The lesson says the clocks kept time together,
    swinging opposite ways; it notes that our voices lock nearly in phase.
11. **Teaching**: a plan and worksheet (EN, ES) with a picture computed from the engine (the
    two pitches as the story plays), a fifth class in the course, and two presets, Ring of
    Three and Tug of War, plus gallery words for ADR 0039's two demos.

## Consequences

- A driven voice now answers three questions at a glance: do they keep step, do they copy,
  are they silent. One-way pairs get the ring too.
- The lamp's word changed (LOCKED → COPYING) in every lesson and test that named it.
- The engine gains one probe value per voice (12 per voice frame instead of 11). Golden
  vectors are untouched (probes are not part of them).
- First load: 213.5 → 213.7 kB gzip of JS, CSS 14.3 → 14.4 kB (the faces are in a lazy chunk; the
  `hasRoute` facts and `stepWords.ts` are the only additions to the first load).

## Alternatives considered

- **Estimate the common pitch from the knobs** (weighted by the pulls, Adler). Rejected:
  it is wrong for chaotic voices and for unequal tongues, and cannot see amplitude death.
- **Clock hands** instead of pendulums. Rejected: two hands at 220 Hz cannot be drawn
  honestly; pendulums at a calm rate show the one thing that matters, the angle between
  them, and Huygens's clocks were pendulums.
- **Keep the word LOCKED for the copy.** Rejected: with a second "lock" (in step) on the
  same face, one word for two things confused the first readers (the lesson text said
  "locks" for both).
- **Hints from each voice's own knob.** Rejected: the table is measured with equal knobs;
  the mean is the closest reading, and the hint is shown only for pairs of one system.
- **Draw two Stage links for a loop.** Rejected: they overlap and double the brightness.
