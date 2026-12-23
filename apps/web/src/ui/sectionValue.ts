/** Where the section plane of a Chaos box stands, for its own screen and for the Stage. */

import { chaosValue, getSystem } from "@chaotic-sound/engine";
import { catalog } from "../store/catalog.ts";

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
