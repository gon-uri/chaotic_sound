/**
 * The catalog's index (ADR 0032) agrees with catalog/systems.json for every system: the
 * index is generated at build time (src/store/catalogPlugin.ts), this checks it against the
 * file itself and the engine's own reading of it. The list of systems comes from the file.
 */

import { readFileSync } from "node:fs";
import { FACTS, FORMAT, LOADERS, LORENZ_MARK, VERSION } from "virtual:catalog-index";
import { Catalog, type CatalogDocument, SYSTEMS } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { SYSTEM_NAMES, systemFacts } from "../src/store/catalog.ts";
import { markPath } from "../src/ui/markPath.ts";

const doc = JSON.parse(
  readFileSync(new URL("../../../catalog/systems.json", import.meta.url), "utf8"),
) as CatalogDocument;
const catalog = new Catalog(doc);
const names = Object.keys(doc.systems);

describe("the catalog index", () => {
  test("lists every system of the file, in its order, and nothing else", () => {
    expect(names.length).toBeGreaterThan(0);
    expect(Object.keys(FACTS)).toEqual(names);
    expect(Object.keys(LOADERS)).toEqual(names);
    expect(SYSTEM_NAMES).toEqual(names);
    expect(FORMAT).toBe(doc.format);
    expect(VERSION).toBe(doc.catalog_version);
    // Every system has a kernel in the engine (else no box could run it).
    expect(SYSTEMS.map((s) => s.name).sort()).toEqual([...names].sort());
  });

  test.each(names)("%s: its facts are the engine's reading of the file", (name) => {
    const e = catalog.get(name);
    expect(systemFacts(name)).toEqual({
      name,
      param: e.param,
      pMin: e.pMin,
      pMax: e.pMax,
      pDefault: e.pDefault,
      pReference: e.pReference,
      uDefault: e.uDefault,
      defaultObservable: e.defaultObservable,
      defaultCoupling: e.defaultCoupling,
    });
    // Plain numbers from the file, not rounded on the way.
    expect(systemFacts(name).pMax).toBe(doc.systems[name]!.p_max);
  });

  test.each(names)("%s: its chunk holds the file's whole entry", async (name) => {
    const module = await LOADERS[name]!();
    expect(module.default).toEqual(doc.systems[name]);
  });

  test("the toolbar mark is the Lorenz butterfly computed from the file", () => {
    expect(LORENZ_MARK).toMatch(/^M[\d.]+ [\d.]+L/);
    expect(LORENZ_MARK).toBe(markPath(catalog));
  });

  test("an unknown system is refused like the engine refuses it", () => {
    expect(() => systemFacts("nope")).toThrow(/not in the catalog/);
    expect(() => systemFacts("toString")).toThrow(/not in the catalog/);
  });
});
