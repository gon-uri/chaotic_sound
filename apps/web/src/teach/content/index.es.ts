/**
 * Every Spanish word of the teachers' page (plans, course, the page's own strings): one file
 * of its own, which only a Spanish reader downloads (TeachPage.tsx `loadTeachWords`).
 */

import { strings } from "../strings.es.ts";
import { plan as chaosOrNoise } from "./chaosOrNoise.es.ts";
import { course } from "./course.es.ts";
import { plan as huygensClocks } from "./huygensClocks.es.ts";
import { plan as inTune } from "./inTune.es.ts";
import { plan as neuron } from "./neuron.es.ts";
import { plan as order } from "./order.es.ts";
import { plan as roadToChaos } from "./roadToChaos.es.ts";
import { plan as section } from "./section.es.ts";
import { plan as twoBecomeOne } from "./twoBecomeOne.es.ts";
import { plan as whatIsChaos } from "./whatIsChaos.es.ts";

/** By lesson id (a missing one fails test/teach.test.ts). */
export const plans = {
  "what-is-chaos": whatIsChaos,
  "in-tune": inTune,
  section,
  order,
  "two-become-one": twoBecomeOne,
  "chaos-or-noise": chaosOrNoise,
  "road-to-chaos": roadToChaos,
  // ADR 0041.
  "huygens-clocks": huygensClocks,
  neuron,
};

export { course, strings };
