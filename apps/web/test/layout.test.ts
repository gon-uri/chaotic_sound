/** The automatic layout never overlaps boxes, whatever their heights. */

import type { BlockType, PatchDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { EXAMPLES } from "../src/examples.ts";
import { boxSize, freshId, layout } from "../src/store/patchStore.ts";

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
    const s = boxSize(b.type);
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
        expect(pos.get(dst)!.x).toBeGreaterThan(pos.get(src)!.x);
      }
    }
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

  test("a type the UI does not know gets a size and an id prefix", () => {
    const unknown = "reverb" as BlockType;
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
