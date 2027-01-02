/** Previous, next or a random preset. The sound goes on if it was on; it never starts it. */

import { presetOf } from "../pad/presetOf.ts";
import { loadPreset } from "../presets/actions.ts";
import { PRESETS } from "../presets/catalog.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { type Step, stepIndex } from "./browse.ts";

export function go(step: Step): void {
  // Also after a reload, when the preset is known only by its sound.
  const { doc, source } = usePatchStore.getState();
  const here = presetOf(doc, source)?.id;
  const at = PRESETS.findIndex((p) => p.id === here);
  const next = PRESETS[stepIndex(at, PRESETS.length, step, Math.random)];
  if (next !== undefined) loadPreset(next, false);
}
