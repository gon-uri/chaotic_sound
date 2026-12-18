/** Every lesson, by id (the list in ../catalog.ts gives their order, titles and lengths). */

import type { Lesson } from "../format.ts";
import { chaosOrNoise } from "./chaosOrNoise.ts";
import { inTune } from "./inTune.ts";
import { order } from "./order.ts";
import { section } from "./section.ts";
import { twoBecomeOne } from "./twoBecomeOne.ts";
import { whatIsChaos } from "./whatIsChaos.ts";

export const LESSONS: Readonly<Record<string, Lesson>> = {
  [whatIsChaos.id]: whatIsChaos,
  [inTune.id]: inTune,
  [section.id]: section,
  [order.id]: order,
  [twoBecomeOne.id]: twoBecomeOne,
  [chaosOrNoise.id]: chaosOrNoise,
};
