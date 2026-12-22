/** How the Stage moves with the sound (ADR 0047): hits, gates, sparks, and which voice a gate plays. */

import type { PatchDocument } from "@chaotic-sound/engine";
import { describe, expect, test } from "vitest";
import clockAndTrigger from "../src/presets/patches/clock_and_trigger.json" with { type: "json" };
import melodyAndWeather from "../src/presets/patches/melody_and_weather.json" with { type: "json" };
import { gateLinks } from "../src/stage/gateLinks.ts";
import {
  entryPlace,
  flare,
  type LinkState,
  QUIET_LINK,
  ripple,
  SPARK_MS,
  sparkPlace,
  stepLink,
  swell,
} from "../src/stage/motion.ts";

describe("a hit", () => {
  test("swells to 1.06 and settles in about 300 ms", () => {
    const sizes = Array.from({ length: 600 }, (_, ms) => swell(ms));
    expect(Math.max(...sizes)).toBeCloseTo(1.06, 3);
    expect(Math.min(...sizes)).toBeGreaterThan(0.985); // a small rebound, as a spring's
    for (const s of sizes.slice(300)) expect(Math.abs(s - 1)).toBeLessThan(0.005);
    expect(swell(Number.POSITIVE_INFINITY)).toBe(1); // no hit yet
  });

  test("the flare and the ring go out by themselves", () => {
    expect(flare(0)).toBe(1);
    expect(flare(600)).toBeLessThan(0.02);
    expect(flare(Number.POSITIVE_INFINITY)).toBe(0);
    expect(ripple(-5)).toBeNull();
    expect(ripple(10_000)).toBeNull();
    expect(ripple(300)!.radius).toBeGreaterThan(ripple(50)!.radius);
    expect(ripple(300)!.light).toBeLessThan(ripple(50)!.light);
  });
});

describe("a link's sparks", () => {
  /** Gates every `everyMs` for `seconds`, seen 60 times a second: sparks, and the last state. */
  const run = (everyMs: number, seconds = 6) => {
    let s: LinkState = QUIET_LINK;
    const sparks: number[] = [];
    for (let now = 0; now < seconds * 1000; now += 1000 / 60) {
      const next = stepLink(s, now % everyMs < everyMs / 2 ? 1 : 0, now);
      if (next.sparkAt !== s.sparkAt) sparks.push(now);
      s = next;
    }
    return { sparks, s };
  };

  test("one spark for each slow gate", () => {
    expect(run(1000).sparks).toHaveLength(6);
    expect(run(1000).s.busyUntil).toBe(Number.NEGATIVE_INFINITY);
  });

  test("gates faster than three a second glow instead, and never spark faster", () => {
    for (const every of [100, 200, 300]) {
      const { sparks, s } = run(every);
      expect(sparks.length).toBeLessThanOrEqual(1);
      expect(s.busyUntil).toBeGreaterThan(5900);
    }
    for (const every of [340, 400, 700]) {
      const { sparks } = run(every);
      for (let i = 1; i < sparks.length; i++) {
        expect(sparks[i]! - sparks[i - 1]!).toBeGreaterThanOrEqual(334);
      }
    }
  });

  test("a spark leaves its box, lands, and is gone", () => {
    const s = stepLink(QUIET_LINK, 1, 1000);
    expect(sparkPlace(s, 1000)).toBe(0);
    expect(sparkPlace(s, 1000 + SPARK_MS / 2)).toBeCloseTo(0.75);
    expect(sparkPlace(s, 1000 + SPARK_MS)).toBeNull();
    expect(sparkPlace(QUIET_LINK, 1000)).toBeNull();
  });
});

test("the entry starts at the box and ends at the cell", () => {
  expect(entryPlace(0)).toBe(0);
  expect(entryPlace(600)).toBe(1);
  expect(entryPlace(5000)).toBe(1);
  expect(entryPlace(150)).toBeGreaterThan(0.5); // quick to leave
});

describe("which voice a gate plays", () => {
  const links = (doc: unknown) => gateLinks(doc as PatchDocument);

  test("through an Envelope", () => {
    expect(links(clockAndTrigger)).toEqual([
      { from: "clock", to: "hat" },
      { from: "trigger", to: "kick" },
    ]);
  });

  test("through Sample & hold and Quantizer; the x, y and z outputs are not gates", () => {
    // melody reaches lead twice (pitch and loudness): one link. weather's x turns its tonality.
    expect(links(melodyAndWeather)).toEqual([{ from: "melody", to: "lead" }]);
  });

  test("through a Control sum, to several voices, and around a loop without end", () => {
    const doc = {
      blocks: [
        { id: "c", type: "chaos" },
        { id: "s", type: "control_sum" },
        { id: "s2", type: "control_sum" },
        { id: "v", type: "dynamical" },
        { id: "w", type: "dynamical" },
        { id: "f", type: "filter" },
      ],
      cables: [
        { from: "c.gate", to: "s.in" },
        { from: "s.out", to: "s2.in" },
        { from: "s2.out", to: "s.in" },
        { from: "s2.out", to: "v.amp" },
        { from: "s.out", to: "w.param" },
        { from: "s.out", to: "f.cutoff" },
      ],
    };
    expect(links(doc)).toEqual([
      { from: "c", to: "w" },
      { from: "c", to: "v" },
    ]);
  });
});
