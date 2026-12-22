/**
 * WAV export in a Web Worker (a background thread, so the page stays responsive). Like the
 * engine's own render worker, but it renders in slices and reports its progress, and it
 * keeps only 16-bit samples, so a long render needs 4 bytes per frame. The render itself is
 * in renderExport.ts.
 *
 * In:  ExportRequest. Out: { type: "progress", done } (0 to 1), then { type: "done" }.
 */

import { type ExportRequest, type NotesUsed, renderExport } from "./renderExport.ts";
import { wavBlob } from "./wavChunks.ts";

export type ExportMessage =
  | { type: "progress"; done: number }
  | { type: "done"; wav: Blob; renderMs: number; peak: number; notes: NotesUsed }
  | { type: "error"; message: string };

const post = (m: ExportMessage): void => (globalThis as unknown as Worker).postMessage(m);

globalThis.onmessage = (e: MessageEvent<ExportRequest>) => {
  try {
    const t0 = Date.now();
    let lastReport = 0;
    const { blocks, peak, notes } = renderExport(e.data, (done) => {
      if (done - lastReport < 0.01) return;
      post({ type: "progress", done });
      lastReport = done;
    });
    const wav = wavBlob(blocks, e.data.sampleRate);
    post({ type: "done", wav, renderMs: Date.now() - t0, peak, notes });
  } catch (error) {
    post({ type: "error", message: (error as Error).message });
  }
};
