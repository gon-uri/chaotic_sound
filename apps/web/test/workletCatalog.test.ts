/**
 * The bridge's bookkeeping of the worklet's catalog (ADR 0034): an edit that names a system
 * the worklet lacks is preceded by an `addSystems` with exactly that system, never a load.
 */

import type { CatalogDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { WorkletCatalog } from "../src/audio/workletCatalog.ts";

const entry = {} as CatalogDocument["systems"][string]; // opaque here
const doc = (names: string[]): CatalogDocument => ({
  format: "chaotic-sound-catalog",
  catalog_version: 2,
  systems: Object.fromEntries(names.map((n) => [n, entry])),
});

describe("WorkletCatalog", () => {
  test("before the first load it asks for nothing (the load brings every system)", () => {
    expect(new WorkletCatalog().before(["lorenz"], doc(["lorenz"]))).toBeNull();
  });

  test("an edit naming a new system: addSystems with that system alone, once", () => {
    const w = new WorkletCatalog();
    w.loaded(doc(["rossler"]));
    expect(w.before(["rossler"], doc(["rossler", "lorenz"]))).toBeNull();
    const msg = w.before(["rossler", "lorenz"], doc(["rossler", "lorenz", "chua"]));
    expect(msg).toMatchObject({ type: "addSystems", part: { format: "chaotic-sound-catalog" } });
    expect(Object.keys((msg as { part: CatalogDocument }).part.systems)).toEqual(["lorenz"]);
    expect(w.before(["rossler", "lorenz"], doc(["rossler", "lorenz"]))).toBeNull();
  });

  test("a system not downloaded is not sent (the engine refuses the edit and says so)", () => {
    const w = new WorkletCatalog();
    w.loaded(doc(["rossler"]));
    expect(w.before(["aizawa"], doc(["rossler"]))).toBeNull();
  });

  test("a load replaces what the worklet holds; a new worklet holds nothing", () => {
    const w = new WorkletCatalog();
    w.loaded(doc(["rossler", "lorenz"]));
    w.loaded(doc(["rossler"]));
    expect(w.before(["lorenz"], doc(["rossler", "lorenz"]))).not.toBeNull();
    w.forget();
    expect(w.before(["chua"], doc(["chua"]))).toBeNull();
  });
});
