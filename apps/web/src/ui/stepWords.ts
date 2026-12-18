/** The word for each state of keeping step (ADR 0041), for the voice's face and the lesson's tongue. */

import type { StepState } from "./mutual.ts";
import { cs } from "./strings-coupling.ts";

/** The word for a state (the lamp beside it says the same thing in light). */
export function stateWord(s: StepState): string {
  switch (s) {
    case "free":
      return cs.free;
    case "inStep":
      return cs.inStep;
    case "copying":
      return cs.copying;
    case "silent":
      return cs.silent;
    case "none":
      return cs.noSignal;
  }
}
