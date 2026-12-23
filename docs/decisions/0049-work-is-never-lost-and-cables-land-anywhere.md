# 0049. Work is never lost, and cables land anywhere

- Status: Proposed
- Date: 2026-12-22

## Context

The evaluation behind `docs/improvement-plan-2.md` found, in the live site: New, a preset, a
file or a link erased the visitor's patch with no question and an empty undo history; two
separate turns of one knob were one undo step; a saved patch with a box the app does not know
was overwritten by the first change. A cable dropped on a box, which is most of the target,
did nothing, and boxes from the palette landed on top of others.

## Decision

1. **A load is an undo step** (`store/history.ts`). Loads from a preset, file, link or New put
   the patch they replace, with its source, on the history. Undo and redo across one restore
   both, send a full engine load (the sound goes on if it was playing), wait for systems that
   must download, and fit the view again. Box positions and mutes come back as they were, which
   is not so for an ordinary undo: the two patches share nothing, even where ids agree.
2. **Lessons keep out.** While a lesson has the patch, the visitor's history is put aside in
   memory; "bring back my patch" returns it with the patch, and a preset chosen inside a lesson
   joins it again. A lesson's patch that the visitor changes after leaving the lesson is their
   work too: it joins the history when another lesson, or their own patch, replaces it. A load
   by code with no source (the booth, the welcome's default) is a step
   only if there is a changed patch, a history or work put aside to protect. Loading the same patch is none.
3. **"Your patch is one Undo away"**, with a button, only when the replaced patch had been
   changed by the visitor (`edited`, also remembered between visits). Moving or muting a box
   does not count for the notice, though Undo restores it. The notice belongs to one undo step:
   the button goes back to that patch even if knobs were turned or other patches loaded since,
   and the notice goes away when the step leaves the history (an ordinary Undo, a lesson). The store decides and `editor/workNotices.ts` speaks, one
   task later (`setTimeout 0`), so a notice given by whoever loaded the patch does not hide it.
   Notices with a button stay 12 s instead of 4.
4. **One undo per gesture** (`store/gesture.ts`). Changes of one parameter merge while the
   pointer is down, or while less than 600 ms pass between them. A press, the knob's release, a
   lost focus or a typed value ends the step. A pause in the middle of a drag does not: the
   hand has not let go. Setting a value it already has, or resetting one never set, is no step.
5. **A patch that cannot be read is kept** (`store/savedPatch.ts`): its exact text, the date and
   the reason, under `chaotic-sound:refused-patches`, the last five. A notice offers the
   download, and so does the File menu while there are any. A failed save is said once a visit,
   with a button that saves to a file.
6. **A cable dropped on a box's body** takes the one free port the engine's rules allow; with
   several, the "Connect to…" menu opens there with that box's ports; with none, a notice says
   why. Dropped on its own box it is given up in silence. While it is over a box, the whole box
   lights with the port's name. The light is a `data-` attribute drawn by CSS, so nothing
   renders in React during the drag. Fingers work the same, and can now also drop a cable on
   the bare canvas to open the palette.
7. **A box goes into a cable**: double-click the cable, or open the palette while one cable is
   the whole selection. Only the types that fit are listed (a voice last: it fits through its
   Drive, which is rarely what is meant). One undo step.
8. **No piles.** The palette uses `freeSpot`, with the sizes the boxes will have after the new
   cables: a voice grows by 155 units when its Drive is plugged.
9. **New boxes start useful** (`store/newBox.ts`): the editor writes `cutoff` 0.451 (451 Hz)
   into a new Filter, and `law: "even"` into a new Sum if the engine's Sum has that setting. The
   spec's defaults, and so every old patch, stay as they are.

## Consequences

- `past` and `future` hold entries (patch, source, kind of step), not bare patches.
- The history lives in memory: closing the page still ends it. Only the current patch and the
  unreadable ones are in the storage.
- The history put aside for a lesson does not survive a reload; the lesson's own stash does.
- Refused patches count towards the storage of the site. If it is full, the text stays where it
  was until the first change that can be saved, and can be downloaded until the page closes.
- While a cable is selected the palette hides the boxes that do not fit it; the Add menu always
  has every type.
