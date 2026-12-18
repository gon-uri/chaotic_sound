/**
 * The language mechanism (ADR 0030). Every strings file builds its table with `localized`:
 *
 *   const en = { play: "Play", … } as const;          // the English source
 *   export const t = localized(en, "app");             // what components import
 *
 * and its translation sits beside it (strings.es.ts), typed against the English table, so a
 * missing or misspelled key is a compile error. All the Spanish tables are gathered in one
 * "pack" (es.ts), a separate file of the build that only Spanish readers download.
 *
 * When: the entry point (main.tsx) calls `loadLanguage()` and draws the app only when it is
 * done. The tables themselves are built at their first read (see `localized`), which is
 * after that: so the first paint is already in the reader's language.
 *
 * Rule for the pack's files: they may import TYPES from the app, never values (an
 * `import type` is erased at build time). A value import would pull app code into the pack,
 * or the pack into the app's first load. test/i18n.test.ts checks this.
 */

import { detectLanguage, type Lang } from "./language.ts";
// `import type`: only the type of the pack, so the pack itself is not pulled into this file.
import type { Pack } from "./pack.ts";
import { overlay } from "./shape.ts";

/** The language of this page, fixed for its whole life (switching reloads the page). */
export const LANG: Lang = detectLanguage();

/**
 * How to fetch each language's pack. `import("./es.ts")` (a function call, not a statement)
 * is a "dynamic import": the build makes es.ts and everything only it imports a separate
 * file, fetched when the call runs. A third language adds one line here.
 */
const PACKS: Readonly<Record<Exclude<Lang, "en">, () => Promise<{ PACK: Pack }>>> = {
  es: () => import("./es.ts"),
};

/**
 * The pack of this page's language: null for English, before `loadLanguage` is done, or if
 * it failed to load. `export let`: a module that imports it sees it change (an ES module
 * export is a live view of the variable, not a copy taken at import time).
 */
export let PACK: Pack | null = null;
/** The language the texts are really in (English until the pack is here, or if it fails). */
export let TEXT_LANG: Lang = "en";
/** Is the language settled? English is at once; another language once its pack loaded. */
let settled = LANG === "en";

/** Fetch this page's pack (nothing for English). main.tsx awaits it before drawing. */
export async function loadLanguage(): Promise<void> {
  if (LANG !== "en") {
    try {
      PACK = (await PACKS[LANG]()).PACK;
      TEXT_LANG = LANG;
    } catch {
      // Offline before the pack was ever cached, or a failed fetch: English is complete.
    }
  }
  settled = true;
  // <html lang> tells screen readers and the browser's hyphenation which language to use.
  if (typeof document !== "undefined") document.documentElement.lang = TEXT_LANG;
}

/**
 * A strings table in the reader's language: the English table `en` with the pack's part
 * `part` put over it (shape.ts `overlay`). Components use it exactly as before (`t.play`).
 */
export function localized<T extends object>(en: T, part: keyof Pack): T {
  return deferred(en, () => (PACK === null ? en : overlay(en, PACK[part])), part);
}

/**
 * An object (or list) made from the texts, built at its first read once the language is
 * settled, and stored. It reads as the object itself.
 *
 * Why: a module runs when it is first imported, which for the app's own code is before
 * main.tsx has the pack (the app's code is imported up front, in one file). So a table
 * cannot be merged when its module runs. A `Proxy` is an object that answers each property
 * read with a function (like Python's `__getattr__`): the first read after the pack arrived
 * builds the table, and every read returns from it. A read before that (code that runs at
 * import time) gets English and, in another language, is reported as an error (the Spanish
 * end-to-end tests fail on it), so it cannot go unseen.
 */
export function deferred<T extends object>(en: T, make: () => T, name = "text"): T {
  let table: T | null = null;
  const current = (): T => {
    if (table !== null) return table;
    if (!settled) {
      console.error(`i18n: "${name}" was read before the language pack loaded`);
      return en;
    }
    table = make();
    return table;
  };
  // Each "trap" answers one kind of question about the object from the current table.
  return new Proxy(en, {
    get: (_target, key) => Reflect.get(current(), key),
    has: (_target, key) => Reflect.has(current(), key),
    ownKeys: () => Reflect.ownKeys(current()),
    getOwnPropertyDescriptor: (_target, key) => Reflect.getOwnPropertyDescriptor(current(), key),
  });
}

/** "12 345" in Spanish, "12,345" in English: whole numbers in sentences. */
export function formatInteger(n: number): string {
  const s = Math.round(n).toLocaleString("en");
  // Spanish: a comma is a decimal mark, so group thousands with a narrow no-break space.
  return TEXT_LANG === "es" ? s.replace(/,/g, " ") : s;
}
