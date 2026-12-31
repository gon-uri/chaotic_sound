# 0023. First run and sharing: welcome, preset gallery, patch links, attractor poster

- Status: Proposed
- Date: 2026-12-18

## Context

A first-time visitor met an editor with one Rössler box and no hint of what to do. The
examples sat in the File menu under their file names ("06_chaotic_chord"). A patch could be
shared only as a JSON file. And the attractors, the most striking thing the project has,
could not leave the screen. Improvements 1.5 and 3.5 of the roadmap ask for a first run that
makes a newcomer press something within seconds, and for ways to share. Both audiences
matter: a physicist should find the science intact, a musician should hear something good
at once.

## Decision

1. **A preset catalog** (`apps/web/src/presets/`). Every patch has a title, a one-line
   description, tags (start here, voice, chord, drone, rhythm, movement, effects, stereo,
   science), the system its picture shows and a "try this" hint. The metadata is one list in
   `meta.ts`; the patches are files: the examples of `examples/patches/` (cross-engine
   fixtures, unchanged) and the gallery's own presets in `presets/patches/`. A file without
   an entry still shows, titled from its file name; an entry without a file is skipped. So a
   new preset is one JSON file and one entry, and the examples agent E adds (15–18) appear
   at once. Eight new presets use only the boxes of v0.6. Nobody could listen while they
   were made, so a test renders every preset for 4 s with the engine core and requires no
   NaN, a peak below the Output's soft-clip knee (0.9) and at least −40 dBFS over the last
   two seconds; the new presets also need no safety reset.
2. **The gallery**: a full-screen modal of cards (picture, title, system and voices,
   description, hint, tags), a tag filter, Load (the card) and Play (loads and starts the
   sound: a click is a user gesture). Loading says the hint in a toast. The pictures are the
   featured system's attractor, integrated with the engine (`integrateOrbit`), flattened to
   the system's classic view, cached per system and knob, and drawn in the theme's audio
   colour: additive light in the dark themes, ink in Paper. Chua is drawn in (x, y) with each
   axis scaled to its own range, like an oscilloscope's two gains; one common scale makes
   its double scroll a thin line.
3. **The welcome** (when it opens, and how many presets it shows, changed in ADR 0052), shown
   at the start of a visit until the visitor has used it (played a
   preset, chosen Start, the Atlas or All presets) or pressed "Don't show again"; ✕ and Esc
   only mean "not now". It never opens by itself with `?nowelcome` (end-to-end tests) or a
   patch link. A large attractor draws itself behind the title, one system after another
   (still under `prefers-reduced-motion`, paused when the tab is hidden); one sentence says
   what this is; four featured presets are big cards that play at a press; three steps with
   small drawings explain boxes, cables and knobs. The welcome and the gallery are lazy
   chunks, rendered from the `WelcomeSlot`, so the editor does not wait for them.
4. **A patch in a link.** `#patch=1:<base64url(deflate-raw(JSON))>`, with `1u:` for the
   uncompressed JSON (browsers without `CompressionStream`). The JSON is
   `withoutDefaults(doc)`; the fragment never reaches a server, and the link drops the
   page's query (`?mute` and other flags). A link is untrusted: the fragment is limited to
   64 KiB of text, the unpacking stops at 512 KiB, the patch is validated by the engine
   before it is loaded, and any failure leaves the saved patch and says why. The fragment is
   removed from the address once read. The longest preset makes a link of 542 characters
   (633 with box positions). The Share button copies the link and shows it, with its length
   and a Copy button for browsers that refuse the clipboard.
5. **The attractor poster**, from a Poster button in the exhibit's header: A4 at 300 dpi,
   2480 × 3508 px upright or 3508 × 2480 on its side. One orbit of 500 laps (80 000 points,
   after 60 laps of transient) is drawn as a long exposure on the theme's screen glass (ink
   on paper in Paper), with the system's name, its author and year, its equations in Unicode
   (written next to the code, term by term from the engine's right-hand sides), its
   parameter values with the knob's one in colour, and a credit line with the project's
   name and address, which the licence's attribution term asks for. The orbit takes about
   10 ms, so it is computed on the main thread; the painting yields to the browser between
   slices and takes about half a second. The panel shows a preview; nothing downloads until
   "Save PNG". Layout, sampling and words are pure functions with tests.

## Consequences

- The first screen now plays something good with one press, and teaches the three ideas of
  the editor before the visitor needs them.
- The presets' levels are known numbers (−15 to −20 dBFS, peaks 0.34–0.64), but their sound
  was designed by reasoning, not by ear. They need a listening pass.
- Links carry the whole patch, so they never break when a server changes, and they reveal
  nothing but the patch. A link made by a later format version is refused with a message
  that says so.
- A poster is as honest as the exhibit: same kernel, same catalog, same parameter value.
- The welcome's flag and the gallery state are new local state (`localStorage`
  `chaotic-sound:welcome-done`); clearing site data brings the welcome back.

## Alternatives considered

- **Metadata inside each patch file** (a `meta` field). One file per preset, but the
  examples are cross-engine fixtures with golden vectors; touching them for UI text is wrong.
- **A query parameter (`?patch=`) instead of the fragment.** It would reach the web server's
  logs and the caches; the fragment stays in the browser.
- **A compression library (lz-string, pako).** A new dependency; the browser's built-in
  `CompressionStream` does the job, and Node 24 has it for the tests.
- **Showing the welcome once only.** A visitor who closes it by reflex would never see it
  again; "not now" versus "don't show again" keeps the choice with the visitor.
- **Rendering the poster in a Web Worker with OffscreenCanvas.** Fonts would have to be
  loaded again inside the worker; the painting is short enough to stay on the page.
- **SVG or PDF posters.** Sharp at any size, but 80 000-point paths with additive glow are
  heavy in SVG, and PDF needs a library. A PNG at 300 dpi prints well on A4 and A3.
