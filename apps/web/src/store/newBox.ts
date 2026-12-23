/**
 * What the editor writes into a box a visitor adds (ADR 0049). The defaults of the spec stay
 * as they are, so old patches sound the same; a new box starts where it does something you
 * can hear. The values are written into the patch explicitly.
 */

import {
  BLOCK_SPECS,
  type BlockType,
  filterCutoffControl,
  type ParamValue,
} from "@chaotic-sound/engine";

/** A new Filter's cut-off in hertz: the spec's 1262 Hz removes almost nothing from a voice. */
export const NEW_FILTER_HZ = 450;

export function startParams(type: BlockType): Record<string, ParamValue> {
  if (type === "filter") {
    // The knob position, to three decimals (finer than a knob step).
    return { cutoff: Math.round(filterCutoffControl(NEW_FILTER_HZ) * 1000) / 1000 };
  }
  if (type === "sum") {
    // Keeps its level as cables are added, in engines whose Sum has the `law` setting.
    const law = (BLOCK_SPECS.sum.params as Readonly<Record<string, unknown>>).law as
      | { readonly values?: readonly unknown[] }
      | undefined;
    if (law?.values?.includes("even")) return { law: "even" };
  }
  return {};
}
