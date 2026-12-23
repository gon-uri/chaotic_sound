import { afterEach, describe, expect, test } from "vitest";
import { clearProbes, publishProbes } from "../src/audio/probes.ts";
import {
  boxSignal,
  levelToLight,
  MIN_HIT_GAP_MS,
  SILENT,
  type Signal,
  stepSignal,
} from "../src/ui/signal.ts";

const frame = (level: number) =>
  publishProbes(new Map([["osc1", { values: { level }, trail: null, dim: 0 }]]));

describe("the signal every moving part reads", () => {
  afterEach(clearProbes);

  test("the decibel scale: full is 1, 18 dB down is one half, 36 dB down and silence are 0", () => {
    expect(levelToLight(1)).toBe(1);
    expect(levelToLight(10 ** (-18 / 20))).toBeCloseTo(0.5, 9);
    expect(levelToLight(10 ** (-40 / 20))).toBe(0);
    expect(levelToLight(0)).toBe(0);
    expect(levelToLight(Number.NaN)).toBe(0);
  });

  test("it rises at once and falls with a time constant of 250 ms", () => {
    const loud = stepSignal(SILENT, 0, 1, 33);
    expect(loud.light).toBe(1);
    expect(stepSignal(loud, 33, 0, 283).light).toBeCloseTo(Math.exp(-1), 9);
  });

  test("a hit is a jump; a steady tone hits once; never more than three hits a second", () => {
    let s: Signal = SILENT;
    for (let t = 0; t < 1000; t += 33) s = stepSignal(s, t - 33, 0.5, t);
    expect(s.hits).toBe(1);
    // A drum ten times a second, for ten seconds.
    s = SILENT;
    for (let k = 0; k < 300; k++) s = stepSignal(s, (k - 1) * 33, k % 3 === 0 ? 1 : 0, k * 33);
    expect(s.hits).toBeGreaterThan(0);
    expect(s.hits).toBeLessThanOrEqual(Math.ceil((300 * 33) / MIN_HIT_GAP_MS));
  });

  test("many readers of one frame step the meter once; without a probe it is silent", () => {
    frame(1);
    const a = boxSignal("osc1", 100);
    expect(boxSignal("osc1", 100)).toBe(a);
    expect(a.hits).toBe(1);
    clearProbes();
    expect(boxSignal("osc1", 200)).toBe(SILENT);
  });
});
