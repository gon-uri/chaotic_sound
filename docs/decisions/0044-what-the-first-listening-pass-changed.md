# 0044. What the first listening pass changed

- Status: Proposed
- Date: 2026-12-18

## Context

Batch 4 ended with the owner's first listening pass in the booth (`?booth`, ADR 0036). He
judged the 69 patches: **17 to fix, 51 fine, 1 not heard** (the lesson "A section you can
hear"). The 17, with his words where they explain the change:

- **Eight played the wrong sound** (see "The previous sound" below): the lesson "A neuron
  that keeps time", the presets Pulsating Star, Spindle Clock, Rocking Rolls and Neuron
  Drummer, and the demos `01_voice_moorespiegel`, `01_voice_rucklidge` and
  `01_voice_aizawa`.
- **Butterfly Sings**: "It sounds like a scale exercise. Maybe a tiny bit too distorted,
  but otherwise good."
- **Doubling Staircase**: the first part (one plain tone) is too long.
- **Road on the Keys**: marked to fix. Measured afterwards: every note of the audit's key
  phrase sat on the same stair of the road (Param 0.4, two loops).
- **The lesson "Chaos or noise?"**: distorted.
- **`01_voice_sprottjerk`**: "not very interesting, too harmonic".
- **`26_who_gives_way`**: "almost harmonic most of the time".
- **`15_lorenz_drummer`**: crispiness.
- **The lesson "The road to chaos"**: "It sounds like a harmonic sound, nothing happening.
  Should it be like this?"
- **The lesson "Why is it in tune?"**: "A bit boring, what is supposed to happen here?"

He liked four presets in particular: **Clock and Trigger** ("a lot"), **Strange
Attractor Choir**, **Weather Pad** and **Dynamo Reversals**.

No agent can hear. Five agents worked on the notes at once (a measuring tool, the booth,
Butterfly Sings, two presets and a lesson, three demos), and each change below was decided
by measurement. What is measured and what is a guess is said in each place.

## Decision

### The previous sound: a bug in the booth, not in the patches

The booth loaded a patch into the store before its system had downloaded (ADR 0032: the
web app downloads a system's tables only when a patch names it). The store queued or
refused the patch, and the engine went on playing **the patch before it**. Every one of
the eight needs a system that is not among the first ones a session downloads:
Moore–Spiegel, Rucklidge, Aizawa or Hindmarsh–Rose (the four systems added last). So the
owner judged another patch's sound.

The fix is in the booth only (`apps/web/src/booth/sequence.ts`, `player.ts`):

1. The booth downloads all ten systems when it opens (a development page: the extra
   download costs visitors nothing). The top bar counts them, names any that failed, and
   offers Retry.
2. Playing goes in a fixed order: stop the sound, wait for the patch's systems, load the
   patch, check that the store took it, then play. If a download fails or the store
   refuses the patch, the booth stays silent and says why (for a failed download: "is the
   development server still running?"). It never falls back to the patch the store still
   holds. A newer request cancels an older one.
3. The top bar says what is sounding ("sounding: <title>", "loading <title>…", "silent").
4. Each patch shows "What this is": the gallery's description and "Try this", or for a
   lesson its promise, its first three steps and a link that opens it.
5. **Listen again.** A verdict now stores its time and a fingerprint of the patch (a
   32-bit FNV-1a hash of its JSON, not cryptographic). A changed patch shows "listen
   again" with the old verdict. Verdicts from before this change have no fingerprint, so a
   hand-written list (`apps/web/src/booth/relisten.ts`, `RELISTEN_SINCE` 2026-12-18) names
   the patches to hear again: the eight above, the unheard lesson, and every patch changed
   below. They sort to the top and count as unheard.

Seen in the muted browser pane with `?slowcatalog` and `?failcatalog`: the booth waited
for Aizawa, then played it; with a failed download it stayed silent and showed the message.

### A measuring tool for what nobody can hear (`npm run tune`)

`apps/web/scripts/audit/tune.ts` renders one patch exactly as the audit does (a unit test
checks the audio is bit-identical to `renderPatch`) and prints five groups of numbers:
level, harshness, change over time, tone against chaos, and melody (read from the engine's
taps: the cable into a voice's pitch and the gate of the Envelope on its amp). Three of
the owner's complaints separate clearly from the four presets he liked:

| complaint | number | complaints | liked |
|---|---|---|---|
| "a scale exercise" | pitch changes inside a held note; longest scale run | 3.1 per note; 7 | 0; 3–4 (a tune's steps) |
| "nothing happens" | `periodicity10` (the autocorrelation ten periods on) with the spectral step between 2 s windows | 0.96–1.00 with 0.002–0.57 dB | 0.14–0.75 with 1.5–10 dB |
| "the first part is too long" | seconds to the first clear change | 24 s | 4–8 s, or never |

**What it cannot say.** The harshness numbers (power above 2, 4 and 8 kHz, spectral
flatness) could not be checked against "distorted" or "crispy": the brightest patch of all
is Clock and Trigger, which he liked, and no patch ever reaches the Output's soft-clip knee
except, briefly, the lesson "Chaos or noise?" (below). The "nothing happens" rule
(`periodicity10` ≥ 0.95 and a step under 1 dB) comes from twelve patches: a guess, not a
calibration. Strange Attractor Choir (liked) never changes clearly either; what sets it
apart is its lower `periodicity10`. `periodHz` can land an octave off under chords and heavy
reverb.

The tool has its own copy of the render loop (with taps added): if `render.ts` changes,
`tune.ts` must change with it (the test catches a difference).

### Butterfly Sings: one held note per swing

See the addendum of ADR 0043. A Sample & hold (`height`) keeps the orbit's height z each
time the butterfly swings out past a plane on the right wing (the gate is on x); the note
lasts while it stays out, and the voice rests while the butterfly circles the left wing.
Tonality 0.45 → 0.8 (nearly double; the `hold` candidate had 0.7). Measured: 0 pitch
changes inside a note (was 3.1), the longest scale run 3 (was 7), note lengths of three
sizes, rests between phrases. What Tonality changed, measured: much less chaotic smear
around each note (`periodicity` 0.50 → 0.90, spectral flatness −71.6 → −81.9 dB). What it
did not change: the preset is **not darker**. The audible bright band stayed where it was
(power above 2 kHz −34.8 → −34.1 dB) and the centroid rose (416 → 497 Hz), because a
cleaner voice has stronger harmonics; on a single held C5, Tonality 0.8 is brighter than
0.45 (above 2 kHz −31.7 → −29.6 dB). The drop above 4 kHz (−68.6 → −74.1 dB) is about
70 dB below the total either way, so probably inaudible. Guessed: that this is a song, and
that the smaller smear is what "a tiny bit too distorted" meant. If the owner still hears
it as distorted, the next lever is the register or the brightness, not Tonality.

### Doubling Staircase: six 5 s stairs instead of 24 s of one tone

The sample-and-hold and the square wave are gone. A 30 s ramp feeds a **Quantizer**
(whole-tone scale over C♯3–F4, low 0.13, high 0.87) into the voice's Param. The allowed
notes fall exactly on the middles of the route's eighths (3/16, 5/16, … 13/16), so the ramp
becomes six stairs: one loop (0–5 s), two loops (5–15 s, two stairs), four (15–20 s), eight
(20–25 s), chaos (25–30 s), then again. A plain ramp through a sample-and-hold makes
evenly spaced stairs, and no even spacing gives one stair each to 1, 2, 4 and 8 loops and
to chaos (period 2 covers a quarter of the knob, periods 4 and 8 an eighth each). The
period-3 window was dropped: no layout fitted it without losing a doubling.

Measured: the first change at 4 s (was 24 s); per 1 s window, the octave below at −17 and
−13 dB from 5 s, two octaves below at −24 dB from 15 s, three at −34 dB from 20 s, the
chaotic floor from −44 to −15 dB at 25 s; −16.1 LUFS as before. Guessed: whether the 8-loop
stair (−34 dB) is audible. This replaces item 11 of ADR 0040 for this preset.

### Road on the Keys: each key is a place on the road

The keyboard's pitch also feeds the voice's Param (one output may feed several inputs,
spec §3), and keyboard and voice share the range B♭2–B♭4 (24 semitones = the whole road).
So low keys play one loop, F3 adds the octave below, B3 two octaves, D4 three, F4 and F♯4
are chaos, G4 and G♯4 the window of three, A4–B♭4 full chaos. The audit's key phrase now
lands on five different stages (before, every note sat at Param 0.4, two loops). The plain
C3–C5 range would have put C4 exactly on the second doubling. Cost: on a MIDI keyboard or
the on-screen piano, keys outside B♭2–B♭4 play its lowest or highest note. Measured:
−16.1 LUFS, 0 pitch changes inside a note; per held key, the sub-tones listed. Guessed:
whether D4 and E4 (the 8-loop keys, −35 dB) are heard as different from C4.

### The lesson "Chaos or noise?": headroom, and a cleaner voice

With melody A alone it never clipped. With both melodies (steps 4–6) it peaked at
−0.8 dBFS and went over the Output's soft-clip knee (12 samples in 60 s). Now the Sum's
gain is 0.75 and the Envelope's sustain 0.6 (the level stays at −18.7 LUFS for melody A),
and Tonality 0.6 → 0.85 on both voices, which lowers the chaotic smear around each note
from −14 to −20 dB. With both melodies nothing passes the knee (peak −3.4 dBFS). Guessed:
that the smear and the small clipping are what he heard. Against it: the demo Noise or
Chaos has a more chaotic lead (smear −6 dB) and he called it fine.

### Three demos (`lab/scripts/render_demos.py`; golden vectors regenerated)

- **`01_voice_sprottjerk`** walks its road. The voice is nearly periodic over its whole
  chaotic range (`periodicity10` 0.83–1.0 for every Param; Lorenz 0.52), so no knob value
  fixes "too harmonic". It now uses the route range at Tonality 0, and a 24 s sine on Param
  walks it from one loop to two and four, into chaos and back. Spectral step 0.35 →
  4.7 dB, first change never → 4 s. It is no longer "one voice at its default knob", and
  it overlaps in idea with `24_route_to_chaos` (Rössler). **Only partly answered**, and
  measured so: the tool's tone-against-chaos number went up, not down (`periodicity10`,
  median over the 2 s windows, 0.956 → 0.994), because chaos fills only about 7 s of each
  24 s cycle (per window it drops to 0.70–0.89 there). Per 1 s window: a plain tone at
  0–3 s and 21–23 s, so about 8 s of one plain tone in a row across each cycle's turn
  (and the demo starts with 3 s of it); the octave below at 5 s (−18 dB), two octaves below
  at 7 s (−23 dB), chaos at 8 and 10–13 s, the window of three at 9 and 14 s. Kept as it
  is for the owner's ear: shortening the plain stretch needs Param to swing over about
  0.2–1 instead of 0–1, and the boxes have no offset (a Control sum only scales), so it
  would take a constant made from a Modulator and two more Control sums, too much wiring
  for the demo of one voice. Guessed: whether the owner still hears it as too tonal.
- **`26_who_gives_way`** comes and goes. It locked within a second and held one tone. Now
  one 12 s sine drives both couplings through two Control sums (gains 0.05 and 0.2, the
  same 1 : 4 ratio as the old knobs 0.1 and 0.4, but lower, so the pair spends longer
  apart; with 0.1 and 0.4 it was locked about 70 % of the time). Measured per 1 s, by each
  voice's pitch: about 4 s apart (37–40 cents, a 5 Hz beat), about 1 s coming together or
  apart on each side (10–15 cents), about 6 s locked at 220.16–220.21 Hz (under 1 cent;
  the stubborn voice +1.6 cents, the pliant one −38), then apart again. **Only partly
  answered**, and measured so: 12 of the 20 two-second windows in 40 s are still a near
  perfect periodic tone (`periodicity10` ≥ 0.95), the spectral step (1.43 dB) is just
  under the liked presets' 1.5–10, and the tool finds no "first clear change" (its 2 s
  windows average the 5 Hz beat away; the loudness swings 2.5 LU). So about half of the
  time it is still one harmonic tone: what changed is that it now beats in between. Fine
  as a demo of synchronization; if the owner wants more, lower both gains (same ratio) so
  the pair stays apart longer.
- **`15_lorenz_drummer`** joins the window. Like the drum presets of ADR 0043: the Chua
  drum E2 → A2, Tonality 0 → 0.6, a linear amp curve, decay 0.6 → 0.74, and the Lorenz loop
  0.1 → 0.06 s (about 4 hits a second, the tails overlapping). The cable from the
  butterfly's z to the drum's Param is gone: removing it alone lowered the power above
  2 kHz by 29 dB, the only change that moved the high end. −28.6 → −17.6 LUFS, so
  `QUIET_BY_DESIGN` in `test/presetLevels.test.ts` is now empty: no gallery patch is
  excused from the loudness window. Guessed: that the cable was the crispiness (it may
  have been the raw Chua's rattle at 82 Hz, which the rework also changes).

The engine's recorded prefix errors did not change.

### What stays as it is

- **"The road to chaos"** and **"Why is it in tune?"** start plain on purpose. The booth
  plays each lesson's starting patch without the learner's hand: one Rössler voice at one
  loop, one Lorenz voice on A3. What happens next is the learner's: turning Param through
  the doublings into chaos and the window of three; changing notes, Param and Tonality to
  hear that pitch is speed. The audit's notes and the booth's "What this is" now say so.
- **The welcome order** stays (ADR 0043). The owner liked Clock and Trigger a lot; putting
  it on the welcome is an open idea for him to decide.
- The four liked presets are unchanged, and serve as the reference readings of the tool.

### Comparing by ear: variants and earlier versions in the booth

Two of the changes above should not be settled by numbers. For Butterfly Sings, three
judges compared three designs with the same wiring and different knobs, and split 2 to 1:
the newcomer and the engineer chose `song` (variant C), the musician `map` (variant B), and
no judge put `hold` (the preset, A) first; both of the majority put it second. Summed, the
scores were `song` 21.5, `hold` 21, `map` 20 out of 30. `hold` became the preset by an
accident of the lead's script (the judges wrote the names in different ways, the totals did
not add up, and the script fell back to the first candidate), not by a judgment (ADR 0043,
"How it was chosen"). And the Lorenz
Drummer changed more than the owner asked: he called it "relatively fine" and named only
the crispiness, but the rework also changed its rhythm (a faster loop, about 4 hits a
second, the cable from z to the drum's Param removed).

So the booth (development only) now plays, directly under a real patch, its **earlier
version** (the one the owner heard, from `git show HEAD:<path>` before these changes were
committed) and, for Butterfly Sings, two **variants**: B (flowing, the musician judge's
choice) and C (busier, the newcomer's and the engineer's choice); the real preset is A. They live in
`apps/web/src/booth/variants/` (patch files and an index, `index.ts`, with a few words on
what to compare by ear), are indented with a tag "before" or "variant", have a "Compare
with" line to jump between them, play through the same path as every patch (a keyboard
patch's variant gets the key phrase exactly when its parent does), take verdicts and
notes, and do not count in "N / 69 heard". The audit does not measure them. An earlier
version identical to its patch now (a change reverted later) is hidden by the booth
itself (same fingerprint). The export gets a group "Comparisons" with the verdicts side
by side ("Butterfly Sings: A fix, B fine, C drop"). Nothing of this reaches the
production build: the booth is reached only through the import that
`import.meta.env.DEV` guards, and no other module's file list matches the folder. Once
the owner has chosen, the chosen design goes into the real patch and the folder is emptied
(the index stays, with an empty list).

## Consequences

- Sixteen patches carry a "listen again" in the booth (`relisten.ts`): the eight that
  played the wrong sound, the unheard lesson, and the seven changed here.
- Gallery words changed in English and Spanish for Butterfly Sings, Doubling Staircase,
  Road on the Keys and the three demos; the demo `01_voice_sprottjerk` and
  `26_who_gives_way` get the tag "movement".
- Studies and ADRs that described the old demos got a short note (mutual-coupling.md,
  chaos-box.md, ADR 0039); ADR 0040's item 11 still describes the old staircase, and this
  ADR replaces it.
- `docs/studies/preset-audit.md` and the booth's `audit.json` show the old numbers until
  `npm run audit` is rerun.
- Nothing here was heard. Every "it sounds better" is a guess backed by numbers.

## Alternatives considered

- **Fixing the eight "previous sound" patches one by one.** Rejected: nothing was wrong
  with them; the booth played another patch.
- **A plain ramp with a sample-and-hold for the staircase.** Rejected: evenly spaced stairs
  cannot give each doubling its own stair.
- **Road on the Keys over C3–C5.** Rejected: C4, in the middle of the key phrase, would
  sit exactly on a doubling.
- **One knob value for the Sprott demo.** Rejected: every value of the chaotic range is
  nearly periodic.
- **Only turning down the lesson "Chaos or noise?".** Rejected on its own: it fixes the
  clipping but not the smear, if the smear is what was heard.
- **Clock and Trigger as welcome card 1.** Left for the owner.

### The owner's second pass (2026-12-19): what he chose

The owner listened again in the booth (66 of 69 heard) and compared the versions by ear:

- **Butterfly Sings: variant B** (`map`, the musician judge's choice) is now the preset: a
  slow orbit (0.7 s), the section on y at 30 %, the Quantizer turned upside down (a higher
  loop sings a lower note), Tonality 0.72, Output volume 0.87. A new note starts at each
  loop of the left wing; on the right wing the last note is held, so the voice never
  rests. The boxes and cables are those of variant A, and so is the layout (seen in the
  browser on a desktop and at 375 × 812); only knob values changed. A and C were not
  chosen (C was not heard).
- **Lorenz Drummer: variant B** is now the demo: the reworked drum with the first rhythm
  (one Lorenz loop in 100 ms instead of 60 ms). It measures about −19.2 LUFS, 0.7 LU under
  the loudness window, and is listed again in `QUIET_BY_DESIGN`
  (`apps/web/test/presetLevels.test.ts`) with this reason: an ear preferred it to the
  version that sat in the window.
- **Fine as changed**: Doubling Staircase, Road on the Keys, the lesson "Chaos or noise?",
  Sprott's Jerk Voice and Who Gives Way. The eight patches that had played the previous
  sound are fine.
- **Left as they are**: the lessons "The road to chaos" and "Why is it in tune?" still
  carry the first pass's notes ("nothing happening", "a bit boring"). They are a lesson's
  plain starting sound; a livelier start for both is a candidate for batch 5. The lesson
  "Section" has not been heard.

The booth's variants folder is empty again, and its hand-written "listen again" list names
only the two patches above (the owner gave his verdict to the variants, so the patches
themselves still carry their first verdict).
