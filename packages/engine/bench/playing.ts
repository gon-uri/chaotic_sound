/**
 * Benchmark: the playing boxes (Keyboard, Envelope, Chaos, Sample & hold, Quantizer) in
 * 128-sample quanta. Reports µs per quantum and how many such boxes one core runs in real
 * time. Chaos runs each system at period_s = 1 s and at 0.01 s (the fastest allowed).
 *
 * Usage, from the repository root: node packages/engine/bench/playing.ts
 */

import { readFileSync } from "node:fs";
import { cpus } from "node:os";
import { resolve } from "node:path";
import type { BlockRuntime, PortSignal } from "../src/core/blocks/block.ts";
import { Chaos } from "../src/core/blocks/chaos.ts";
import { Envelope } from "../src/core/blocks/envelope.ts";
import { Keyboard } from "../src/core/blocks/keyboard.ts";
import { Quantizer } from "../src/core/blocks/quantizer.ts";
import { SampleHold } from "../src/core/blocks/sample-hold.ts";
import { Catalog } from "../src/core/catalog.ts";
import { SYSTEMS } from "../src/core/dsp/systems.ts";

const FS = 48_000;
const QUANTUM = 128;
const QUANTA = Math.round((2 * FS) / QUANTUM); // 2 s of audio per run
const REPEATS = 7;

// import.meta.dirname: this file's folder (like Python's Path(__file__).parent).
const catalog = new Catalog(
  JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../catalog/systems.json"), "utf8")),
);
const ctx = { catalog, maxFrames: QUANTUM };
const ramp = new Float64Array(QUANTUM);
const gate = new Float64Array(QUANTUM);
for (let i = 0; i < QUANTUM; i++) {
  ramp[i] = i / QUANTUM;
  gate[i] = i % 32 < 16 ? 1 : 0; // four rises per quantum
}

const cases: [string, () => BlockRuntime, (PortSignal | null)[]][] = [
  ["keyboard, glide", () => new Keyboard("b", { glide: 0.3 }, ctx), []],
  ["envelope", () => new Envelope("b", {}, ctx), [[gate]]],
  ["sample & hold", () => new SampleHold("b", {}, ctx), [[ramp], [gate]]],
  ["quantizer", () => new Quantizer("b", {}, ctx), [[ramp]]],
];
for (const system of SYSTEMS.map((s) => s.name)) {
  for (const period of [1, 0.01]) {
    cases.push([
      `chaos ${system}, period ${period} s`,
      () => new Chaos("b", { system, period_s: period }, ctx),
      [null],
    ]);
  }
}

console.log(`# Playing boxes (Node ${process.version}, ${cpus()[0]?.model ?? "?"}), fs = ${FS} Hz`);
console.log("");
console.log("| Box | µs/quantum | × real time |");
console.log("|---|---|---|");
for (const [name, make, inputs] of cases) {
  const b = make();
  b.reset(FS);
  if (b instanceof Keyboard) b.noteOn(60);
  const run = () => {
    for (let k = 0; k < QUANTA; k++) {
      if (b instanceof Keyboard && k % 20 === 0) b.noteOn(48 + (k % 24)); // keep it gliding
      b.process(QUANTUM, inputs);
    }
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
  console.log(`| ${name} | ${us.toFixed(2)} | ${rt.toFixed(0)}× |`);
}
