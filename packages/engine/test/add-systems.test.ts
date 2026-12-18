/**
 * Systems handed to a running engine (`EnginePort.addSystems`, ADR 0034).
 *
 * The web app downloads a system's tables only when a patch names it (ADR 0032), so its
 * engine starts with part of the catalog and gets the rest later. These tests show that
 * this changes no sample: an engine that received a system late renders exactly what an
 * engine loaded with the whole catalog renders, and the boxes the edit did not touch are
 * bit-identical to a render in which nothing happened.
 */

import { beforeAll, describe, expect, test } from "vitest";
import type { FromWorklet, ToWorklet } from "../src/adapters/worklet/protocol.ts";
import { type CatalogDocument, CatalogError } from "../src/core/catalog.ts";
import { Engine } from "../src/core/engine.ts";
import type { PatchDocument, PatchEdit } from "../src/core/patch.ts";
import { catalog, loadPatch } from "./helpers.ts";

const FS = 48_000;
const QUANTUM = 128;
/** How an edit that names a system the engine lacks is refused. */
const NOT_IN_CATALOG = /is not in the catalog/;
/** The edit happens after this many quanta (about 0.1 s). */
const BEFORE = 40;
/** Quanta rendered after the edit (about 0.4 s). */
const AFTER = 150;

/** A catalog document holding only `names` (the shape of the web app's growing catalog). */
function part(names: readonly string[]): CatalogDocument {
  return {
    ...catalog,
    systems: Object.fromEntries(names.map((n) => [n, catalog.systems[n]!])),
  };
}

/** The systems a patch names (a Dynamical box without `system` is Rössler). */
function systemsOf(doc: PatchDocument): string[] {
  const out = new Set<string>();
  for (const b of doc.blocks) {
    if (b.type !== "dynamical") continue;
    out.add(((b.params ?? {}) as { system?: string }).system ?? "rossler");
  }
  return [...out];
}

/** Ids of the boxes with an audio output `out` (the voices, the mixer, effects). */
function voices(doc: PatchDocument): string[] {
  return doc.blocks.filter((b) => b.type === "dynamical").map((b) => b.id);
}

interface Render {
  /** The master output, left channel. */
  left: Float64Array;
  /** Each watched box's `out` (left channel), quantum by quantum. */
  boxes: Map<string, Float64Array>;
}

/**
 * Render BEFORE quanta, call `event` (if given), render AFTER quanta. Records the master and
 * the `out` of each box in `watch`.
 */
function render(engine: Engine, watch: readonly string[], event?: (e: Engine) => void): Render {
  const total = (BEFORE + AFTER) * QUANTUM;
  const left = new Float64Array(total);
  const right = new Float64Array(total);
  const boxes = new Map(watch.map((id) => [id, new Float64Array(total)]));
  for (let q = 0; q < BEFORE + AFTER; q++) {
    if (q === BEFORE) event?.(engine);
    const l = left.subarray(q * QUANTUM, (q + 1) * QUANTUM);
    const r = right.subarray(q * QUANTUM, (q + 1) * QUANTUM);
    engine.process(QUANTUM, l, r);
    for (const id of watch) {
      // Read the box's buffer right after the quantum (it holds the latest chunk).
      const buffer = engine.outputBuffer(`${id}.out`)!;
      boxes.get(id)!.set(buffer.subarray(0, QUANTUM), q * QUANTUM);
    }
  }
  return { left, boxes };
}

/** Index of the first sample where `a` and `b` differ, or −1 if they are bit-identical. */
function firstDiff(
  a: Float32Array | Float64Array,
  b: Float32Array | Float64Array,
  from = 0,
): number {
  for (let i = from; i < a.length; i++) if (a[i] !== b[i]) return i;
  return a.length === b.length ? -1 : Math.min(a.length, b.length);
}

function started(doc: PatchDocument, cat: CatalogDocument): Engine {
  const e = new Engine({ maxFrames: QUANTUM });
  e.load(doc, cat, FS);
  return e;
}

/**
 * The cases: a patch, a voice whose system changes to one the small catalog lacks, and the
 * boxes that must not notice (every other voice; in a coupled patch, the change is made on
 * a follower, so the leader and the other followers must not notice either).
 */
const CASES: { name: string; file: string; box: string; to: string }[] = [
  { name: "a chord of five voices", file: "06_chaotic_chord.json", box: "lorenz", to: "aizawa" },
  {
    name: "a leader and its choir",
    file: "20_leader_and_choir.json",
    box: "chua",
    to: "sprottjerk",
  },
  { name: "one voice", file: "01_voice_rossler.json", box: "osc", to: "rucklidge" },
];

describe("addSystems: a system handed to a running engine", () => {
  for (const c of CASES) {
    const doc = loadPatch(c.file);
    const small = part(systemsOf(doc));
    const box = doc.blocks.some((b) => b.id === c.box) ? c.box : voices(doc)[0]!;
    const edit: PatchEdit = { op: "setParams", id: box, params: { system: c.to } };
    const others = voices(doc).filter((id) => id !== box);

    test(`${c.name}: the small catalog lacks ${c.to} (the edit alone is refused)`, () => {
      expect(small.systems[c.to]).toBeUndefined();
      const e = started(doc, small);
      expect(() => e.edit(edit)).toThrow(NOT_IN_CATALOG);
    });

    test(`${c.name}: late system + edit = whole catalog + edit, sample for sample`, () => {
      const late = render(started(doc, small), [box, ...others], (e) => {
        e.addSystems(part([c.to]));
        e.edit(edit);
      });
      const whole = render(started(doc, catalog), [box, ...others], (e) => e.edit(edit));
      expect(firstDiff(late.left, whole.left)).toBe(-1);
      for (const id of [box, ...others]) {
        expect(firstDiff(late.boxes.get(id)!, whole.boxes.get(id)!), id).toBe(-1);
      }
      // The edit did something: the changed voice differs from a render without it.
      const still = render(started(doc, catalog), [box]);
      expect(firstDiff(late.boxes.get(box)!, still.boxes.get(box)!)).toBe(BEFORE * QUANTUM);
    });

    test(`${c.name}: the other boxes are bit-identical to a render in which nothing happened`, () => {
      const late = render(started(doc, small), others, (e) => {
        e.addSystems(part([c.to]));
        e.edit(edit);
      });
      const nothing = render(started(doc, small), others);
      for (const id of others) {
        expect(firstDiff(late.boxes.get(id)!, nothing.boxes.get(id)!), id).toBe(-1);
      }
    });

    test(`${c.name}: addSystems alone changes no sample`, () => {
      const added = render(started(doc, small), [], (e) => e.addSystems(part([c.to, "lorenz"])));
      const nothing = render(started(doc, small), []);
      expect(firstDiff(added.left, nothing.left)).toBe(-1);
    });
  }
});

describe("addSystems: rules", () => {
  const doc = loadPatch("01_voice_rossler.json");
  const small = part(["rossler"]);

  test("needs a loaded patch", () => {
    expect(() => new Engine().addSystems(part(["lorenz"]))).toThrow(/no patch loaded/);
  });

  test("atomic: a bad part changes nothing, not even its good entries", () => {
    const e = started(doc, small);
    const bad = part(["lorenz", "aizawa"]);
    // Aizawa's tables lose their default observable: its check fails.
    const broken = structuredClone(bad);
    broken.systems.aizawa!.observables = {};
    expect(() => e.addSystems(broken)).toThrow(CatalogError);
    // Lorenz, the good entry of the same part, did not get in either.
    expect(() => e.edit({ op: "setParams", id: "osc", params: { system: "lorenz" } })).toThrow(
      NOT_IN_CATALOG,
    );
    // Wrong format or version: refused.
    expect(() => e.addSystems({ ...bad, format: "nope" })).toThrow(CatalogError);
    expect(() => e.addSystems({ ...bad, catalog_version: 1 })).toThrow(CatalogError);
    // A system the engine has no kernel for: refused.
    const unknown = { ...bad, systems: { ...bad.systems, nosuch: bad.systems.lorenz! } };
    expect(() => e.addSystems(unknown)).toThrow(/unknown system/);
    expect(() => e.edit({ op: "setParams", id: "osc", params: { system: "lorenz" } })).toThrow(
      NOT_IN_CATALOG,
    );
    // The same part without the broken entry works.
    e.addSystems(bad);
    e.edit({ op: "setParams", id: "osc", params: { system: "lorenz" } });
  });

  test("a system the engine already knows is ignored: its first entry stays", () => {
    const e = started(doc, small);
    const changed = structuredClone(part(["rossler"]));
    changed.systems.rossler!.observables = {}; // would fail its check if it were used
    e.addSystems(changed); // ignored, so not checked either
    e.edit({ op: "setParams", id: "osc", params: { seed: 7 } }); // rebuilds the box
    const out = { l: new Float64Array(QUANTUM), r: new Float64Array(QUANTUM) };
    e.process(QUANTUM, out.l, out.r);
    expect(out.l.some((v) => v !== 0)).toBe(true);
  });

  test("the caller's catalog is not modified", () => {
    const e = started(doc, small);
    const before = Object.keys(small.systems).join();
    e.addSystems(part(["lorenz"]));
    expect(Object.keys(small.systems).join()).toBe(before);
  });

  test("the next load replaces the catalog, added systems included", () => {
    const e = started(doc, small);
    e.addSystems(part(["lorenz"]));
    e.load(doc, small, FS);
    expect(() => e.edit({ op: "setParams", id: "osc", params: { system: "lorenz" } })).toThrow(
      NOT_IN_CATALOG,
    );
  });

  test("mutes, probes and the probe layout survive it", () => {
    const e = started(
      loadPatch("06_chaotic_chord.json"),
      part(["rossler", "chua", "lorenz", "rikitake", "duffing"]),
    );
    e.setMuted("chua", true);
    e.setProbing(true);
    const layout = e.probeLayout();
    e.addSystems(part(["aizawa"]));
    expect(e.isMuted("chua")).toBe(true);
    expect(e.probeLayout()).toBe(layout);
  });
});

// ---------------------------------------------------------------------------------------
// The worklet message. The processor runs inside an AudioWorkletGlobalScope, which Node
// lacks: we provide the three globals it uses (the base class, `sampleRate` and
// `registerProcessor`), import the module, and talk to the processor through its port.

describe("worklet protocol: addSystems", () => {
  type Port = {
    onmessage: ((e: { data: ToWorklet }) => void) | null;
    postMessage: (msg: FromWorklet) => void;
  };
  type Node = { port: Port; process(i: Float32Array[][], o: Float32Array[][]): boolean };
  let registered: (new () => Node) | undefined;
  /** Replies of the processor being built (the fake base class reads it). */
  let posted: FromWorklet[] = [];
  class FakeProcessor {
    /** The list `posted` names when this processor is built: its replies go there. */
    readonly replies = posted;
    port: Port = { onmessage: null, postMessage: (msg) => this.replies.push(msg) };
  }

  beforeAll(async () => {
    const g = globalThis as Record<string, unknown>;
    g.AudioWorkletProcessor = FakeProcessor;
    g.sampleRate = FS;
    g.registerProcessor = (_name: string, ctor: new () => Node) => {
      registered = ctor;
    };
    // It registers its class on import. The path is a variable so that TypeScript does not
    // type-check the processor here: it is checked with the worklet's globals in
    // tsconfig.worklet.json (`@vite-ignore` tells the bundler the variable is intended).
    const processorFile = "../src/adapters/worklet/processor.ts";
    await import(/* @vite-ignore */ processorFile);
  });

  /** A processor with a fake port: `send` delivers a message, `posted` collects replies. */
  async function processor() {
    posted = [];
    const node = new registered!();
    const replies = posted;
    const send = (msg: ToWorklet) => node.port.onmessage!({ data: msg });
    const quantum = (): Float32Array => {
      const out = [new Float32Array(QUANTUM), new Float32Array(QUANTUM)];
      node.process([], [out]);
      return out[0]!;
    };
    return { send, quantum, posted: replies };
  }

  const doc = loadPatch("06_chaotic_chord.json");
  const edit: PatchEdit = { op: "setParams", id: "lorenz", params: { system: "aizawa" } };

  test("addSystems then edit plays what a whole-catalog load plays", async () => {
    const late = await processor();
    const whole = await processor();
    late.send({ type: "load", patch: doc, catalog: part(systemsOf(doc)) });
    whole.send({ type: "load", patch: doc, catalog });
    for (let q = 0; q < 20; q++) expect(firstDiff(late.quantum(), whole.quantum())).toBe(-1);
    late.send({ type: "addSystems", part: part(["aizawa"]) });
    late.send({ type: "edit", edit });
    whole.send({ type: "edit", edit });
    for (let q = 0; q < 60; q++) expect(firstDiff(late.quantum(), whole.quantum())).toBe(-1);
    expect(late.posted.filter((m) => m.type === "error")).toEqual([]);
    // One `loaded` each: no reload happened.
    expect(late.posted.filter((m) => m.type === "loaded")).toHaveLength(1);
  });

  test("a bad part is answered with an error and changes nothing", async () => {
    const p = await processor();
    p.send({ type: "load", patch: doc, catalog: part(systemsOf(doc)) });
    p.send({ type: "addSystems", part: { ...part(["aizawa"]), format: "nope" } });
    expect(p.posted.at(-1)).toMatchObject({ type: "error" });
    p.send({ type: "edit", edit });
    expect(p.posted.at(-1)).toMatchObject({ type: "error" });
    expect((p.posted.at(-1) as { message: string }).message).toMatch(/aizawa/);
  });
});
