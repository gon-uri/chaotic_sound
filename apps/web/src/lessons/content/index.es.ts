/** Spanish for every lesson, by lesson id (the lesson files' own `id`). Types only. */

import type { LessonText } from "../../i18n/pack.ts";
import { chaosOrNoise } from "./chaosOrNoise.es.ts";
import { huygensClocks } from "./huygensClocks.es.ts";
import { inTune } from "./inTune.es.ts";
import { neuron } from "./neuron.es.ts";
import { order } from "./order.es.ts";
import { roadToChaos } from "./roadToChaos.es.ts";
import { section } from "./section.es.ts";
import { twoBecomeOne } from "./twoBecomeOne.es.ts";
import { whatIsChaos } from "./whatIsChaos.es.ts";

export const lessons: Readonly<Record<string, LessonText>> = {
  "what-is-chaos": whatIsChaos,
  "in-tune": inTune,
  section,
  order,
  "two-become-one": twoBecomeOne,
  "chaos-or-noise": chaosOrNoise,
  "road-to-chaos": roadToChaos,
  // ADR 0041: mutual coupling.
  "huygens-clocks": huygensClocks,
  neuron,
};
