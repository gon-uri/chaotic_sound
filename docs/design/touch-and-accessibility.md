# Touch and accessibility: rules for the next box or dialog

ADR 0028 explains the decisions. This page is the checklist: what to do so that a new box,
control or dialog works with a finger, a keyboard and a screen reader, on a phone and on a
desktop, in all three themes.

## Where things are

- `apps/web/src/touch/layout.ts`: the break points (compact = at most 900 px wide, or a
  touch screen at most 1024 px wide) and the hooks `useCompact()` and `useCoarse()`.
- `apps/web/src/styles/touch.css`: every rule for fingers (`@media (pointer: coarse)`),
  compact screens, `prefers-contrast` and `prefers-reduced-motion`.
- `apps/web/src/touch/connect.ts`: tap to connect and the Connect-to menu (pure, tested).
- `apps/web/src/touch/announce.tsx`: `announce(text)` for the screen-reader live region.
- `apps/web/src/touch/contrast.ts` and `test/contrast.test.ts`: the WCAG contrast check of
  the theme tokens.
- `apps/web/src/touch/viewFit.ts` and `boxOrder.ts`: what the canvas shows when a patch
  opens, and the order of the box chips (pure, tested; ADR 0050).
- `apps/web/src/touch/BoxChips.tsx`: the strip of box chips on compact screens (lazy).
- `apps/web/src/presets/modal.ts`: `useModal`, the helper every full-screen dialog uses.

## Sizes

- A finger needs **44 × 44 px**. On coarse pointers every button, menu line and dock button
  is at least that big, or has an invisible hit area that is (ports: 46 px; knobs: the dial
  plus 8 px on each side; ticks: 27 px).
- Hit areas grow on `(pointer: coarse)`, not on narrow windows: a small desktop window
  still has a mouse.
- **Text is at least 12 px** in compact mode. Use the size tokens (`--text-xs` …); they are
  raised there. Do not write a size in px for text.
- Remember that boxes are drawn on a zoomable canvas: their sizes are at zoom 1. A phone
  shows a whole patch at 0.16–0.4, too small to read, and a patch opens there whole (ADR
  0052): one tap on a box, or its chip at the top, opens it at the screen's width; "All"
  shows the whole patch again. Under a zoom of 0.5 the controls take no taps. On a phone lying on its side the now-playing line
  stands left of the box and the dock right of it (`sidewaysInsets`).
- A text that names computer keys needs a twin for fingers (`tryTouch` of a preset): say
  "Tap the piano", not "Press A".

## Gestures

| Gesture                 | Where              | Does                                              |
| ----------------------- | ------------------ | ------------------------------------------------- |
| Tap a port              | any port           | starts a cable; the ports it can reach light up    |
| Tap a lit port          | while one is lit   | makes the cable                                    |
| Tap the canvas, Cancel  | while one is lit   | gives up                                           |
| Drag a port             | any port           | a cable, as with a mouse                           |
| Tap a cable             | a cable            | selects it; the dock's Delete removes it           |
| One-finger drag         | a knob             | turns it (up = more)                               |
| Double tap              | a knob             | back to its default                                |
| Tap the value           | under a knob       | type a value (a number keypad on phones)           |
| One-finger drag         | the canvas         | moves the view                                     |
| Pinch, two-finger drag  | the canvas         | zooms, moves                                       |
| Double tap              | a box (not a knob) | zooms the box to the screen's width                |
| Tap                     | the canvas         | back to the view before the zoom                   |
| Double tap              | the canvas         | the whole patch in view                            |
| Tap                     | a box chip, "All"  | zooms to that box; the whole patch in view         |
| Several fingers         | the piano          | one note each; slide to glide                      |
| One finger, pinch       | the Stage          | turns the view, zooms                              |

A new control that is dragged must set `touch-action: none` on the element that receives
the pointer events, call `setPointerCapture`, and carry the `nodrag nopan nowheel` classes
so React Flow does not move the box or the view.

## Tap to connect, in short

1. First tap on a port: `pending` = that port; `candidates` = `candidatePorts(doc, pending)`.
2. Next tap: same port → cancel; a candidate → `connect` (output → input, whichever was
   first); any other port → start again from it.
3. A tap on the canvas, the dock's Cancel or Esc → cancel. A new patch clears it.

The Connect-to menu (Enter on a focused port) lists `cablesAt` (to disconnect) and then the
candidates (to connect). Both go through the store's validated `edit`, so the engine has
the last word.

## Checklist for a new box

- Its ports come from `Row` and `BoxFrame` (do not draw a `<Handle>` yourself): they are
  then focusable, named and tappable, with the Connect-to menu.
- Every knob is a `Knob` (role `slider`, `aria-valuetext` in real units: "ρ = 48.03", "0.80
  s", "A3"). Other controls are real `<button>`, `<select>` or `<input>` elements, or have
  a role and a name.
- Every screen (canvas) has `role="img"` and an `aria-label` that says **what it shows**
  ("Lorenz's orbit, drawn in the x · z plane"), never its live value.
- Lamps and meters are not live regions. To tell something that happened, call
  `announce(text)` once. Only for real changes with hysteresis: the lock lamp announces
  "osc2 locked onto its leader" and "osc2 let go of its leader" (its 250 ms hold and two
  levels keep it to one sentence per change). A meter drawn by the animation loop names
  itself in words (`role="img"`, "Lock meter: LOCKED, error 0.3 %"), updated only when the
  words change.
- A row that opens with a cable (the voice's Drive row) must fit the box at a phone's zoom:
  the e2e test `coupling.spec.ts` checks it at 390 × 844.
- Hover is never the only way: anything that appears on hover must also appear on focus
  and on tap. A `title` tooltip is a bonus, not the only place for information.
- Colours only through the tokens. If you use a new text/background pair, add it to
  `PAIRS` in `touch/contrast.ts`; the test then checks it in every theme.
- Animations that loop must stop under `prefers-reduced-motion` (touch.css does it for
  CSS animations; canvases read `prefersReducedMotion()`).

## Checklist for a new dialog or overlay

- Use `useModal(name, root, onClose)`: it registers the overlay (so Space and the
  shortcuts stay quiet), closes on Esc, traps Tab inside, and gives the focus back.
- Move the focus into it when it opens (its close button or its first control).
- `role="dialog"`, `aria-modal="true"`, and a name (`aria-label` or `aria-labelledby`).
- On compact screens it is a full-screen sheet: start from `.modal-backdrop` / `.modal`,
  or check it at 390 × 844 and 844 × 390. Keep the close button at least 44 px and inside
  the safe area.
- A panel of text that can scroll must be focusable (`tabIndex={0}`), so a keyboard can
  scroll it (axe: `scrollable-region-focusable`).
- A card or button whose name differs from its visible text fails WCAG 2.5.3: name it by
  its visible text (hidden words may be added before it, with `.sr-only`).
- Add it to the axe loop in `e2e/a11y.spec.ts` (it runs in all three themes) and, if a phone
  can reach it, to `e2e/touch.spec.ts`.

## Testing

- `npm test`: contrast, break points, tap to connect, the menu, double tap.
- `npm run e2e`: axe on every overlay in three themes; a phone visit at 390 × 844 with
  touch events (a welcome card, the dock, a knob by finger, a cable by taps, every overlay,
  no sideways scroll, no console error); the opening on the whole patch, the tap that opens a box, the chips and the
  now-playing line (`e2e/now-playing.spec.ts`).
- By hand, at least once per release: a real iPhone (Safari) and a real Android phone; a
  screen reader (VoiceOver on macOS or iOS, NVDA on Windows) through one patch.
