/**
 * The performer: everything a player does to the Keyboard boxes while a patch runs. Notes
 * pressed and released (from the computer keys, the on-screen piano or MIDI), which box the
 * computer keys play ("armed"), and the octave of the computer keys.
 *
 * This is performance state, like mute and solo (spec §6): it is not in the patch, it is
 * never an undo step, and it is not saved. The rules live in pure modules (held.ts,
 * armed.ts, keymap.ts); this file keeps the state in a small Zustand store, sends the
 * messages to the engine, and listens to the rest of the app:
 *
 * - **No stuck notes.** Every held note is released on Stop, when the window loses the
 *   focus or the tab is hidden (keyPlayer.ts), when the box is removed, and when a patch is
 *   loaded (the engine forgets its keys then, spec §6).
 * - A note pressed while the patch is stopped starts it: an instrument answers its keys.
 *   The engine forgets held keys when Play loads the patch, so they are sent again then.
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { create } from "zustand";
import { play, sendNote, useAudioStore } from "../audio/engineBridge.ts";
import { onEngineMessage, usePatchStore } from "../store/patchStore.ts";
import { armedAfterEdit, armedAfterLoad } from "./armed.ts";
import {
  type HeldState,
  type Hold,
  notesOf,
  press,
  release,
  releaseWhere,
  resend,
  type Step,
} from "./held.ts";
import { DEFAULT_OCTAVE } from "./keymap.ts";
import { type TakeKey, TakeLog } from "./take.ts";

export type MidiStatus = "off" | "asking" | "on" | "denied";

export interface PlayState {
  /** The Keyboard box the computer keys (and MIDI) play, or null. */
  armed: string | null;
  /** The octave of the computer keys' A key (C of that octave). */
  octave: number;
  /** Who holds which note (held.ts). */
  held: HeldState;
  midi: MidiStatus;
  /** MIDI input devices connected (while `midi` is "on"). */
  midiInputs: number;
}

export const usePlayStore = create<PlayState>(() => ({
  armed: armedAfterLoad(usePatchStore.getState().doc),
  octave: DEFAULT_OCTAVE,
  held: new Map(),
  midi: "off",
  midiInputs: 0,
}));

/** What was last played (take.ts), for a WAV export. Never drawn, so not in the store. */
const take = new TakeLog();

/** The last take on the Keyboard boxes of `patch`, its first note at 0 seconds. */
export function lastTake(patch: PatchDocument): TakeKey[] {
  const boxes = patch.blocks.filter((b) => b.type === "keyboard").map((b) => b.id);
  return take.read(new Set(boxes), performance.now());
}

/** Apply a step of held.ts: keep its state, send its messages in order. */
function apply(step: Step): void {
  if (step.state !== usePlayStore.getState().held) usePlayStore.setState({ held: step.state });
  const now = performance.now();
  for (const m of step.messages) {
    sendNote(m.type, m.blockId, m.note);
    take.record(m, now);
  }
}

/**
 * Keys pressed before the sound had started. A quick tap is over by then, so without this the
 * very first note a visitor plays would be silent (starting takes a few tenths of a second).
 */
let early: { blockId: string; note: number }[] = [];
/** How long such a note sounds (ms). */
const EARLY_NOTE_MS = 200;

/** The sound has started: play the taps that ended too early (held keys are sent anyway). */
function playEarly(): void {
  const held = usePlayStore.getState().held;
  for (const { blockId, note } of early) {
    if (notesOf(held, blockId).includes(note)) continue;
    sendNote("noteOn", blockId, note);
    setTimeout(() => {
      // Unless a finger is on the same key by now.
      if (!notesOf(usePlayStore.getState().held, blockId).includes(note)) {
        sendNote("noteOff", blockId, note);
      }
    }, EARLY_NOTE_MS);
  }
  early = [];
}

/** `source` ("key:KeyA", "pointer:keys1:1", "midi:0:60") presses `note` on box `blockId`. */
export function pressNote(source: string, blockId: string, note: number): void {
  apply(press(usePlayStore.getState().held, source, { blockId, note }));
  if (!useAudioStore.getState().playing) {
    early.push({ blockId, note });
    void play();
  }
}

/** `source` lets go. Returns true if it was holding a note. */
export function releaseNote(source: string): boolean {
  const held = usePlayStore.getState().held;
  if (!held.has(source)) return false;
  apply(release(held, source));
  return true;
}

/** Release every note (all sources), or those that pass `which`. */
export function releaseAll(which?: (source: string, hold: Hold) => boolean): void {
  apply(releaseWhere(usePlayStore.getState().held, which));
}

/** The notes held on a box, for the lit keys of its piano. */
export function heldNotes(held: HeldState, blockId: string): number[] {
  return notesOf(held, blockId);
}

/** Arm a Keyboard box (null: disarm). The notes the old box got from the keys are released. */
export function arm(blockId: string | null): void {
  const before = usePlayStore.getState().armed;
  if (before === blockId) return;
  if (before !== null) releasePlayedBy(before);
  usePlayStore.setState({ armed: blockId });
}

export function toggleArm(blockId: string): void {
  arm(usePlayStore.getState().armed === blockId ? null : blockId);
}

export function setOctave(octave: number): void {
  usePlayStore.setState({ octave });
}

/** Release what the computer keys and MIDI hold on `blockId` (the piano's fingers stay). */
function releasePlayedBy(blockId: string): void {
  releaseAll((source, h) => h.blockId === blockId && !source.startsWith("pointer:"));
}

/** Forget the held notes without sending anything: the engine already forgot them. */
function forget(which: (h: Hold) => boolean): void {
  const held = usePlayStore.getState().held;
  const next = new Map([...held].filter(([, h]) => !which(h)));
  if (next.size !== held.size) usePlayStore.setState({ held: next });
}

// -- Listening to the rest of the app ----------------------------------------------------------

// Stop releases everything; Play (which loads the patch, so the engine forgot its keys) sends
// the notes still held again, so a key pressed while stopped sounds once the engine runs.
useAudioStore.subscribe((s, prev) => {
  if (prev.playing && !s.playing) {
    releaseAll();
    take.stop(performance.now());
  }
  if (!prev.playing && s.playing) {
    for (const m of resend(usePlayStore.getState().held)) sendNote(m.type, m.blockId, m.note);
    playEarly();
  }
});

// The engine forgets the held keys of every box on a load, and of a box that is removed.
onEngineMessage((msg) => {
  if (msg.type === "load") {
    forget(() => true);
    take.lift(performance.now());
  }
  if (msg.type === "edit" && msg.edit.op === "removeBlock") {
    const id = msg.edit.id;
    forget((h) => h.blockId === id);
  }
});

// Arming follows the patch (armed.ts): a load arms its only Keyboard box, a new box is armed,
// a removed one is disarmed.
usePatchStore.subscribe((s, prev) => {
  if (s.loads !== prev.loads) {
    arm(armedAfterLoad(s.doc));
    take.clear(); // another patch: its keys were never played
  } else if (s.doc !== prev.doc)
    arm(armedAfterEdit(prev.doc, s.doc, usePlayStore.getState().armed));
});
