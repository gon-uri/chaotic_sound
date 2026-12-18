/**
 * The visualization helpers of src/core/trajectory.ts (the Learn-more pages). They are not in
 * the audio path, but they must use the audio path's kernel and catalog data, so these tests
 * also check that they agree with it.
 */

import { describe, expect, test } from "vitest";
import { Catalog } from "../src/core/catalog.ts";
import {
  attractorPoints,
  attractorScale,
  fft,
  growthRate,
  integrateOrbit,
  knobOfParam,
  localMaxima,
  orbitDiagramColumn,
  twinOrbits,
  welchSpectrum,
} from "../src/core/trajectory.ts";
import { catalog } from "./helpers.ts";

const CAT = new Catalog(catalog);

describe("integrateOrbit", () => {
  test("attractorPoints is integrateOrbit from the catalog's initial condition", () => {
    const a = attractorPoints(CAT, "lorenz", 0.5, 500);
    const o = integrateOrbit(CAT, "lorenz", 0.5, { count: 500 });
    expect(Array.from(o.points)).toEqual(Array.from(a.points));
    expect(o.resets).toBe(0);
    expect(o.dt).toBeCloseTo(CAT.get("lorenz").period(0.5) / 48, 12);
  });

  test("a continuation from `final` equals one longer run", () => {
    const long = integrateOrbit(CAT, "rossler", 0.3, { count: 400 });
    const first = integrateOrbit(CAT, "rossler", 0.3, { count: 200 });
    const second = integrateOrbit(CAT, "rossler", 0.3, {
      count: 200,
      transientPeriods: 0,
      x0: first.final,
    });
    expect(Array.from(second.points)).toEqual(Array.from(long.points.slice(600)));
  });

  test("the parameter can be overridden, also outside the knob's range", () => {
    const entry = CAT.get("rossler");
    const inRange = integrateOrbit(CAT, "rossler", 0.4, { count: 300 });
    const same = integrateOrbit(CAT, "rossler", 0.4, { count: 300, p: entry.paramValue(0.4) });
    expect(Array.from(same.points)).toEqual(Array.from(inRange.points));
    // c = 3.5 is below the knob's range: period 2 (two alternating laps), still bounded.
    const below = integrateOrbit(CAT, "rossler", 0, { count: 3000, p: 3.5, transientPeriods: 200 });
    expect(below.resets).toBe(0);
  });

  test("a wrong initial state is rejected", () => {
    expect(() => integrateOrbit(CAT, "lorenz", 0.5, { count: 10, x0: [1, 2] })).toThrow(RangeError);
  });
});

describe("twinOrbits and growthRate (the butterfly effect)", () => {
  test("twins start 1e-6 apart and end an attractor's width apart", () => {
    const start = integrateOrbit(CAT, "lorenz", 0.07, { count: 1 }).final; // ρ ≈ 28
    const tw = twinOrbits(CAT, "lorenz", 0.07, start, 48 * 60);
    expect(tw.distance[0]).toBeLessThan(1e-5);
    const scale = attractorScale(tw.a);
    expect(Math.max(...tw.distance)).toBeGreaterThan(0.3 * scale);
  });

  test("the fitted rate is near the largest Lyapunov exponent (Lorenz at ρ = 28: ≈ 0.9)", () => {
    // One pair is one sample of a fluctuating quantity: average a few, along the orbit.
    const orbit = integrateOrbit(CAT, "lorenz", 0.07, { count: 48 * 200 });
    const scale = attractorScale(orbit);
    const rates: number[] = [];
    for (let k = 0; k < 8; k++) {
      const x0 = orbit.points.slice(k * 48 * 20 * 3, k * 48 * 20 * 3 + 3);
      const tw = twinOrbits(CAT, "lorenz", 0.07, x0, 48 * 60);
      const fit = growthRate(tw.distance, tw.dt, 0.01 * scale, 48);
      if (fit) rates.push(fit.rate);
    }
    const mean = rates.reduce((a, b) => a + b, 0) / rates.length;
    expect(rates.length).toBe(8);
    expect(mean).toBeGreaterThan(0.6);
    expect(mean).toBeLessThan(1.3);
  });

  test("Duffing's twins share the drive phase", () => {
    const start = integrateOrbit(CAT, "duffing", 0.5, { count: 1 }).final;
    const tw = twinOrbits(CAT, "duffing", 0.5, start, 100);
    for (let n = 0; n < 100; n++) expect(tw.b.points[3 * n + 2]).toBe(tw.a.points[3 * n + 2]);
  });

  test("an exact exponential is fitted exactly", () => {
    const d = Float64Array.from({ length: 100 }, (_, n) => 1e-6 * Math.exp(0.5 * n * 0.1));
    const fit = growthRate(d, 0.1, 1);
    expect(fit?.rate).toBeCloseTo(0.5, 10);
    expect(fit?.to).toBe(99);
    const capped = growthRate(d, 0.1, 1e-4);
    expect(capped?.to).toBe(Math.ceil(Math.log(100) / 0.05));
    expect(growthRate(d.slice(0, 5), 0.1, 1)).toBeNull();
  });
});

describe("localMaxima and orbitDiagramColumn", () => {
  test("maxima of a sampled sine are refined to its amplitude", () => {
    const s = Float64Array.from({ length: 1000 }, (_, i) => 2 * Math.sin(i * 0.37));
    const m = localMaxima(s, 1, 0);
    expect(m.length).toBeGreaterThan(50);
    for (const v of m) expect(v).toBeCloseTo(2, 2);
  });

  test("strided series pick the right variable", () => {
    const s = Float64Array.from([0, 5, 1, 9, 0, 5]); // (a, b) pairs: a = 0,1,0; b = 5,9,5
    expect(Array.from(localMaxima(s, 2, 0))).toHaveLength(1);
    expect(localMaxima(s, 2, 1)[0]).toBeGreaterThanOrEqual(9);
  });

  test("Rössler: one maximum value in period 1, two in period 2, a band in chaos", () => {
    const distinct = (p: number): number => {
      const col = orbitDiagramColumn(CAT, "rossler", p, "x", 60, 300);
      expect(col.resets).toBe(0);
      // Count clusters of values (gaps above 0.05 separate them).
      const sorted = Array.from(col.maxima).sort((a, b) => a - b);
      let clusters = 1;
      for (let i = 1; i < sorted.length; i++) if (sorted[i]! - sorted[i - 1]! > 0.05) clusters++;
      return clusters;
    };
    expect(distinct(2.5)).toBe(1);
    expect(distinct(3.5)).toBe(2);
    expect(distinct(CAT.get("rossler").pDefault)).toBeGreaterThan(20);
  });
});

describe("fft and welchSpectrum", () => {
  test("fft of a delta is flat, of a cosine is two lines", () => {
    const re = new Float64Array(16);
    const im = new Float64Array(16);
    re[0] = 1;
    fft(re, im);
    for (let k = 0; k < 16; k++) expect(re[k]).toBeCloseTo(1, 12);
    const c = Float64Array.from({ length: 16 }, (_, i) => Math.cos((2 * Math.PI * 3 * i) / 16));
    const ci = new Float64Array(16);
    fft(c, ci);
    expect(c[3]).toBeCloseTo(8, 10);
    expect(c[13]).toBeCloseTo(8, 10);
    expect(Math.abs(c[4]!)).toBeLessThan(1e-9);
    expect(() => fft(new Float64Array(12), new Float64Array(12))).toThrow(RangeError);
  });

  test("the strongest Welch bin is the sine's frequency", () => {
    const dt = 0.01;
    const f = 7.3; // cycles per unit time
    const s = Float64Array.from({ length: 8192 }, (_, i) => Math.sin(2 * Math.PI * f * i * dt));
    const spec = welchSpectrum(s, 1024);
    let best = 0;
    for (let k = 1; k < spec.length; k++) if (spec[k]! > spec[best]!) best = k;
    expect(best / (1024 * dt)).toBeCloseTo(f, 0);
  });

  test("the strongest spectral peak of the heard variable is at 1/P (the catalog's period)", () => {
    for (const name of ["rossler", "duffing"]) {
      const entry = CAT.get(name);
      const u = entry.uDefault;
      const o = integrateOrbit(CAT, name, u, { count: 32 * 256, samplesPerPeriod: 32 });
      const index = o.variables.indexOf(entry.defaultObservable);
      const sig = Float64Array.from({ length: o.count }, (_, n) => o.points[n * o.dim + index]!);
      const spec = welchSpectrum(sig, 2048);
      let best = 1;
      for (let k = 2; k < spec.length; k++) if (spec[k]! > spec[best]!) best = k;
      // bin k is k / (2048 dt) = k / (64 P): the peak should sit at bin ≈ 64.
      expect(Math.abs(best - 64)).toBeLessThanOrEqual(2);
    }
  });
});

describe("the route's pictures read the route's tables (ADR 0033, ADR 0040)", () => {
  const ROUTES = ["rossler", "chua", "sprottjerk"] as const;

  test.each(ROUTES)("%s: knobOfParam inverts the route's knob map", (name) => {
    const v = CAT.get(name).forRange("route");
    for (const u of [0, 0.1, 0.25, 0.4, 0.625, 0.75, 0.87, 1]) {
      expect(knobOfParam(v, v.paramValue(u))).toBeCloseTo(u, 9);
    }
    // And the chaotic range's line, unclipped beyond it.
    const e = CAT.get(name);
    expect(knobOfParam(e, e.paramValue(0.3))).toBeCloseTo(0.3, 12);
    expect(knobOfParam(e, e.pMax + (e.pMax - e.pMin))).toBeCloseTo(2, 12);
  });

  test("integrateOrbit with range route uses the route's map, loop time and start", () => {
    const v = CAT.get("rossler").forRange("route");
    const o = integrateOrbit(CAT, "rossler", 0.1, { count: 300, range: "route" });
    const byP = integrateOrbit(CAT, "rossler", 0.1, {
      count: 300,
      range: "route",
      p: v.paramValue(0.1),
    });
    expect(Array.from(o.points)).toEqual(Array.from(byP.points));
    expect(o.dt).toBeCloseTo(v.period(0.1) / 48, 12);
    const chaos = integrateOrbit(CAT, "rossler", 0.1, { count: 300 });
    expect(Array.from(chaos.points)).not.toEqual(Array.from(o.points));
    // A system without a route plays its chaotic range: the same orbit.
    const a = attractorPoints(CAT, "lorenz", 0.4, 200, 32, 5, "route");
    const b = attractorPoints(CAT, "lorenz", 0.4, 200, 32, 5);
    expect(Array.from(a.points)).toEqual(Array.from(b.points));
  });

  test("orbitDiagramColumn on the route: one maximum in period 1, two in period 2", () => {
    const v = CAT.get("rossler").forRange("route");
    const count = (u: number): number => {
      const col = orbitDiagramColumn(CAT, "rossler", v.paramValue(u), "x", 60, 150, 40, "route");
      expect(col.resets).toBe(0);
      const sorted = Array.from(col.maxima).sort((a, b) => a - b);
      let n = 1;
      for (let i = 1; i < sorted.length; i++) if (sorted[i]! - sorted[i - 1]! > 0.05) n++;
      return n;
    };
    expect(count(0.12)).toBe(1);
    expect(count(0.37)).toBe(2);
    expect(count(0.56)).toBe(4);
  });
});
