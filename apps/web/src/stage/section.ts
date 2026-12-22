/**
 * The section plane of a Chaos box on stage: which variables its orbit is drawn in, and where
 * the plane stands. The same choices as its screen in the editor (ui/screens/ChaosScreen.tsx),
 * so the visitor recognizes the box.
 */

import { chaosValue, getSystem } from "@chaotic-sound/engine";
import { catalog } from "../store/catalog.ts";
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

/** The watched variable's own value at the threshold (needs the system's tables), or null. */
export function sectionValue(
  system: string,
  section: number,
  u: number,
  threshold: number,
): number | null {
  try {
    const sys = getSystem(system);
    if (sys.phaseIndices.includes(section)) return threshold * 2 * Math.PI;
    const entry = catalog.get(system);
    const v = sys.variables[section]!;
    return chaosValue(threshold, entry.mean(v, u), entry.peak(v, u));
  } catch {
    return null; // unknown, or not downloaded yet
  }
}
