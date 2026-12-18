/**
 * Playing a patch in the booth (ADR 0036): the editor's own store and audio bridge, so the
 * owner hears exactly what a visitor hears (the real engine in the audio worklet, the real
 * catalog, each system's tables downloaded on demand: ADR 0032; `play()` waits for them).
 * A patch that waits for keys is played the audit's key phrase (phrase.ts), bar after bar.
 *
 * With `?mute` in the address the bridge sends silence to the speakers (the engine runs).
 *
 * Note: loading a patch into the store also saves it as the editor's current patch, as
 * opening a preset does.
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { play, sendNote, stop } from "../audio/engineBridge.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { PHRASE, PHRASE_BAR_SECONDS } from "./phrase.ts";

/** setTimeout handles of the phrase in flight (cleared on stop). */
let timers: ReturnType<typeof setTimeout>[] = [];
/** The keys down now, per Keyboard box, so that a stop never leaves one hanging. */
const held = new Set<string>();
let keyboards: string[] = [];

function clearPhrase(): void {
  for (const t of timers) clearTimeout(t);
  timers = [];
  for (const k of held) {
    const [id, note] = k.split("|");
    sendNote("noteOff", id!, Number(note));
  }
  held.clear();
}

function key(type: "noteOn" | "noteOff", note: number): void {
  for (const id of keyboards) {
    sendNote(type, id, note);
    if (type === "noteOn") held.add(`${id}|${note}`);
    else held.delete(`${id}|${note}`);
  }
}

/** Schedule one bar of the phrase, and the next bar at its end. */
function bar(): void {
  for (const p of PHRASE) {
    timers.push(setTimeout(() => key("noteOn", p.note), p.on * 1000));
    timers.push(setTimeout(() => key("noteOff", p.note), p.off * 1000));
  }
  timers.push(setTimeout(bar, PHRASE_BAR_SECONDS * 1000));
}

/** Load `patch` and play it (call it from a click or a key press: browsers need one). */
export async function playPatch(patch: PatchDocument, withKeys: boolean): Promise<void> {
  clearPhrase();
  // structuredClone: a deep copy (like Python's copy.deepcopy), so the bundled patch is
  // never edited by the store.
  usePatchStore.getState().load(structuredClone(patch));
  await play(); // waits for the patch's systems, then loads it into the worklet
  keyboards = withKeys
    ? (patch.blocks ?? []).filter((b) => b.type === "keyboard").map((b) => b.id)
    : [];
  if (keyboards.length > 0) bar();
}

export function stopPatch(): void {
  clearPhrase();
  keyboards = [];
  stop();
}
