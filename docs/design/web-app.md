# Design sketch: the web app (Phase 3)

- Status: **design sketch** (2026-10-26), partly built. The editor MVP is in `apps/web`;
  §4 describes the box UI as built in batch 1 (2026-12-18, ADR 0019).
- Decisions it relies on: ADR 0001 (static site), ADR 0011 (hexagonal: the UI is a driving
  adapter of the engine), spec v0.3.

Companion documents: `lessons.md` (the guided lessons and their format),
`touch-and-accessibility.md` (phones, touch and the accessibility checklist),
`visual-identity.md` (themes and tokens) and `spanish-glossary.md` (the Spanish words).

## 1. Goals for the MVP

1. **A patch editor.** Add, move and delete boxes (Modulator, Dynamical, Sum, Control Sum,
   Output). Draw cables between compatible ports. Turn knobs. Play and stop. Export a WAV.
2. **Learn more.** Each dynamical box opens a page with:
   - a rotating 3D view of its attractor;
   - the equations, with the knob's parameter highlighted;
   - the history and properties (from `docs/systems/<name>.md`, after the owner's review).
3. **Save and load.** Patches are saved to the browser's local storage, and exported and
   imported as JSON files in the spec §5 format.
4. **Works without a server**: a static build on GitHub Pages, Cloudflare Pages or the
   owner's own host.

## 2. Architecture

```mermaid
flowchart LR
  subgraph ui["apps/web (React)"]
    editor["Patch editor<br/>(React Flow)"]
    learn["Learn-more pages<br/>(Markdown + KaTeX + Three.js)"]
    store["Patch store<br/>(Zustand; the patch JSON is the state)"]
    editor <--> store
  end
  subgraph adapters["Engine adapters"]
    worklet["AudioWorklet (live)"]
    worker["Web Worker (WAV export, 3D trajectories)"]
  end
  store -- "load / edit / setParam messages" --> worklet
  store -- "render request" --> worker
  worklet --> core["engine core (pure TS)"]
  worker --> core
```

- **The patch JSON is the single source of truth.** Every UI action becomes a `PatchEdit` or
  a `setParam`. The store applies it to its document (with the engine's own `applyEdit`, so
  both share the same validation) and sends the same message to the worklet. Undo and redo
  are a stack of documents.
- **The UI never touches audio directly.** It only talks to the adapters, so swapping the
  engine for a C++/WASM core later does not touch the UI (ADR 0011).
- **The catalog loads per system (ADR 0032).** The first load holds a small index (each
  system's parameter, range and defaults: what faces and menus need). Each system's tables
  are a chunk of their own, downloaded when a patch, a picture or a page needs them. A
  change that names a system not downloaded yet waits for it, in order; a screen whose
  system is still downloading says "Loading…" (or offers Retry). Code that shows a system
  the patch does not use asks for it: `useSystems([name])` in a component,
  `loadSystem(name)` elsewhere. A playing engine is handed a new system with an
  `addSystems` message just before the edit that uses it (ADR 0034): nothing restarts,
  only the box whose system changed gets a new block. Learn more downloads the system of
  the exhibit it shows ("Loading…" or Retry meanwhile), and each Atlas card its own as it
  comes into view.
- **3D trajectories come from the core.** The core's RK4 kernel already integrates the
  systems, so a Web Worker computes about 20 000 points of the attractor at the box's current
  parameter. No precomputed data is needed, and the view follows the knob.

## 3. Libraries

| Need | Choice | Why |
|---|---|---|
| UI framework | React 19 | Largest ecosystem; React Flow is built for it |
| Node editor | React Flow (`@xyflow/react`) | The standard for node-based editors; typed handles fit audio and control ports |
| State | Zustand | Tiny, no boilerplate; holds the patch document |
| 3D | Three.js via `@react-three/fiber` | The standard WebGL stack |
| Equations | KaTeX | Fast, and the system modules already hold KaTeX-ready LaTeX |
| Markdown | `react-markdown` + `remark-math` + `rehype-katex` | Renders `docs/systems/*.md` directly |
| Build | Vite (already used by the playground) | Bundles the worklet with `?worker&url` |
| Tests | Vitest + Testing Library; Playwright for one end-to-end "press Play" test | |

## 4. Box UI (per spec §4)

Built in batch 1 (ADR 0019, `docs/design/visual-identity.md`); the playing boxes in batch 2
(ADR 0025). Every box is a rack module:
a title strip, a **screen**, then **control rows**. Each input port sits on the left edge of
the row of the control it drives; output ports sit on the right edge, beside the screen.

| Box | Screen | Rows (port ● on the left) | Folded under "More" |
|---|---|---|---|
| Dynamical | the attractor as a phase portrait: still at the knob's value when stopped, the live trail with an afterglow while playing; a follower of a leader of the same system also draws the leader's trail, dashed (the ghost); outputs out and sync labelled | ● pitch: note picker with Hz (live Hz and the pitch range when a cable drives it); ● param knob (`ρ = 48.03`, a tick at the classic value); ● amp knob; ● tonality knob; ● drive: "no cable" or "from X". With a drive cable the row opens (ADR 0031): ● coupling knob (`45 % · 4.1 pulls/loop`); variable (x, y, z) with a one-line hint from the study; the lock meter (log bar, LOCKED lamp) | cents, heard variable left and right ("Same" = mono), pitch lock, amp curve, pitch range |
| Modulator | the shape when stopped; a chart-recorder trace of the live output while playing | shape (five icons); period knob (logarithmic, 50 ms to 10 min) with loop / once | |
| Sum, Control Sum | a segmented meter (level, or the control value) | ● in (square jack: many cables); gain knob | |
| Output | scope of the master output and a stereo meter | ● in; volume knob; Export WAV (a patch that waits for keys gets the notes last played, or a short phrase: ADR 0051) | |
| Filter | its gain against frequency (20 Hz to 20 kHz), sliding with the cutoff; a level meter | ● in; mode (Low, Band, High); ● cutoff knob (in Hz); ● resonance knob (as Q) | |
| Delay | one click and its echoes against time, left channel up and right down; a level meter | ● in; ● time knob (ms or s); feedback knob; ● mix knob; ping-pong switch | |
| Reverb | the tail of one click: a dim tail for the lows, a bright one for the highs; a level meter | ● in; decay knob (seconds); size knob; damping knob; ● mix knob | |
| Keyboard | the note (name and Hz) beside the outputs pitch (mini meter) and gate (lamp) | a two-octave piano (mouse, touch, slide; octave buttons); Keys (arm) and MIDI buttons; glide knob (off, ms, s); retrigger switch; start note | pitch range |
| Envelope | the ADSR shape on a piecewise time axis, a dot riding at the live level | ● gate (lamp); attack, decay, sustain (%), release knobs in pairs | |
| Chaos | the live phase portrait in the cool colour, the section plane at the threshold with a dot per crossing, a flash per rise; outputs x, y, z (mini meters) and gate (lamp) | ● param knob (classic tick, live value); period knob (10 ms to 10 min); section (x, y, z) with a one-line hint; threshold knob | |
| Sample & hold | input (thin line), held output (staircase), a tick at each rise | ● in; ● gate (lamp) | |
| Quantizer | one octave with the scale lit and the played note bright; the note | ● in; scale and root pickers; low and high knobs shown as notes | pitch range |
| Noise | its spectrum on a log frequency axis, flat for white and tilting to −3 dB per octave for pink as `color` turns; the live level as a bar; outputs out and rand labelled | ● color knob (white … pink); ● amp knob; seed | |
| Ring mod | 20 ms of A (faint) and of the mix of A and A·B, drawn from the source voices' live pitches | ● a; ● b; ● mix knob | |
| Any other type | a meter of its first output | generic controls from `BLOCK_SPECS` (knob, select, switch, number or text field) | |

- The system picker is the box's title. "Learn more" sits at the foot of a dynamical box.
- **The effect screens are pictures of the settings**, drawn with the engine's own formulas
  (`filterGain`, `delaySeconds`, `reverbSeconds`, …), not measurements of the sound. While
  playing they follow the live values: the filter's curve slides with a cutoff cable, and
  the echoes sit at the delay length the tape slew has reached.
- **Add** puts a new box on the free spot nearest to the middle of the view (`freeSpot` in
  `store/patchStore.ts`), so it never lands on another box.
  The quick-add palette does the same, near the pointer.
- **Undo (ADR 0049).** Loading a preset, a file, a link or New is an undo step that brings back
  the replaced patch and its source; lessons stay out of the history. One turn of a knob is one
  step: it ends when the knob is let go, loses the focus, or rests for 600 ms. A saved patch
  that cannot be read is kept and can be downloaded from the File menu.
- **A cable lands anywhere on a box**: the box lights with the name of the port it will take.
  With several free ports a menu asks; with none, a notice says why.
- **A box goes into a cable**: double-click the cable, or select it and press A. The palette
  then lists only the types that fit.
- **New boxes** carry a few settings written by the editor (`store/newBox.ts`): a Filter starts
  at 451 Hz. The spec's defaults do not change.
- **Knobs**: drag up or down (Shift: fine), wheel, arrow / Page / Home / End keys;
  double-click resets the default; click the readout to type a value (every knob in [0, 1]
  takes "40 %", "40" and "0.4": `parsePercent` in `ui/format.ts`). When a cable drives
  a knob, it shows the live value as an arc in the cable's colour and its own pointer dims.
- **Cables** sag like real ones and are dashed for control. A cable at rest is a thin, dim,
  still line; the light in it is the signal it carries (ADR 0045, `ui/cables/`), walking from
  the source to the target at one speed (0.2 to 0.8 s, by length): thickness and glow follow
  the loudness of an audio output and the value of a control output, and each rise of a gate
  is one pulse whose arrival makes the target jack blink. Gates faster than 12 a second blend
  into a steady glow. The cable of a muted box is hollow. The light is one canvas under the
  boxes; the React Flow edges on top of it do selection, focus and screen readers.
- **A voice's screen is as bright as its sound** (ADR 0045): the trail's light and width and
  the head's size follow `boxSignal` (`ui/signal.ts`), and a hit brightens it for 180 ms. A
  silent voice keeps a dim moving trail: the equations never stop, the amp only opens the
  door. On Stop the trail fades over 300 ms. Chaos boxes make no sound and stay lit.
- **Cables are only drawable between compatible ports.** React Flow's `isValidConnection`
  uses the engine's own rules. A rejected edit (for example a second cable into a control
  input) shows the engine's message as a toast.
- **Header**: mark (while playing, a dot runs along it, faster and brighter as the Output gets
  louder) and wordmark, Add and File menus (with the examples), Undo/Redo, the
  transport (Play/Stop, elapsed time, master scope and meter), Atlas, the theme switch
  (Phosphor, Neon, Paper), help and About. Space plays and stops.
- **Playing (ADR 0025).** One Keyboard box at a time is *armed*: computer keys (A W S E D
  F T G Y H U J K…, Z/X octave) and MIDI play it, and the status bar says so. While armed,
  plain letters play instead of running the single-letter shortcuts; Esc disarms. Held
  notes stop on Stop, blur, a hidden tab, a load, or when the box is removed.
- The playing faces load in their own chunk after the first paint (generic face meanwhile).
  The voice's open Drive row, the ghost, the Noise and Ring mod faces and the words for a
  refused coupling loop ("a voice cannot drive itself", "two voices cannot drive each
  other") come from the same chunk. The Stage links each leader to its followers with a
  line that brightens as they lock.
- **Development flags** in the address: `?mute` (silent speakers), `?fakeprobes` (simulated
  live data for the screens; `=always` without Play, `=slow` for slow trails),
  `?genericfaces` (every box with the generic face), `?slowcatalog=<ms>` (each system's
  tables arrive that much later) and `?failcatalog` (each system's first download fails;
  Retry works). The last two exist only in the dev server.

## 4a. The Stage (ADR 0024, 0047, 0048)

`apps/web/src/stage/`, loaded when it is opened (the toolbar's Stage button, or `S`).

- **What moves means something.** Light: how loud the voice is. Swell, flare and a ring at its
  foot: the voice struck. A spark along an arc: a gate played that voice (`gateLinks.ts`
  follows the cables). A line between two voices: one drives the other, brighter as they lock.
  A pane through a Chaos box's orbit: its section. The picture as a whole flashes at most
  three times a second (`FlashBudget` in `motion.ts`: ask it before any light jumps); other
  hits swell and brighten softly, and faster gates glow.
- **After Stop** the orbits and the small scope fall with the sound: they follow the probes and
  the analyser, not `playing`. **Under the curtain** no link, arc or ring shows the wiring.
- **Behind the Stage** (or any full-screen page) the editor's screens and cables do not draw
  (`ui/covered.ts`); a new full-screen page must be added there.
- **The label** under an orbit says the note that sounds, not the one that is set.
- **Places.** A grid bent like seats; a drive loop of 3 to 5 voices stands on a tilted circle.
  Orbits enter from their boxes in 600 ms.
- **Reduced motion**: brightness only, and it rises softly.
- **Drawing: Auto, Full, Light** in the bar at the bottom (`graphics/quality.ts`). Light is for
  computers without a graphics card. `graphics/View3D.tsx` is the frame for every 3D view: use
  it instead of react-three-fiber's `<Canvas>`; it gives its children the level.
- **Files**: `motion.ts` (the shapes in time, pure), `StageScene.tsx` (the scene),
  `orbitTrace.ts` and `trailLines.ts` (one orbit), `Sparks.tsx`, `stageProps.ts` (rings and
  panes), `Labels.tsx`, `layout.ts`, `section.ts`, `smooth.ts`.

## 4e. The Play view (ADR 0053)

`apps/web/src/pad/`, loaded when it is opened (the Pad button of the toolbar, the phone's dock,
the now-playing card and the Stage; `P`; `?pad`). One finger on the whole screen plays the
patch; the ADR says what it may change and why playing never changes the patch.

- **Pure, shared with the measuring tool**: `plan.ts` (what a position does to a patch, the
  automatic pad), `words.ts` (the vocabulary), `glide.ts`, and `specs/` (a pad for each preset,
  by preset id; `index.ts` joins the three files). `padFor` fits a written pad to the patch as
  it is now (the visitor's own values, the range of notes), `keptPad` moves home after "Keep".
- **The sound**: `player.ts` remembers what the running engine was told and gives every knob
  back at the end. `prepareAudio` (audio/engineBridge.ts) gets the sound ready in the tap that
  opens the view, because an iPhone does not let a finger that comes *down* start audio. The
  engine hears nothing from the store before the first Play has given it the patch.
- **The picture**: the Stage's scene (`stage/useStageFeed.ts` feeds both), and over it
  `light.ts`, one canvas drawn in the shared frame loop and never through React.
- **The hands**: `Glass.tsx` follows one pointer, `Press.tsx` is a button that answers a second
  finger, `hands.ts` has the keys and the sliders of a screen reader.
- **A new preset**: write its pad in `specs/`, then `npm run pad -- <id>` from the repo root
  until it has no verdicts. Without one it gets the automatic pad. `test/pad.test.ts` checks that
  every knob in a spec exists and is free, `test/padSound.test.ts` that no corner clips or goes
  silent.

## 4b. Words and languages (ADR 0030)

Every word a visitor reads lives in a strings file, never in a component. The app speaks
English and Spanish; the reader's language is fixed when the page loads.

**Where words live**

- The editor: `src/strings.ts`. Each feature has its own file: `ui/strings-coupling.ts`,
  `learn/strings.ts`, `touch/`, `welcome/`, `pwa/`, `lessons/` (two files), `stage/`,
  `presets/`, `share/`, and `i18n/strings.ts` for About and a few others.
- Presets: `presets/meta.ts`. Lessons: `lessons/content/*.ts`.
- Spanish sits beside each one, in a file of the same name ending in `.es.ts`. All of them
  are gathered in `i18n/es.ts`.

**To add a string**

1. Add it to the English table: `const en = { …, myWord: "My word" }`.
2. Use it: `t.myWord` (or the table's own name: `cs`, `ws`, `ps`…). Inside a component or
   function, never in a module-level constant: the table is ready only once the language
   pack has loaded.
3. `npm run check` now fails in the Spanish sibling: add `myWord: "Mi palabra"`. Use the
   words of `docs/design/spanish-glossary.md`.
4. `npm test` checks that the Spanish is not empty, not identical to the English (except
   for the allow-list in `test/i18n.test.ts`), and keeps every number and placeholder.

A text with values is a function in both languages:
``count: (n: number) => `${n} boxes` ``. Spanish may reorder the words, but must keep
every value.

**A new preset or lesson**: add its Spanish to `presets/meta.es.ts` or to
`lessons/content/<lesson>.es.ts` (and `lessons/catalog.es.ts`). Until then it shows in
English, and `npm test` names what is missing.

**To add a language**: follow ADR 0030 ("How to add a language"). In short: one line in
`i18n/language.ts`, a `*.xx.ts` beside each `*.es.ts`, an `i18n/xx.ts`, one line in
`PACKS` (`i18n/index.ts`), and a test block.

**To try a language**: add `?lang=es` or `?lang=en` to the address. The choice made with
the switch (toolbar or welcome) is saved in the browser.

## 4c. The first preset (ADR 0043)

The welcome's first card is the first thing most visitors hear. It follows five rules:

1. **It sounds at one press.** No keys to find, no silence: sound within a second, at the
   loudness of the rest of the gallery (−16 LUFS ± 2.5, ADR 0036).
2. **What moves on the screen is what you hear.** One link a newcomer can watch with their
   own eyes (in Butterfly Sings: each new dot on the Chaos box's section plane is a note,
   a higher dot is a lower note, and the last note is held while the head of the trail is
   on the right wing), and box faces that show the notes you hear.
3. **Few boxes, each with a one-sentence job**, named by that job (`wings`, `breath`,
   `transpose`), and laid out left to right so that it opens at a readable size (0.6 or
   more at 1440 × 900; `test/openings.test.ts`, ADR 0050).
4. **One thing to do with your hands** that answers at once and cannot break the sound
   (pressing a key moves the tune; every "try this" stays in the loudness window).
5. **One system, one download**: the first sound waits for a single 17 kB file.

The other featured cards complete it: a chord, a lesson, and an instrument that waits for
the visitor's own playing.

## 4d. The minute after the first Play (ADR 0050)

- **The now-playing card** (`src/nowplaying/`) says what sounds and one thing to try, for as
  long as a preset or demo is on the canvas. `NowPlaying.tsx` is in the first load (it only
  decides, and listens for `[` and `]`); `Card.tsx` and the preset list are lazy.
- **Texts of a preset** (`presets/meta.ts`, `meta.es.ts`): `description` is one sentence;
  `tryThis` is one action in at most 14 words; `tryTouch` is the same for a finger, when the
  first one names computer keys; `more` holds what does not fit. A text names a box, a
  control and a value with the words and the unit the page shows in that language, and says
  "More" when the control is folded there. Opening a voice's "More" moves the view up when
  the card or the window's edge would hide the new rows (`nodes/revealMore.ts`).
- **Positions of a preset**: controllers left, voices next, effects and the Output right, at
  most two or three rows, no audio cable going back behind a box. The opening zoom has a
  floor in `test/openings.test.ts`. The card takes the bottom left, the zoom buttons
  the corner; the view makes room for both.
- **The header**: Stage, Lessons and Atlas show their names from 1280 px up. Things that are
  set once (theme, language, About) are in Settings. All the header's break points are in
  `styles/touch.css`.

## 5. Open questions for the owner

1. ~~Visual style~~: answered by the owner (early electronic or cyberpunk); see
   `visual-identity.md` and ADR 0019. Open: which theme should be the default, Phosphor or
   Neon?
2. The order of the Learn-more pages: equations first, or history first?
3. Should the default patch on first visit be a single Rössler box, or the owner's
   two-modulator example?
4. Mobile: is a read-only view (play the examples, read the pages) enough for v1?
5. The Output box no longer has its own Play button (the header's transport and the space
   bar replace it). Keep it that way?
