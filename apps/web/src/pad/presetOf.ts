/**
 * Which preset is this patch? The one it was loaded from, also after changes; and when nobody
 * knows where it came from (a reload of the page, a shared link), the preset that sounds the
 * same. So the same sound answers the finger in the same way every time.
 */

import { normalizePatch, type PatchDocument } from "@chaotic-sound/engine";
import { soundText } from "../nowplaying/browse.ts";
import { PRESETS, type Preset } from "../presets/catalog.ts";
import type { usePatchStore } from "../store/patchStore.ts";

type Source = ReturnType<typeof usePatchStore.getState>["source"];

/** Every preset by its sound, made the first time it is needed. */
let bySound: Map<string, Preset> | null = null;

export function presetOf(doc: PatchDocument, source: Source): Preset | undefined {
  if (source?.kind === "preset") return PRESETS.find((p) => p.id === source.id);
  bySound ??= new Map(PRESETS.map((p) => [soundText(normalizePatch(p.patch)), p]));
  return bySound.get(soundText(doc));
}
