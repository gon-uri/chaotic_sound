/** Previous, next or a random preset. The sound goes on if it was on; it never starts it. */

import { loadPreset } from "../presets/actions.ts";
import { PRESETS } from "../presets/catalog.ts";
import { usePatchStore } from "../store/patchStore.ts";
import { type Step, stepIndex } from "./browse.ts";

export function go(step: Step): void {
  const source = usePatchStore.getState().source;
  const at = source?.kind === "preset" ? PRESETS.findIndex((p) => p.id === source.id) : -1;
  const next = PRESETS[stepIndex(at, PRESETS.length, step, Math.random)];
  if (next !== undefined) loadPreset(next, false);
}
