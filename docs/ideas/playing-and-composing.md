# Idea: playing notes, and chaos as composer

- Status: **proposal for batch 2** (2026-12-18). Nothing here is implemented.
- Roadmap items 2.2 and 2.3. Questions for the owner are at the end.

## Why

A voice holds one note forever (its `note` setting), or follows a control cable. Nobody can
play it, and nothing in a patch makes a rhythm or a melody.

Two additions fix that:

1. **Play it** like an instrument: keys, an envelope, glide.
2. **Let slow chaos write the music.** The same systems that make the timbre at 100–1000 Hz
   can run at 0.1–10 Hz and act as modulators, clocks and melody sources. One idea at two
   time scales: chaos is the oscillator *and* the composer. This is also the lesson: a
   Poincaré section and symbolic dynamics become something you hear.

## One new concept: the gate

A **gate** is a control signal that is 0 or 1. It needs no new cable type. A box that waits
for an event (a note starting) watches its `gate` input rise through 0.5. A square modulator
is already a gate, so it already works as a clock.

## Boxes

| Box | Inputs | Outputs | What it does |
|---|---|---|---|
| **Keyboard** | | `pitch`, `gate` | Computer keys, on-screen keys and MIDI. One note at a time; the last key wins |
| **Envelope** | `gate` | `out` | Attack, decay, sustain, release |
| **Chaos** (a slow attractor) | `param` | `out`, `gate` | A system running at `period_s` seconds per loop. `out` is its heard variable scaled to [0, 1]. `gate` is 1 while that variable is above its mean: a Poincaré section |
| **Sample & hold** | `in`, `gate` | `out` | Keeps the value of `in` at each rise of the gate |
| **Quantizer** | `in` | `out` | Snaps a pitch control to the notes of a scale |
| **Slew** | `in` | `out` | Limits how fast a control rises and falls (glide) |
| **Sequencer** | `gate` (clock) | `pitch`, `gate` | 8 or 16 steps |

The Chaos box's gate is the fun part. On Lorenz's *x* it flips when the orbit changes wing:
an irregular drummer that never repeats. On Rössler's *x* it is a clock with a human
looseness. On Duffing it locks to the drive.

## Three patches this makes possible

- **Play:** Keyboard `pitch` → voice `pitch`; Keyboard `gate` → Envelope → voice `amp`.
- **The Lorenz drummer:** Chaos (Lorenz) `gate` → Envelope → a Chua voice's `amp`.
- **A melody that never repeats:** Chaos (Rössler) `out` → Sample & hold, clocked by the
  same box's `gate` → Quantizer (A minor pentatonic) → voice `pitch`; the gate also drives
  an Envelope on the voice's `amp`. Add the delay and the reverb of batch 1.

## Engine notes

- **Key presses are a performance, not part of the patch.** They travel as a new message on
  the engine port and are not stored in the document or in the undo history. In an offline
  render a Keyboard box holds no note (or the one named by an optional `held_note` setting).
- **Pitch controls.** Today a pitch cable maps [0, 1] onto the receiving voice's own range
  (`pitch_min` … `pitch_max`, A1 … A5 by default). A Keyboard or a Quantizer must agree with
  that range. Simplest: they carry the same two settings with the same defaults.
- **Everything but the Keyboard is deterministic**, so it gets golden fixtures like any box.
- All of it follows the usual order: spec, Python reference, golden vectors, TypeScript.

## Questions for the owner (defaults in bold)

1. One note at a time first (**yes**), with chords by patching several voices? True
   polyphony (the engine copying a voice chain per key) is a much larger change.
2. Order inside batch 2: **Envelope, Keyboard and Chaos first**, then Sample & hold,
   Quantizer and Slew, then the Sequencer.
3. Should the Chaos box be a new box (**yes**), or a "slow" switch on the Dynamical box?
   A new box keeps the Dynamical box simple and gives the gate output a natural home.
