# Visual identity

- Status: **Proposed** (2026-12-18, ADR 0019). It answers question 1 of `web-app.md` §5.
- Tokens: `apps/web/src/theme.css`. Helpers: `apps/web/src/theme.ts`.

## The idea

**A laboratory instrument from the years chaos was discovered.** Lorenz read his attractor
off a line printer, Rössler and Ueda watched theirs on analog computers, and Chua's circuit
drew its double scroll on an oscilloscope. So every box is a small rack instrument with a
phosphor screen that shows its own signal, live. The execution is modern: flat panels, thin
lines, careful type and a lot of dark space. Light is the only decoration, and only signals
emit light.

## Rules

1. **Only signals glow.** Traces on screens, cables and the value arcs of knobs glow.
   Panels, borders and text never do. This makes the patch readable at a glance: what is
   lit is what is alive.
2. **Colour means signal type.** Audio is warm (`--audio`), control is cool (`--control`).
   A screen draws its trace in the colour of the signal it shows, a cable in the colour of
   the signal it carries, and a knob's live arc in the colour of the cable that drives it.
   Control cables are also dashed, so the two never depend on colour alone.
3. **Two signal colours and neutrals, nothing else.** `--warn` is for problems only. A new
   colour needs a new meaning.
4. **Three typefaces, three jobs.**
   - `--font-display` (Michroma, a Microgramma-like face: the lettering of 1960s and 1970s
     instruments): the wordmark, box titles and page titles. Upper case, sparingly.
   - `--font-ui` (IBM Plex Mono): labels, values, buttons and anything with numbers. Labels
     are small, upper case and widely spaced (`--label-tracking`), like silkscreen.
   - `--font-text` (IBM Plex Sans): running text on the Learn-more pages.
   The fonts are bundled with the app (npm `@fontsource/*`), so no font service is called.
5. **Screens are the heroes.** A screen has the `--screen-bg` glass, a faint `--screen-grid`
   graticule and a trace with a short afterglow. In the Paper theme (`--glow: 0`) the same
   screen is a chart recorder: ink on paper, no glow.
6. **Motion shows state, never decorates.** Things move when a signal moves them. Honour
   `prefers-reduced-motion`: the transitions drop to zero and the screens redraw less often.
   - **One source for "how loud".** Everything that moves with the sound (screens, cables, the
     mark, the Stage) reads `boxSignal` in `ui/signal.ts`, so one hit lights them together.
     Never animate a signal with a fixed clock (a CSS loop): silence must look still.
   - **Light walks, it does not flash.** A signal travels along its cable from source to
     target. A box brightens as a whole at most three times a second, and the Stage, where
     every voice fills the picture, at most three times a second in all.
   - **Without glow, use width.** In Paper loudness is the thickness and density of the ink.
   - **With reduced motion nothing travels, blinks or flashes**: a cable takes the value of
     now along its whole length, gently, by thickness and brightness only.
7. **Tokens only.** Components use the variables of `theme.css`; canvases read them with
   `cssVar()` and re-read them on `onThemeChange()`. No colour or font is hard-coded.

## Themes

| Theme | Feeling | Audio | Control |
|---|---|---|---|
| **Phosphor** (default) | green-black glass, a scope in a dark lab | amber | turquoise |
| **Neon** | deep indigo, cyberpunk signage | hot pink | cyan |
| **Paper** | a chart recorder and a lab notebook (light) | vermilion ink | blueprint blue |

The owner asked for "early electronic" or "cyberpunk" vibes. Phosphor is the first, Neon the
second, and the switch in the toolbar lets both be judged in use. Paper is the light theme,
for bright rooms and for projecting in a classroom.

## Accessibility

- Text on panels keeps a contrast of at least 4.5:1 (`--ink` on `--panel`), labels in
  `--muted` at least 3:1 at their size.
- The two signal colours differ in hue and in lightness, and control is also dashed, for
  readers with a colour-vision deficiency.
- Every control works from the keyboard and shows `--focus-ring` when focused.
