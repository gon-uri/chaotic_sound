/**
 * The section plane of a Chaos box on stage: which variables its orbit is drawn in (where the
 * plane stands: ui/sectionValue.ts). The same choices as its screen in the editor (ui/screens/ChaosScreen.tsx),
 * so the visitor recognizes the box.
 */

import { getSystem } from "@chaotic-sound/engine";
import { chaosView, viewOf } from "../ui/projection.ts";
import type { Axes } from "./bounds.ts";
import type { Voice } from "./voices.ts";

/**
 * Which variables a box draws, as on its own screen. A view that never turns (sway 0:
 * Duffing, whose third variable is the phase of its drive) is drawn flat.
 */
export function axesFor(voice: Pick<Voice, "system" | "section">, dim: number): Axes {
  const system = voice.system ?? "";
  const v = voice.section === null ? viewOf(system) : chaosView(system, voice.section);
  const flat = dim < 3 || v.sway === 0;
  return { across: v.across, up: v.up, depth: flat ? -1 : v.depth };
}

/** Which of the drawn directions (0 across, 1 up, 2 depth) shows variable `index`, or -1. */
export function directionOf(axes: Axes, index: number): number {
  return [axes.across, axes.up, axes.depth].indexOf(index);
}

/** Which drawn direction is a phase, which jumps from 2π to 0 (-1: none). */
export function phaseDirection(system: string | null, axes: Axes): number {
  try {
    const phases = system === null ? [] : getSystem(system).phaseIndices;
    return [axes.across, axes.up, axes.depth].findIndex((i) => phases.includes(i));
  } catch {
    return -1; // an unknown system
  }
}
