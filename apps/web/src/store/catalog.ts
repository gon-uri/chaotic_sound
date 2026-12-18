/**
 * The system catalog in the app (it is the engine's data, ADR 0003), in two parts (ADR 0032):
 *
 * - The **index** (`SYSTEM_FACTS`, `systemFacts`): each system's parameter, its range and
 *   defaults. Small, part of the first load, always here: the boxes' faces, the menus and
 *   the lessons read it.
 * - The **tables** (`catalog`, `catalogDocument`): what the engine and the pictures need
 *   (tuning, levels, initial state). One chunk per system, downloaded on demand with
 *   `loadSystem(name)`. `catalog` holds only the systems downloaded so far, and grows.
 *
 * Both are generated from `catalog/systems.json` at build time (store/catalogPlugin.ts).
 */

import { FACTS, FORMAT, LOADERS, LORENZ_MARK as MARK, VERSION } from "virtual:catalog-index";
import {
  BLOCK_SPECS,
  Catalog,
  type CatalogDocument,
  CatalogError,
  type PatchDocument,
} from "@chaotic-sound/engine";
import { SystemLoader, type SystemStatus } from "./systemLoader.ts";

export type { SystemStatus } from "./systemLoader.ts";

// ---------------------------------------------------------------------------------------
// The index: always here.

/** What the index knows about one system (the same numbers as the engine's CatalogEntry). */
export interface SystemFacts {
  readonly name: string;
  /** The parameter the knob moves ("rho"). */
  readonly param: string;
  readonly pMin: number;
  readonly pMax: number;
  readonly pDefault: number;
  /** The classic value from the literature (the knob's tick). */
  readonly pReference: number;
  /** Knob position of `pDefault`. */
  readonly uDefault: number;
  readonly defaultObservable: string;
  /** The variable a voice couples through by default (spec §4.2 step 6). */
  readonly defaultCoupling: string;
  /** The system has a route to chaos (a `route` range, ADR 0033). */
  readonly hasRoute: boolean;
}

/** Every system of the catalog, by name, in catalog order. */
export const SYSTEM_FACTS: Readonly<Record<string, SystemFacts>> = FACTS;
export const SYSTEM_NAMES: readonly string[] = Object.keys(FACTS);
/** The toolbar's Lorenz mark as an SVG path, computed at build time (ui/markPath.ts). */
export const LORENZ_MARK: string = MARK;

export function isKnownSystem(name: string): boolean {
  return Object.hasOwn(FACTS, name);
}

/** The facts of `name`; throws CatalogError, like `catalog.get`, for an unknown name. */
export function systemFacts(name: string): SystemFacts {
  if (!isKnownSystem(name)) {
    throw new CatalogError(`system ${JSON.stringify(name)} is not in the catalog`);
  }
  return FACTS[name]!;
}

/** p = p_min + clip(u)·(p_max − p_min), as CatalogEntry.paramValue (spec §4.2 step 4). */
export function paramValue(f: SystemFacts, u: number): number {
  return f.pMin + Math.max(0, Math.min(1, u)) * (f.pMax - f.pMin);
}

/**
 * The systems a patch names: the `system` setting of each box that has one (Dynamical,
 * Chaos), or that box type's default. Read from the engine's block specs, so a new box type
 * with a `system` setting is covered without a change here.
 */
export function systemsOf(doc: PatchDocument): string[] {
  const out = new Set<string>();
  for (const b of doc.blocks) {
    const spec = BLOCK_SPECS[b.type]?.params.system;
    if (spec === undefined) continue;
    const value = (b.params as Record<string, unknown> | undefined)?.system ?? spec.default;
    if (typeof value === "string") out.add(value);
  }
  return [...out];
}

// ---------------------------------------------------------------------------------------
// The tables: downloaded per system, and gathered into one growing catalog.

/**
 * The catalog of the systems downloaded so far: as a document (what the audio worklet and
 * the export worker receive) and parsed (what the engine and the pictures read).
 *
 * `export let`: a module that imports these sees them change. An ES module export is a live
 * view of the variable, not a copy taken at import time (Python's `from m import x` would
 * copy). Each new system replaces both with bigger ones; nothing is ever removed.
 */
export let catalogDocument: CatalogDocument = {
  format: FORMAT,
  catalog_version: VERSION,
  systems: {},
};
export let catalog: Catalog = new Catalog(catalogDocument);

const listeners = new Set<() => void>();
let changes = 0;

/** Add one downloaded entry. `new Catalog` checks it (format, version) before it counts. */
function addEntry(name: string, entry: CatalogDocument["systems"][string]): void {
  const doc = { ...catalogDocument, systems: { ...catalogDocument.systems, [name]: entry } };
  const parsed = new Catalog(doc); // throws on a bad entry: the system is then "failed"
  catalogDocument = doc;
  catalog = parsed;
}

/**
 * Dev only (`import.meta.env.DEV` is false in the production build, which then drops this
 * code): address flags to see the loading states without a slow network.
 * `?slowcatalog=3000` delays every system by 3 s; `?failcatalog` makes each system's first
 * download fail (its Retry then works).
 */
function devLoaders(): typeof LOADERS {
  const flags = new URLSearchParams(globalThis.location?.search ?? "");
  const delay = Number(flags.get("slowcatalog") ?? 0);
  const fail = flags.has("failcatalog");
  if (!import.meta.env.DEV || (!(delay > 0) && !fail)) return LOADERS;
  const failed = new Set<string>();
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  return Object.fromEntries(
    Object.entries(LOADERS).map(([name, load]) => [
      name,
      async () => {
        await wait(delay);
        if (fail && !failed.has(name)) {
          failed.add(name);
          throw new Error(`?failcatalog: ${name} failed on purpose`);
        }
        return load();
      },
    ]),
  );
}

const loader = new SystemLoader(devLoaders(), addEntry, () => {
  changes++;
  for (const fn of listeners) fn();
});

/** Call `fn` after every change: a system starts loading, arrives or fails. */
export function onCatalogChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** A number that grows with every change (for React's useSyncExternalStore). */
export function catalogChanges(): number {
  return changes;
}

export function systemStatus(name: string): SystemStatus {
  return loader.status(name);
}

export function isLoaded(name: string): boolean {
  return loader.status(name) === "loaded";
}

/**
 * Download one system's tables (once; concurrent calls share the download). Rejects if the
 * download fails; calling again retries.
 */
export function loadSystem(name: string): Promise<void> {
  return loader.load(name);
}

/** Download several systems (unknown names are skipped: the engine rejects them later). */
export function loadSystems(names: Iterable<string>): Promise<void> {
  return loader.loadAll([...names].filter(isKnownSystem));
}

/** Every system (the unit tests' setup; the app itself asks for the ones it shows). */
export function loadAllSystems(): Promise<void> {
  return loader.loadAll(SYSTEM_NAMES);
}

/**
 * Start downloading in the background, without waiting. A failure shows where the system is
 * used (a box's screen offers Retry), so it is not reported here.
 */
export function requestSystems(names: Iterable<string>): void {
  loadSystems(names).catch(() => undefined);
}

/** The known systems that `doc` names and that are not downloaded yet. */
export function missingSystems(doc: PatchDocument): string[] {
  return systemsOf(doc).filter((n) => isKnownSystem(n) && !isLoaded(n));
}
