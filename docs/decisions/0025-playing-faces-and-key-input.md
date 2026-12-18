# 0025. Faces of the playing boxes, and playing them with keys and MIDI

- Status: Proposed
- Date: 2026-12-18

## Context

ADR 0021 (spec v0.7) added five boxes to both engines: Keyboard, Envelope, Chaos,
Sample & hold and Quantizer, plus key events (`noteOn`, `noteOff`) as performance state
that is not part of a patch (spec §6). The editor showed them with the generic face that
any new block type gets, and nothing in the app could send a key event. Batch 2, phase 2
asks for:

- a face for each box, in the style of ADR 0019 (screen, control rows with their ports,
  readouts in real units, three themes, keyboard reachable, named for screen readers);
- a way to play: the on-screen piano, the computer keyboard and MIDI devices;
- presets that use the new boxes, a welcome card that can be played, and the Stage.

Two audiences shape the choices. A musician expects a computer-keyboard layout they
already know (trackers, DAWs) and notes that stop when they let go. A scientist should see
on the Chaos box *why* it makes rhythm: the orbit crossing a plane.

## Decision

### Faces (`apps/web/src/nodes/`, `ui/screens/`)

1. **Keyboard.** A note readout (name and Hz) with output ports `pitch` (with a mini meter)
   and `gate` (a lamp) beside it; a two-octave piano (from C3; the octave buttons move its
   lowest C between C1 and C6) that plays with the mouse or touch, and slides from key to key while held; an
   arm button (**Keys**) and, when the browser has Web MIDI, a **MIDI** button; glide knob
   (`off`, ms or s, typed the same way), retrigger switch, start note. The pitch range folds
   under "More". The piano lights the notes that are held, whatever plays them.
2. **Envelope.** The ADSR shape drawn from the engine's formulas (`envelopeSeconds`) on a
   piecewise time axis (each stage gets a width that grows with its time, sustain a fixed
   slot), so 1 ms and 10 s are both readable. While playing, a dot rides on the curve at
   the live level and stage. A gate lamp on the gate row. Four knobs, ms or s, sustain in %.
3. **Chaos (the showpiece).** The live phase portrait of the Dynamical box (one
   `PhaseScreen`, now with a colour, a view and an overlay), in the cool control colour.
   The **section plane** is drawn at the threshold, across the section variable; the view
   turns so the plane is never seen face on (`chaosView`). Each upward crossing leaves a
   dot on the plane, and the plane flashes at each gate rise (lit while the gate is high
   under reduced motion). The title holds the system picker; rows: param (classic tick,
   live value, default = catalog `u_default`), period (log knob, 10 ms to 10 min), section
   (x, y, z) with a one-line hint, threshold (%). Four labelled outputs x, y, z, gate with
   mini meters and a lamp. Learn more opens the system's page.
4. **Section hint.** One line under the section switch, from the study table
   (`docs/studies/chaos-box.md`, rises per ten loops and their spread): "Lorenz · x: an
   irregular trigger, about one rise every four loops (2.00 s)". Five kinds by the spread
   (exact clock, clock with a wobble, loose clock, irregular trigger, wild trigger). The
   seconds follow the period knob. The table is copied into `ui/playing.ts`
   (`SECTION_TABLE`) and tested; regenerate it by hand if the study changes.
5. **Sample & hold.** A small scope kept by the UI (two seconds of probe frames): the input
   as a thin line, the held output as a staircase, a tick at each gate rise.
6. **Quantizer.** A one-octave keyboard with the scale's notes lit and the played note
   bright, the note readout; scale and root pickers with human names ("Minor pentatonic");
   low and high knobs shown as the notes they reach ("≈ A2" when between notes; type a
   note name or a percent). The pitch range folds under "More".
7. **Lazy faces.** The five faces load in their own chunk (`nodes/playingFaces.tsx`) after
   the first paint; until it arrives (a few milliseconds, once) a box shows its generic
   face. The first load went from 299.0 kB to 292.9 kB gzip (budget 300 kB).

### Playing (`apps/web/src/play/`)

8. **One armed Keyboard box at a time.** Computer keys and MIDI go to the armed box. A box
   is armed by its Keys button; a newly added Keyboard box is armed; loading a patch with
   exactly one Keyboard box arms it (also a saved patch at startup); removing the armed
   box disarms. The status bar shows "Keys play keys · A = C3" while armed; clicking it,
   or Esc in the editor, disarms. On the Stage, Esc leaves the Stage and keeps the keys.
9. **Key layout (physical keys, `KeyboardEvent.code`).** The tracker row: A W S E D F T G
   Y H U J K O L P ; ' play C to F one octave up (white keys on the middle row, black keys
   above). Z and X shift the octave (0 to 8; A starts at C3). Physical codes, so the layout
   is the same on AZERTY or Dvorak keyboards (the keys keep their place, not their letter).
10. **While armed, letters are the instrument.** Every plain letter key (with or without
    Shift) is taken: the single-letter shortcuts (A add, M mute, N minimap, R record,
    F fit, S Stage, H hide on stage) wait until the box is disarmed. Space, Esc, Tab,
    arrows, Delete and every ⌘/Ctrl shortcut (undo, copy, save…) keep working. Typing in a
    text field, a select, a menu or a dialog never plays. Key repeat is ignored.
11. **Held notes.** A note is held per source (`key:KeyF`, `midi:0:60`, `pointer:1`) and
    released only when its last source lets go. Sliding on the piano sends the new note's
    `noteOn` before the old one's `noteOff` (legato, so glide works). Everything is
    released on Stop, when the window loses focus, when the tab is hidden, when the box is
    removed, and when a patch is loaded. Held notes are sent again when Play loads the
    patch. A key pressed while stopped starts Play. Key events never create undo steps.
12. **MIDI.** The MIDI button asks the browser for access only when pressed (the code is a
    separate chunk), arms its box, and routes note on/off from every input to the armed
    box. It is hidden when the browser has no Web MIDI. The parser is a pure tested
    function (`play/midi.ts`); note on with velocity 0 is a note off; channels are merged.

### Presets and first run

13. **"Needs keys" presets.** A preset whose patch is silent until someone plays is marked
    `needsKeys` in `presets/meta.ts`. The preset test plays it a scripted phrase (key events
    through `renderOffline`) and checks the level as for the others; a second test checks
    the mark is honest (silent without keys exactly when marked).
14. **The welcome's four cards** are: Play Me (playable: loads, starts the sound, arms its
    keyboard, the card says "Play it with A S D F…"), Strange Attractor Choir, Endless
    Melody (the Chaos box composing), and Butterfly Twins (the butterfly-effect lesson).

## Consequences

- The Keyboard box takes letters away from the editor while armed. Someone who wants the
  A shortcut presses Esc first; the status bar says why letters play.
- The faces cost a chunk of 8.5 kB gzip, loaded after the first paint.
- The Chaos screen detects crossings in the UI from the probe trail (32 points a loop),
  without the engine's hysteresis, so a dot may be missing or extra near a grazing
  crossing. The flash follows the engine's gate (probe), which is exact. Gates faster than
  the probe rate (about 1/30 s) may be missed by the lamps and the Sample & hold scope.
- `SECTION_TABLE` is a copy of a study table: if the study is redone, the table must be
  updated by hand (the test pins its values).

## Alternatives considered

- **Every Keyboard box listens at once** (no arming). Simpler, but two keyboards in one
  patch would play together, and there is no visible sign that letters stopped being
  shortcuts. Rejected.
- **Only the keys that play are taken while armed.** Then M or N (not in the layout) would
  still mute or toggle the minimap mid-performance. Taking every letter is easier to
  explain: "armed = letters play".
- **`KeyboardEvent.key` (letters) instead of `code` (positions).** On AZERTY the A key is
  where Q is, and the layout would be scrambled. Positions win for an instrument.
- **A section plane drawn face on** (looking down the section axis). The crossings would be
  invisible; the turned view shows the orbit piercing the plane.
- **Detect crossings in the engine and send them in the probe.** Exact, but an engine and
  protocol change for a picture; the gate probe already gives the exact rises.
