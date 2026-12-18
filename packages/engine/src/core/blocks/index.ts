/** Block factory: patch-JSON `type` → runtime block. */

import type { BlockJson, ParamValue } from "../patch.ts";
import type { BlockContext, BlockRuntime } from "./block.ts";
import { Chaos } from "./chaos.ts";
import { Delay } from "./delay.ts";
import { Dynamical } from "./dynamical.ts";
import { Envelope } from "./envelope.ts";
import { Filter } from "./filter.ts";
import { Keyboard } from "./keyboard.ts";
import { ControlSum, Output, Sum } from "./mixers.ts";
import { Modulator } from "./modulator.ts";
import { Noise } from "./noise.ts";
import { Quantizer } from "./quantizer.ts";
import { Reverb } from "./reverb.ts";
import { RingMod } from "./ringmod.ts";
import { SampleHold } from "./sample-hold.ts";

export type { BlockContext, BlockRuntime, PortSignal } from "./block.ts";
export { CHAOS_VARIABLES, Chaos } from "./chaos.ts";
export { Delay } from "./delay.ts";
export { Dynamical, seededInitialState } from "./dynamical.ts";
export { Envelope } from "./envelope.ts";
export { Filter } from "./filter.ts";
export { Keyboard } from "./keyboard.ts";
export { ControlSum, Output, Sum } from "./mixers.ts";
export { Modulator, shapeValue } from "./modulator.ts";
export { Noise } from "./noise.ts";
export { Quantizer } from "./quantizer.ts";
export { Reverb } from "./reverb.ts";
export { RingMod } from "./ringmod.ts";
export { SampleHold } from "./sample-hold.ts";

/** Create the runtime block for a (validated) block entry. */
export function createBlock(b: BlockJson, ctx: BlockContext): BlockRuntime {
  const params = (b.params ?? {}) as Record<string, ParamValue>;
  switch (b.type) {
    case "modulator":
      return new Modulator(b.id, params, ctx);
    case "dynamical":
      return new Dynamical(b.id, params, ctx);
    case "sum":
      return new Sum(b.id, params, ctx);
    case "control_sum":
      return new ControlSum(b.id, params, ctx);
    case "output":
      return new Output(b.id, params, ctx);
    case "filter":
      return new Filter(b.id, params, ctx);
    case "delay":
      return new Delay(b.id, params, ctx);
    case "reverb":
      return new Reverb(b.id, params, ctx);
    case "keyboard":
      return new Keyboard(b.id, params, ctx);
    case "envelope":
      return new Envelope(b.id, params, ctx);
    case "chaos":
      return new Chaos(b.id, params, ctx);
    case "sample_hold":
      return new SampleHold(b.id, params, ctx);
    case "quantizer":
      return new Quantizer(b.id, params, ctx);
    case "noise":
      return new Noise(b.id, params, ctx);
    case "ringmod":
      return new RingMod(b.id, params, ctx);
  }
}
