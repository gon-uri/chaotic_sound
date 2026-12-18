/** Every lesson, by id (the list in ../catalog.ts gives their order, titles and lengths). */

import { deferred, PACK } from "../../i18n/index.ts";
import type { Lesson } from "../format.ts";
import { localizeLesson } from "../localize.ts";
import { chaosOrNoise } from "./chaosOrNoise.ts";
import { huygensClocks } from "./huygensClocks.ts";
import { inTune } from "./inTune.ts";
import { neuron } from "./neuron.ts";
import { order } from "./order.ts";
import { roadToChaos } from "./roadToChaos.ts";
import { section } from "./section.ts";
import { twoBecomeOne } from "./twoBecomeOne.ts";
import { whatIsChaos } from "./whatIsChaos.ts";

/** Every lesson in English, by id (the source; the tests check these). */
export const EN_LESSONS: Readonly<Record<string, Lesson>> = {
  [whatIsChaos.id]: whatIsChaos,
  [inTune.id]: inTune,
  [section.id]: section,
  [order.id]: order,
  [twoBecomeOne.id]: twoBecomeOne,
  [chaosOrNoise.id]: chaosOrNoise,
  [roadToChaos.id]: roadToChaos,
  // ADR 0041: mutual coupling.
  [huygensClocks.id]: huygensClocks,
  [neuron.id]: neuron,
};

/** Every lesson in the reader's language (localize.ts; English for a lesson the pack lacks). */
export const LESSONS: Readonly<Record<string, Lesson>> = deferred(
  EN_LESSONS,
  () =>
    Object.fromEntries(
      Object.entries(EN_LESSONS).map(([id, l]) => [id, localizeLesson(l, PACK?.lessons[id])]),
    ),
  "lessons",
);
