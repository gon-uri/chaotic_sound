/** The light in the cables (ADR 0045): the walk, the memory of a signal, gates and mutes. */

import { splitRef } from "@chaotic-sound/engine";
import { afterEach, describe, expect, test } from "vitest";
import { type BlockProbe, clearProbes, onProbeFrame, publishProbes } from "../src/audio/probes.ts";
import { usePatchStore } from "../src/store/patchStore.ts";
import { cableCurve } from "../src/ui/cable.ts";
import { feedOf, sampleFeeds } from "../src/ui/cables/feeds.ts";
import {
  ease,
  History,
  LONGEST_MS,
  pointAt,
  Rises,
  STEPS,
  sampleCurve,
  soundLight,
  travelMs,
} from "../src/ui/cables/flow.ts";
import type { LiveCable } from "../src/ui/cables/registry.ts";
import { markPoints, markSpeed } from "../src/ui/LorenzMark.tsx";

describe("the cable as a line", () => {
  const line = sampleCurve(cableCurve(0, 0, 300, 40));

  test("runs from jack to jack in equal steps", () => {
    const p = line.points;
    expect([p[0], p[1]]).toEqual([0, 0]);
    expect(p[2 * STEPS]).toBeCloseTo(300, 3);
    expect(p[2 * STEPS + 1]).toBeCloseTo(40, 3);
    const steps = Array.from({ length: STEPS }, (_, i) =>
      Math.hypot(p[2 * i + 2]! - p[2 * i]!, p[2 * i + 3]! - p[2 * i + 1]!),
    );
    expect(Math.max(...steps) / Math.min(...steps)).toBeLessThan(1.02);
  });

  test("a point part of the way lies on it, with a unit direction", () => {
    const out = new Float32Array(4);
    pointAt(line, 0.5, out);
    expect(out[0]).toBeCloseTo(line.points[STEPS]!, 3);
    expect(Math.hypot(out[2]!, out[3]!)).toBeCloseTo(1, 5);
  });

  test("a signal walks at one speed, within 0.2 and 0.8 seconds", () => {
    expect(travelMs(10)).toBe(200);
    expect(travelMs(360)).toBeCloseTo(400);
    expect(travelMs(5000)).toBe(LONGEST_MS);
  });
});

describe("what an output sent", () => {
  test("the history gives back a value at any time, and nothing from before it began", () => {
    const h = new History();
    expect(h.at(0)).toBe(0);
    h.push(100, 0.2);
    h.push(200, 0.6);
    expect(h.at(50)).toBe(0);
    expect(h.at(150)).toBeCloseTo(0.4, 6);
    expect(h.at(999)).toBeCloseTo(0.6, 6);
  });

  test("it stays lit until the end of the signal has left the longest cable", () => {
    const h = new History();
    h.push(0, 1);
    for (let t = 33; t < 3000; t += 33) h.push(t, 0);
    expect(h.lit(LONGEST_MS)).toBe(true);
    expect(h.lit(LONGEST_MS + 200)).toBe(false);
  });

  test("a gate gives one rise each time it opens, and one for each new key held", () => {
    const g = new Rises();
    [0, 1, 1, 0, 1].forEach((v, i) => {
      g.see(33 * i, v);
    });
    expect(g.times).toEqual([33, 132]);
    const keys = new Rises();
    keys.see(0, 1, 60);
    keys.see(33, 1, 60);
    keys.see(66, 1, 64);
    expect(keys.times).toEqual([0, 66]);
  });

  test("rises faster than 12 a second blend; 5 a second do not", () => {
    const rate = (gap: number): boolean => {
      const g = new Rises();
      for (let t = 0; t < 1000; t += gap) {
        g.see(t, 1);
        g.see(t + gap / 2, 0);
      }
      return g.blended;
    };
    expect(rate(66)).toBe(true);
    expect(rate(200)).toBe(false);
  });

  test("a hit stands out from a steady sound, and silence stays dark", () => {
    expect(soundLight(0.8, 0)).toBeGreaterThan(1.6 * soundLight(0.8, Number.POSITIVE_INFINITY));
    expect(soundLight(0, 0)).toBe(0);
  });

  test("a control light rises faster than it falls", () => {
    expect(ease(0, 1, 33)).toBeGreaterThan(0.9);
    expect(ease(1, 0, 33)).toBeGreaterThan(0.7);
  });
});

describe("what each output sends", () => {
  const cable = (from: string, signal: "audio" | "control"): LiveCable => {
    const [source, port] = splitRef(from);
    const line = sampleCurve(cableCurve(0, 0, 300, 40));
    return { source, port, target: "t", targetPort: "in", signal, line };
  };
  const probe = (values: Record<string, number>): BlockProbe => ({ values, trail: null, dim: 0 });
  const voice = cable("osc1.out", "audio");
  const sync = cable("osc1.sync", "audio");

  /** Publish one frame at time `t` and take it in. */
  const frame = (t: number, cables: LiveCable[], probes: Record<string, BlockProbe>): void => {
    const off = onProbeFrame(() => sampleFeeds(cables, t));
    publishProbes(new Map(Object.entries(probes)));
    off();
  };

  afterEach(() => {
    clearProbes();
    sampleFeeds([], 0);
    usePatchStore.getState().setBlockUi("osc1", { muted: false });
  });

  test("a voice's cable is as bright as the voice, and dark when it is muted", () => {
    frame(0, [voice, sync], { osc1: probe({ level: 1 }) });
    expect(feedOf(voice)?.value).toBeGreaterThan(0.7);
    usePatchStore.getState().setBlockUi("osc1", { muted: true });
    frame(33, [voice, sync], { osc1: probe({ level: 1 }) });
    expect(feedOf(voice)?.value).toBe(0);
    // The mute does not touch what drives the followers.
    expect(feedOf(sync)?.value).toBeGreaterThan(0);
  });

  test("Stop: every feed goes to zero in the one frame that says so", () => {
    const sweep = cable("lfo.out", "control");
    frame(0, [voice, sync, sweep], { osc1: probe({ level: 1 }), lfo: probe({ out: 1 }) });
    frame(33, [voice, sync, sweep], { osc1: probe({ level: 1 }), lfo: probe({ out: 1 }) });
    expect(feedOf(sweep)?.value).toBeGreaterThan(0.6);
    frame(66, [voice, sync, sweep], {});
    for (const c of [voice, sync, sweep]) expect(feedOf(c)?.value).toBe(0);
  });
});

describe("the mark", () => {
  test("reads its path and runs faster when it is louder", () => {
    expect([...markPoints("M1.5 2.0L-3.0 4.5")]).toEqual([1.5, 2, -3, 4.5]);
    expect(markSpeed(1)).toBeGreaterThan(5 * markSpeed(0));
  });
});
