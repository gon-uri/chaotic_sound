# 0048. Light drawing, for a computer without a graphics card

- Status: Proposed
- Date: 2026-12-22

## Context

Without a graphics card the browser draws WebGL on the processor (SwiftShader, llvmpipe). The
Stage then ran at about 0.6 frames per second at 1280 × 800, against 14 with the thick
instanced trail lines left out: those lines are almost the whole cost. School computers,
remote desktops and virtual machines are like this. Separately, a graphics card can drop a
page's WebGL context; the 3D views then stayed black.

## Decision

1. **Two levels, one store** (`apps/web/src/graphics/quality.ts`): `level` ("full" or
   "light") is what is used, `choice` ("auto", "full", "light") what the visitor wants. The
   Stage's bar has the choice ("Drawing"), remembered in `localStorage`
   (`chaotic-sound:drawing`).
2. **How auto decides.** At once when the renderer's name says a processor draws. Otherwise
   by the median frame time of 2-second windows (one while still, two while the sound plays;
   the first 0.7 s of each is not counted): above 35 ms it steps down. It never steps back up
   in that visit. The median ignores single long pauses.
3. **What light means.** Pixel ratio 1; no antialiasing; one-pixel WebGL lines with the same
   colours, fade and head dot, no halo; at most 10 trails per orbit (40 for the whole stage)
   instead of 32 (192), each refreshed for 0.13 s so that they still span 1.3 s; 2,000 dust
   points per orbit instead of 16,000; no portrait under a live orbit. The exhibit's picture
   (`learn/Hero.tsx`) draws one thin line instead of three thick ones, and thin comet tails.
4. **One frame for 3D views** (`graphics/View3D.tsx`) holds the detection, the timing and the
   lost context. A context lost at full starts again in light, even if the visitor chose full;
   lost again, or with no WebGL at all, a sentence and a button "Draw it again" stand in.
   Changing the level builds the canvas anew: antialiasing is fixed when a context is made.

## Consequences

- Measured with software graphics, 1280 × 800, 4 voices, on a laptop busy with other work:
  light 11.2 and 12.6 frames per second, full 0.4 in the same minutes. When the laptop was
  about forty times overloaded light made 3 to 7. With 16 voices it made about 2 (overloaded
  too): better, not smooth. The exhibit's picture made 4 there; on a free machine it was not
  measured.
- With the graphics card nothing changes: 4 and 16 voices draw 60 frames per second
  (headless Chrome, 60 at most).
- Changing the level by hand or by itself restarts the picture: the dust drawn so far is lost.
- The rest of the page learns that the computer is slow only when a 3D view has been opened
  (or the visitor chose light before): the editor does not make a WebGL context to find out.
- The trail lines still depend on the text of Three.js's shaders (now two: `LineMaterial` and
  `LineBasicMaterial`). A new version of Three.js must re-check the Stage.
