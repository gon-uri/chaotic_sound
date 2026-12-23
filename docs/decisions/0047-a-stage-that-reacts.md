# 0047. A Stage that reacts to the sound

- Status: Proposed
- Date: 2026-12-22

## Context

The Stage (ADR 0024) drew each voice's orbit but hardly answered the sound: a kick changed
little, a gate was invisible, and the labels lied (a voice moved by a quantizer kept its set
note) and lay over Rössler's bright disc. The links of three voices in a ring lay on top of
each other. A slow Chaos box was zoomed so far that its attractor spilled over its neighbours.

## Decision

1. **Light** comes from `boxSignal` (`ui/signal.ts`), as on the rest of the page. A Chaos box
   makes no sound, so it has a steady light and brightens when its gate opens.
2. **A hit** makes the orbit swell to 1.06 and settle as a damped spring in about 300 ms, its
   light flares (150 ms), and a ring runs out at its foot (650 ms). At most three a second
   per box, by `boxSignal`. **The whole picture flashes at most three times a second**: every
   orbit asks one `FlashBudget` (`motion.ts`) before its light jumps, for a hit or a gate.
   Orbits struck within 50 ms share a flash. One that is refused still swells and throws its
   ring, and its light rises softly (a third of a second) instead of jumping.
3. **Gates.** A Chaos box shows its section plane, in the same view as its own screen
   (`chaosView`), so Duffing with a section on z is drawn against its phase. `gateLinks.ts`
   follows a `gate` output through Envelope, Sample & hold, Quantizer and Control sum to the
   voices it plays; a faint arc joins them, and each gate throws a spark along it (300 ms).
   Gates closer than 334 ms make the arc glow steadily instead. Under the curtain (ADR 0035)
   the Stage draws no wiring: no arcs, no lines between coupled voices, no ring (point 5).
4. **Labels** say the note that sounds: the nearest note to the probe's `hz`, once it has held
   for 70 ms. The set note stays, as spelled, while the sound is within 60 cents of it, or
   when stopped. A label stands under the lowest point the turning orbit can reach, on a quiet
   backing, and moves by whole pixels.
5. **Rings.** Voices in one drive loop of 3 to 5 stand on a tilted circle, in the loop's order;
   other voices stand in a grid beside it. Every other patch keeps its layout.
6. **Entry.** Each orbit starts at the place and size of its box in the editor and takes 600 ms
   to its cell. Slow first frames count 34 ms at most, so the way is always seen.
7. **Smooth trails.** A Catmull–Rom curve adds steps between the engine's 32 points a turn: 3
   with up to 6 orbits, 2 up to 10, none beyond or in light drawing (ADR 0048). The thick
   lines lose their round ends, which made a bead at every joint. A phase that jumps from 2π
   to 0 is not joined.
8. **A Chaos box keeps the scale of its whole attractor** (`Bounds.keepSeed`).
9. **Reduced motion**: no swell, rings, sparks, entry or flashes; a voice's light always rises
   softly, and planes and arcs brighten softly (a quarter of a second) while the gate is open.
10. No camera cuts and no director: the visitor holds the camera.

## Consequences

- With the graphics card, 16 voices still draw 60 frames per second (headless Chrome, 1280 × 800).
- Gates are read from the probes, about 30 times a second: a gate that opens and closes
  between two probes throws no spark.
- Keyboards have no orbit, so their gates are not drawn (`gateLinks` finds them already).
- The formula of the section's value now stands in two places (`stage/section.ts` and
  `ui/screens/ChaosScreen.tsx`); a change must touch both.
- On a phone the Stage's bar keeps only what can be pressed; before, Play and Leave were
  outside the screen.
