/**
 * Benchmark: the effect boxes (Filter, Delay, Reverb) in 128-sample quanta, on a stereo noise
 * input, with their knobs steady and with a control cable moving every sample. Reports µs
 * per quantum and how many such boxes one core runs in real time.
 *
 * Usage, from the repository root: node packages/engine/bench/effects.ts
 */

import { cpus } from "node:os";
import type { BlockRuntime, PortSignal } from "../src/core/blocks/block.ts";
import { Delay } from "../src/core/blocks/delay.ts";
import { Filter } from "../src/core/blocks/filter.ts";
import { Reverb } from "../src/core/blocks/reverb.ts";
import { Mulberry32 } from "../src/core/dsp/rng.ts";

const FS = 48_000;
const QUANTUM = 128;
const QUANTA = Math.round((2 * FS) / QUANTUM); // 2 s of audio per run
const REPEATS = 7;

const ctx = { catalog: undefined as never, maxFrames: QUANTUM }; // effects need no catalog
const rng = new Mulberry32(1);
const left = new Float64Array(QUANTUM);
const right = new Float64Array(QUANTUM);
for (let i = 0; i < QUANTUM; i++) {
  left[i] = 0.3 * rng.normal();
  right[i] = 0.3 * rng.normal();
}
const moving = new Float64Array(QUANTUM);
for (let i = 0; i < QUANTUM; i++) moving[i] = 0.5 + 0.4 * Math.sin((2 * Math.PI * i) / QUANTUM);

const cases: [string, () => BlockRuntime, boolean][] = [
  ["filter", () => new Filter("b", {}, ctx), false],
  ["filter, cutoff cable", () => new Filter("b", {}, ctx), true],
  ["delay", () => new Delay("b", { ping_pong: true }, ctx), false],
  ["delay, time cable", () => new Delay("b", { ping_pong: true }, ctx), true],
  ["reverb", () => new Reverb("b", {}, ctx), false],
  ["reverb, mix cable", () => new Reverb("b", {}, ctx), true],
];

console.log(`# Effect boxes (Node ${process.version}, ${cpus()[0]?.model ?? "?"}), fs = ${FS} Hz`);
console.log("");
console.log("| Box | µs/quantum | × real time |");
console.log("|---|---|---|");
for (const [name, make, cable] of cases) {
  const b = make();
  b.reset(FS);
  const inputs: (PortSignal | null)[] = [[left, right], cable ? [moving] : null, null];
  const run = () => {
    for (let k = 0; k < QUANTA; k++) b.process(QUANTUM, inputs);
  };
  run(); // warm-up
  let best = Infinity;
  for (let r = 0; r < REPEATS; r++) {
    const t0 = performance.now();
    run();
    best = Math.min(best, performance.now() - t0);
  }
  const us = (best * 1e3) / QUANTA;
  const rt = ((QUANTUM / FS) * 1e6) / us;
  console.log(`| ${name} | ${us.toFixed(1)} | ${rt.toFixed(0)}× |`);
}
