/**
 * Loading the catalog on demand (ADR 0032): the loader on its own (with fake downloads),
 * then the patch store on fresh modules whose system downloads the test holds and releases.
 *
 * Every other test file starts with every system loaded (test/setup.ts). Here
 * `vi.resetModules()` gives fresh copies of the app's modules, and `vi.doMock` replaces the
 * generated index with one whose loaders wait for the test's say-so.
 */

import type { CatalogDocument, PatchDocument } from "@chaotic-sound/engine";
import { afterEach, describe, expect, test, vi } from "vitest";
import { SystemLoader } from "../src/store/systemLoader.ts";

type Entry = CatalogDocument["systems"][string];

/** A promise the test resolves or rejects by hand (like a Python Future). */
function deferred<T>(): {
  promise: Promise<T>;
  resolve: (v: T) => void;
  reject: (e: Error) => void;
} {
  let resolve!: (v: T) => void;
  let reject!: (e: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Let every pending `.then` run (a few rounds of the microtask queue, and one timer). */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("SystemLoader", () => {
  test("downloads once; concurrent requests share one download", async () => {
    let calls = 0;
    const gate = deferred<{ default: number }>();
    const got: number[] = [];
    const loader = new SystemLoader(
      {
        a: () => {
          calls++;
          return gate.promise;
        },
      },
      (_name, entry: number) => got.push(entry),
      () => {},
    );
    const first = loader.load("a");
    const second = loader.load("a");
    expect(loader.status("a")).toBe("loading");
    gate.resolve({ default: 7 });
    await Promise.all([first, second]);
    await loader.load("a"); // already here: no new download
    expect(calls).toBe(1);
    expect(got).toEqual([7]);
    expect(loader.status("a")).toBe("loaded");
  });

  test("a failed download is reported, and the next request tries again", async () => {
    let attempt = 0;
    const changes: string[] = [];
    const loader = new SystemLoader(
      {
        a: () =>
          ++attempt === 1 ? Promise.reject(new Error("offline")) : Promise.resolve({ default: 1 }),
      },
      () => {},
      () => changes.push(loader.status("a")),
    );
    await expect(loader.load("a")).rejects.toThrow("offline");
    expect(loader.status("a")).toBe("failed");
    await loader.load("a"); // Retry
    expect(loader.status("a")).toBe("loaded");
    expect(changes).toEqual(["loading", "failed", "loading", "loaded"]);
  });

  test("an entry the app refuses counts as failed; an unknown name rejects", async () => {
    const loader = new SystemLoader(
      { a: () => Promise.resolve({ default: 1 }) },
      () => {
        throw new Error("bad entry");
      },
      () => {},
    );
    await expect(loader.load("a")).rejects.toThrow("bad entry");
    expect(loader.status("a")).toBe("failed");
    await expect(loader.load("b")).rejects.toThrow(/unknown system b/);
  });
});

describe("the patch store with systems that arrive late", () => {
  afterEach(() => {
    vi.doUnmock("virtual:catalog-index");
    vi.resetModules();
  });

  /** Fresh app modules whose system downloads wait for `release(name)` or `fail(name)`. */
  async function freshApp() {
    vi.resetModules();
    const gates = new Map<string, ReturnType<typeof deferred<{ default: Entry }>>>();
    const gate = (name: string) => {
      let g = gates.get(name);
      if (!g) gates.set(name, (g = deferred()));
      return g;
    };
    vi.doMock("virtual:catalog-index", async (importOriginal) => {
      const real = await importOriginal<typeof import("virtual:catalog-index")>();
      const loaders = Object.fromEntries(
        Object.entries(real.LOADERS).map(([name, load]) => [
          name,
          async () => {
            await gate(name).promise;
            return load();
          },
        ]),
      );
      return { ...real, LOADERS: loaders };
    });
    const catalog = await import("../src/store/catalog.ts");
    const store = await import("../src/store/patchStore.ts");
    const release = async (name: string) => {
      gate(name).resolve({ default: undefined as never });
      await settle();
    };
    const fail = async (name: string) => {
      await settle(); // the download has started and waits on its gate
      gate(name).reject(new Error(`${name} offline`));
      gates.delete(name); // the next attempt waits for a new say-so
      await settle();
    };
    return { catalog, store, release, fail };
  }

  const voice = (system: string): PatchDocument => ({
    format: "chaotic-sound-patch",
    version: 0,
    blocks: [
      { id: "v", type: "dynamical", params: { system } },
      { id: "out", type: "output", params: {} },
    ],
    cables: [{ from: "v.out", to: "out.in" }],
  });

  test("the saved patch shows at once and is checked when its system arrives", async () => {
    const { catalog, store, release } = await freshApp();
    const s = store.usePatchStore.getState;
    expect(catalog.isLoaded("rossler")).toBe(false);
    expect(s().ready).toBe(false);
    expect(s().doc.blocks.map((b) => b.type)).toEqual(["dynamical", "output"]);
    expect(catalog.systemStatus("rossler")).toBe("loading"); // asked for at start
    let ready = false;
    void store.patchReady().then(() => (ready = true));
    await settle();
    expect(ready).toBe(false);
    await release("rossler");
    expect(s().ready).toBe(true);
    expect(ready).toBe(true);
    expect(Object.keys(catalog.catalogDocument.systems)).toEqual(["rossler"]);
  });

  test("a patch that names an unloaded system loads after its data arrives", async () => {
    const { catalog, store, release } = await freshApp();
    const s = store.usePatchStore.getState;
    await release("rossler");
    const loads: string[] = [];
    store.onEngineMessage((m) => {
      if (m.type === "load") loads.push(Object.keys(m.catalog.systems).sort().join(","));
    });

    s().load(voice("aizawa"));
    // Nothing changes until Aizawa is here; the status bar can say what it waits for.
    expect(s().doc.blocks[0]!.params).toEqual({ system: "rossler" });
    expect(s().waitingFor).toEqual(["aizawa"]);
    // A change asked for meanwhile waits behind the load (a lesson's "load, then set").
    s().setParam("v", "param", 0.25);
    await settle();
    expect(s().doc.blocks[0]!.params).toEqual({ system: "rossler" });

    await release("aizawa");
    expect(catalog.isLoaded("aizawa")).toBe(true);
    expect(s().doc.blocks[0]!.params).toEqual({ system: "aizawa", param: 0.25 });
    expect(s().waitingFor).toEqual([]);
    expect(s().error).toBeNull();
    // The engine got the patch with a catalog that holds its system.
    expect(loads).toEqual(["aizawa,rossler"]);
  });

  test("switching a box to an unloaded system waits; a failed download leaves a message", async () => {
    const { store, release, fail } = await freshApp();
    const s = store.usePatchStore.getState;
    await release("rossler");
    s().setParam("osc1", "system", "lorenz");
    expect(s().doc.blocks[0]!.params).toEqual({ system: "rossler" });
    await fail("lorenz");
    expect(s().doc.blocks[0]!.params).toEqual({ system: "rossler" });
    expect(s().error).toMatch(/Could not load Lorenz/);
    expect(s().waitingFor).toEqual([]);

    // The same change again (the visitor's retry) downloads again and goes through.
    s().setParam("osc1", "system", "lorenz");
    await release("lorenz");
    expect(s().doc.blocks[0]!.params).toEqual({ system: "lorenz" });
  });

  test("a saved patch the engine refuses is replaced by the default one", async () => {
    vi.resetModules();
    const saved = new Map<string, string>([
      // C9 passes the document rules but not the engine's (notes go from C0 to C8).
      [
        "chaotic-sound:patch",
        JSON.stringify(voice("lorenz")).replace('"lorenz"', '"lorenz","note":"C9"'),
      ],
    ]);
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => saved.get(k) ?? null,
      setItem: (k: string, v: string) => saved.set(k, v),
    });
    try {
      const { store, release } = await freshApp();
      const s = store.usePatchStore.getState;
      expect(s().doc.blocks[0]!.params).toEqual({ system: "lorenz", note: "C9" }); // shown at once
      await release("lorenz");
      await release("rossler");
      expect(s().ready).toBe(true);
      expect(s().doc.blocks[0]!.params).toEqual({ system: "rossler" }); // the default patch
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
