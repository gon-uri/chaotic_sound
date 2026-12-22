/** Loading a preset into the editor, and optionally starting the sound. */

import { play } from "../audio/engineBridge.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { useUiStore } from "../store/uiStore.ts";
import type { Preset } from "./catalog.ts";
import { ps } from "./strings.ts";

/**
 * Load `preset` (a copy: the bundled patch is never edited) and say what to try. With
 * `andPlay`, start the sound too: call it only from a click or a key press, because browsers
 * let a page start audio only in answer to the visitor (a "user gesture").
 */
export function loadPreset(preset: Preset, andPlay: boolean): boolean {
  // structuredClone makes a deep copy, like Python's copy.deepcopy.
  usePatchStore.getState().load(structuredClone(preset.patch), { kind: "preset", id: preset.id });
  if (usePatchStore.getState().error !== null) return false;
  if (andPlay) void play();
  useUiStore.getState().notify(ps.loaded(preset.title, preset.tryThis));
  return true;
}
