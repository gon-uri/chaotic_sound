/** Loading a preset into the editor, and optionally starting the sound. */

import { play } from "../audio/engineBridge.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { announce } from "../touch/announce.tsx";
import { COARSE_QUERY, matches } from "../touch/layout.ts";
import type { Preset } from "./catalog.ts";
import { ps } from "./strings.ts";

/**
 * Load `preset` (a copy: the bundled patch is never edited) and tell a screen reader what to try. With
 * `andPlay`, start the sound too: call it only from a click or a key press, because browsers
 * let a page start audio only in answer to the visitor (a "user gesture").
 */
export function loadPreset(preset: Preset, andPlay: boolean): boolean {
  // A message of an earlier try (a failed download) is over; below, `error` is about this one.
  usePatchStore.getState().clearError();
  // structuredClone makes a deep copy, like Python's copy.deepcopy.
  usePatchStore.getState().load(structuredClone(preset.patch), { kind: "preset", id: preset.id });
  if (usePatchStore.getState().error !== null) return false;
  if (andPlay) void play();
  // The now-playing card shows this (nowplaying/Card.tsx); a screen reader hears it.
  announce(ps.loaded(preset.title, matches(COARSE_QUERY) ? preset.tryTouch : preset.tryThis));
  return true;
}
