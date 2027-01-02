/**
 * The pads written for the presets, by preset id. Three files only so that several people can
 * work on them at once. A preset without an entry gets the automatic pad (plan.ts).
 */

import type { PadSpec } from "../plan.ts";
import { PADS_A } from "./a.ts";
import { PADS_B } from "./b.ts";
import { PADS_C } from "./c.ts";

export const PAD_SPECS: Readonly<Record<string, PadSpec>> = { ...PADS_A, ...PADS_B, ...PADS_C };
