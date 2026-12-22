# 0043. The first thing a visitor hears: Butterfly Sings, and the quiet presets reworked

- Status: Proposed
- Date: 2026-12-18

## Context

The owner, during batch 4: "rework the quiet presets (try to have an engaging one as the
first one the visitor hear (Maybe not extremely complex, as we want the user to be able to
relate to what is going on, but use elements to make the sound engaging and showcase the
potential))".

The welcome shows four featured presets as big cards that load and play at one press
(ADR 0023). Card 1 was **Play Me**: a Keyboard into a Lorenz lead, a filter and a
ping-pong delay. It is silent until the visitor finds the right computer keys, and when
played it measured −24.7 LUFS, 8.7 LU under the target of the loudness window (ADR 0036,
−16 LUFS ± 2.5). So the first impression was either silence or the quietest sound in the
gallery.

Five presets were excused from the window in `test/presetLevels.test.ts`
(`QUIET_BY_DESIGN`): Play Me (−24.7), Clock and Trigger (−33.9), Dynamo Drummer (−28.7),
Melody and Weather (−26.1) and Pendulum Swing (−19.1). Each was at, or nearly at, Output
volume 1, so the fix had to come from inside the patch.

## Decision

### The first preset: Butterfly Sings (`presets/patches/butterfly_sings.json`)

**How it was chosen.** Four designers each built a candidate from one angle, and three
judges (a newcomer, a musician, an engineer) re-measured and scored them (offline renders,
nothing played):

| angle | title | score (sum of three) |
|---|---|---|
| one voice alive | Butterfly Sings | 15.0 (8, 7, 8) |
| plays itself and you | Butterfly Tune | 12.0 |
| chaos composes | Rössler Writes a Tune | 11.5 |
| two in dialogue | Follow the Leader | 8.5 |

All three judges picked the same winner: one slow Lorenz orbit (a Chaos box) plays one
Lorenz voice. The left–right position (x) of the bright head of the Chaos box's trail goes
continuously through a Quantizer to the voice's pitch, so **what moves on the screen is what you hear**. The top of each loop
fires the gate, and an Envelope makes each loop a breath (about 18 dB of swell inside a
loop, while every 5 s slice stays level). It needs one system (one 17 kB download), it
sounds at 0.1 s, and the knobs read as the notes say (all three judges checked them against
the spec).

**What changed from the winning candidate** (the judges' notes, grafted only where they
make the patch easier to follow or more engaging):

1. *Removed* the cable `wings.y → voice.param`. No judge could name its job, and the
   newcomer's ablation moved the level by 0.16 dB and the centroid by 3 Hz. Without it,
   the story is one butterfly at two speeds. This also settles the engineer's question
   about pitch accuracy across a swept Param: nothing sweeps it now.
2. *Added* a hands-on hook from "plays itself and you": a **Keyboard** and a **Control sum**
   (`transpose`) between the Quantizer and the voice's pitch. Pressing a key moves the
   whole running tune so that the pressed key becomes its home note; H (A3) brings it
   home. Two of three judges asked for it. The card still plays at once, with no keys.
3. *Added* a **Reverb** (`room`, mix 0.25, decay 0.45 = 2.4 s) after the echo, as the
   musician asked: the breaths' tails get a room, at −0.3 LU.
4. `wings.period_s` 1.2 → **1.5 s**: one loop every 1.5 s, 3.8 note changes per second
   instead of 4.7. The runs sound less like a scale exercise, and the eye can follow the
   head of the trail. (The newcomer named this as the fallback.)
5. Box ids say their jobs: `wings`, `scale`, `keys`, `transpose`, `breath` (the Envelope),
   `voice`, `echo`, `room`, `out`.
6. Box positions are written in the file (`ui`), so no cable crosses another: the keyboard
   above the Quantizer, the `transpose` sum between them, the voice's pitch above its amp.
   The layout is four columns (`wings`; `keys` over `scale` over `breath`; `transpose`;
   `voice`) with the effects (`echo`, `room`, `out`) in a row underneath: about 1 180
   units wide, so the whole patch fits a 375 px screen at the canvas's least zoom (0.25).
   (The candidate's single row of seven columns was 2 300 units wide: on a phone, Fit view
   cut off the Chaos box that the "try this" asks to watch. Checked in the muted app at
   375 × 812: every box is on the screen, and the Chaos box stays above the toast.)
7. The words say "the bright head of the trail", not "the dot": the Chaos box's screen also
   draws up to 40 dots where the orbit crosses the section plane, the newest larger than the
   head, and those dots stay still.

**Pitch ranges, so the boxes show the notes you hear.** The transposition works because a
Control sum adds pitch controls, and pitch controls are linear in MIDI notes (spec §3): two
controls over the same span of R semitones add in semitones. With one shared range, the
home key adds a fixed offset, and the Quantizer's face would show a note an octave below
the one heard. So the ranges are offset on purpose, all 51 semitones wide:

| box | pitch_min | pitch_max |
|---|---|---|
| `voice` (Dynamical) | A2 | C7 |
| `keys` (Keyboard, home note A3) | A2 | C7 |
| `scale` (Quantizer, low 0, high 0.38) | A3 | C8 |

The heard note is n + (k − 57), with n the Quantizer's note and k the key pressed: at home
(k = A3 = 57) the voice plays exactly the note that the Quantizer's face shows (A3 … E5, A
minor pentatonic; checked in the browser: Quantizer D4, voice 293.7 Hz). Pressing C3 moves
the tune to C minor pentatonic (C3 … G4), F4 to F minor pentatonic (F4 … C6). Notes clip at
C7, so every key up to F5 (the top key, ', one octave up with X) plays whole. Above F5 the
tune presses against C7 (C6: C7 for 40 % of the time; C7: a held C7). The default computer
keys (A = C3) and the piano's default two octaves (C3 … B4) stay below that. Lowering the
Keyboard's `pitch_max` would not help: the Keyboard's span must equal the voice's for the
keys to add in semitones, and the limit is the voice's top (C7), which cannot rise without
widening the Quantizer's range past C8, the highest note a box accepts. The keys that
reach past F5 (two octave presses up, or a MIDI keyboard) are left as they are.

Once a key has moved the tune, the Quantizer's face still shows the untransposed note (for
C3, 9 semitones above the one heard); the `transpose` box is where the key is added. This
is accepted: at home, with no key, the face and the sound agree.

**Measured** (offline, 48 kHz, the audit's `renderPatch` and `measure`):

| | 30 s | 8 s | peak | first sound | clicks |
|---|---|---|---|---|---|
| no keys | −16.39 LUFS | −16.57 | 0.580 | 0.10 s | 0 |
| the audit's key phrase | −16.12 | | 0.603 | | 0 |
| C3 held | −16.22 | | 0.664 | | 0 |
| F4 held | −16.16 | | 0.590 | | 0 |
| F5 held (one octave up, with X) | −15.22 | | 0.622 | | 0 |
| Quantizer scale blues / pentatonic major | −16.39 / −16.35 | | 0.577 / 0.573 | | 0 |
| voice Tonality 0 / 1 | −16.04 / −16.65 | | 0.774 / 0.507 | | 0 |

No safety resets, `waitsForKeys` false. Notes in 60 s: A3 … E5, 9 notes, 41 breaths. Every
"try this" stays in the window.

**Not settled by numbers.** Whether the legato runs inside a breath sound sung or
mechanical: the notes move by step (a continuous x through a Quantizer passes every note
in between; 100 % of the steps are 3 semitones or less). A Sample & hold would give leaps,
but the trail's head would no longer *be* the pitch, which is the point of the patch. The owner
should listen to it, and to "chaos composes" (`Endless Melody` is its near twin) beside it.

### The featured order

1. **Butterfly Sings**: sounds at one press, shows the link between orbit and tune, answers
   the keys.
2. **Strange Attractor Choir**: a chord (unchanged).
3. **Butterfly Twins**: the lesson, the butterfly effect (was 4).
4. **Play Me**: the instrument you play yourself (was 1).

**Endless Melody** leaves the welcome (it stays in the gallery, File > Presets; the File
menu's short list shows only the featured cards): its idea, a slow orbit writing a tune through a Quantizer, is now card 1's, and two
melody cards would say the same thing. Play Me stays featured because one card should
still be an instrument that waits for the visitor's own hands. It moved to 4, not 3, so
that its Lorenz miniature does not sit under card 1's Lorenz in the two-column welcome
(they are diagonal instead).

The welcome's words did not change: "Press one to hear it, or to play it" still describes
the four cards. `test/presets.test.ts` now checks that card 1 is `butterfly_sings`, sounds
without keys, has a Chaos box and a Keyboard, needs one system, and that one card still
waits for keys.

### The quiet presets

Each sat at Output volume 1 already, so the work was gain staging and density, not volume.
All five now sit in the window, and no preset is in `QUIET_BY_DESIGN`. (On
`improve/batch-4` the same list also excuses one demo, `15_lorenz_drummer`; that entry
stays.)

The two drum presets keep their drums. A first pass reached the window by lengthening the
hits (the kick's decay 0.8 = 1.58 s, the dynamo drum's 0.8 with a larger room) and turned
them into held tones that filled the pauses; the reviewers measured it (Clock and Trigger's
kick fell 3.8 dB in the 100 ms after its peak). The level now comes from pitch, Tonality and
the hat instead, with hits of 437 ms (decay 0.68) that fall about 17 dB in 150 ms.

| preset | before (30 s / 8 s, peak) | after (30 s / 8 s, peak) | what changed | kept |
|---|---|---|---|---|
| Play Me | −24.70 / −24.80, 0.223 | −16.64 / −16.74, 0.468 | `lead.amp_curve` linear (the perceptual curve took 3.4 dB off the sustain), `env.sustain` 0.55 → 0.7, `tone.resonance` 0.45 → 0.25 (its level compensation cost 4.7 dB, now 1.9), echo feedback 0.35 → 0.4, mix 0.25 → 0.3, Output 0.9 → 1 | the same keys, glide and filter that opens with each note (attack to 20 kHz, then the sustain at 2.5 kHz instead of 890 Hz) |
| Clock and Trigger | −33.95 / −34.78, 0.333 | −17.53 / −17.50, 0.697 | the hat A5 → A6 (the loudness filter weighs 1.8 kHz more than 880 Hz) and its tick's decay 0.35 → 0.6 (25 ms → 251 ms, cut by the gate after about 125 ms; release 0.35 → 0.4), the kick A1 → A2 (55 Hz was under the loudness filter's knee) with Tonality 0.2 → 0.6 (a lower peak for the same level) and decay 0.55 → 0.68 (158 → 437 ms to −60 dB; release 0.5), both voices `amp_curve` linear; the room as before (mix 0.2, decay 0.25) | the clock ticks four times a second (119 rises in 30 s); the kick soloed and dry falls 17 dB in 150 ms and leaves 41 % of the 100 ms windows more than 10 dB under its median (pauses); raising the Lorenz threshold to 70 % still doubles the kicks (61 → 124) and makes them more irregular (CV 0.42 → 0.68), at −16.78 LUFS |
| Dynamo Drummer | −28.71 / −29.00, 0.369 | −17.76 / −17.67, 0.496 | the drum D2 → C4 (73 Hz → 262 Hz, a tom rather than a bass drum; centroid 65 → 258 Hz) with Tonality 0.2 → 0.6, `amp_curve` linear, decay 0.6 → 0.68 (251 → 437 ms); release (0.55) and room (mix 0.3, decay 0.3) as before | one hit per field reversal (87 in 30 s, gaps up to 1.1 s), and the pauses: 18 % of the 100 ms windows lie more than 10 dB under the median (16 % before; the first pass had 4 %). The description says "bursts, then pauses" (it said "long silences"; the longest gap is 1.1 s). The "try this" now says section z *and* the Envelope's decay at 100 ms: a roll of 434 hits 69 ms apart at −17.58 LUFS (section z alone, with the 437 ms decay, blurs into a held tone at −10.3 LUFS) |
| Melody and Weather | −26.14 / −26.61, 0.327 | −16.42 / −16.86, 0.589 | a **Control sum** `bright` (gain 0.6) adds the pluck envelope to `weather.z` on the filter's cutoff: before, z alone put the cutoff at 80 Hz at the low end of the orbit and the tune vanished for whole slices (LRA 7.8 LU after the other changes); now each note opens the filter and the weather still moves the brightness (5 s centroids 219 … 293 Hz). Also `lead.amp_curve` linear, pluck sustain 0.35 → 0.6 and decay 0.55 → 0.6, resonance 0.4 → 0.25, the Quantizer one step up (0.2–0.8 → 0.3–0.85) | the fast Chua writes the notes, the slow Lorenz (20 s) the brightness and the timbre; the "try this" (period 20 s → 2 s) is unchanged |
| Pendulum Swing | −19.11 / −19.32, 0.518 | −16.66 / −16.87, 0.682 | `body.resonance` 0.3 → 0.1 only (Q 1.3 → 0.69: the filter's level compensation no longer takes 2.6 dB) | everything else: the plucked ramp, the two LFOs on the drive, the 632 Hz low-pass |

Every "after" render: first sound under 0.4 s, 0 clicks, 0 safety resets, DC under 2e-5.

## Alternatives rejected

- **The other three candidates as card 1.** "Chaos composes" sounds most like music on
  paper (a steady pluck, the brightest timbre) but the link between the loop and the note
  is drawn nowhere on screen, it doubles card 3's idea and needs Rössler (34 kB). "Plays
  itself and you" has the best hook but hops octaves every two notes. "Two in dialogue"
  carries the deepest idea, synchronization, but its payoff is a 2 dB change every 16 s.
- **Six boxes, no keys** (the newcomer's fallback). The keys cost two boxes and give the
  first "I did that" moment; the card still sounds with no keys at all.
- **One shared pitch range** (A1 … A7, as the engineer and the runner-up proposed). It
  works for the sound, but the Quantizer's face then shows a note an octave below the one
  heard, which breaks "what you see is what you hear".
- **Home on the A key (C3)**. Then the tune's home note and the key pressed differ by a
  minor third (C3 → A minor). With home on H (A3), the key pressed is the new home note.
- **Sample & hold, for leaps instead of runs.** Tried by the designer (v4): Lorenz x
  sampled at the top of a loop is almost binary (which wing), a poor melody, and the
  trail's head no longer equals the note.
- **A Modulator turning the Tonality or the Quantizer's range over 30 s** (the engineer's
  idea, for a long arc). One more box with no story a newcomer could name.
- **Leaving Pendulum Swing in `QUIET_BY_DESIGN`** (−19.32 LUFS over 8 s passes the guard's
  slack). It was 0.6 LU under the window over 30 s, and one knob brought it in.
- **Raising Output volume or Sum gain alone** for the other four: they were at 1 already.

## Consequences

- The first card plays a sound at −16.4 LUFS within 0.1 s of the press (plus one 17 kB
  download), and shows on two screens what makes it.
- On a 375 px screen the whole first preset fits in one view (small, at the canvas's least
  zoom); a visitor zooms in on the box they want. Other wide presets still need a pan.
- Play Me now sounds as loud as the rest when played; it is the only featured card that
  waits for keys.
- No preset is in `QUIET_BY_DESIGN` (one demo is, on `improve/batch-4`); a new quiet
  preset has to sit in the window or argue its case there.
- Melody and Weather's loudness range falls from 6.5 to 1.6 LU: the weather still moves the
  cutoff, but less of it is heard as level. The owner should hear whether the weather is
  still audible.
- The audit report (`docs/studies/preset-audit.md`) still shows the old numbers until it
  is regenerated (another agent owns it in batch 4).

## Addendum (2026-12-18, after the owner listened)

The owner listened to Butterfly Sings: "It sounds like a scale exercise. Maybe a tiny bit
too distorted, but otherwise good." The measuring tool built for this round
(`apps/web/scripts/audit/tune.ts`) confirmed the first part: because the orbit's x went
straight into the Quantizer, the pitch moved 3.1 times inside every note and ran up and
down the scale (runs of up to 7 notes). The "Not settled by numbers" paragraph above
named exactly this risk.

**What changed.** A **Sample & hold** box (`height`) now sits between the Chaos box and the
Quantizer. It takes the orbit's height (z) at each rise of the gate and keeps it while the
note sounds, so each note is one held pitch. The gate watches x (left–right) instead of z,
so it rises when the butterfly swings out past a plane on the right wing and falls when it
swings back. Put together:

- a note starts each time the butterfly swings out to the right; on the Chaos box's screen
  that moment is a new dot on the section plane (the face draws a dot at each upward
  crossing, the same crossing that raises the gate);
- the note's pitch is the height of that dot: higher dot, higher note;
- the note lasts while the butterfly stays out past the plane. A high crossing belongs to a
  wide loop that stays out longer, so the high notes are the long ones (a phrase's peak);
- while the butterfly circles the left wing, the voice rests: the phrases breathe.

This reverses the alternative rejected above ("Sample & hold, for leaps instead of runs").
That trial sampled x at the top of a loop, which is almost binary (which wing). Here the
gate is on x and the held value is z, which varies a lot from one crossing to the next. The
story is still "what moves on the screen is what you hear", with a dot instead of the head
of the trail.

**How it was chosen.** Three designers built a candidate each: `hold` (this design), `song`
(the same wiring with a faster loop, 0.3 s, a damped room and a brighter register) and `map`
(section on y, an inverted Quantizer, so the voice never rests). Three judges scored them:
the musician preferred `map` (the most varied rhythm), the newcomer and the engineer `song`,
with `hold` second for both. Summed, the scores were `song` 21.5, `hold` 21 and `map` 20 out
of 30: a near tie. `hold` became the preset by an accident of the lead's script, not by a
judgment: the judges wrote the candidates' names in different ways, the script's totals did
not add up, and it fell back to the first candidate. `hold` and `song` share the wiring and
differ only in knobs, and the finalizer tuned `hold` with the judges' grafts below. Because
no ear chose, the booth offers `map` and `song` beside the preset for the owner to compare
(ADR 0044, "Comparing by ear").

| knob | before (ADR above) | `hold` candidate | now | why |
|---|---|---|---|---|
| wiring | `wings.x → scale` | `wings.z → hold → scale`, `wings.gate → hold.gate` | same, the box named `height` (the newcomer judge: it says what is caught) | |
| `wings.section` / `threshold` | z / 0.6 | x / 0.58 | x / **0.55** | lower: long notes and short notes mixed (duration quartiles 0.52 / 0.96 / 1.38 s instead of 0.46 / 0.49 / 0.63) |
| `wings.period_s` | 1.5 | 0.4 | **0.42** | one loop about every 0.4 s, easy to follow; the first note at 0.255 s |
| `wings.param` | default (ρ ≈ 48) | 0.8 (ρ ≈ 60) | **0.8** | kept on purpose: with the default ρ the first note came at 0.34–0.52 s at every threshold from 0.53 to 0.65 (period 0.4–0.5 s), over the 0.3 s target, and the seed does not move it (seeds 1, 2, 3, 7: all 0.341 s). At threshold 0.5 (period 0.4 s) it came at 0.245 s, but 13 of 24 notes were C5, 12 of them repeats |
| `scale.high` | 0.38 | 0.55 | **0.51** | the register C4 … C5 (A3 rarely); 0.51 splits the high, long notes between A4 and C5 (11 and 9 of 38 in 60 s) instead of one reciting note; higher values brighten (0.55: >4 kHz −71.5 dB, 0.6: −64.6) |
| `breath` (attack, decay, sustain, release) | 0.544, 0.794, 0.6, 0.77 | 0.3, 0.7, 0.7, 0.72 | same as `hold` | a 16 ms onset, a 0.63 s tail |
| `voice.tonality` | 0.45 | 0.7 | **0.8** | less chaotic smear around each note: periodicity 0.50 → 0.90, flatness −71.6 → −81.9 dB; not darker (above 2 kHz unchanged, centroid up, see below) |
| `out.volume` | 1 | 1 | **0.98** | level near −16.5 LUFS |
| echo, room | | | unchanged | `song`'s damped room (damping 0.6) was tried: it changed no number by more than 0.1 dB, so it was left out |

**Layout.** Five columns, read left to right: `wings`; `height` over `breath`; `keys` over
`scale`; `transpose`; `voice`; with `echo`, `room` and `out` in the row underneath. The
saved positions span 1 354 units, under the 1 360 that still fits a 375 px screen at the
canvas's least zoom (`test/presets.test.ts` now checks this, and the existing test checks
that no two boxes overlap). The `hold` candidate's position for the new box overlapped
`wings` by 30 units; that is fixed. A review feared that the cable `breath.out →
voice.amp` runs under `scale` and `transpose`. Computed with the editor's own cable shape
(`ui/cable.ts`: the cable leaves each jack straight for up to 160 units and sags) and the
boxes' sizes, it passes below `scale` and could only clip the lower right corner of
`transpose` if the voice's Amp jack sat less than about 310 units below the voice's top
(by the faces' row heights it sits at about 330). `transpose` was moved up 40 units (y 480
→ 440) for margin: then the jack may sit as high as 290. Not yet checked by eye in the app:
whether a cable crosses another at 375 × 812.

**Measured** (offline renders with the audit's `renderPatch`, `measure` and `tune.ts`;
nothing was heard):

| | before | now |
|---|---|---|
| LUFS, 8 s / 30 s / 60 s / 120 s | −16.57 / −16.39 / – / – | −15.69 / −16.28 / −16.5 / −16.7 |
| peak, first sound, clicks, safety resets | 0.58, 0.10 s, 0, 0 | 0.50, 0.25 s, 0, 0 |
| pitch changes inside a note (40 s) | 83 (3.1 per note) | 0 |
| longest scale run, run share | 7, 0.92 | 3, 0.24 |
| notes, distinct pitches, range (40 s) | 27, 9, 19 st | 25, 6, 12 st |
| note lengths (60 s): quartiles, longest | 0.81 / 0.81 / 0.81 s, 0.81 s (every note alike) | 0.52 / 0.96 / 1.38 s, 1.76 s |
| rests over 0.8 s, repeated notes (60 s) | 8, 14 of 41 | 11 (the longest 1.5 s), 4 of 38 |
| LRA | 1.2 LU | 4.2–4.9 LU |
| >4 kHz, >8 kHz, flatness, centroid (40 s) | −68.6, −96.4, −71.6 dB, 416 Hz | −74.1, −107, −81.9 dB, 497 Hz |
| the audit's key phrase | −16.12 LUFS | −16.37 LUFS, 0 clicks, the top note G♯5 (no pinning) |
| held keys C3 / A3 / F4 / F5 / C6 (30 s) | −16.22 / – / −16.16 / −15.22 / – | −16.48 / −16.28 / −16.22 / −13.56 / −14.43 |

A held F5 is now 2.7 LU louder than home, at the top edge of the window (a higher register
weighs more in loudness). Every key up to A5 plays the whole tune below C7 (the highest note
heard at home is C5); C6 presses against C7 as before.

**Weak points, measured.** The register is one octave (C4 … C5). A4 and C5 carry 20 of 38
notes in 60 s, and the long notes are almost always one of them. 4 of 38 moves repeat a
note. The rhythm has three lengths (about 0.5, 1.0 and 1.4–1.8 s) and no notes shorter
than 0.5 s. **Guesses, not measured:** whether it now sounds like a song, and whether the
smaller chaotic smear around each note (periodicity 0.50 → 0.90, flatness 10 dB lower) is
what the owner heard as "a tiny bit distorted". **Measured: it is not darker.** The audible
bright band did not move (power above 2 kHz −34.8 → −34.1 dB), and the brightness centroid
rose (416 → 497 Hz) because a cleaner voice has stronger harmonics; on a single held C5,
Tonality 0.8 is brighter than 0.45 (above 2 kHz −31.7 → −29.6 dB). The drop above 4 kHz
(−68.6 → −74.1 dB) lies about 70 dB below the total, so it is probably inaudible. If it
still sounds distorted, the next lever is the register or the brightness, not Tonality.

**Second pass (2026-12-19).** The owner compared the three designs by ear in the booth and
chose `map` (variant B). The preset now has its knob values (period 0.7 s, section y at
30 %, Quantizer low 1 and high 0, envelope attack 0.4 and release 0.65, Tonality 0.72,
Output volume 0.87) on the boxes, cables and layout described above. The "now" column of
the table above describes `hold`, which is no longer the preset. See ADR 0044, "The
owner's second pass".
