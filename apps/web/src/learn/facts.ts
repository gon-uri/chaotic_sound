/**
 * The fact cards and "Try it" experiments (docs/systems/facts.json), typed, and what an
 * experiment does to a box. Pure: the exhibit calls `experimentChanges` and applies the
 * result to the patch store.
 */

import type { CatalogEntry } from "@chaotic-sound/engine";
import factsJson from "../../../../docs/systems/facts.json";

export interface FactNumber {
  value: string;
  label: string;
  refs?: number[];
  section?: string;
}

export interface ExperimentSet {
  /** The knob's parameter, in the system's units. */
  p?: number;
  tonality?: number;
  pitch_lock?: boolean;
  observable?: string;
}

export interface Experiment {
  id: string;
  label: string;
  text: string;
  /** A sound claim not yet checked by listening (the page calls it a hypothesis). */
  prediction?: string;
  refs?: number[];
  section?: string;
  set?: ExperimentSet;
  /** Sweep the knob over its whole range in this many seconds. */
  sweep?: number;
}

export interface SystemFacts {
  who: string;
  year: number;
  field: string;
  summary: string;
  summaryRefs: number[];
  /** Whose value the catalog's `p_reference` is ("Lorenz 1963", "dysts"). */
  referenceLabel: string;
  numbers: FactNumber[];
  experiments: Experiment[];
}

// A JSON import is typed by its literal shape; `as` tells TypeScript the intended type.
const ALL = (factsJson as unknown as { systems: Record<string, SystemFacts> }).systems;

export function factsFor(system: string): SystemFacts | null {
  return ALL[system] ?? null;
}

/** Knob position of a parameter value (may fall outside [0, 1]). */
export function knobOf(entry: CatalogEntry, p: number): number {
  return (p - entry.pMin) / (entry.pMax - entry.pMin);
}

/** True when the value can be reached with the knob. */
export function onKnob(entry: CatalogEntry, p: number): boolean {
  const u = knobOf(entry, p);
  return u >= 0 && u <= 1;
}

/** The box parameters an experiment sets (`param` as a knob position). */
export function experimentChanges(
  entry: CatalogEntry,
  exp: Experiment,
): Record<string, number | string | boolean> {
  const out: Record<string, number | string | boolean> = {};
  const s = exp.set ?? {};
  if (s.p !== undefined && onKnob(entry, s.p)) out.param = knobOf(entry, s.p);
  if (s.tonality !== undefined) out.tonality = s.tonality;
  if (s.pitch_lock !== undefined) out.pitch_lock = s.pitch_lock;
  if (s.observable !== undefined) out.observable = s.observable;
  return out;
}

/** Number of words, for the "at most 40 words" rule of a summary. */
export function wordCount(text: string): number {
  return text.split(/\s+/).filter((w) => w.length > 0).length;
}
