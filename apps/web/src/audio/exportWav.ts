/**
 * WAV export (spec §4.4): an offline render of the patch in a Web Worker (exportWorker.ts),
 * with its progress. Muted and solo-silenced boxes stay silent in the file, as they are
 * heard (editor/mutes.ts `exportCopy`).
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { catalogDocument, loadSystems, systemsOf } from "../store/catalog.ts";
import type { ExportMessage, ExportRequest } from "./exportWorker.ts";
import { downloadBlob } from "./wavChunks.ts";

/** The sample rate of exported files. */
export const EXPORT_RATE = 48_000;

/**
 * Render `seconds` of `patch` and download it as `fileName`. `onProgress` gets 0 to 1.
 * Resolves with the time the render took, in seconds.
 */
export async function exportWav(
  patch: PatchDocument,
  seconds: number,
  fileName: string,
  onProgress: (done: number) => void = () => {},
): Promise<number> {
  // The tables of the patch's systems (ADR 0032): usually here already; if not, wait.
  await loadSystems(systemsOf(patch));
  return new Promise((resolve, reject) => {
    // `new URL(…, import.meta.url)` lets Vite find and bundle the worker file.
    const worker = new Worker(new URL("./exportWorker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<ExportMessage>) => {
      const m = e.data;
      if (m.type === "progress") {
        onProgress(m.done);
        return;
      }
      worker.terminate();
      if (m.type === "error") {
        reject(new Error(m.message));
        return;
      }
      downloadBlob(m.wav, fileName);
      resolve(m.renderMs / 1000);
    };
    worker.onerror = (e) => {
      worker.terminate();
      reject(new Error(e.message));
    };
    const request: ExportRequest = {
      patch,
      catalog: catalogDocument,
      seconds,
      sampleRate: EXPORT_RATE,
    };
    worker.postMessage(request);
  });
}
