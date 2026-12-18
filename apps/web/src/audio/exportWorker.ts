/**
 * WAV export in a Web Worker (a background thread, so the page stays responsive). Like the
 * engine's own render worker, but it renders in slices and reports its progress, and it
 * keeps only 16-bit samples, so a long render needs 4 bytes per frame.
 *
 * In:  ExportRequest. Out: { type: "progress", done } (0 to 1), then ExportResponse.
 */

import { type CatalogDocument, Engine, type PatchDocument } from "@chaotic-sound/engine";
import { pcm16Block, wavBlob } from "./wavChunks.ts";

export interface ExportRequest {
  patch: PatchDocument;
  catalog: CatalogDocument;
  seconds: number;
  sampleRate: number;
}

export type ExportMessage =
  | { type: "progress"; done: number }
  | { type: "done"; wav: Blob; renderMs: number }
  | { type: "error"; message: string };

/** Frames per slice: a tenth of a second at 48 kHz. */
const SLICE = 4800;

const post = (m: ExportMessage): void => (globalThis as unknown as Worker).postMessage(m);

globalThis.onmessage = (e: MessageEvent<ExportRequest>) => {
  const { patch, catalog, seconds, sampleRate } = e.data;
  try {
    const t0 = Date.now();
    const engine = new Engine({ maxFrames: 512 }); // the same chunk size as renderOffline
    engine.load(patch, catalog, sampleRate);
    const frames = Math.round(seconds * sampleRate);
    const left = new Float64Array(SLICE);
    const right = new Float64Array(SLICE);
    const blocks: Uint8Array<ArrayBuffer>[] = [];
    let lastReport = 0;
    for (let pos = 0; pos < frames; pos += SLICE) {
      const n = Math.min(SLICE, frames - pos);
      engine.process(n, left, right);
      blocks.push(pcm16Block(left.subarray(0, n), right.subarray(0, n), sampleRate));
      const done = (pos + n) / frames;
      if (done - lastReport >= 0.01) {
        post({ type: "progress", done });
        lastReport = done;
      }
    }
    post({ type: "done", wav: wavBlob(blocks, sampleRate), renderMs: Date.now() - t0 });
  } catch (error) {
    post({ type: "error", message: (error as Error).message });
  }
};
