# 0022. Editor ergonomics: palette, clipboard, shortcuts, mute and solo, recording

- Status: Proposed (made by Claude in batch 2 of the improvement plan; listed in `docs/REVIEW.md`)
- Date: 2026-12-18

## Context

After batch 1 the editor looked like an instrument but patching was slow: every box came
from the Add menu and landed in the middle of the view, a cable could only end on an
existing port, there was no copy and paste, few shortcuts, no way to silence one voice, a
fixed 10-second export and no way to record what was played. The engine gained
`setMuted` in batch 2 (spec §6, "Performance state"). This ADR records how the editor uses
it and how it makes patching fast and hard to get wrong.

## Decision

1. **One change, one undo step: `editMany`.** The patch store gets an action that applies
   several `PatchEdit`s, validates the result as a whole (all or nothing, through the
   engine's own validation), pushes one history entry, and sends the engine the edits in
   order. If a step in between would not be a valid patch on its own (the worklet applies
   and validates each edit separately), it sends one `load` instead. Paste, duplicate, cut,
   delete of a selection and "drop a cable on empty canvas" all use it.
2. **The quick-add palette.** A double-click on the bare canvas, or the A key, opens a
   search box at the pointer; type to filter by name, blurb or type, arrows and Enter to
   choose, Esc to close. The new box lands where the user pointed. The list is built from
   `BLOCK_SPECS`, so new box types appear without UI code. Releasing a dragged cable on the
   bare canvas opens the same palette, filtered to the box types that have a port the cable
   may plug into (same signal type, other direction, and accepted by the engine's
   `checkAndOrder`); the choice adds the box and its cable as one undo step. While a cable
   is dragged, every port it may land on pulses in its signal colour and the others fade
   (the same engine rules, computed once at drag start).
3. **Copy, cut, paste, duplicate, select all** (⌘/Ctrl + C, X, V, D, A). A copy is a
   *fragment* (`chaotic-sound-fragment`, version 0): the selected boxes with their
   positions and the cables among them, as indented JSON text on the system clipboard, so
   it can be pasted into another tab or sent in a message. Pasting a whole patch document
   also works: its Output box is left out, and what was plugged into it goes into this
   patch's Output if that input is free. Pasted boxes get fresh ids; the Output box is never
   copied (a patch has exactly one). Paste puts the fragment's top-left corner at the
   pointer when it is over the canvas, otherwise 40 units from the original; pasting the
   same text again steps further, so copies never stack. Copy and paste listen to the
   browser's `copy`/`cut`/`paste` events rather than to the keys: those carry the
   clipboard data without a permission prompt and also fire from the Edit menu. Nothing is
   taken from a text field or from text selected on the page.
4. **Mute lives in the block's `ui` object (`ui.muted: true`); solo is transient.** Mute
   is something a player sets up and expects to find again, like a box's position, so it
   is saved with the patch (and copied with a box), but it is not an undo step and is not
   part of the sound of the *document*: the engine ignores `ui`, and spec §6 keeps mute
   out of the patch for the engine. Solo is a momentary listening aid, kept in the editor
   store and cleared when another patch is loaded. Undo and redo keep every surviving
   box's current `ui`, so undoing a knob turn never moves a box back or unmutes it.
5. **The rule:** a box is silent when it is muted, or when at least one voice is soloed and
   it is a voice that is not soloed. Mute: every box with an audio output except the
   Output box. Solo: voices (dynamical boxes) only, so soloing a voice keeps its effects and
   mixers in the chain audible. A silent box is dimmed; its screens keep moving because it
   keeps running.
6. **The audio bridge owns the engine's view of mutes.** It computes the silent set from
   the patch and the solo set, sends the whole set right after every `load` it forwards
   (Play, opening a patch, an undo that reloads) because `load` forgets mutes, and between
   loads sends only the changes, a microtask after the store changes (so a pasted muted box
   exists in the engine before it is muted).
7. **WAV export sounds like what is heard.** The export renders a copy of the patch
   without the cables that leave a silent box's audio outputs (a muted block's steady
   output is silence; no fade at the start). A silent voice's `sync` cables stay, as in the
   live engine: its followers go on being driven (spec §6). It renders in our own Web Worker
   (`apps/web/src/audio/exportWorker.ts`), slice by slice, reporting progress, and keeps
   only 16-bit samples, written by the engine's `encodeWav`. The Output box offers 5, 10,
   30, 60 s or a typed length up to 300 s, and shows a progress bar while it renders.
8. **Recording a performance.** The Record control in the transport records exactly what
   the engine plays: a small AudioWorklet of ours (`audio/recorder.worklet.ts`) taps the
   engine's node *before* the master gain (so `?mute` pages record too) and posts blocks
   of 4096 frames; the main thread converts each to 16-bit at once (4 bytes per frame) and
   writes the WAV with the engine's writer. Record while stopped starts Play ("arm and
   play"); Stop also ends the recording. The length is capped at 10 minutes (115 MB at
   48 kHz), shown next to the running time; the file downloads as
   `chaotic_sound-YYYYMMDD-HHMMSS.wav`.
9. **Shortcuts come from one table** (`apps/web/src/editor/shortcuts.ts`): the keyboard
   handler and the cheat sheet in the Help panel read it, so they cannot disagree. Keys show
   ⌘ on macOS and Ctrl elsewhere. Plain letters: A add, F fit view, M mute the selection,
   Shift+M solo it, N minimap, R record, ? help. Arrows nudge the selection (Shift: further).
   Plain S is left to the Stage. No key acts while a text field has the focus, while an
   overlay registered in `store/overlays.ts` is open, or over the Learn-more pages.
10. **Minimap**: React Flow's `<MiniMap>`, styled with the theme tokens (boxes in the colour
    of what they output, muted ones faded), toggled by N or a button in the zoom controls,
    off by default below 1000 px, remembered in localStorage.
11. **Two rough edges of batch 1 fixed.** A voice's open "More" section is drawn above the
    boxes below it (it was hidden under them). A voice shows its id in its foot, so long
    system names ("Rikitake dynamo") fit in the title strip.

## Consequences

- Patching is mostly keyboard and pointer gestures where the user already is; every one is
  listed in the Help panel and in tooltips.
- Every change still goes through the engine's validation; multi-box actions are atomic and
  undo as one step.
- A patch file can now carry `ui.muted`. Other engines (the Python lab) ignore `ui`, so a
  muted box sounds in an offline render made outside the app. That is intended: the patch
  document's sound is unchanged; mute is a view of the player's.
- The app has its own render worker next to the engine's; both use the engine core and the
  engine's WAV writer, so their samples are identical.
- A recording holds all its samples in memory until it stops (bounded by the cap).

## Alternatives considered

- **Mute as a block parameter** (in `params`): it would change the patch format, the spec,
  both engines and the golden tests, and would make mute an undo step. Rejected.
- **Mute only in the session** (like solo): simpler, but a carefully arranged patch would
  forget its muted voices on reload.
- **Solo on every audio box**: soloing a filter would have to decide what "the others" are
  along a chain; voices are what a player wants to isolate.
- **Tab to open the palette**: Tab moves the keyboard focus between controls; taking it
  would break keyboard navigation. A is free and matches the Add button.
- **`navigator.clipboard` for copy and paste**: reading needs a permission prompt in most
  browsers; the clipboard events need none.
- **MediaRecorder or ScriptProcessor for recording**: the first is lossy, the second
  deprecated and runs on the main thread.
- **Pushing the boxes below an opened "More" section down**: right in principle, but it
  moves the user's layout; drawing the section on top is predictable.
