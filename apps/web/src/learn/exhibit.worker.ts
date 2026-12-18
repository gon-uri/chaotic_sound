/**
 * The exhibit's Web Worker: the heavy numerics, off the main thread.
 *
 * A Web Worker is a script that runs on its own thread. It cannot touch the page; the page
 * and the worker talk by `postMessage` (structured copies of plain data and typed arrays).
 * The page creates it with `new Worker(new URL("./exhibit.worker.ts", import.meta.url),
 * { type: "module" })`, which Vite bundles as a separate file.
 *
 * Two jobs, both computed with the engine's own kernel (the code that makes the sound):
 * - "diagram": the orbit diagram behind the knob, one column (the local maxima of the heard
 *   variable at one parameter value) at a time, coarse to fine, so the picture appears at
 *   once and sharpens. A new request cancels the old one.
 * - "sound": the waveform and the spectrum of the heard variable at one knob position. It
 *   jumps the queue: the diagram yields between small batches of columns.
 */

import {
  Catalog,
  type CatalogDocument,
  integrateOrbit,
  orbitDiagramColumn,
  welchSpectrum,
} from "@chaotic-sound/engine";
import { coarseToFine, type FromWorker, type ToWorker } from "./workerProtocol.ts";

// `self` is the worker's global scope; this cast gives it the worker's types.
const ctx = self as unknown as {
  postMessage: (msg: FromWorker, transfer?: Transferable[]) => void;
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
};

const catalogs = new Map<string, Catalog>();

function catalogFor(system: string, entry: CatalogDocument["systems"][string]): Catalog {
  let c = catalogs.get(system);
  if (!c) {
    c = new Catalog({
      format: "chaotic-sound-catalog",
      catalog_version: 2,
      systems: { [system]: entry },
    });
    catalogs.set(system, c);
  }
  return c;
}

let diagramToken = 0;
let pendingSound: Extract<ToWorker, { type: "sound" }> | null = null;

function runSound(msg: Extract<ToWorker, { type: "sound" }>): void {
  const cat = catalogFor(msg.system, msg.entry);
  const spp = 32;
  const orbit = integrateOrbit(cat, msg.system, msg.u, {
    count: spp * 256,
    samplesPerPeriod: spp,
    transientPeriods: 50,
    range: msg.range ?? "chaos",
  });
  const index = orbit.variables.indexOf(msg.observable);
  const signal = new Float64Array(orbit.count);
  for (let n = 0; n < orbit.count; n++) signal[n] = orbit.points[n * orbit.dim + index]!;
  const power = welchSpectrum(signal, 2048); // bin k ↔ frequency k / (64 P)
  let max = 0;
  for (let k = 1; k < power.length; k++) max = Math.max(max, power[k]!);
  const db = new Float32Array(power.length);
  for (let k = 0; k < power.length; k++) db[k] = 10 * Math.log10(power[k]! / max + 1e-12);
  // A finer, short run for the waveform: 4 periods at 128 points each.
  const fine = integrateOrbit(cat, msg.system, msg.u, {
    count: 128 * 4,
    samplesPerPeriod: 128,
    transientPeriods: 0,
    x0: orbit.final,
    range: msg.range ?? "chaos",
  });
  const wave = new Float32Array(fine.count);
  for (let n = 0; n < fine.count; n++) wave[n] = fine.points[n * fine.dim + index]!;
  ctx.postMessage(
    { type: "sound", id: msg.id, wave, spectrum: db, binsPerHarmonic: 64, resets: orbit.resets },
    [wave.buffer, db.buffer],
  );
}

function startDiagram(msg: Extract<ToWorker, { type: "diagram" }>): void {
  const token = ++diagramToken;
  const cat = catalogFor(msg.system, msg.entry);
  const order = coarseToFine(msg.ps.length);
  let next = 0;
  const step = (): void => {
    if (token !== diagramToken) return; // cancelled by a newer request
    if (pendingSound) {
      const s = pendingSound;
      pendingSound = null;
      runSound(s);
    }
    const t0 = performance.now();
    // About 20 ms of columns per batch, then yield so new messages are handled.
    while (next < order.length && performance.now() - t0 < 20) {
      const index = order[next++]!;
      const col = orbitDiagramColumn(cat, msg.system, msg.ps[index]!, msg.observable);
      const maxima = Float32Array.from(col.maxima);
      ctx.postMessage({ type: "column", token: msg.token, index, maxima, resets: col.resets }, [
        maxima.buffer,
      ]);
    }
    if (next < order.length) setTimeout(step, 0);
    else ctx.postMessage({ type: "diagramDone", token: msg.token });
  };
  step();
}

ctx.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === "diagram") startDiagram(msg);
  else if (msg.type === "sound") {
    // If a diagram is running, it picks the request up between batches; otherwise run now.
    pendingSound = msg;
    setTimeout(() => {
      if (pendingSound) {
        const s = pendingSound;
        pendingSound = null;
        runSound(s);
      }
    }, 0);
  } else if (msg.type === "stop") diagramToken++;
};
