# 0045. The editor moves with the sound: screens, cables and the mark

- Status: Proposed
- Date: 2026-12-22

## Context

The evaluation behind batch 5 found that the page does not answer the sound. Cables moved at a
fixed speed (two CSS loops) whether they carried a kick or silence, the kick's screen in Clock
and Trigger was only 3 % brighter at its loudest than when silent, and the dot on the app's mark
ran on a 14 s clock. Presets open at a zoom of 0.46 to 0.67, so whatever moves must be visible
at that size, in three themes, one of which (Paper) has no glow.

## Decision

1. **Screens.** With e = `boxSignal(id).light`, a voice's trail is drawn with its alpha times
   0.25 + 0.75 e, lines 1.0 + 1.2 e wide and a head of radius 1.6 + 2.5 e. The alpha is applied
   when the afterglow layer is copied to the screen, so a hit lights the whole trail at once;
   the hit adds light for 180 ms. Chaos boxes make no sound and keep their constant light.
2. **Still and live cross-fade in 300 ms**, one number (`mix`) for the trail, the portrait and
   the sway. When the probes vanish the trail fades and the portrait turns back smoothly.
3. **Cables are one canvas** (`ui/cables/`) over the grid and under the edges and boxes. Each
   edge component writes its ends in a small registry in `useLayoutEffect`; the layer reads
   React Flow's pan and zoom in its animation frame. So the light follows a dragged box in the
   same frame, and the curtain, which draws no edges, hides the light with them.
4. **A signal walks at one speed**, 0.9 canvas units per ms, held between 0.2 and 0.8 s per
   cable. The plan said 0.8 s for every cable. On a short one, a gate at 4 to 8 a second then
   puts several pulses within 40 pixels, and they arrive long after the sound they started.
5. **What the light means.** Audio: loudness and hits, as 0.75 light³ plus a crest of 0.5 that
   dies in 70 ms (in proportion to `light` the cables of most presets looked constant: their
   light stays between 0.6 and 0.9). `sync`: steady, because it is the raw variable before the
   amp and the mute. Gate: one pulse per rise and a faint light while high. Other controls: the
   value, rising at once and falling with 120 ms.
6. **The light is a ribbon** whose width follows the signal (1 + 5a screen pixels, 1 + 4a
   for control, almost the same size at every zoom under 1), filled once, with two faint wider ribbons as glow. Control
   ribbons are cut into the same dashes as the line under them.
7. **Gates.** A Chaos box with a loop shorter than 1/12 s, or more than 12 rises a second,
   gives a steady glow: at 30 probe frames a second its rises cannot be counted. A new note on
   a held keyboard gate counts as a rise. The target jack blinks when a pulse arrives.
8. **Muted boxes.** The level in a probe is measured before the mute, so the screens and cables
   ask `ui/silenced.ts` too. A muted box's audio cable is hollow; its `sync` cable is not.
9. **The mark's dot** adds up a speed that follows the Output (one loop of the path in 67 s when
   silent, 7 s at full level), and its light and size follow too.
10. **Nothing is drawn behind a full-screen page** (the Stage, Learn more, the Atlas, the
    teachers' page, the gallery, the welcome): the screens and the cables ask
    `editorCovered()` (`ui/covered.ts`), because the browser counts a covered canvas as
    visible. The first frame afterwards starts clean, without the old afterglow.
11. **Less.** Reduced motion (followed at once when the setting changes): no travelling,
    pulses, blinks or flashes; the whole cable takes the value of now, 10 times a second. Light
    drawing: no glow, 15 frames a second, one canvas pixel per CSS pixel. A pan or a drag is
    always followed at once.

## Consequences

- A stopped or silent patch costs nothing: the layer returns before drawing.
- A gate that opens and closes between two probe frames has no pulse. Counting rises in the
  engine would fix it (a probe value `rises`); not done, because it changes the engine.
- Steady sounds make steady cables: in a drone little travels. That is what the sound does.
- A loudness limit of the eye: `light` spans 36 dB, so a reverb's tail stays lit after a kick.
- Measured with Captured Choir (15 cables), 1440 × 900, headless Chrome, production builds,
  median of three runs of 4 s taken in turns on a busy computer. Main-thread busy time 19.4 %
  against 18.7 % before; with a 4× slower CPU 87.9 % against 83.3 % (an earlier set of five
  runs gave 89.2 % against 89.7 %). About 60 frames a second in all four. The light layer draws
  60 times a second, 15 in light drawing, 0 when stopped.
