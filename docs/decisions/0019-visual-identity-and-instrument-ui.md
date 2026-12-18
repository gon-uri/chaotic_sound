# 0019. Visual identity and the instrument UI

- Status: Proposed (made by Claude in batch 1 of the improvement plan; listed in `docs/REVIEW.md`)
- Date: 2026-12-18

## Context

The editor was a column of HTML sliders and drop-downs in each box, and nothing moved while
sound played. The owner asked for a look that is "cool, modern, but based on early
electronic or cyberpunk vibes", intuitive and functional, with visuals wherever possible.
The design language was set first (`docs/design/visual-identity.md`): a laboratory
instrument with phosphor screens, only signals glow, colour means signal type, three themes
as CSS tokens. This ADR records how the editor implements it.

## Decision

1. **A box is a rack module.** A title strip (display font, two panel screws), a screen,
   then control rows. Each input port sits on the left edge of the row of the control it
   replaces, so a cable visibly lands on its knob. Output ports sit on the right edge,
   beside the screen that shows what they emit. Secondary settings fold into a "More"
   section (dynamical box: cents, heard variable left and right, pitch lock, amp curve,
   pitch range). Its open or closed state is local to the session, not saved in the patch.
2. **A real rotary knob** (`apps/web/src/ui/Knob.tsx`, arithmetic in `knobMath.ts`). It
   sweeps 270°, turns by vertical drag (200 px for the full range, Shift ten times finer),
   wheel and keys, resets on double-click, and is an ARIA slider. Its readout shows the
   real value (`ρ = 48.03`) and can be clicked to type one. When a cable drives the input,
   the knob draws the probe's live value as an arc in the cable's colour and dims its own
   pointer (spec §3: a cable replaces the knob). The param knob has a tick at the classic
   value from the literature (`pReference`) that sets the knob when clicked.
3. **Screens are canvases drawn by one shared animation loop** (`ui/frameLoop.ts`), never
   through React state, and only while visible:
   - Dynamical box: the attractor as a phase portrait. Stopped, a still portrait computed
     with the engine's `attractorPoints` at the knob's value (it morphs as the knob turns).
     Playing, the probe's trail is drawn into a persistence layer that fades each frame, like
     the phosphor of a real oscilloscope, over a dim portrait that follows the parameter in
     use. One view per system (`ui/projection.ts`): Lorenz in (x, z), Rössler from above with
     its fold rising, Chua's double scroll, Rikitake's two lobes, Duffing's (x, y) plane. While
     playing, the view sways slowly (±0.35 rad over 30 s) to show depth; Duffing never sways
     (its third variable is the drive's phase). With reduced motion: no sway, fewer redraws.
   - Modulator: its shape when stopped; playing, a chart-recorder trace of the real output
     rolling right to left (an honest trace, rather than a playhead whose phase we would have
     to guess).
   - Sum and Control Sum: a segmented level meter. Output: a triggered scope of the master
     output and a stereo meter. The header repeats them small.
4. **Cables** are a custom edge: a Bézier curve that sags in the middle (more for longer
   cables), a wider translucent stroke underneath as the glow (no SVG filters), control
   cables dashed, and a slow flow of light (audio) or marching dashes (control) only while
   playing.
5. **Data-driven boxes.** Node types and the Add menu come from the engine's `BLOCK_SPECS`.
   A type without a custom face gets a generic one (below). The automatic layout stacks
   boxes by their real heights and wraps tall columns into a grid.
6. **Header as a front panel:** mark and wordmark, Add and File menus, Undo/Redo, the
   transport (Play/Stop, elapsed time, master scope and meter), Atlas, the theme switch,
   help and About. Errors become dismissible toasts; the status bar is one line. Space plays
   and stops when the focus is not in a field or on a button.

7. **Effect boxes (added when ADR 0018 was merged).** Filter, Delay and Reverb have custom
   faces (`nodes/EffectBoxes.tsx`, `ui/screens/effects.tsx`). Their screens are pictures of
   the settings, computed with the engine's formulas: the filter's gain against frequency;
   one click and its echoes (left channel up, right down); the tail of a click, dim for the
   lows and bright for the highs. They follow the probe while playing (a cable on the
   cutoff slides the curve). Knob readouts are in real units (Hz, Q, ms, s) and a typed
   value is read in the same unit.
8. **Add places a box on a free spot**: the one nearest to the middle of the view where the
   new box covers no other box, preferring spots that are fully on screen.

## Consequences

- Nothing on screen re-renders React per frame: a 21-box patch ran at the display's full
  rate (median frame 8.3 ms on a 120 Hz display) with every screen live.
- A new block type appears in the Add menu and on the canvas with no UI code: its number
  params in [0, 1] get knobs, enums a select, booleans a switch, other numbers a number
  field, strings a text field; an input port named like a param sits on that param's row;
  other inputs get a row of their own; the first output gets a meter. A custom face can be
  added later in `nodes/boxes.tsx` (`CUSTOM_FACES`).
- The displays depend on the probe contract (`audio/probes.ts`). Until the engine publishes
  probes, `?fakeprobes` in the address runs a development publisher
  (`ui/dev/fakeProbes.ts`). `?genericfaces` shows every box with the generic face.
- No new tokens. `theme.css` gained a `data-theme-preview` selector, so the theme switch
  can paint each swatch with that theme's own colours.

## Alternatives considered

- **Horizontal knob strips** (all knobs side by side, ports along the left edge): more like
  hardware, but a port would no longer sit next to its knob, which is the point of the
  layout.
- **WebGL screens** (one context for all boxes): faster at very large patches, but
  browsers cap the number of WebGL contexts, and Canvas 2D is fast enough here.
- **A playhead on a static modulator shape**: needs the modulator's phase, which the probe
  does not carry; inferring it from the value is ambiguous.
- **A fade-to-black afterglow on the main canvas**: cheaper, but it smears the static
  portrait and the graticule; a separate persistence layer keeps them crisp.
