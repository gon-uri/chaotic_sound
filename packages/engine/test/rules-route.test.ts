/**
 * The route to chaos (spec v0.9 §4.2 "Range", §7; ADR 0033): the `range` setting, the
 * catalog's route view, the bifurcation-diagram helper, live edits and coupling.
 */

import { describe, expect, test } from "vitest";
import { renderOffline } from "../src/adapters/offline.ts";
import { bifurcationDiagram } from "../src/core/bifurcation.ts";
import { Catalog, type RangeName } from "../src/core/catalog.ts";
import { Engine } from "../src/core/engine.ts";
import type { PatchDocument } from "../src/core/patch.ts";
import { catalog, single } from "./helpers.ts";

const CAT = new Catalog(catalog);
const ROUTES = ["rossler", "chua", "sprottjerk"] as const;

/** Distinct values of one column, values closer than `tol` being one. */
function distinct(values: Float64Array, from: number, to: number, tol = 2e-3): number {
  const v = Array.from(values.subarray(from, to)).sort((a, b) => a - b);
  if (v.length === 0) return 0;
  let n = 1;
  for (let i = 1; i < v.length; i++) if (v[i]! - v[i - 1]! > tol) n++;
  return n;
}

function render(doc: PatchDocument, frames = 4800): Float64Array {
  return renderOffline(doc, catalog, { sampleRate: 48_000, frames }).left;
}

describe("the route view of the catalog", () => {
  test("systems with a route, and the rule for the others", () => {
    for (const [name, e] of CAT.entries) {
      expect(e.hasRoute, name).toBe((ROUTES as readonly string[]).includes(name));
      if (!e.hasRoute) expect(e.forRange("route")).toBe(e); // spec §4.2: route plays chaos
      expect(e.forRange("chaos")).toBe(e);
    }
  });

  test.each(ROUTES)("%s: knob map, default and tables come from the route", (name) => {
    const e = CAT.get(name);
    const r = e.routeJson!; // `!`: "not null here" (hasRoute is true)
    const v = e.forRange("route");
    expect(v.forRange("route")).toBe(v); // a view has no route of its own
    expect(e.forRange("route")).toBe(v); // built once
    expect(v.paramValue(0)).toBe(r.p[0]);
    expect(v.paramValue(1)).toBe(r.p[r.p.length - 1]);
    expect(v.uDefault).toBe(r.u_default);
    expect(v.hMax).toBe(r.h_max);
    expect(Array.from(v.initialCondition)).toEqual(r.initial_condition);
    expect(v.defaultObservable).toBe(e.defaultObservable);
    expect(v.defaultCoupling).toBe(e.defaultCoupling);
    for (const k of ["first_doubling", "second_doubling", "third_doubling", "chaos"] as const) {
      expect(v.paramValue(r.landmarks[k].u)).toBe(r.landmarks[k].p);
    }
  });
});

describe("the range setting", () => {
  test("chaos is the default: writing it changes nothing", () => {
    const a = render(single({ system: "chua" }));
    const b = render(single({ system: "chua", range: "chaos" }));
    expect(Array.from(b)).toEqual(Array.from(a));
  });

  test("route on a system without one plays its chaotic range", () => {
    const a = render(single({ system: "rikitake" }));
    const b = render(single({ system: "rikitake", range: "route" }));
    expect(Array.from(b)).toEqual(Array.from(a));
  });

  test("route sounds different from chaos, and is level-normalised", () => {
    const a = render(single({ system: "rossler", param: 0.3 }), 24_000);
    const b = render(single({ system: "rossler", param: 0.3, range: "route" }), 24_000);
    expect(Array.from(b)).not.toEqual(Array.from(a));
    let s = 0;
    for (let i = 4800; i < b.length; i++) s += b[i]! * b[i]!;
    const level = Math.sqrt(s / (b.length - 4800));
    // amp 1, Output volume 0.5 (perceptual: 0.5^1.661 ≈ 0.316): RMS ≈ 0.25·0.316 ≈ 0.079.
    expect(level).toBeGreaterThan(0.06);
    expect(level).toBeLessThan(0.1);
  });

  test("an unknown range is refused", () => {
    expect(() => render(single({ range: "routes" }))).toThrow(/range/);
  });

  test("a live range change rebuilds the voice; a knob move across a doubling does not", () => {
    const eng = new Engine({ maxFrames: 128 });
    eng.load(single({ system: "rossler", range: "route", param: 0.2 }), catalog, 48_000);
    const l = new Float64Array(128);
    const r = new Float64Array(128);
    for (let i = 0; i < 40; i++) eng.process(128, l, r);
    // A knob move is live (the block keeps its state): no restart of the sound.
    eng.setParam("osc", "param", 0.3); // across the first doubling (u = 0.25)
    eng.process(128, l, r);
    expect(Math.abs(l[0]!)).toBeGreaterThan(1e-3); // still sounding: no fade-in from 0
    eng.edit({ op: "setParams", id: "osc", params: { range: "chaos" } });
    eng.process(128, l, r);
    // Rebuilt: the amp fades in again from 0 (at the voice's own output: at the speakers the
    // old voice still fades out, spec §6 "Cable fades").
    expect(Math.abs(eng.block("osc")!.outputs[0]![0]![0]!)).toBeLessThan(1e-3);
  });
});

describe("coupling with a route", () => {
  test("a route follower locks to a chaos-range leader of its kind", () => {
    const doc: PatchDocument = {
      format: "chaotic-sound-patch",
      version: 0,
      blocks: [
        { id: "a", type: "dynamical", params: { system: "rossler", seed: 1, param: 0.9 } },
        {
          id: "b",
          type: "dynamical",
          params: { system: "rossler", range: "route", param: 0.9, seed: 2, coupling: 0.8 },
        },
        { id: "out", type: "output" },
      ],
      cables: [
        { from: "a.sync", to: "b.drive" },
        { from: "b.out", to: "out.in" },
      ],
    };
    const fs = 48_000;
    const res = renderOffline(doc, catalog, {
      sampleRate: fs,
      frames: 4 * fs,
      taps: ["a.sync", "b.sync"],
    });
    // A tap is the port's first channel (sync carries the same value on both).
    const a = res.taps.get("a.sync")!;
    const b = res.taps.get("b.sync")!;
    let sab = 0;
    let saa = 0;
    let sbb = 0;
    for (let i = 3 * fs; i < 4 * fs; i++) {
      sab += a[i]! * b[i]!;
      saa += a[i]! * a[i]!;
      sbb += b[i]! * b[i]!;
    }
    expect(sab / Math.sqrt(saa * sbb)).toBeGreaterThan(0.95);
    for (const d of Object.values(res.diagnostics)) expect(d.safety_resets ?? 0).toBe(0);
  });
});

describe("bifurcationDiagram", () => {
  const KNOBS = Float64Array.from({ length: 200 }, (_, i) => i / 199);

  test.each(ROUTES)("%s: 1, 2 and 4 values in periods 1, 2, 4; many in chaos", (name) => {
    const m = CAT.get(name).routeJson!.landmarks;
    const d = bifurcationDiagram(CAT, name, "route", KNOBS);
    expect(d.resets).toBe(0);
    expect(d.columnStart.length).toBe(KNOBS.length + 1);
    for (const v of d.value) expect(v >= 0 && v <= 1).toBe(true);
    const count = (u: number): number => {
      let c = 0;
      for (let k = 1; k < KNOBS.length; k++)
        if (Math.abs(KNOBS[k]! - u) < Math.abs(KNOBS[c]! - u)) c = k;
      return distinct(d.value, d.columnStart[c]!, d.columnStart[c + 1]!);
    };
    expect(count(0.5 * m.first_doubling.u)).toBe(1);
    expect(count(0.5 * (m.first_doubling.u + m.second_doubling.u))).toBe(2);
    expect(count(0.5 * (m.second_doubling.u + m.third_doubling.u))).toBe(4);
    expect(count(0.97)).toBeGreaterThan(12); // chaos past the period-3 window
    expect(count(0.5 * (m.chaos.u + 0.84))).toBeGreaterThan(12); // chaos before it
    if (m.period3 !== undefined) expect(count(0.5 * (m.period3.u[0] + m.period3.u[1]))).toBe(3);
  });

  test("a single column agrees on the count; the result is deterministic", () => {
    const a = bifurcationDiagram(CAT, "rossler", "route", [0.375]);
    expect(distinct(a.value, 0, a.count)).toBe(2);
    const b = bifurcationDiagram(CAT, "rossler", "route", [0.375]);
    expect(Array.from(b.value)).toEqual(Array.from(a.value));
  });

  test("the chaotic range works too, and 200 columns take well under a second", () => {
    const ranges: RangeName[] = ["chaos", "route"];
    for (const range of ranges) {
      // Processor time, not the clock on the wall: other programs must not fail this test.
      const before = process.cpuUsage();
      const d = bifurcationDiagram(CAT, "rossler", range, KNOBS);
      const ms = process.cpuUsage(before).user / 1000;
      expect(d.count).toBeGreaterThan(KNOBS.length);
      expect(ms).toBeLessThan(1500); // measured ≈ 0.2 s on an M1 Pro; loose for loaded CI
    }
  });
});
