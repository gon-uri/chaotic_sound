/** After Stop the displays fade with the sound: only the loudness values fall (ADR 0046). */

import { expect, test } from "vitest";
import { type BlockProbe, fadeLevels } from "../src/audio/probes.ts";

const trail = Float32Array.of(1, 2, 3);
const frame: ReadonlyMap<string, BlockProbe> = new Map<string, BlockProbe>([
  ["voice", { values: { level: 0.8, param: 0.4, amp: 1, hz: 220 }, trail, dim: 3 }],
  ["out", { values: { level_l: 0.5, level_r: 0.25 }, trail: null, dim: 0 }],
  ["lfo", { values: { out: 0.7 }, trail: null, dim: 0 }],
]);

test("levels are multiplied by the gain, everything else stays", () => {
  const faded = fadeLevels(frame, 0.25);
  expect(faded.get("voice")!.values).toEqual({ level: 0.2, param: 0.4, amp: 1, hz: 220 });
  expect(faded.get("voice")!.trail).toBe(trail);
  expect(faded.get("out")!.values).toEqual({ level_l: 0.125, level_r: 0.0625 });
  expect(faded.get("lfo")!.values).toEqual({ out: 0.7 });
  expect(frame.get("voice")!.values.level).toBe(0.8); // the frame itself is not changed
});

test("while playing nothing is copied", () => {
  expect(fadeLevels(frame, 1)).toBe(frame);
});
