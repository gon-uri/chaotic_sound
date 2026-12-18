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
Lorenz voice. The dot's left–right position (x) goes continuously through a Quantizer to
the voice's pitch, so **what moves on the screen is what you hear**. The top of each loop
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
   dot. (The newcomer named this as the fallback.)
5. Box ids say their jobs: `wings`, `scale`, `keys`, `transpose`, `breath` (the Envelope),
   `voice`, `echo`, `room`, `out`.
6. Box positions are written in the file (`ui`), so no cable crosses another: the keyboard
   above the Quantizer, the `transpose` sum between them, the voice's pitch above its amp.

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
C7, so every key up to F5 (the top key, ', one octave up with X) plays whole.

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
but the dot would no longer *be* the pitch, which is the point of the patch. The owner
should listen to it, and to "chaos composes" (`Endless Melody` is its near twin) beside it.

### The featured order

1. **Butterfly Sings**: sounds at one press, shows the link between orbit and tune, answers
   the keys.
2. **Strange Attractor Choir**: a chord (unchanged).
3. **Butterfly Twins**: the lesson, the butterfly effect (was 4).
4. **Play Me**: the instrument you play yourself (was 1).

**Endless Melody** leaves the welcome (it stays in the gallery and the File menu's preset
list): its idea, a slow orbit writing a tune through a Quantizer, is now card 1's, and two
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
All five now sit in the window, and `QUIET_BY_DESIGN` is empty.

| preset | before (30 s / 8 s, peak) | after (30 s / 8 s, peak) | what changed | kept |
|---|---|---|---|---|
| Play Me | −24.70 / −24.80, 0.223 | −16.64 / −16.74, 0.468 | `lead.amp_curve` linear (the perceptual curve took 3.4 dB off the sustain), `env.sustain` 0.55 → 0.7, `tone.resonance` 0.45 → 0.25 (its level compensation cost 4.7 dB, now 1.9), echo feedback 0.35 → 0.4, mix 0.25 → 0.3, Output 0.9 → 1 | the same keys, glide and filter that opens with each note (attack to 20 kHz, then the sustain at 2.5 kHz instead of 890 Hz) |
| Clock and Trigger | −33.95 / −34.78, 0.333 | −16.95 / −16.92, 0.794 | the tick's decay 0.35 → 0.65 (25 ms → 398 ms to −60 dB) and the kick's 0.55 → 0.8 (158 ms → 1.58 s), both voices `amp_curve` linear, the kick A1 → A2 (55 Hz was under the loudness filter's knee), room mix 0.2 → 0.3 and decay 0.25 → 0.35, the Sum's gain 1 → 0.9 to keep the peak under 0.8 | the clock ticks four times a second (120 rises in 30 s); raising the Lorenz threshold to 70 % still doubles the kicks (61 → 124) and makes them more irregular (CV 0.42 → 0.68), at −16.69 LUFS |
| Dynamo Drummer | −28.71 / −29.00, 0.369 | −16.69 / −16.58, 0.666 | the drum D2 → D3 (73 Hz → 147 Hz; centroid 65 → 127 Hz), `amp_curve` linear, decay 0.6 → 0.8, release 0.55 → 0.65, room mix 0.3 → 0.35 and decay 0.3 → 0.45 | one hit per field reversal (87 in 30 s, gaps up to 1.1 s). The description now says "bursts, then pauses" (it said "long silences", which the long decay fills in; it was a stretch before too: the longest gap is 1.1 s). Section z still gives a regular roll (−12.6 LUFS, peak 0.754), now called "a steady drum roll" |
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
  sampled at the top of a loop is almost binary (which wing), a poor melody, and the dot
  no longer equals the note.
- **A Modulator turning the Tonality or the Quantizer's range over 30 s** (the engineer's
  idea, for a long arc). One more box with no story a newcomer could name.
- **Leaving Pendulum Swing in `QUIET_BY_DESIGN`** (−19.32 LUFS over 8 s passes the guard's
  slack). It was 0.6 LU under the window over 30 s, and one knob brought it in.
- **Raising Output volume or Sum gain alone** for the other four: they were at 1 already.

## Consequences

- The first card plays a sound at −16.4 LUFS within 0.1 s of the press (plus one 17 kB
  download), and shows on two screens what makes it.
- On a 375 px screen the editor cannot fit nine boxes in one view (the canvas's least zoom
  is 0.25): it opens centred on the voice, with the Keyboard, the sum, the Envelope and
  their cables in view. The Chaos box is a pan away. The same holds for any wide preset.
- Play Me now sounds as loud as the rest when played; it is the only featured card that
  waits for keys.
- `QUIET_BY_DESIGN` is empty; a new quiet preset has to sit in the window or argue its case
  there.
- The audit report (`docs/studies/preset-audit.md`) still shows the old numbers until it
  is regenerated (another agent owns it in batch 4).
