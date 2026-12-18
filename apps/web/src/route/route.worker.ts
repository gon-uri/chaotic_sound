/**
 * The route's Web Worker: computes a system's bifurcation diagram (the engine's
 * `bifurcationDiagram`, ADR 0033) off the main thread, so the audio and the page never wait
 * for it (about 0.1–0.3 s per system). The page asks once per system and keeps the answer
 * (diagram.ts); see learn/exhibit.worker.ts for what a worker is.
 */

import { bifurcationDiagram, Catalog } from "@chaotic-sound/engine";
import type { RouteRequest, RouteResult } from "./diagram.ts";

// `self` is the worker's global scope; this cast gives it the worker's types.
const ctx = self as unknown as {
  postMessage: (msg: RouteResult, transfer?: Transferable[]) => void;
  onmessage: ((e: MessageEvent<RouteRequest>) => void) | null;
};

ctx.onmessage = (e) => {
  const { id, system, entry, knobs } = e.data;
  try {
    const catalog = new Catalog({
      format: "chaotic-sound-catalog",
      catalog_version: 2,
      systems: { [system]: entry },
    });
    const d = bifurcationDiagram(catalog, system, "route", knobs);
    // Float32 is plenty for pixels and halves the copy; `transfer` hands the buffers over
    // without copying them at all.
    const value = Float32Array.from(d.value);
    const columnStart = Int32Array.from(d.columnStart);
    ctx.postMessage({ id, ok: true, value, columnStart, resets: d.resets }, [
      value.buffer,
      columnStart.buffer,
    ]);
  } catch (err) {
    ctx.postMessage({ id, ok: false, error: (err as Error).message });
  }
};
