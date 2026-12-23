/** Cables that land on a box, boxes that go into a cable, new boxes (ADR 0049). */

import {
  BLOCK_SPECS,
  type BlockType,
  filterCutoffHz,
  type PatchDocument,
} from "@chaotic-sound/engine";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { addFromPalette } from "../src/editor/actions.ts";
import { dropOnBox, insertion } from "../src/editor/cableRules.ts";
import { useEditorStore } from "../src/editor/editorStore.ts";
import { boxTypeOrder } from "../src/editor/palette.ts";
import { startParams } from "../src/store/newBox.ts";
import { blockSize, defaultPatch, layout, usePatchStore } from "../src/store/patchStore.ts";

const store = usePatchStore.getState;

function patch(): PatchDocument {
  const doc = defaultPatch();
  return {
    ...doc,
    blocks: [
      ...doc.blocks,
      { id: "flt1", type: "filter", params: {}, ui: { x: 900, y: 0 } },
      { id: "mod1", type: "modulator", params: {}, ui: { x: 0, y: 900 } },
      { id: "mix1", type: "sum", params: {}, ui: { x: 900, y: 900 } },
    ],
  };
}
const from = (ref: string) => ({ ref, side: "source" as const });
const back = (ref: string) => ({ ref, side: "target" as const });

describe("a cable dropped on a box's body", () => {
  test("takes the one free port that fits", () => {
    expect(dropOnBox(patch(), from("osc1.out"), "flt1")).toEqual({ kind: "port", ref: "flt1.in" });
    // Backwards, from an input to the box that will feed it.
    expect(dropOnBox(patch(), back("osc1.param"), "mod1")).toEqual({
      kind: "port",
      ref: "mod1.out",
    });
  });

  test("asks when several fit, and counts only the free ones", () => {
    const both = dropOnBox(patch(), from("mod1.out"), "flt1");
    expect(both).toEqual({ kind: "choose", refs: ["flt1.cutoff", "flt1.resonance"] });
    const doc = patch();
    doc.cables = [...doc.cables, { from: "mod1.out", to: "flt1.cutoff" }];
    expect(dropOnBox(doc, from("mod1.out"), "flt1")).toEqual({
      kind: "port",
      ref: "flt1.resonance",
    });
  });

  test("says why when none does", () => {
    const why = (doc: PatchDocument, start: ReturnType<typeof from | typeof back>, box: string) => {
      const d = dropOnBox(doc, start, box);
      return d.kind === "none" ? d.why : d.kind;
    };
    const doc = patch();
    expect(why(doc, from("osc1.out"), "osc1")).toBe("ownBox");
    expect(why(doc, from("osc1.out"), "mod1")).toBe("noPorts");
    expect(why(doc, from("mod1.out"), "mix1")).toBe("otherSignal");
    expect(why(doc, from("flt1.out"), "out")).toBe("taken");
    expect(why(doc, back("out.in"), "flt1")).toBe("startTaken");
    doc.cables = [...doc.cables, { from: "osc1.out", to: "mix1.in" }];
    expect(why(doc, from("osc1.out"), "mix1")).toBe("already");
    doc.cables = [...doc.cables, { from: "mix1.out", to: "flt1.in" }];
    expect(why(doc, from("flt1.out"), "mix1")).toBe("loop");
  });
});

describe("a box put into a cable", () => {
  const cable = { from: "osc1.out", to: "out.in" };
  beforeEach(() => {
    store().load(defaultPatch());
    usePatchStore.setState({ past: [], future: [] });
  });

  test("only types that fit are offered", () => {
    const fits = (c: typeof cable) =>
      boxTypeOrder().filter((x) => insertion(store().doc, c, x) !== null);
    expect(fits(cable)).toEqual(expect.arrayContaining(["sum", "filter", "delay", "reverb"]));
    for (const no of ["modulator", "noise", "control_sum", "envelope", "output"]) {
      expect(fits(cable)).not.toContain(no);
    }
    expect(insertion(store().doc, { from: "osc1.out", to: "gone.in" }, "filter")).toBeNull();
  });

  test("one undo step moves the cable through it", () => {
    const id = addFromPalette("filter", { x: 0, y: 0 }, null, cable);
    expect(id).toBe("flt1");
    expect(store().doc.cables).toEqual([
      { from: "osc1.out", to: "flt1.in" },
      { from: "flt1.out", to: "out.in" },
    ]);
    expect(store().past).toHaveLength(1);
    store().undo();
    expect(store().doc.cables).toEqual([cable]);
    expect(store().doc.blocks).toHaveLength(2);
  });

  test("works on a control cable, whose input takes only one", () => {
    store().addBlock("modulator", { x: 0, y: 900 });
    store().edit({ op: "connect", from: "mod1.out", to: "osc1.param" });
    const id = addFromPalette("control_sum", { x: 0, y: 0 }, null, {
      from: "mod1.out",
      to: "osc1.param",
    });
    expect(id).toBe("csum1");
    expect(store().doc.cables).toContainEqual({ from: "csum1.out", to: "osc1.param" });
    expect(store().error).toBeNull();
  });

  test("the palette knows the selected cable, unless a cable is being dropped", () => {
    const { openPalette, setSelection, closePalette } = useEditorStore.getState();
    const at = { screen: { x: 0, y: 0 }, flow: { x: 0, y: 0 } };
    setSelection(["osc1.out->out.in"]);
    openPalette({ ...at, from: null });
    expect(useEditorStore.getState().palette?.into).toEqual(cable);
    openPalette({ ...at, from: from("osc1.sync") });
    expect(useEditorStore.getState().palette?.into).toBeNull();
    // A box that an undo took away may still be in the selection: it does not count.
    setSelection(["osc1.out->out.in", "flt1"]);
    openPalette({ ...at, from: null });
    expect(useEditorStore.getState().palette?.into).toEqual(cable);
    setSelection(["osc1.out->out.in", "osc1"]);
    openPalette({ ...at, from: null });
    expect(useEditorStore.getState().palette?.into).toBeNull();
    closePalette();
  });
});

describe("new boxes", () => {
  test("a box from the palette never lands on another", () => {
    store().load(defaultPatch());
    for (const type of ["filter", "sum", "modulator", "keyboard"] as BlockType[]) {
      addFromPalette(type, { x: 200, y: 200 }, null);
    }
    addFromPalette("delay", { x: 200, y: 200 }, from("osc1.out"));
    // A driven voice is taller (its Drive row opens): in a cable, and as a cable's end.
    addFromPalette("dynamical", { x: 200, y: 200 }, null, { from: "osc1.out", to: "out.in" });
    addFromPalette("dynamical", { x: 200, y: 200 }, from("osc1.sync"));
    const { doc } = store();
    const placed = layout(doc);
    const rects = doc.blocks.map((b) => ({ ...placed.get(b.id)!, ...blockSize(doc, b) }));
    expect(rects).toHaveLength(9);
    const added = rects.slice(2);
    for (const a of added) {
      for (const b of rects) {
        if (a === b) continue;
        const apart =
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y;
        expect(apart).toBe(true);
      }
    }
  });

  const specs = BLOCK_SPECS.sum.params as Record<string, unknown>;
  const before = specs.law;
  afterEach(() => {
    if (before === undefined) delete specs.law;
    else specs.law = before;
  });

  test("a new Filter starts near 450 Hz, written in the patch", () => {
    store().load(defaultPatch());
    const id = store().addBlock("filter", { x: 0, y: 0 });
    const cutoff = store().doc.blocks.find((b) => b.id === id)?.params?.cutoff as number;
    expect(Math.abs(filterCutoffHz(cutoff, 48_000) - 450)).toBeLessThan(2);
    expect(BLOCK_SPECS.filter.params.cutoff?.default).toBe(0.6); // old patches: unchanged
  });

  test("a new Sum asks for the even law only where the engine has it", () => {
    delete specs.law;
    expect(startParams("sum")).toEqual({});
    specs.law = { kind: "enum", values: ["plain", "even"], default: "plain" };
    expect(startParams("sum")).toEqual({ law: "even" });
  });
});
