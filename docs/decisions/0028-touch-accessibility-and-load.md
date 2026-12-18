# 0028. Touch screens, accessibility and a lighter first load

- Status: Proposed
- Date: 2026-12-18

## Context

The editor was designed and tested on a desktop with a mouse. People open the link on a
phone. At 390 × 844 (a phone in portrait) the toolbar was 784 px wide: the page scrolled
sideways, Play was off screen and the Help panel did not fit. Cables could only be made by
dragging from a 13 px port; the quick-add palette needed a double-click or the `A` key;
nothing on screen told a phone user how to make a cable, and the welcome cards said "Play
it with A S D F…". Text ran down to 10 px.

For keyboards and screen readers the known gap was cables: no way to make or remove one
without a pointer. The About dialog did not move or trap the focus. The elapsed time was an
`<output>` (a live region), which a screen reader reads out ten times a second.

The initial load was 293.0 kB of JavaScript (gzip) against a 300 kB budget.

## Decision

### Layout: one canvas, a compact mode

1. **Compact mode** is a media query: a window at most 900 px wide, or a touch screen
   (`pointer: coarse`) at most 1024 px wide. The numbers live in `apps/web/src/touch/layout.ts`
   and a test checks that `styles/touch.css` uses the same query.
2. In compact mode the **toolbar folds**: the mark, Record and the time stay; a **Tools**
   button shows the other tools (Add, File, Undo/Redo, Share, Stage, Lessons, Atlas, theme,
   Help, About) as rows under the header. They are the same elements on every screen (only
   CSS moves them), so a lesson can still find them by their attributes.
3. A **dock** at the bottom right (where a thumb reaches) holds **Play/Stop** (64 px) and
   **+** (quick add); **Delete** appears while something deletable is selected, **Cancel**
   while a tapped cable waits. In compact mode the toolbar's own Play is hidden, so there is
   one Play button.
4. **Popovers become bottom sheets** (menus, Help, note picker, share); the quick-add palette
   sits at the top (the phone keyboard covers the bottom); **dialogs are full screen**.
   Safe-area insets (`env(safe-area-inset-*)`, `viewport-fit=cover`) keep controls out of
   notches and the home bar. The page never scrolls sideways (`body { overflow: hidden }`).
5. **Desktop windows from 901 to 1500 px**: the toolbar ran past the right edge (Help and
   About out of reach) since Share and Stage were added. The words of Share, Stage and
   Atlas give way under 1400 px (their icons and names stay), the word "Record" under
   1280 px and the wordmark under 1100 px. An end-to-end test checks the toolbar's width
   at eleven window widths.
6. **Text is never under 12 px** in compact mode: the size tokens are raised there.
7. **The phone view of a patch** is the same canvas (the instrument's identity), with:
   pinch to zoom and two-finger pan (React Flow), **double-tap a box** to zoom it to the
   width of the screen, **tap the canvas** to go back to the view from before, **double-tap
   the canvas** to fit the whole patch. On touch screens a double tap on the canvas fits
   instead of opening quick add (the + button does that). No second, separate mobile UI.

### Touch input

8. **Tap to connect.** Tap a port: it is marked, and the ports a cable from it can reach
   light up (the engine's own rules, `candidatePorts`). Tap a lit port: the cable is made.
   Tap the same port, the canvas, Cancel or Esc: nothing is made. A tap on an unlit port
   starts over from it. This replaces React Flow's own click-to-connect (`connectOnClick`
   is off), and works with a mouse too. Dragging still works as before.
9. **Ports** have a 46 px invisible hit area on coarse pointers. **Cables** have a 28 px
   wide invisible line to tap; a tapped cable is selected and the dock's Delete removes it.
10. **Knobs**: the pointer handlers moved from the drawing to its wrapper, which grows by
   8 px on each side on touch screens; `touch-action: none` keeps the page still while a
   finger turns it; a **double tap resets** (a mouse keeps the browser's double-click); a
   movement under 3 px is a tap, not a turn; the value field opens a number keypad
   (`inputMode="decimal"`).
11. The piano already handled multi-touch with pointer capture and `touch-action: none`;
    the Stage's orbit view already had one-finger orbit and pinch (drei OrbitControls); its
    hints now speak of fingers on touch screens.
12. `html { touch-action: manipulation; overscroll-behavior: none }`: no double-tap zoom
    delay, no pull-to-refresh while dragging on the canvas. Pinch-zoom of the page itself
    stays allowed (no `user-scalable=no`: people who need to zoom must be able to).

### Audio on phones

13. `play()` now calls `resume()` on a new AudioContext synchronously, inside the tap that
    started it: Safari on iPhone starts audio only from code that runs during the gesture.
    The next tap or key after an interruption (a call, a locked screen) resumes a context
    that should be playing. Where Safari supports it (16.4+), the page asks for a
    `playback` audio session, so the ring/silent switch does not mute it.

### Keyboard and screen readers

14. **Every port is a button** (`tabIndex=0`, a name such as "Dynamical osc1 input Param,
    control, 1 cable"). **Enter or Space opens "Connect to…"**: a menu with the port's
    cables first (choose one to disconnect it) and then every port a new cable can reach.
    Same rules as a drag and as a tap (`touch/connect.ts`).
15. One **live region** (`touch/announce.tsx`) announces play/stop and cables made or
    removed by tap or menu. Errors keep their `role="alert"` toasts. The clocks are
    `role="timer"` (not announced); the WAV export shows a `progressbar`; meters, scopes,
    wave and orbit screens have a text alternative that says what they show, never a live
    value.
16. The About dialog uses the shared modal helper (focus in, Tab trapped, Esc, focus back).
    The Help panel takes the focus. Welcome and gallery cards are named by their visible
    text (WCAG 2.5.3).
17. **Contrast**: a Vitest test reads each theme's tokens from `theme.css` and checks the
    pairs the app uses against WCAG AA. Changed: `--line-strong` in all three themes (to
    3:1 on the panels: knob tracks, outlines), and on paper `--muted` and the vermilion
    `--audio`/`--accent` (to 4.5:1 as text). `prefers-contrast: more` strengthens lines and
    grey text and turns the glow off; `prefers-reduced-motion` also stops looping animations.
18. The end-to-end suite runs axe (no rules skipped) on every overlay in all three themes,
    and a phone visit (390 × 844, touch) end to end.

### A lighter first load

19. Parts not needed for the first paint load when first used: the presets list of the File
    menu (with the preset patches and their metadata), quick add, About, the share-link
    code (the address is checked by a tiny module; the decoder loads only when a link is
    there), the WAV export, and the ports' menu. Initial JavaScript: 293.0 → 286.6 kB gzip,
    with all of the touch and accessibility code above included.
20. The system catalog stays synchronous (`store/catalog.ts`). It is the largest piece
    (about 96 kB gzip of the 117 kB catalog + engine chunk) and is not made lazy here: that
    would change its API. See Alternatives.

## Consequences

- A phone visitor can press a welcome card and hear a preset, turn a knob, make a cable
  with two taps, and open every dialog, with no sideways scroll. All of this is checked in
  Chrome's phone emulation, not on a real phone (see below).
- A click on a port now starts a cable (it did before too, through React Flow, but without
  lit targets). A mouse drag is unchanged.
- Every port is a Tab stop: keyboard users pass more stops in a big patch, but can reach
  every cable.
- Tokens changed slightly in all three themes (lines a little brighter; paper's vermilion
  and grey a little darker).
- `docs/design/touch-and-accessibility.md` holds the rules for the next box or dialog.

### Not verified

Only emulated: real iOS Safari (gesture rules, the silent switch, `audioSession`), real
Android Chrome, audio latency on phones, real multi-touch on the piano and the Stage, and
a real screen reader (VoiceOver, TalkBack, NVDA). The axe checks and the accessibility tree
are a floor, not a test with a person.

## Alternatives

- **A separate mobile UI** (a list of boxes with big controls instead of the canvas):
  easier to use with a thumb, but a second interface to keep in step, and it hides what the
  instrument is (boxes and cables). Rejected for now; the focus gesture covers the main need.
- **Long-press on a port to open Connect to…** on touch: not needed once tap to connect
  exists, and long-press conflicts with dragging a cable.
- **`user-scalable=no`** to stop page zoom on the canvas: blocks people who need to zoom
  (WCAG 1.4.4), and iOS ignores it anyway.
- **A lazy catalog.** Proposal for the owner: split the catalog into a small *index*
  (names, parameters, ranges, defaults, display info: what the editor needs to draw boxes
  and validate patches) and the *tables* (`observables`, `period`, `u_grid`: what tuning
  needs). Ship the index in the first load; fetch the tables right after the first paint
  and before Play (Play, export, Learn more and the miniatures await them). That saves
  about 85–90 kB gzip of the first load, but `catalog` and `catalogDocument` become
  asynchronous for the code that tunes, and the engine's `Catalog` would accept an index
  without tables. A second, smaller proposal for the engine: keep block *specs* apart from
  their DSP code, so the main thread does not download the DSP (about 15 kB gzip).
