# 0050. Now playing, and presets that open readable

- Status: Proposed
- Date: 2026-12-22

## Context

A visitor's first minute after Play had three gaps. The title of the sound and what to try
showed in a notice that left after 4 seconds, with texts of up to several sentences. Presets
with many boxes opened small: at 1440 × 900 eleven of them opened under 0.58 of their size
(Butterfly Sings, the first card, at 0.46), and on a 390 px phone the canvas's least zoom
(0.25) hid part of most patches. Stage, Lessons and Atlas were icons without words on common
laptop widths.

Constraints: a preset's sound may not change; the owner's stored listening verdicts must
stay valid; the first load has a budget (300 kB of JavaScript, 16 kB of CSS, gzip).

## Decision

1. **A now-playing card that stays** (`apps/web/src/nowplaying/`). Bottom left, for presets
   and demos (`patchStore.source`): the title, one sentence, one thing to try, "More" (the
   longer text), "Meet Lorenz" (the system's page), previous, next and random. It replaces
   the 4-second notice; a screen reader still hears title and hint when a preset loads. It
   folds to its title and remembers it; until the visitor chooses, it starts folded on a
   canvas under 1100 × 640. It hides in a lesson and under the teacher's curtain. The keys
   `[` and `]` walk the list, also while a Keyboard box has the computer's keys (its piano
   does not use them) and after a knob was turned; a text field, a list or a menu keeps
   them. Notices stand to the right of the open card, never on it.
2. **"From X, changed" compares sounds**, not a history: the boxes, knobs and cables against
   the preset's, without positions and defaults. Moving a box is no change; undo takes the
   mark away.
3. **Short words.** `tryThis` has at most 14 words in both languages (tested); the longer
   text moved to `more`. A preset with keys has a second line for fingers (`tryTouch`).
4. **The opening view is computed, not fitted** (`touch/viewFit.ts`, pure), also for the
   patch that a returning visitor finds. On a desktop it
   shows every box, up to life size; it moves up when a box would lie under the card (or
   when a voice's opened "More" would: `nodes/revealMore.ts`), and right when one would lie
   under the zoom buttons. On a
   compact screen it shows one box at a readable size (the piano if there is one, else the
   first voice), and a strip of chips at the top, in the order of the signal, moves between
   the boxes; "All" shows the whole patch. A box added there lands beside the others and the
   view goes to it. On a phone lying on its side the folded card is a short title to the left
   of that box, so that it covers none of its knobs and leaves the dock its third button; a
   box too tall for the screen shows from its top. The least zoom is 0.1 (it was 0.25), which fits
   every preset in 390 × 844. A lesson is fitted by its rail
   alone, each time its patch arrives on the canvas.
5. **New positions** for ten patches: Butterfly Sings, Strange Attractor Choir, Play Me,
   Weather Pad, Captured Choir, Melody and Weather, Ring of Three, Held Unison, Tug of War,
   and the demo 22 (Noise or chaos). `test/openings.test.ts` guards the opening zoom at
   1440 × 900 with the card open: 0.6 for the gallery's own presets and the welcome's cards,
   0.55 for the engine's demos; and that audio cables run left to right. This replaces the
   width rule of ADR 0043's addendum (1 360 units, from the old least zoom).
6. **The listening booth's fingerprint ignores the places of boxes.** A patch file without
   places keeps the same fingerprint as before. For the nine files that had places on the
   day of the change a closed table (`OLD_FINGERPRINTS`) translates the old value, so no
   stored verdict is lost. A mute (`ui.muted`) still counts: it is heard.
7. **Names in the header.** Stage, Lessons and Atlas keep their words down to 1280 px, in
   both languages, and in the phone's Tools. Theme, language and About share one Settings
   button. The tagline and the word Share give way first.

## Consequences

- First load after the change: 218.1 kB of JavaScript and 14.3 kB of CSS (gzip). The card,
  its preset texts and the chips are lazy chunks.
- Changing theme or language takes one more click than before.
- A preset added from now on must open at 0.6 or more, or the test says so; its author gives
  its boxes positions in `ui`.
- Three demos (14, 16 and 20) open between 0.58 and 0.6 with the automatic
  layout. They are fixtures shared with the Python lab, so they were left alone.
- Zoom buttons are gone on touch screens: fingers pinch. "Fit view" stays on tablets. A
  narrow window with a mouse keeps them, above the card's line.
