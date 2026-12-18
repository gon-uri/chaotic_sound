/**
 * Playing a patch in the booth (ADR 0036): the editor's own store and audio bridge, so the
 * owner hears exactly what a visitor hears (the real engine in the audio worklet, the real
 * catalog). The order of the steps (systems first, then load, then play; never the
 * previous patch) is in sequence.ts. A patch that waits for keys is played the audit's key
 * phrase (phrase.ts), bar after bar.
 *
 * With `?mute` in the address the bridge sends silence to the speakers (the engine runs).
 *
 * Note: loading a patch into the store also saves it as the editor's current patch, as
 * opening a preset does.
 *
 * `useBoothPlayer` is a small Zustand store (a shared value that React components can
 * watch): which patch was asked for, whether it is still loading, which one sounds, and the
 * last failure.
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { create } from "zustand";
import { play, sendNote, stop, useAudioStore } from "../audio/engineBridge.ts";
import { isLoaded, loadSystems, systemsOf } from "../store/catalog.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { systemLabel } from "../store/strings.ts";
import { PHRASE, PHRASE_BAR_SECONDS } from "./phrase.ts";
import { makeSequencer } from "./sequence.ts";

export interface BoothPlayerState {
  /** The key of the patch last asked for (null after Stop). */
  asked: string | null;
  /** True while its systems download and the audio starts. */
  loading: boolean;
  /** The key of the patch that sounds now (null: silent). */
  sounding: string | null;
  /** Why the last request could not play. */
  error: string | null;
}

export const useBoothPlayer = create<BoothPlayerState>(() => ({
  asked: null,
  loading: false,
  sounding: null,
  error: null,
}));

// The sound can stop without the booth asking (the audio reported an error): then nothing
// sounds any more.
useAudioStore.subscribe((s) => {
  if (!s.playing && useBoothPlayer.getState().sounding !== null) {
    useBoothPlayer.setState({ sounding: null });
  }
});

const sequencer = makeSequencer({
  systemsOf,
  loadSystems: (names) => loadSystems(names),
  isLoaded,
  label: systemLabel,
  load: (doc) => usePatchStore.getState().load(doc),
  loads: () => usePatchStore.getState().loads,
  storeError: () => usePatchStore.getState().error,
  play,
  stop,
  playing: () => useAudioStore.getState().playing,
  audioError: () => useAudioStore.getState().error,
});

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
  keyboards = [];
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

/**
 * Load the patch `key` and play it (call it from a click or a key press: browsers need
 * one). It never sounds another patch: see sequence.ts.
 */
export async function playPatch(
  key: string,
  patch: PatchDocument,
  withKeys: boolean,
): Promise<void> {
  clearPhrase();
  useBoothPlayer.setState({ asked: key, loading: true, sounding: null, error: null });
  const outcome = await sequencer.play(patch);
  if (outcome.kind === "superseded") return; // the newer request sets the state
  if (outcome.kind === "failed") {
    useBoothPlayer.setState({ loading: false, sounding: null, error: outcome.message });
    return;
  }
  useBoothPlayer.setState({ loading: false, sounding: key, error: null });
  keyboards = withKeys
    ? (patch.blocks ?? []).filter((b) => b.type === "keyboard").map((b) => b.id)
    : [];
  if (keyboards.length > 0) bar();
}

export function stopPatch(): void {
  clearPhrase();
  sequencer.cancel();
  useBoothPlayer.setState({ asked: null, loading: false, sounding: null });
}
