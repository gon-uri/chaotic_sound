/** The automatic layout never overlaps boxes, whatever their heights. */

import type { BlockType, PatchDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { EXAMPLES } from "../src/examples.ts";
import {
  blockSize,
  boxSize,
  freeSpot,
  freshId,
  inDriveLoop,
  layout,
} from "../src/store/patchStore.ts";

const EXAMPLES_FOR_TEST: [string, PatchDocument][] = EXAMPLES.map((e) => [e.name, e.patch]);

interface Rect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

function rects(doc: PatchDocument): Rect[] {
  const pos = layout(doc);
  return doc.blocks.map((b) => {
    const p = pos.get(b.id)!;
    const s = blockSize(doc, b); // a voice with a drive cable is taller (its Drive row opens)
    return { id: b.id, x: p.x, y: p.y, w: s.width, h: s.height };
  });
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function expectNoOverlap(doc: PatchDocument): void {
  const rs = rects(doc);
  for (let i = 0; i < rs.length; i++) {
    for (let j = i + 1; j < rs.length; j++) {
      expect(overlaps(rs[i]!, rs[j]!), `${rs[i]!.id} overlaps ${rs[j]!.id}`).toBe(false);
    }
  }
}

/** A patch without saved positions. */
function strip(doc: PatchDocument): PatchDocument {
  return { ...doc, blocks: doc.blocks.map(({ ui: _ui, ...b }) => b) };
}

describe("automatic layout", () => {
  test.each(EXAMPLES_FOR_TEST)("example %s: no two boxes overlap", (_name, doc) => {
    expectNoOverlap(strip(doc));
  });

  test("many voices: stacked by real height, wrapped into a grid", () => {
    const blocks = Array.from({ length: 5 }, (_, i) => ({
      id: `osc${i + 1}`,
      type: "dynamical" as const,
      params: {},
    }));
    const doc: PatchDocument = {
      format: "chaotic-sound-patch",
      version: 0,
      blocks: [...blocks, { id: "mix", type: "sum", params: {} }],
      cables: blocks.map((b) => ({ from: `${b.id}.out`, to: "mix.in" })),
    };
    expectNoOverlap(doc);
    const pos = layout(doc);
    const xs = new Set(blocks.map((b) => pos.get(b.id)!.x));
    expect(xs.size).toBe(3); // 2 + 2 + 1
    const ys = blocks.map((b) => pos.get(b.id)!.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(2 * boxSize("dynamical").height);
  });

  test("signal flows left to right: a box sits right of everything feeding it", () => {
    for (const [, raw] of EXAMPLES_FOR_TEST) {
      const doc = strip(raw);
      const pos = layout(doc);
      for (const c of doc.cables) {
        const src = c.from.split(".")[0]!;
        const dst = c.to.split(".")[0]!;
        // Voices that pull each other (a drive loop, ADR 0039) share a depth: neither feeds
        // the other first (two driven voices are too tall for one column, so it may wrap).
        if (inDriveLoop(doc, c)) continue;
        expect(pos.get(dst)!.x).toBeGreaterThan(pos.get(src)!.x);
      }
    }
  });

  test("inDriveLoop: the cables of a ring of voices, not a one-way drive", () => {
    const v = (id: string) => ({ id, type: "dynamical" as const, params: {} });
    const doc: PatchDocument = {
      format: "chaotic-sound-patch",
      version: 0,
      blocks: [v("a"), v("b"), v("c"), v("d")],
      cables: [
        { from: "a.sync", to: "b.drive" },
        { from: "b.sync", to: "c.drive" },
        { from: "c.sync", to: "a.drive" },
        { from: "a.sync", to: "d.drive" },
      ],
    };
    expect(doc.cables.map((c) => inDriveLoop(doc, c))).toEqual([true, true, true, false]);
  });

  test("saved positions are kept", () => {
    const doc: PatchDocument = {
      format: "chaotic-sound-patch",
      version: 0,
      blocks: [{ id: "out", type: "output", params: {}, ui: { x: 7, y: 9 } }],
      cables: [],
    };
    expect(layout(doc).get("out")).toEqual({ x: 7, y: 9 });
  });

  test("the Add menu puts a new box on the nearest free spot", () => {
    for (const [, example] of EXAMPLES_FOR_TEST) {
      let doc = strip(example);
      // Add one box of every type in the middle of the patch, on top of what is there.
      const all = rects(doc);
      const wanted = {
        x: all.reduce((s, r) => s + r.x, 0) / all.length,
        y: all.reduce((s, r) => s + r.y, 0) / all.length,
      };
      const positions = layout(doc);
      doc = { ...doc, blocks: doc.blocks.map((b) => ({ ...b, ui: positions.get(b.id)! })) };
      for (const type of ["filter", "delay", "reverb", "dynamical", "modulator"] as const) {
        const spot = freeSpot(doc, type, wanted);
        expect(Math.hypot(spot.x - wanted.x, spot.y - wanted.y)).toBeLessThan(1700);
        doc = {
          ...doc,
          blocks: [...doc.blocks, { id: freshId(doc, type), type, params: {}, ui: spot }],
        };
        expectNoOverlap(doc);
      }
    }
    // An empty canvas: the wanted spot itself.
    const empty: PatchDocument = {
      format: "chaotic-sound-patch",
      version: 0,
      blocks: [],
      cables: [],
    };
    expect(freeSpot(empty, "filter", { x: 3, y: 4 })).toEqual({ x: 3, y: 4 });
  });

  test("a free spot inside the view wins over a nearer one outside it", () => {
    const doc: PatchDocument = {
      format: "chaotic-sound-patch",
      version: 0,
      blocks: [{ id: "osc1", type: "dynamical", params: {}, ui: { x: 0, y: 0 } }],
      cables: [],
    };
    const size = boxSize("filter");
    const wanted = { x: 20, y: 300 }; // on top of the dynamical box, near its bottom edge
    // Without a view: just below the box (the nearest free spot).
    const below = freeSpot(doc, "filter", wanted);
    expect(below.y).toBeGreaterThan(boxSize("dynamical").height);
    // The view ends before that spot would fit: the box goes to the side instead.
    const view = { x: -400, y: -100, width: 1400, height: below.y + size.height + 100 - 200 };
    const side = freeSpot(doc, "filter", wanted, view);
    expect(side.y + size.height).toBeLessThanOrEqual(view.y + view.height);
    expect(side.x >= boxSize("dynamical").width || side.x + size.width <= 0).toBe(true);
  });

  test("a type the UI does not know gets a size and an id prefix", () => {
    const unknown = "chorus" as BlockType;
    expect(boxSize(unknown).height).toBeGreaterThan(90);
    const doc: PatchDocument = {
      format: "chaotic-sound-patch",
      version: 0,
      blocks: [],
      cables: [],
    };
    expect(freshId(doc, "control_sum")).toBe("csum1");
    expect(freshId(doc, "some_new_box" as BlockType)).toBe("somenewbox1");
  });
});
