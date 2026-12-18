/**
 * Every teacher's plan, by lesson id, and the course (English: the source). The Spanish words
 * are in index.es.ts, a file of their own that only a Spanish reader downloads.
 */

import type { TeachPlan } from "../format.ts";
import { plan as chaosOrNoise } from "./chaosOrNoise.ts";
import { plan as huygensClocks } from "./huygensClocks.ts";
import { plan as inTune } from "./inTune.ts";
import { plan as neuron } from "./neuron.ts";
import { plan as order } from "./order.ts";
import { plan as roadToChaos } from "./roadToChaos.ts";
import { plan as section } from "./section.ts";
import { plan as twoBecomeOne } from "./twoBecomeOne.ts";
import { plan as whatIsChaos } from "./whatIsChaos.ts";

export { course } from "./course.ts";

/** A new plan is one line here (docs/design/teaching.md). */
export const EN_PLANS: Readonly<Record<string, TeachPlan>> = {
  [whatIsChaos.lesson]: whatIsChaos,
  [inTune.lesson]: inTune,
  [section.lesson]: section,
  [order.lesson]: order,
  [twoBecomeOne.lesson]: twoBecomeOne,
  [chaosOrNoise.lesson]: chaosOrNoise,
  [roadToChaos.lesson]: roadToChaos,
  // ADR 0041.
  [huygensClocks.lesson]: huygensClocks,
  [neuron.lesson]: neuron,
};
