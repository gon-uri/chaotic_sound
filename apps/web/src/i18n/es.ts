/**
 * The Spanish pack (ADR 0030): every Spanish table, gathered. The build makes this file, and
 * the files it imports, a separate chunk that only Spanish readers fetch (i18n/index.ts).
 *
 * Rule: this file and the files it imports may import values only from other `*.es.ts`
 * files; from the app, types only (test/i18n.test.ts checks it).
 */

import { exporting } from "../audio/strings.es.ts";
import { editing } from "../editor/strings.es.ts";
import { guard } from "../guard/strings.es.ts";
import { learn } from "../learn/strings.es.ts";
import { lessonList } from "../lessons/catalog.es.ts";
import { lessons } from "../lessons/content/index.es.ts";
import { lessonMenu } from "../lessons/strings.es.ts";
import { rail } from "../lessons/strings-rail.es.ts";
import { nowPlaying } from "../nowplaying/strings.es.ts";
import { pad } from "../pad/strings.es.ts";
import { presets, tags } from "../presets/meta.es.ts";
import { presetUi } from "../presets/strings.es.ts";
import { pwa } from "../pwa/strings.es.ts";
import { route } from "../route/strings.es.ts";
import { share } from "../share/strings.es.ts";
import { stage } from "../stage/strings.es.ts";
import { catalog } from "../store/strings.es.ts";
import { app } from "../strings.es.ts";
import { touch } from "../touch/strings.es.ts";
import { coupling } from "../ui/strings-coupling.es.ts";
import { welcome } from "../welcome/strings.es.ts";
import type { Pack } from "./pack.ts";
import { more } from "./strings.es.ts";

/**
 * System names that change in Spanish (catalog name → name). Proper names stay as they are,
 * so only descriptions are here; a system missing here shows its catalog name.
 */
const systems: Readonly<Record<string, string>> = {
  rikitake: "Dinamo de Rikitake",
  duffing: "Duffing (forzado)",
  sprottjerk: "Jerk de Sprott",
  hindmarshrose: "Neurona de Hindmarsh–Rose",
};

/** Short forms where the first word of the name would not do ("Sprott's"). */
const systemsShort: Readonly<Record<string, string>> = {
  sprottjerk: "Sprott",
  hindmarshrose: "Hindmarsh–Rose",
};

export const PACK: Pack = {
  app,
  coupling,
  route,
  learn,
  touch,
  welcome,
  pwa,
  exporting,
  guard,
  lessonMenu,
  rail,
  stage,
  nowPlaying,
  pad,
  presetUi,
  share,
  more,
  catalog,
  editing,
  presets,
  tags,
  lessonList,
  lessons,
  systems,
  systemsShort,
};
