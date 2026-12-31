/**
 * The attractor poster's pure parts (share/poster.ts, share/equations.ts, presets/orbit.ts):
 * the page layout, the orbit sampling and the words printed on it. The painting itself needs
 * a browser canvas and was checked there.
 */

import { getSystem, SYSTEMS } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import { factsFor } from "../src/learn/facts.ts";
import type { Rect } from "../src/presets/draw.ts";
import { CLASSIC_VIEW, fitOrbit, flatOrbit } from "../src/presets/orbit.ts";
import { EQUATIONS, formatValue } from "../src/share/equations.ts";
import {
  CREDIT,
  type Orientation,
  POSTER_LAPS,
  POSTER_POINTS_PER_LAP,
  POSTER_SIZE,
  posterContent,
  posterFileName,
  posterLayout,
  posterOrbit,
} from "../src/share/poster.ts";
import { catalog, catalogDocument } from "../src/store/catalog.ts";
import { backdropRect } from "../src/welcome/Backdrop.tsx";
import { shouldOpenAtStart } from "../src/welcome/welcomeStore.ts";

const ORIENTATIONS: Orientation[] = ["portrait", "landscape"];

const inside = (r: Rect, w: number, h: number): boolean =>
  r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h && r.w > 0 && r.h > 0;
const disjoint = (a: Rect, b: Rect): boolean =>
  a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

describe("poster layout", () => {
  test.each(ORIENTATIONS)("%s: at least 3000 px on the long side, A4 proportions", (o) => {
    const { w, h } = POSTER_SIZE[o];
    expect(Math.max(w, h)).toBeGreaterThanOrEqual(3000);
    expect(Math.max(w, h) / Math.min(w, h)).toBeCloseTo(Math.SQRT2, 2);
    expect(o === "portrait" ? h > w : w > h).toBe(true);
  });

  test.each(ORIENTATIONS)("%s: plot and text stay on the page and never overlap", (o) => {
    const L = posterLayout(o);
    const boxes = [L.plot, ...L.columns];
    for (const r of boxes) expect(inside(r, L.w, L.h), JSON.stringify(r)).toBe(true);
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) expect(disjoint(boxes[i]!, boxes[j]!)).toBe(true);
    }
    // The credit line sits below everything else, inside the page.
    for (const r of boxes) expect(L.credit.y).toBeGreaterThan(r.y + r.h);
    expect(L.credit.y).toBeLessThan(L.h);
  });

  test.each(ORIENTATIONS)("%s: the orbit gets most of the page", (o) => {
    const L = posterLayout(o);
    expect((L.plot.w * L.plot.h) / (L.w * L.h)).toBeGreaterThan(0.45);
  });

  test("the text is large enough to read on paper (≥ 2.5 mm at 300 dpi)", () => {
    for (const o of ORIENTATIONS) {
      const t = posterLayout(o).type;
      for (const size of Object.values(t)) expect(size).toBeGreaterThanOrEqual(30); // 30 px = 2.5 mm
    }
  });

  test("file names", () => {
    expect(posterFileName("lorenz", "portrait")).toBe("lorenz-attractor-portrait.png");
  });
});

describe("orbit sampling", () => {
  test.each(SYSTEMS.map((s) => s.name))("%s: a long finite orbit that fills its box", (name) => {
    const u = catalog.get(name).uDefault;
    const o = posterOrbit(catalog, name, u);
    expect(o.count).toBe(POSTER_LAPS * POSTER_POINTS_PER_LAP);
    expect(o.samplesPerPeriod).toBe(POSTER_POINTS_PER_LAP);
    let maxX = 0;
    let maxY = 0;
    for (let n = 0; n < o.count; n++) {
      const x = o.xy[2 * n]!;
      const y = o.xy[2 * n + 1]!;
      expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
      maxX = Math.max(maxX, Math.abs(x));
      maxY = Math.max(maxY, Math.abs(y));
    }
    // Centred, the longer side exactly 2 units.
    expect(Math.max(o.width, o.height)).toBeCloseTo(2, 5);
    expect(maxX).toBeLessThanOrEqual(o.width / 2 + 1e-5);
    expect(maxY).toBeLessThanOrEqual(o.height / 2 + 1e-5);
    // Not a degenerate line: both sides have some extent.
    expect(Math.min(o.width, o.height)).toBeGreaterThan(0.3);
  });

  test("deterministic: the same poster twice", () => {
    const a = flatOrbit(catalog, "lorenz", 0.5, { count: 2000, samplesPerPeriod: 40 });
    const b = flatOrbit(catalog, "lorenz", 0.5, { count: 2000, samplesPerPeriod: 40 });
    expect(a.xy).toEqual(b.xy);
  });

  test("every system has a classic view", () => {
    for (const s of SYSTEMS) expect(CLASSIC_VIEW[s.name], s.name).toBeDefined();
  });

  test("fitOrbit centres and scales", () => {
    const o = fitOrbit(Float32Array.of(0, 0, 4, 2, 2, 1), 3, 1);
    expect(o.width).toBeCloseTo(2);
    expect(o.height).toBeCloseTo(1);
    expect([...o.xy]).toEqual([-1, -0.5, 1, 0.5, 0, 0]);
  });
});

describe("poster words", () => {
  test.each(SYSTEMS.map((s) => s.name))("%s: equations, every parameter, the knob", (name) => {
    const def = getSystem(name);
    const eq = EQUATIONS[name]!;
    expect(eq.lines.length).toBeGreaterThanOrEqual(def.variables.length);
    for (const p of def.paramNames) expect(eq.symbols[p], `${name}.${p}`).toBeDefined();
    const entry = catalog.get(name);
    const c = posterContent(catalogDocument, name, entry.paramValue(0.25), factsFor(name));
    expect(c.params.map((p) => p.symbol)).toEqual(def.paramNames.map((p) => eq.symbols[p]));
    const knob = c.params.filter((p) => p.knob);
    expect(knob).toHaveLength(1);
    expect(knob[0]!.value).toBe(formatValue(entry.paramValue(0.25)));
    expect(c.byline).toMatch(/· \d{4}$/);
    expect(c.credit).toBe(CREDIT);
    expect(c.credit).toContain("gon-uri.github.io/chaotic_sound");
  });

  test("values", () => {
    expect(formatValue(28)).toBe("28");
    expect(formatValue(0.44708333)).toBe("0.4471");
    expect(formatValue(-1.142857)).toBe("−1.143");
    expect(formatValue(Number.NaN)).toBe("–");
  });
});

describe("the welcome", () => {
  test("opens on every visit, but not over what the address asks for", () => {
    expect(shouldOpenAtStart("", false, false)).toBe(true);
    expect(shouldOpenAtStart("?mute", false, false)).toBe(true);
    expect(shouldOpenAtStart("", false, true)).toBe(false);
    expect(shouldOpenAtStart("?nowelcome", false, false)).toBe(false);
    expect(shouldOpenAtStart("?mute&nowelcome", false, false)).toBe(false);
    expect(shouldOpenAtStart("", true, false)).toBe(false);
    for (const flag of ["?lesson=order", "?teach", "?mute&curtain", "?booth"]) {
      expect(shouldOpenAtStart(flag, false, false), flag).toBe(false);
    }
  });

  test("the drawing stays on screen at any size", () => {
    for (const [w, h] of [
      [375, 812],
      [667, 375],
      [800, 600],
      [1440, 900],
      [2560, 1440],
    ] as const) {
      expect(inside(backdropRect(w, h), w, h)).toBe(true);
    }
  });
});
