# 0024. The Stage, end-to-end browser tests, and an installable offline app

- Status: Proposed
- Date: 2026-12-18

## Context

Batch 2 of the improvement plan (`docs/roadmap.md`) asks for three things that sit around the
editor rather than inside it:

- **The Stage (3.3).** The owner wants to project the instrument in a lecture hall or a
  concert: a full-screen view where every voice's attractor is drawn live, big and calm, with
  as little interface as possible.
- **An end-to-end test (5.x).** Unit tests check the engine and the stores, but nothing
  checked that the app, as built, loads, plays, exports and opens its pages in a real
  browser. Four agents change the UI in parallel this batch, so regressions are likely.
- **Installable and offline (4.3).** A talk venue often has bad Wi-Fi. After one visit the
  app should load, play and teach with no network, and the browser should offer to install
  it. It is hosted under a sub-path (`https://gon-uri.github.io/chaotic_sound/`).

## Decision

### The Stage (`apps/web/src/stage/`)

1. **Generic voices.** A box is on stage when its live probe carries a trail
   (`getProbe(id).trail`, ADR 0017), or carried one since the Stage opened. Before anything
   plays, a box whose `system` parameter names a catalog system is shown as a dim still
   portrait. No list of box types: a future box with a trail appears by itself. Its colour
   follows its output's signal: warm for audio, cool for control (identity rule 3).
2. **Layout.** One square cell per orbit, normalized to [-1, 1]³. The grid takes the number
   of columns that makes cells largest for the window's shape (16 voices on 16:9: 6 × 3), and
   bends into a shallow arc (outer columns a little forward), like seats facing a stage. The
   camera backs off to fit. A faint floor graticule sits under the grid.
3. **What is drawn, per orbit.** Three layers. *Dust*: points sampled from every trail
   since the Stage opened (up to 16 000 per voice), never fading, so the attractor draws
   itself while the patch plays (the first second of a voice is skipped: its transient would
   stay forever). *Afterglow*: the latest trails as fat lines that fade with age (1.3 s for a
   few voices), plus a short wide halo around the newest in the glowing themes. *Head*: a
   dot where the system is now. Brightness and line weight follow the box's `level` probe
   (fast attack, 0.35 s release), so the picture breathes with the sound.
4. **Normalization.** The trail's variables are picked with the box screen's own view
   (`ui/projection.ts`), so Lorenz is the butterfly in (x, z); a view with no rotation
   (Duffing, whose third variable is the drive's phase) stays flat. The scale tracks the box
   holding the recent points: it grows at once and shrinks over a few seconds, so nothing
   jumps or pumps. The still portrait seeds it.
5. **Motion.** The whole stage drifts slowly (±0.2 rad over 53 s); each orbit turns about its
   vertical axis at its own pace (40–70 s). Both stop under `prefers-reduced-motion`. Drag
   orbits the camera, the wheel zooms (drei's OrbitControls, no panning).
6. **Interface.** A heads-up bar: play/stop, elapsed time, a triggered master scope, the
   voice in focus, labels, full screen, exit. The pointer and the bar hide after 3 s without
   movement (the bar stays while it has the keyboard focus). Small labels under the orbits
   (system · note · box id; the short system id when more than 8 voices share the stage).
   Nothing plays: the orbits stay dim and a hint says "Press Space to play". No orbit at
   all: a kind sentence says to add a Dynamical box.
7. **Keys.** `S` opens and closes, `Esc` closes, `H` hides labels and bar, `F` toggles the
   browser's full screen (of the Stage element, not the page), `←`/`→` step through "all
   voices, voice 1, voice 2, …" (one orbit at a time, for explaining a voice). Space stays
   the app's global play/stop (the Stage does not register as an overlay). While open, the
   Stage catches keys in the capture phase and stops the others from reaching the editor
   behind it, so Delete cannot delete a box nobody sees. Undo and other modified keys pass.
8. **Cost.** The Stage is a lazy chunk (17 kB, 7 kB gzip) that shares Three.js with Learn
   more; the editor's first load does not grow by it. Pixel ratio capped at 2; it draws only
   while open; on close the renderer, geometries, materials and textures are disposed. The
   afterglow is one instanced fat-line geometry per voice, written one slot at a time (only
   that range is uploaded); a small patch to Three.js's line shader fades each segment by its
   age on the GPU and moves fully faded segments off screen, so they cost no pixels. The
   whole stage shares a budget of 192 afterglow trails (32 per voice with up to 6 voices, 12
   each with 16).

### End-to-end tests (`apps/web/e2e/`, `apps/web/playwright.config.ts`)

9. **Playwright** (`@playwright/test`), driving the **installed Google Chrome**
   (`channel: "chrome"`, headless) so nothing is downloaded, here or in CI (GitHub's
   `ubuntu-latest` has Chrome). It runs against the production build served by
   `vite preview` (the config builds and serves it), with `?mute&nowelcome`. `npm run e2e`
   from the root; not part of `npm test`.
10. **What it covers:** the editor journey (default patch, Add menu, a cable dragged between
    React Flow's ports, Play with the sample rate, elapsed time and a live screen changing, a
    knob turned by keyboard, undo/redo, an example from the File menu, a WAV export checked
    for its RIFF/WAVE header and size, Learn more, the Atlas, the three themes); the Stage
    (lazy loading, keys, 16 voices, a frame-rate report); offline (manifest and icons; the
    worker controls the page after a reload; its cache holds every listed file; with the
    network cut the app loads, plays and opens Learn more); and an axe-core accessibility
    check of the editor and the Stage that fails on serious or critical violations. Every
    test fails on a console error or an uncaught exception. Selectors use roles and names;
    React Flow's `data-id`/`data-nodeid`/`data-handleid` attributes for boxes and ports.
11. **CI:** a third job, `e2e`, after `npm ci` with browser downloads switched off.

### Installable and offline (`apps/web/src/pwa/`, `apps/web/public/`)

12. **Manifest and icons.** `public/manifest.webmanifest` with relative paths, Phosphor
    colours, `display: standalone`. Icons are drawn by `apps/web/scripts/make-icons.ts`
    (no dependencies: it integrates Lorenz itself, rasterizes with anti-aliasing and writes
    PNG with Node's zlib), reading `--bg` and `--audio` from `theme.css`: an SVG favicon, PNGs
    at 192 and 512, a maskable 512 and a 180 px apple-touch-icon. Run it with
    `npm run icons --workspace @chaotic-sound/web`.
13. **A hand-written service worker** instead of `vite-plugin-pwa`. The plugin supports this
    Vite (8), but brings Workbox (dozens of packages) and a configuration language of its
    own; ours is 70 commented lines (`pwa/sw-template.js`) and a 40-line Vite plugin
    (`pwa/vitePlugin.ts`) that, after the build, lists every file in `dist/` (minus source
    maps and the `.woff`/`.ttf` fonts that no service-worker browser fetches), hashes them
    into a version and fills the template. Cache-first for files (matched by address, ignoring
    `Vary`), the cached `index.html` for every navigation whatever its query string.
    Registered only in production builds, after `load`, and never with `?nosw`.
14. **Update policy: activate at once, keep one old cache, tell the user.** A new deploy
    changes `sw.js`; the browser installs it in the background; it activates immediately
    (`skipWaiting`) and deletes caches older than the previous one. The open page keeps
    running the old version, whose lazy chunks are still in the previous cache, and a toast
    says "A new version is ready. Reload the page to use it." The next load is the new
    version. (Waiting instead would need every tab closed; a plain reload does not activate a
    waiting worker, which surprises people.)
15. **A performance budget.** `apps/web/scripts/check-budget.ts` runs after every
    `vite build`: the JavaScript and CSS that `index.html` loads directly must stay under
    300 kB and 14 kB gzip. At this batch they are 267 kB and 10.5 kB.

## Consequences

- The Stage turns any patch into a projection-ready picture with one key, and reuses the
  identity: light on glass, ink on paper (in Paper it looks like a pen plotter at work).
- Measured with Playwright on the owner's Mac (Apple Silicon, 120 Hz display), headed
  Chrome: 16 voices on stage at 1280 × 800 and a pixel ratio of 2 run at 120 frames per
  second; at 1920 × 1080 × 2, 103. Before the off-screen trick and the shared budget, 39.
  Headless Chrome reports about 38 (no display to pace it).
- The offline cache holds 81 files, 3.5 MB (JavaScript 2.4 MB, fonts 0.8 MB, CSS, icons).
  KaTeX's and IBM Plex's `.woff`/`.ttf` variants are left out.
- The e2e suite takes about 15 s locally after a 1 s build (about a minute in CI). It runs a
  real audio engine in headless Chrome; CI machines have no sound card, so Chrome plays into
  a fake output (the autoplay flag is set in the config).
- A small shader patch couples the Stage to Three.js's `LineMaterial` source text (two
  string replacements). Three.js is pinned; a version bump must re-check the Stage.
- The axe check skips two known rules (a note button's name, a button nested in the knob's
  slider), listed in the test with their files, until their owners fix them.

## Alternatives considered

- **Hard-coding the dynamical box type** for the Stage: simpler, but the next box with a
  trail (batch 2's slow chaos box) would not appear. Rejected.
- **A ring of orbits in 3D**, the camera inside: striking, but orbits hide each other from
  any angle. The bent grid reads at once from a lecture-hall seat.
- **Concatenating trails into one long line**: consecutive probe frames overlap or leave gaps
  depending on the note, so the line would jump. Separate fading trails plus dust avoid it.
- **`vite-plugin-pwa` / Workbox**: well tested, but much more machinery than this app
  needs, and harder to read for the owner.
- **Wait-for-all-tabs-closed updates** (the default): no reload ever activates the new
  version while a tab stays open; confusing during a talk.
- **Downloading Playwright's own Chromium**: forbidden by the brief and unnecessary.
