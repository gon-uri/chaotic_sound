/** The Sum's `law` (spec §4.3): plain addition, or a level that stays as cables are added. */

import { describe, expect, test } from "vitest";
import { Engine } from "../src/core/engine.ts";
import type { PatchDocument } from "../src/core/patch.ts";
import { catalog } from "./helpers.ts";

const FS = 48_000;
const NOTES = ["A2", "C3", "E3", "G3", "B3"];

/** `count` voices of different systems and notes into a Sum. */
function chord(count: number, params: Record<string, string | number>): PatchDocument {
  const systems = ["rossler", "lorenz", "chua", "rikitake", "rucklidge"];
  const voices = Array.from({ length: count }, (_, i) => `v${i}`);
  return {
    format: "chaotic-sound-patch",
    version: 0,
    blocks: [
      ...voices.map((id, i) => ({
        id,
        type: "dynamical" as const,
        params: { system: systems[i]!, note: NOTES[i]! },
      })),
      { id: "mix", type: "sum", params },
      { id: "out", type: "output", params: { volume: 0.4 } },
    ],
    cables: [
      ...voices.map((id) => ({ from: `${id}.out`, to: "mix.in" })),
      { from: "mix.out", to: "out.in" },
    ],
  };
}

function start(doc: PatchDocument): Engine {
  const e = new Engine({ maxFrames: 128 });
  e.load(doc, catalog, FS);
  return e;
}

/** The next `n` samples of the Sum's own output (left), quantum by quantum. */
function mix(e: Engine, n: number): Float64Array {
  const out = new Float64Array(n);
  const l = new Float64Array(128);
  const r = new Float64Array(128);
  for (let pos = 0; pos < n; pos += 128) {
    const k = Math.min(128, n - pos);
    e.process(k, l, r);
    out.set(e.outputBuffer("mix.out")!.subarray(0, k), pos);
  }
  return out;
}

const rmsDb = (x: Float64Array): number =>
  10 * Math.log10(x.reduce((s, v) => s + v * v, 0) / x.length);

describe("law", () => {
  test("even divides by √(number of cables); sum is the default and unchanged", () => {
    const even = mix(start(chord(3, { gain: 0.9, law: "even" })), 4000);
    const plain = mix(start(chord(3, { gain: 0.9 })), 4000);
    const named = mix(start(chord(3, { gain: 0.9, law: "sum" })), 4000);
    expect(named).toEqual(plain);
    for (let i = 0; i < even.length; i++) {
      expect(even[i]).toBeCloseTo(plain[i]! / Math.sqrt(3), 14);
    }
  });

  test("one cable, or none: the same as sum", () => {
    expect(mix(start(chord(1, { law: "even" })), 2000)).toEqual(mix(start(chord(1, {})), 2000));
    expect(mix(start(chord(0, { law: "even" })), 200).every((v) => v === 0)).toBe(true);
  });

  test("five voices are about as loud as one; added plainly they are 7 dB louder", () => {
    const level = (n: number, law: string) => rmsDb(mix(start(chord(n, { law })), 4 * FS));
    const one = level(1, "even");
    expect(Math.abs(level(5, "even") - one)).toBeLessThan(1);
    expect(level(5, "sum") - one).toBeGreaterThan(6);
  });

  test("live: a cable added or removed, the law and the gain glide to the exact new value", () => {
    const e = start(chord(3, { law: "even" }));
    const twin = start(chord(3, {}));
    mix(e, 4800);
    mix(twin, 4800);
    const expectGain = (gain: number, what: string): void => {
      const [x, y] = [mix(e, 9600), mix(twin, 9600)];
      const ratio = (i: number) => x[i]! / y[i]!;
      // The first sample has hardly moved; at the end the value is exact.
      for (let i = 9000; i < 9600; i++) {
        expect(Math.abs(x[i]! - gain * y[i]!), what).toBeLessThan(1e-14);
      }
      expect(Number.isFinite(ratio(0))).toBe(true);
    };
    for (const x of [e, twin]) x.edit({ op: "disconnect", from: "v2.out", to: "mix.in" });
    expectGain(1 / Math.SQRT2, "two cables");
    for (const x of [e, twin]) x.edit({ op: "connect", from: "v2.out", to: "mix.in" });
    expectGain(1 / Math.sqrt(3), "three cables");
    e.setParam("mix", "gain", 0.5);
    expectGain(0.5 / Math.sqrt(3), "gain 0.5");
    e.setParam("mix", "law", "sum");
    expectGain(0.5, "law sum");
    e.setParam("mix", "law", "even");
    const first = mix(e, 1)[0]! / mix(twin, 1)[0]!;
    expect(first).toBeCloseTo(0.5 + (0.5 / Math.sqrt(3) - 0.5) * (1 - Math.exp(-1 / 240)), 6);
  });

  test("an edit before the first sample equals a fresh load", () => {
    const e = start(chord(2, { law: "even" }));
    e.edit({ op: "disconnect", from: "v1.out", to: "mix.in" });
    expect(mix(e, 1000)).toEqual(mix(start(e.patch!), 1000));
  });

  test("an unknown law is refused and changes nothing", () => {
    const e = start(chord(2, { law: "even" }));
    expect(() => e.setParam("mix", "law", "loud")).toThrow(/law/);
    expect(e.patch!.blocks.find((b) => b.id === "mix")!.params).toEqual({ law: "even" });
  });
});
