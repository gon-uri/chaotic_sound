/**
 * The booth's variants and earlier versions (ADR 0044, "Comparing by ear"): the index
 * (booth/variants/index.ts) names real files and real parents, every variant sits directly
 * under its parent (also after the "listen again" sort), variants do not count in
 * "N / 69 heard", the export has a "Comparisons" group, and an earlier version identical
 * to its parent is hidden.
 */

import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { PatchDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import {
  comparisons,
  comparisonsMarkdown,
  placeVariants,
  realItems,
  variantItems,
  variantKey,
  withKeys,
} from "../src/booth/compare.ts";
import { type BoothItem, boothItems } from "../src/booth/data.ts";
import { PARENT_LABEL, VARIANTS, type VariantEntry } from "../src/booth/variants/index.ts";
import { exportMarkdown, fingerprint, type Hearing, type Reviews } from "../src/booth/verdicts.ts";
import { validatePatch } from "../src/store/patchStore.ts";

const DIR = join(import.meta.dirname, "../src/booth/variants");

/** A small real item, as data.ts would build it. */
const EMPTY_PATCH = {
  format: "chaotic-sound-patch",
  version: 0,
  blocks: [],
  cables: [],
} as unknown as PatchDocument;

function realItem(key: string, patch: PatchDocument = EMPTY_PATCH): BoothItem {
  return {
    key,
    group: "preset",
    title: key,
    file: `${key}.json`,
    patch,
    row: null,
    figureUrl: null,
    fp: fingerprint(patch),
    about: { title: null, description: "", tryThis: null, steps: [], link: null },
  };
}

const entry = (file: string, parent: string, kind: VariantEntry["kind"]): VariantEntry => ({
  file,
  parent,
  kind,
  title: file,
  label: kind === "before" ? "before" : file[0]!.toUpperCase(),
  about: "",
});

describe("the index of variants", () => {
  const items = boothItems();
  const realKeys = new Set(realItems(items).map((i) => i.key));

  test("every entry has its file, a valid patch, and a parent among the booth's patches", () => {
    const files = new Set(readdirSync(DIR).filter((f) => f.endsWith(".json")));
    for (const e of VARIANTS) {
      expect(files.has(e.file), e.file).toBe(true);
      expect(realKeys.has(e.parent), `${e.file}: parent ${e.parent}`).toBe(true);
      expect(e.about.length, e.file).toBeGreaterThan(40);
    }
    for (const it of items.filter((i) => i.variantOf !== undefined)) {
      expect(() => validatePatch(it.patch), it.key).not.toThrow();
    }
    // Every file in the folder is in the index (none forgotten).
    expect([...files].sort()).toEqual(VARIANTS.map((e) => e.file).sort());
  });

  test("in the booth's list, every variant comes directly after its parent", () => {
    let parent: string | null = null;
    for (const it of items) {
      if (it.variantOf === undefined) parent = it.key;
      else expect(it.variantOf.parent, it.key).toBe(parent);
    }
    expect(items.filter((i) => i.group === "variant").every((i) => i.row === null)).toBe(true);
  });

  test("a variant plays the key phrase exactly when its parent does", () => {
    for (const v of items.filter((i) => i.variantOf !== undefined)) {
      const parent = items.find((i) => i.key === v.variantOf!.parent)!;
      expect(withKeys(v), v.key).toBe(withKeys(parent));
    }
  });

  test("Butterfly Sings: the real preset is A, then before, B and C", () => {
    expect(PARENT_LABEL["preset/butterfly_sings"]).toBe("A");
    const labels = VARIANTS.filter((e) => e.parent === "preset/butterfly_sings").map(
      (e) => e.label,
    );
    expect(labels).toEqual(["before", "B", "C"]);
  });
});

describe("placing and counting", () => {
  const a = realItem("preset/a");
  const b = realItem("preset/b");
  const c = realItem("demo/c");
  const docs = {
    "a.before.json": { blocks: [{ id: "old", type: "output", params: {} }], cables: [] },
    "a.variant_x.json": { blocks: [{ id: "x", type: "output", params: {} }], cables: [] },
    "c.before.json": { blocks: [{ id: "c0", type: "output", params: {} }], cables: [] },
  } as unknown as Record<string, PatchDocument>;
  const entries = [
    entry("a.before.json", "preset/a", "before"),
    entry("a.variant_x.json", "preset/a", "variant"),
    entry("c.before.json", "demo/c", "before"),
    entry("missing.json", "preset/b", "before"), // no file: left out
    entry("a.before.json", "preset/gone", "before"), // no parent: left out
  ];
  const vs = variantItems(entries, docs, [a, b, c]);

  test("variant items: keyed by file, grouped as variants, not measured", () => {
    expect(vs.map((v) => v.key)).toEqual([
      "variant/a.before",
      "variant/a.variant_x",
      "variant/c.before",
    ]);
    expect(variantKey("x.json")).toBe("variant/x");
    expect(vs.every((v) => v.group === "variant" && v.row === null)).toBe(true);
  });

  test("each variant directly after its parent, also after the listen-again sort", () => {
    expect(placeVariants([a, b, c], vs).map((i) => i.key)).toEqual([
      "preset/a",
      "variant/a.before",
      "variant/a.variant_x",
      "preset/b",
      "demo/c",
      "variant/c.before",
    ]);
    // c is to hear again and sorts to the top: its earlier version goes with it.
    expect(placeVariants([c, a, b], vs).map((i) => i.key)).toEqual([
      "demo/c",
      "variant/c.before",
      "preset/a",
      "variant/a.before",
      "variant/a.variant_x",
      "preset/b",
    ]);
  });

  test("the count of patches heard leaves the variants out", () => {
    const all = placeVariants([a, b, c], vs);
    expect(realItems(all).map((i) => i.key)).toEqual(["preset/a", "preset/b", "demo/c"]);
  });

  test("an earlier version identical to its parent now is hidden (a reverted change)", () => {
    const patch = { blocks: [{ id: "same", type: "output", params: {} }], cables: [] };
    const parent = realItem("preset/p", patch as unknown as PatchDocument);
    // The same patch, written with other formatting and key order: the same fingerprint.
    const copy = JSON.parse(JSON.stringify(patch)) as PatchDocument;
    const out = variantItems(
      [
        entry("p.before.json", "preset/p", "before"),
        entry("p.variant.json", "preset/p", "variant"),
      ],
      { "p.before.json": copy, "p.variant.json": copy },
      [parent],
    );
    // The "before" is hidden; a variant is a design to choose, so it stays even if equal.
    expect(out.map((v) => v.key)).toEqual(["variant/p.variant"]);
  });
});

describe("the export's comparisons", () => {
  const a = realItem("preset/butterfly_sings");
  a.title = "Butterfly Sings";
  const docs = {
    "b.json": { blocks: [{ id: "b" }], cables: [] },
    "c.json": { blocks: [{ id: "c" }], cables: [] },
  } as unknown as Record<string, PatchDocument>;
  const vs = variantItems(
    [
      { ...entry("b.json", a.key, "variant"), label: "B", title: "variant B" },
      { ...entry("c.json", a.key, "variant"), label: "C", title: "variant C" },
    ],
    docs,
    [a],
  );
  const items = placeVariants([a, realItem("preset/other")], vs);
  const heard: Hearing = { state: "heard" };

  test("one line per parent shows the choice, then one line per version with its note", () => {
    const reviews: Reviews = {
      [a.key]: { verdict: "fix", note: "a bit\nslow" },
      "variant/b": { verdict: "fine", note: "this one" },
      "variant/c": { verdict: "drop", note: "" },
    };
    const list = comparisons(items, { [a.key]: "A" }, () => heard);
    expect(list).toHaveLength(1);
    const md = comparisonsMarkdown(list, reviews).join("\n");
    expect(md).toContain("## Comparisons (1)");
    expect(md).toContain("- **Butterfly Sings**: A fix, B fine, C drop");
    expect(md).toContain("  - A: Butterfly Sings (`preset/butterfly_sings.json`): fix: a bit slow");
    expect(md).toContain("  - B: variant B (`apps/web/src/booth/variants/b.json`): fine: this one");
    // A version not heard yet says so; a parent without a label is "now".
    const md2 = comparisonsMarkdown(
      comparisons(items, {}, () => heard),
      {},
    ).join("\n");
    expect(md2).toContain("now not heard, B not heard, C not heard");
  });

  test("the group sits in the export; the count stays on the real patches", () => {
    const reviews: Reviews = { [a.key]: { verdict: "fine", note: "" } };
    const real = realItems(items).map((i) => ({
      key: i.key,
      title: i.title,
      file: i.file,
      flags: [],
    }));
    const md = exportMarkdown(
      real,
      reviews,
      comparisonsMarkdown(
        comparisons(items, {}, () => heard),
        reviews,
      ),
    );
    expect(md).toContain("1 of 2 patches heard");
    expect(md.indexOf("## Comparisons")).toBeLessThan(md.indexOf("## Fine"));
    expect(comparisonsMarkdown([], reviews)).toEqual([]);
  });
});
