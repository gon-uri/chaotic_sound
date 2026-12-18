/**
 * The Learn-more exhibit's pure logic: cutting the system pages into tabs, and the rules of
 * docs/systems/facts.json (every fact traceable to its page, every experiment playable).
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { audioVariables, getSystem, SYSTEMS } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { experimentChanges, factsFor, knobOf, onKnob, wordCount } from "../src/learn/facts.ts";
import {
  highlightParam,
  references,
  section,
  soundNotesReady,
  splitPage,
  synthItems,
} from "../src/learn/markdown.ts";
import { catalog } from "../src/store/catalog.ts";

const page = (name: string): string =>
  readFileSync(resolve(import.meta.dirname, `../../../docs/systems/${name}.md`), "utf8");

describe("splitting a system page", () => {
  test("every page has the sections the tabs need", () => {
    for (const s of SYSTEMS) {
      const p = splitPage(page(s.name));
      expect(p.title.length).toBeGreaterThan(0);
      expect(p.lead.length).toBeGreaterThan(0);
      for (const h of [
        "In plain words",
        "Equations",
        "The parameter you control",
        "Properties",
        "History",
        "In chaotic_sound",
        "References",
      ]) {
        expect(section(p, h), `${s.name}: ${h}`).not.toBeNull();
      }
      expect(references(section(p, "References")).size).toBeGreaterThan(10);
    }
  });

  test("sound notes are hidden while they say 'to be filled'", () => {
    expect(soundNotesReady("To be filled in after listening tests.")).toBe(false);
    expect(soundNotesReady(null)).toBe(false);
    expect(soundNotesReady("z sounds pitched.")).toBe(true);
  });

  test("the 'In chaotic_sound' list becomes titled items", () => {
    const { intro, items } = synthItems(
      "Intro line.\n\n- **What you hear:** by default $z$.\n- **The knob** sweeps $c$.\n  - nested\n- plain item. More.",
    );
    expect(intro).toBe("Intro line.");
    expect(items.map((i) => i.title)).toEqual(["What you hear", "The knob", "plain item"]);
    expect(items[0]!.body).toBe("by default $z$.");
    expect(items[1]!.body).toBe("**The knob** sweeps $c$.\n- nested");
    for (const s of SYSTEMS) {
      const body = section(splitPage(page(s.name)), "In chaotic_sound")!;
      expect(synthItems(body).items.length).toBeGreaterThanOrEqual(4);
    }
  });

  test("the knob's parameter is highlighted in math only, as a whole symbol", () => {
    expect(highlightParam("$\\rho = 28$ and rho", "rho")).toBe(
      "$\\htmlClass{knob-param}{\\rho} = 28$ and rho",
    );
    expect(highlightParam("$$x - c + \\cos z \\cdot c_1$$ c", "c")).toBe(
      "$$x - \\htmlClass{knob-param}{c} + \\cos z \\cdot \\htmlClass{knob-param}{c}_1$$ c",
    );
    expect(highlightParam("$\\rhox$", "rho")).toBe("$\\rhox$");
  });
});

describe("facts.json", () => {
  test("every system has a card that follows the rules", () => {
    for (const s of SYSTEMS) {
      const f = factsFor(s.name);
      expect(f, s.name).not.toBeNull();
      if (!f) continue;
      const refs = references(section(splitPage(page(s.name)), "References"));
      expect(wordCount(f.summary)).toBeLessThanOrEqual(40);
      expect(f.numbers.length).toBeGreaterThanOrEqual(3);
      expect(f.numbers.length).toBeLessThanOrEqual(4);
      expect(f.experiments.length).toBeGreaterThanOrEqual(2);
      expect(f.experiments.length).toBeLessThanOrEqual(4);
      const cited = [
        ...f.summaryRefs,
        ...f.numbers.flatMap((n) => n.refs ?? []),
        ...f.experiments.flatMap((e) => e.refs ?? []),
      ];
      for (const r of cited) expect(refs.has(r), `${s.name} cites [${r}]`).toBe(true);
      // Every number names its source: a reference or a section of the page.
      for (const n of f.numbers) expect((n.refs?.length ?? 0) > 0 || !!n.section).toBe(true);
    }
  });

  test("every experiment can be played on a box", () => {
    for (const s of SYSTEMS) {
      const entry = catalog.get(s.name);
      const heard = audioVariables(getSystem(s.name));
      for (const e of factsFor(s.name)!.experiments) {
        if (e.set?.p !== undefined) expect(onKnob(entry, e.set.p), e.id).toBe(true);
        if (e.set?.observable !== undefined) expect(heard).toContain(e.set.observable);
        if (e.section === "Sound notes") expect(e.prediction, e.id).toBeTruthy();
        const changes = experimentChanges(entry, e);
        expect(Object.keys(changes).length + (e.sweep ? 1 : 0)).toBeGreaterThan(0);
      }
    }
  });

  test("knob positions convert both ways", () => {
    const e = catalog.get("lorenz");
    expect(knobOf(e, e.pMin)).toBe(0);
    expect(knobOf(e, e.pMax)).toBe(1);
    expect(knobOf(e, 28)).toBeCloseTo(0.0718, 3);
    expect(onKnob(catalog.get("duffing"), 0.35)).toBe(false);
  });
});

describe("tables", () => {
  test("pipe tables are cut out with their cells", async () => {
    const { splitTables } = await import("../src/learn/markdown.ts");
    const chunks = splitTables(
      "Intro\n\n| $c$ | What |\n|---|---|\n| 1 | one |\n| 2 | two |\n\nAfter",
    );
    expect(chunks.map((c) => c.kind)).toEqual(["md", "table", "md"]);
    const t = chunks[1]!;
    if (t.kind !== "table") throw new Error("expected a table");
    expect(t.header).toEqual(["$c$", "What"]);
    expect(t.rows).toEqual([
      ["1", "one"],
      ["2", "two"],
    ]);
    for (const s of SYSTEMS) {
      const body = section(splitPage(page(s.name)), "The parameter you control")!;
      const tables = splitTables(body).filter((c) => c.kind === "table");
      expect(tables.length, s.name).toBe(1);
      for (const tb of tables) {
        if (tb.kind !== "table") continue;
        for (const r of tb.rows)
          expect(r.length, `${s.name}: ${r.join("|")}`).toBe(tb.header.length);
      }
    }
  });
});

describe("orbit diagram grid", () => {
  test("columns cover the knob, and extend only inside the explored range", async () => {
    const { diagramGrid, trustedColumns, coarseToFine } = await import(
      "../src/learn/workerProtocol.ts"
    );
    // Lorenz: the lab swept 24.8–80, the knob is 24.8–69.45: extension above only.
    const g = diagramGrid(24.8, 69.45, [24.8, 80]);
    expect(g.first).toBe(0);
    expect(g.ps[g.first]).toBeCloseTo(24.8, 10);
    expect(g.ps[g.last]).toBeCloseTo(69.45, 10);
    expect(g.last - g.first + 1).toBe(200);
    expect(g.hi).toBeLessThanOrEqual(80);
    expect(g.hi).toBeGreaterThan(79);
    // Extension limited to 35% of the width on each side.
    const r = diagramGrid(4.2375, 8.815, [3, 12]);
    expect(r.lo).toBeGreaterThanOrEqual(4.2375 - 0.35 * (8.815 - 4.2375) - 1e-9);
    expect(r.lo).toBeGreaterThan(3);
    // A column with resets hides itself and everything beyond it.
    const resets = g.ps.map(() => 0);
    resets[g.last + 5] = 3;
    const ok = trustedColumns(g, resets);
    expect(ok[g.last + 4]).toBe(true);
    expect(ok[g.last + 5]).toBe(false);
    expect(ok[g.last + 6]).toBe(false);
    // Coarse to fine visits every column once, every 16th first.
    const order = coarseToFine(50);
    expect(new Set(order).size).toBe(50);
    expect(order.slice(0, 4)).toEqual([0, 16, 32, 48]);
  });
});
