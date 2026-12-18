import { describe, expect, it } from "vitest";
import { engineRate, MAX_ENGINE_RATE } from "../src/audio/sampleRate.ts";

describe("engineRate", () => {
  it("keeps the usual rates", () => {
    for (const r of [44_100, 48_000, 88_200, 96_000]) expect(engineRate(r)).toBe(r);
  });

  it("divides fast devices by a whole number, down to at most 96 kHz", () => {
    expect(engineRate(176_400)).toBe(88_200);
    expect(engineRate(192_000)).toBe(96_000);
    expect(engineRate(352_800)).toBe(88_200);
    expect(engineRate(384_000)).toBe(96_000);
    expect(engineRate(768_000)).toBe(96_000);
  });

  it("never exceeds the cap and stays a whole-number fraction of the device rate", () => {
    for (let r = 8000; r <= 800_000; r += 3700) {
      const e = engineRate(r);
      expect(e).toBeLessThanOrEqual(MAX_ENGINE_RATE);
      expect(Number.isInteger(Math.round((r / e) * 1e9) / 1e9)).toBe(true);
    }
  });

  it("falls back to 48 kHz for a rate that makes no sense", () => {
    for (const r of [0, -1, Number.NaN, Number.POSITIVE_INFINITY])
      expect(engineRate(r)).toBe(48_000);
  });
});
