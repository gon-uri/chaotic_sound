# Improvement plan, second round (proposed 2026-12-22)

Status: **proposed**, waiting for the owner. It replaces the old "Batch 5" of
[the roadmap](roadmap.md).

**How it was made.** Eight reviewers each studied one angle (motion, interaction, sound,
engineering, learning; new composing boxes, new effects, new ways to play) and had to measure
or see what they claimed. Two critics then reran the evidence and attacked the proposals.

**Limits.** Nobody listened: every statement about sound is a measurement. Nothing was tried on
a real phone, in Safari, or with a person who had never seen the app.

## What the evaluation says

1. **The page does not answer the sound.** Cables move at a fixed speed whether they carry a
   kick or silence. In Clock and Trigger the kick's screen is only 3 % brighter at its loudest
   than when it is silent.
2. **After the first Play there is nothing to touch.** At 1440 × 900 Butterfly Sings opens at
   46 % size, with knobs of 17–20 pixels. The hint leaves after 4 seconds and the preset's name
   is nowhere. On a phone, 21 of 26 presets have boxes past the edge of the screen.
3. **Work can be lost, and hands make clicks.** New, or any preset, erases the visitor's patch
   with no question and no undo. Plugging a cable while it plays makes a jump up to 46 times the
   normal step of the sound.
4. **The two dull lessons start from a sound that does nothing.** The start of Road to chaos
   changes by 0.0009 dB between two-second windows.
5. **We compose only with continuous flows.** The 8 presets with three or more voices have no
   cable on any pitch, so their chords never change.

One reviewer blamed the "boring" sounds on missing brightness. The critic rejected that: three
of the owner's four favourites are dark, and what he disliked was periodic and unchanging. So
the plan adds **change and rhythm** first, and treats brightness as an extra colour to judge by
ear.

## Part 1: make what exists the best it can be

### Batch 5: It answers you

Web, plus a small spec section for the cable fades. No new boxes. Same style.

**Motion**

| What | Details |
|---|---|
| Screens as bright as their sound | The orbit's light, line width and head follow the voice's level, with a flash on a hit. A silent voice stays dim but keeps moving. Smallest work, largest effect. |
| Cables that carry the signal | Thickness and glow follow the level; each gate is a pulse that travels to its box; a silent cable is still. |
| The Stage reacts | Hits make the orbit swell; each gate throws a spark to the voice it plays. Labels show the note that sounds and stop covering the orbit. The voices of a ring stand on a circle. |
| Stop fades | Picture and sound ring out for 600 ms instead of being cut. |

![Prototype of the cables and screens on Clock and Trigger](figures/plan-2/signal-cables-prototype.png)

*Prototype on the live site with real signal data. Main-thread time with 15 cables: 17.1 %,
against 16.9 % today.*

**Use**

- A lasting "now playing" card: the name, one thing to try, previous and next sound.
- Loading becomes an undo step. Two turns of one knob become two undo steps. A saved patch the
  app cannot read is kept, not overwritten.
- On a phone a preset opens on one readable box (the Keyboard if there is one), with touch
  wording.
- A cable dropped on a box finds its port; a box dropped on a cable inserts itself; a box added
  from the palette no longer lands on top of another.
- The Stage and Atlas buttons get their words back. New layouts for the four welcome presets
  and the five smallest ones.

**Sound and engine**

- Cables and preset changes fade over 10 to 30 ms, so they do not click.
- *Bug:* Play Me, Held Unison and Road on the Keys export five seconds of silence. Export plays
  the visitor's last notes, or a short phrase.
- New Filter boxes start near 450 Hz; today's 1262 Hz removes almost nothing. New Sum boxes keep
  the level even as cables are added. The small tick when Param jumps is softened.

**Robustness**

- A light drawing mode for computers without a good graphics card (the Stage runs at about
  1 frame per second there; without the thick lines it reaches 14).
- A fault in one box's face no longer blanks the page.
- A picture preview for shared links. Publishing waits for a short browser test that includes
  Safari's engine.

### Batch 6: Lessons you can hear

- **Why is it in tune?** Three machines howl and slide past each other; one button, "Hold the
  note", snaps them into A minor. *Prototype: the sound changes 3.7 dB per 2 s, against 0.55
  today.*
- **Order inside chaos.** Hunt for the place on the knob where an endless tune gets stuck in
  three, four or six notes; a ring of beads closes when you find it.
- **The road to chaos.** Hear it as notes: one, two, four, eight, then a tune that never
  repeats. *Needs the route range on the Chaos box (spec, both engines).*
- **Lorenz's printout.** Choose how many digits you retype and see how little time each buys.
- **An Atlas you can hear**, with links between preset, system, story and lesson.
- Every lesson ends with "Your turn": change something, keep it, share it.
- Small corrections: loops do not last "exactly" one period; the teacher's page counts eight
  lessons and lists nine.

## Part 2: new things

### Batch 7: Hands

The owner's pad, switches and recording, as one system. Every hand action becomes one kind of
event, stamped by the audio thread. That is what makes a replay exact: the same events on the
same samples gave identical sound, and 2.7 ms late gave a different waveform in three presets of
four.

1. **Every preset gets a pad.** A Play view, full screen, on the Stage and on phones: one pad
   and one or two big switches, already mapped. This comes first and needs no new box.
2. **Pad box.** Outputs x, y and touch. Its floor is a map of what it controls: plugged into the
   Param of a voice on the route, the finger moves over the bifurcation diagram. Flick it and it
   glides.
3. **Switch box.** Four inputs, one output, big lit keys. Pressed by a finger, a gate or a
   Chaos box, with a fade so it never clicks.
4. **Take.** Record what the hands do, loop it, add layers. The knobs replay by themselves;
   touch one to take over. In a loop the gestures repeat while the orbit goes on, so no two
   passes are the same. A take goes into the WAV and the share link (30 s of pad: 1,858
   characters).
5. **One gesture late.** Replay a take with one move a hair late and hear two melodies part:
   the butterfly effect of the visitor's own hand.

### Batch 8: Chance and folding

1. **Loop of Chance.** A ring of 2 to 16 lit switches, turning once per clock. One knob goes
   from "locked" to "coin toss", a padlock keeps the loop you like, and one button spreads the
   hits evenly (Euclidean rhythms). It is the doubling map, made visible.
2. **Stepping Stones: the Markov chain.** Notes are stones, arrows are as thick as their
   probability, a ball hops between them. Draw the arrows, or press LEARN and play: it
   continues in your style.
3. **Noise with one true knob**: violet, blue, white, pink, brown; plus a crackle (rain, Geiger
   counter) and a slow drift output to move other knobs.
4. **Fold.** An effect that applies one curve again and again, from warm to chaotic, with its
   cobweb drawn live.
5. **One preset that uses them all**: the Loop clocks the Stones into a voice, a Switch sends it
   dry, through Fold or through Delay, the Pad steers chance, and a Take repeats the hands.

### Batch 9: the owner picks two, by ear

| Candidate | What it is | Prototype |
|---|---|---|
| **Catch** (recommended) | Press, and the chaos closes into one of its almost-periodic orbits: an effect only this project would have | `3_catch.wav` |
| **Fireflies** | Five clocks that fall into step past a threshold (Kuramoto's model); a drum kit from one box | `2_fireflies.wav` |
| **Harmony Walk** | An orbit walks over Euler's map of chords: one lobe circles one common note | must be rendered again (the first used a wrong turning rule) |
| **Drum** | A skin you tap, and two drums of different shape with the same pitches | `5_drum_struck_by_lorenz.wav` |

The prototype sounds are in `lab/outputs/prototypes/` on the owner's computer (not in git). The
Drum and the Loop of Chance files are the loudest: start low.

## Decided against, and why

| Idea | Reason |
|---|---|
| Circle-map rhythm box | Below its chaotic zone it only makes evenly spread rhythms (100 % in the check): the Loop's button does that |
| Logistic-map sequencer | The Chaos box with the route range plays the same 1, 2, 4, 3 notes |
| Cellular-automaton drums | Either dies, repeats every 8 rows, or is random; weakest link to the voices |
| Kuramoto chorus | Same equation as Fireflies, with no visible threshold |
| Cantor echo, Mackey-Glass echo | At most a setting of the Delay, later |
| Velocity or acceleration as a brightness knob | Later, if the owner likes `6b` and `6c` better than `6a` |
| A wave on the editor's background | Competes with the labels; try it on the Stage floor first |
| Camera cuts on the Stage, MIDI learn, scenes, Stage video | Later, after the Play view and the Take |

## The old batch 5

| Item | Verdict |
|---|---|
| Fixes from the listening pass | Done; the two lessons move to batch 6 |
| Balanced Reverb | Later. Moving the lines cures the metallic ring but not the left/right balance, and it would change the rumble of Dynamo Reversals, which the owner likes |
| Tonality in tune | Later. The offset is in the period table, not in the mix, and three definitions of the period disagree |
| Rhythm pieces | Batch 8, with the new boxes |
| The Stage for loops | Batch 5 |
| Faster drive loops | Dropped until a phone needs it: the heaviest preset uses about a tenth of the time available |
| Real devices | Before batch 7: a pad cannot be judged without a phone |

## Rules for the new boxes

- At most five new boxes in batches 7 and 8. The palette is grouped, with a "start here" set,
  before the third one.
- One rule for all clocked boxes, and one form of hand event, in one section of the spec.
- Each box ships with a face you can touch, one preset, Spanish, keyboard access and a check
  that its knobs stay in the loudness window from end to end.
- Flashes stay under three per second, and rest under "reduced motion".
- Each batch ends with at most five things for the owner to hear or see.
