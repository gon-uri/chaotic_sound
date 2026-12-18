# Design: playing notes, and chaos as composer

- Status: **accepted for batch 2** (2026-12-18; the owner said "start batch 2 as proposed").
  This page is the design the engine work follows. The exact rules land in `spec-v1.md`
  (v0.7) and the reasons in ADR 0021; where they differ from this page, the spec wins.
- Roadmap items 2.2 and 2.3.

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

A **gate** is a control signal read as off or on. It needs no new cable type.

- A gate is **high** when its value is ≥ 0.5.
- It **rises** at sample n when g[n] ≥ 0.5 and g[n−1] < 0.5, with g[−1] = 0: a gate that
  starts high rises on the first sample. Without a cable the gate is 0.
- Boxes that make a gate write exactly 0 or 1. A square Modulator is already a gate, so it
  already works as a clock.

## The five boxes of batch 2

All ports are control ports. Names and defaults below are the contract the editor is built
against: change one only with a reason, and say so in the report.

### Keyboard (`keyboard`)

| Name | Kind | Values | Default |
|---|---|---|---|
| `note` | setting | note name, C0 … C8 | `A3`: the pitch before any key is pressed |
| `pitch_min`, `pitch_max` | settings | note names, as on the Dynamical box | `A1`, `A5` |
| `glide` | knob | [0, 1]: 0 = none, else a glide time from 2 ms to 1 s (logarithmic) | 0 |
| `retrigger` | setting | `true` / `false` | `true` |
| `pitch` | output | control | |
| `gate` | output | control | |

- Keys arrive as **performance events**, not as part of the patch (see "Engine notes").
- One note at a time; the last key pressed wins. Releasing it falls back to the most recent
  key still held (without a new rise), and the gate drops when no key is held.
- `pitch` = clip((m − m_min)/(m_max − m_min), 0, 1) for MIDI note m: the same mapping a
  Dynamical box reads, so the two agree when their ranges agree (the defaults do). After
  the last key is released the pitch stays, so a release tail keeps its note.
- `retrigger`: a new key pressed while another is held makes the gate drop for one sample,
  so an Envelope starts again. With `false` the gate stays high (legato).
- In an offline render without events, `pitch` is `note` and `gate` is 0.

### Envelope (`envelope`)

| Name | Kind | Values | Default |
|---|---|---|---|
| `gate` | input | control (a gate) | |
| `attack` | knob | [0, 1] → 1 ms … 10 s (T = 0.001·10000^u) | 0.25 (10 ms) |
| `decay` | knob | same mapping | 0.6 (251 ms) |
| `sustain` | knob | [0, 1]: the level held while the gate is high | 0.6 |
| `release` | knob | same mapping | 0.65 (398 ms) |
| `out` | output | control | |

- A rise starts the attack **from the current value** (no click on a fast re-trigger).
- Attack: a one-pole toward 1.2 that stops at 1, reached after T_attack from 0 (the classic
  analog shape: fast start, soft landing). Decay: a one-pole toward `sustain`. Release
  (gate low): a one-pole toward 0. For decay and release the time is the time to fall by
  60 dB, like the Reverb's decay.
- Every knob is live. Without a gate cable the output is 0.

### Chaos (`chaos`): a slow attractor

| Name | Kind | Values | Default |
|---|---|---|---|
| `system` | setting | the five systems | `lorenz` |
| `period_s` | setting (live) | seconds per loop of the attractor, 0.01 … 600 | 1.0 |
| `param` | knob + control input | [0, 1] | catalog `u_default` |
| `section` | setting | the variable the gate watches: `x`, `y` or `z` | `x` |
| `threshold` | knob | [0, 1]: where the section plane sits | 0.5 |
| `seed` | setting | integer in [0, 2³¹) | stable hash of the block id |
| `x`, `y`, `z` | outputs | control | |
| `gate` | output | control | |

- The ODE runs exactly as in a Dynamical box (same integration, safety and seeding), at
  the time scale k = P(u)/`period_s`: one characteristic loop takes `period_s` seconds, and
  it keeps that pace while `param` moves (as pitch lock does).
- **Three outputs from one orbit**, as on the hardware chaos modules of modular synths.
  Each state variable v is scaled with the catalog's mean μ_v(u) and robust peak π_v(u):
  out_v = clip(0.5 + 0.5·(v − μ_v)/π_v, 0, 1), so 0.5 is its mean. A phase variable
  (Duffing's z) comes out as phase/2π: a ramp, once per drive period.
- **The gate is a Poincaré section**: `gate` = 1 while the `section` output is ≥
  `threshold`. At 0.5 the plane sits at the variable's mean. Moving it changes the rhythm:
  near 1 only the largest excursions fire.

The gate is the fun part. On Lorenz's *x* it flips when the orbit changes wing: an irregular
drummer that never repeats. On Rössler's *x* it is a clock with a human looseness. On the
Rikitake dynamo's *x* it fires at each reversal of the magnetic field. On Duffing's *z* it
is a steady clock locked to the drive.

### Sample & hold (`sample_hold`)

| Name | Kind | Values | Default |
|---|---|---|---|
| `in` | input | control | |
| `gate` | input | control (a gate) | |
| `out` | output | control | |

- At each rise of the gate, `out` takes the value of `in` and keeps it.
- It also takes the value of `in` on the first sample, so a melody does not start from 0.
- Without a gate cable it follows `in`. Without an `in` cable the input is 0.

### Quantizer (`quantizer`)

| Name | Kind | Values | Default |
|---|---|---|---|
| `in` | input | control (a pitch) | |
| `scale` | setting | see below | `pentatonic_minor` |
| `root` | setting | `C`, `C#`, `D`, `D#`, `E`, `F`, `F#`, `G`, `G#`, `A`, `A#`, `B` | `A` |
| `low`, `high` | knobs | [0, 1]: the part of the pitch range the melody uses | 0.25, 0.75 |
| `pitch_min`, `pitch_max` | settings | note names, as on the Dynamical box | `A1`, `A5` |
| `out` | output | control (a pitch) | |

- x = `low` + in·(`high` − `low`), then m = m_min + x·(m_max − m_min), then the nearest
  note of the scale (a tie goes to the lower note), written back as a pitch control. With
  the defaults a full swing of the input covers two octaves, A2 … A4. `low` above `high`
  turns the melody upside down.
- Scales, as semitones above the root: `chromatic` (all twelve), `major` 0 2 4 5 7 9 11,
  `minor` 0 2 3 5 7 8 10, `pentatonic_major` 0 2 4 7 9, `pentatonic_minor` 0 3 5 7 10,
  `blues` 0 3 5 6 7 10, `dorian` 0 2 3 5 7 9 10, `phrygian` 0 1 3 5 7 8 10,
  `lydian` 0 2 4 6 7 9 11, `mixolydian` 0 2 4 5 7 9 10, `harmonic_minor` 0 2 3 5 7 8 11,
  `whole_tone` 0 2 4 6 8 10, `fifths` 0 7, `octaves` 0.

## Patches this makes possible

- **Play:** Keyboard `pitch` → voice `pitch`; Keyboard `gate` → Envelope → voice `amp`.
- **The Lorenz drummer:** Chaos (Lorenz) `gate` → Envelope → a Chua voice's `amp`.
- **A melody that never repeats:** Chaos (Rössler) `x` → Sample & hold, clocked by the same
  box's `gate` → Quantizer (A minor pentatonic) → voice `pitch`; the gate also drives an
  Envelope on the voice's `amp`. Add the Delay and the Reverb of batch 1.
- **One orbit, three hands:** Chaos (Lorenz) `x` → a Filter's `cutoff`, `y` → a Delay's
  `time`, `z` → a voice's `param`.

## Engine notes

- **Performance events.** Key presses travel on the engine port
  (`noteOn(blockId, note)`, `noteOff(blockId, note)`, with `note` a MIDI number) and are
  not stored in the document or in the undo history, like a mute (spec §6, "Performance
  state"). An event has no time stamp: it applies from the next sample the engine renders.
  An offline renderer may place events on exact frames by splitting the render there.
- **Pitch controls.** A pitch cable maps [0, 1] onto the receiving voice's own range
  (`pitch_min` … `pitch_max`, A1 … A5 by default). The Keyboard and the Quantizer carry the
  same two settings with the same defaults.
- **Every box gets a live probe** (ADR 0017), so its face can show what it does: the
  Envelope its stage and level, the Chaos box its orbit (a trail, as on the Dynamical box)
  and its gate, the Keyboard its note and gate, the Quantizer the note it chose.
- **Everything but live key presses is deterministic**, so every box gets golden fixtures.
- All of it follows the usual order: spec, Python reference, golden vectors, TypeScript.

## Left for later

- A Slew box (the Keyboard has its own glide), a step Sequencer, key velocity, pitch bend.
- True polyphony (the engine copying a voice chain per key). For now a chord is several
  voices patched by hand.
