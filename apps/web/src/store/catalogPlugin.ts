/// <reference types="node" />
/**
 * BUILD-TIME code (it runs in Node, inside Vite and Vitest; the app never imports it).
 *
 * A Vite plugin that splits the system catalog (`catalog/systems.json`, 0.5 MB) in two, so
 * the first load does not carry its tables (ADR 0032):
 *
 * - `virtual:catalog-index`: the small facts every page needs at once (each system's
 *   parameter, its range and defaults), the toolbar's mark, and one loader per system.
 *   It is part of the first load: about 0.3 kB per system after gzip.
 * - `virtual:catalog-system/<name>`: one system's entry: the tables, and of the lab's `info`
 *   only what the app reads (`chunkEntry`, ADR 0040). Each is its own chunk (a separate
 *   .js file of the build), fetched only when the page asks for it.
 *
 * A "virtual module" is a module that exists only inside the bundler: the plugin answers
 * `resolveId` (yes, I know this name) and `load` (here is its source) instead of a file.
 * Both are generated from the JSON every time, so they can never drift from it; a test
 * (test/catalogIndex.test.ts) checks it anyway.
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Catalog, type CatalogDocument, type CatalogEntry } from "@chaotic-sound/engine";
import type { Plugin } from "vite";
import { markPath } from "../ui/markPath.ts";

const CATALOG_FILE = fileURLToPath(new URL("../../../../catalog/systems.json", import.meta.url));

export const INDEX_ID = "virtual:catalog-index";
export const SYSTEM_PREFIX = "virtual:catalog-system/";
/** Rollup's convention: a resolved virtual id starts with "\0" (no other plugin touches it). */
const HIDDEN = "\0";

/** The facts of one system that the index carries (see store/catalog.ts, `SystemFacts`). */
export function factsOf(e: CatalogEntry): Record<string, number | string | boolean> {
  return {
    name: e.name,
    param: e.param,
    pMin: e.pMin,
    pMax: e.pMax,
    pDefault: e.pDefault,
    pReference: e.pReference,
    uDefault: e.uDefault,
    defaultObservable: e.defaultObservable,
    defaultCoupling: e.defaultCoupling,
    // Whether the system has a route (ADR 0033): the voice's chaos/route switch shows at
    // once, before the tables arrive (ADR 0041).
    hasRoute: e.hasRoute,
  };
}

function readCatalog(): CatalogDocument {
  return JSON.parse(readFileSync(CATALOG_FILE, "utf8")) as CatalogDocument;
}

/** The source of `virtual:catalog-index`. */
function indexSource(doc: CatalogDocument): string {
  const catalog = new Catalog(doc);
  const names = Object.keys(doc.systems);
  const facts = Object.fromEntries(names.map((n) => [n, factsOf(catalog.get(n))]));
  // `() => import("…")` is a function that starts the download when called (a dynamic
  // import); the bundler sees the string and makes that module a chunk of its own.
  const loaders = names
    .map((n) => `  ${JSON.stringify(n)}: () => import(${JSON.stringify(SYSTEM_PREFIX + n)}),`)
    .join("\n");
  return [
    `export const FORMAT = ${JSON.stringify(doc.format)};`,
    `export const VERSION = ${JSON.stringify(doc.catalog_version)};`,
    `export const FACTS = ${JSON.stringify(facts)};`,
    `export const LORENZ_MARK = ${JSON.stringify(names.includes("lorenz") ? markPath(catalog) : "")};`,
    `export const LOADERS = {\n${loaders}\n};`,
  ].join("\n");
}

type EntryJson = CatalogDocument["systems"][string];

/**
 * The `info` fields of an entry that the app reads (ADR 0040, "What a chunk carries"); the
 * lab's other notes (build logs, measured periods, the dysts record, …) stay in the file.
 * - `candidate_range`: how far the exhibit's orbit diagram may look beyond the knob;
 * - `lyapunov`, `lyapunov_per_period`: the exhibit's chaos strip and fact.
 * The poster's equations read the engine's own default parameters (they are the same).
 */
export const KEPT_INFO = ["candidate_range", "lyapunov", "lyapunov_per_period"] as const;
/** The route's `info` fields the app reads: the chaos strip under the route's diagram. */
export const KEPT_ROUTE_INFO = ["lyapunov_per_period"] as const;

/** Only `keys` of an info object, its number lists rounded to 4 significant digits. */
function keep(
  info: Record<string, unknown> | undefined,
  keys: readonly string[],
): Record<string, unknown> | undefined {
  if (info === undefined) return undefined;
  const round = (v: unknown): unknown =>
    typeof v === "number" ? Number(v.toPrecision(4)) : Array.isArray(v) ? v.map(round) : v;
  const out: Record<string, unknown> = {};
  for (const k of keys) if (k in info) out[k] = round(info[k]);
  return out;
}

/**
 * What a system's chunk carries: the whole entry the engine reads (its tables are never
 * touched: the sound must be the reference's to the last bit), with `info` and the route's
 * `info` cut down to what the pictures read. Rounding those to 4 digits changes no pixel.
 */
export function chunkEntry(entry: EntryJson): EntryJson {
  const out: EntryJson = { ...entry, info: keep(entry.info, KEPT_INFO) };
  if (entry.info === undefined) delete out.info;
  if (entry.route !== undefined) {
    out.route = { ...entry.route, info: keep(entry.route.info, KEPT_ROUTE_INFO) };
    if (entry.route.info === undefined) delete out.route.info;
  }
  return out;
}

/** The source of `virtual:catalog-system/<name>`: the entry, parsed from a string. */
function systemSource(doc: CatalogDocument, name: string): string {
  const entry = doc.systems[name];
  if (entry === undefined) throw new Error(`catalog has no system ${name}`);
  // JSON.parse of a string is faster for the browser than the same object as code.
  return `export default JSON.parse(${JSON.stringify(JSON.stringify(chunkEntry(entry)))});`;
}

export function catalogModules(): Plugin {
  return {
    name: "chaotic-sound-catalog",
    resolveId(id) {
      if (id === INDEX_ID || id.startsWith(SYSTEM_PREFIX)) return HIDDEN + id;
      return null;
    },
    load(id) {
      if (!id.startsWith(HIDDEN)) return null;
      const bare = id.slice(HIDDEN.length);
      if (bare !== INDEX_ID && !bare.startsWith(SYSTEM_PREFIX)) return null;
      // The dev server reloads the page when the catalog is regenerated.
      this.addWatchFile(CATALOG_FILE);
      const doc = readCatalog();
      return bare === INDEX_ID
        ? indexSource(doc)
        : systemSource(doc, bare.slice(SYSTEM_PREFIX.length));
    },
  };
}
