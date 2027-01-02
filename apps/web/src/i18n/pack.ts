/**
 * What a language pack holds (ADR 0030): one translated table per strings file, and the
 * texts that live in data (presets, lessons, system names). Every pack (es.ts, and a future
 * fr.ts…) is declared with this type, so a part a pack forgets is a compile error.
 *
 * Only types here (`import type`, `interface`): this file adds nothing to the build.
 */

import type { ExportStrings } from "../audio/strings.ts";
import type { EditingStrings } from "../editor/strings.ts";
import type { GuardStrings } from "../guard/strings.ts";
import type { LearnStrings } from "../learn/strings.ts";
import type { LessonMenuStrings } from "../lessons/strings.ts";
import type { RailStrings } from "../lessons/strings-rail.ts";
import type { NowPlayingStrings } from "../nowplaying/strings.ts";
import type { PadStrings } from "../pad/strings.ts";
import type { Tag } from "../presets/meta.ts";
import type { PresetStrings } from "../presets/strings.ts";
import type { PwaStrings } from "../pwa/strings.ts";
import type { RouteStrings } from "../route/strings.ts";
import type { ShareStrings } from "../share/strings.ts";
import type { StageStrings } from "../stage/strings.ts";
import type { CatalogStrings } from "../store/strings.ts";
import type { AppStrings } from "../strings.ts";
import type { TouchStrings } from "../touch/strings.ts";
import type { CouplingStrings } from "../ui/strings-coupling.ts";
import type { WelcomeStrings } from "../welcome/strings.ts";
import type { Shape } from "./shape.ts";
import type { MoreStrings } from "./strings.ts";

/** A preset's words (presets/meta.ts), by preset id (its file name). */
export interface PresetText {
  readonly title: string;
  readonly description: string;
  readonly tryThis: string;
  /** Present exactly when the English entry has them (test/i18n.test.ts). */
  readonly tryTouch?: string;
  readonly more?: string;
}

/** A lesson's entry in the menu (lessons/catalog.ts), by lesson id. */
export interface LessonListText {
  readonly title: string;
  readonly promise: string;
}

/**
 * A lesson step's words, by step id. Each field is there when the English step has it
 * (test/i18n.test.ts checks that): `button` is the step button's label, `choice` the answers
 * in order, `maps` the titles of a `returnMaps` picture in order.
 */
export interface StepText {
  readonly text: string;
  readonly after?: string;
  readonly button?: string;
  readonly choice?: readonly { readonly label: string; readonly reply: string }[];
  readonly maps?: readonly string[];
}

/** A whole lesson's words (lessons/content/*.ts). */
export interface LessonText {
  readonly learned: string;
  readonly steps: Readonly<Record<string, StepText>>;
}

export interface Pack {
  // One part per strings file.
  readonly app: Shape<AppStrings>;
  readonly coupling: Shape<CouplingStrings>;
  readonly route: Shape<RouteStrings>;
  readonly learn: Shape<LearnStrings>;
  readonly touch: Shape<TouchStrings>;
  readonly welcome: Shape<WelcomeStrings>;
  readonly pwa: Shape<PwaStrings>;
  readonly exporting: Shape<ExportStrings>;
  readonly guard: Shape<GuardStrings>;
  readonly lessonMenu: Shape<LessonMenuStrings>;
  readonly rail: Shape<RailStrings>;
  readonly stage: Shape<StageStrings>;
  readonly nowPlaying: Shape<NowPlayingStrings>;
  readonly pad: Shape<PadStrings>;
  readonly presetUi: Shape<PresetStrings>;
  readonly share: Shape<ShareStrings>;
  readonly more: Shape<MoreStrings>;
  readonly catalog: Shape<CatalogStrings>;
  readonly editing: Shape<EditingStrings>;
  // Texts that live in data. Keyed by id: an id a pack does not know shows in English, so a
  // preset, lesson or system added later still shows (test/i18n.test.ts lists the gaps).
  readonly presets: Readonly<Record<string, PresetText>>;
  /** Every tag (a `Record` over the `Tag` union: a new tag is a compile error here). */
  readonly tags: Readonly<Record<Tag, string>>;
  readonly lessonList: Readonly<Record<string, LessonListText>>;
  readonly lessons: Readonly<Record<string, LessonText>>;
  /** System names by catalog name, and their short forms for narrow places. */
  readonly systems: Readonly<Record<string, string>>;
  readonly systemsShort: Readonly<Record<string, string>>;
}
