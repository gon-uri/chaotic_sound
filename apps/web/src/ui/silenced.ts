/**
 * Which boxes are silent by choice (muted, or another voice is soloed), for drawing code that
 * asks many times per frame. The answer is computed again only when the patch or the solo
 * changes. (The level in a probe is measured before the mute, so it cannot tell.)
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { useEditorStore } from "../editor/editorStore.ts";
import { effectiveMutes } from "../editor/mutes.ts";
import { usePatchStore } from "../store/patchStore.ts";

let lastDoc: PatchDocument | null = null;
let lastSolo: ReadonlySet<string> | null = null;
let silenced: ReadonlySet<string> = new Set();

function silencedBoxes(doc: PatchDocument, solo: ReadonlySet<string>): ReadonlySet<string> {
  if (doc !== lastDoc || solo !== lastSolo) {
    silenced = effectiveMutes(doc, solo);
    lastDoc = doc;
    lastSolo = solo;
  }
  return silenced;
}

/** Is this box silent now? For animation frames. */
export function isSilenced(id: string): boolean {
  return silencedBoxes(usePatchStore.getState().doc, useEditorStore.getState().solo).has(id);
}

/** The same as a React hook: the component renders again when the answer changes. */
export function useSilenced(id: string): boolean {
  const solo = useEditorStore((s) => s.solo);
  return usePatchStore((s) => silencedBoxes(s.doc, solo).has(id));
}
