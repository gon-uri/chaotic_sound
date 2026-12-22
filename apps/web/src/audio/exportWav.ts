/**
 * WAV export (spec §4.4): an offline render of the patch in a Web Worker (exportWorker.ts),
 * with its progress. Muted and solo-silenced boxes stay silent in the file, as they are
 * heard (editor/mutes.ts `exportCopy`). A patch that waits for keys is given notes: the ones
 * the visitor last played, or a short phrase (ADR 0051).
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { builtInPhrase } from "../play/exportPhrase.ts";
import { lastTake } from "../play/performer.ts";
import { catalogDocument, loadSystems, systemsOf } from "../store/catalog.ts";
import type { ToastAction } from "../store/uiStore.ts";
import { t } from "../strings.ts";
import type { ExportMessage } from "./exportWorker.ts";
import { type ExportRequest, SILENT_PEAK } from "./renderExport.ts";
import { ex } from "./strings.ts";
import { downloadBlob } from "./wavChunks.ts";

/** The sample rate of exported files. */
export const EXPORT_RATE = 48_000;

/** What to tell the visitor once the render is done, and a button for it (or none). */
export interface ExportOutcome {
  message: string;
  action?: ToastAction;
}

type Done = Extract<ExportMessage, { type: "done" }>;

/** Run the worker once; `onProgress` gets 0 to 1. */
function renderInWorker(request: ExportRequest, onProgress: (done: number) => void): Promise<Done> {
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
      if (m.type === "error") reject(new Error(m.message));
      else resolve(m);
    };
    worker.onerror = (e) => {
      worker.terminate();
      reject(new Error(e.message));
    };
    worker.postMessage(request);
  });
}

/**
 * Render `seconds` of `patch` and download it as `fileName`. Resolves with what to say about
 * it. A silent render is not saved: the message says so, with a button to save it anyway.
 */
export async function exportWav(
  patch: PatchDocument,
  seconds: number,
  fileName: string,
  onProgress: (done: number) => void = () => {},
): Promise<ExportOutcome> {
  const played = lastTake(patch); // read it now, before anything else is played
  // The tables of the patch's systems (ADR 0032): usually here already; if not, wait.
  await loadSystems(systemsOf(patch));
  const phrase = builtInPhrase(patch, seconds);
  const request = {
    patch,
    catalog: catalogDocument,
    seconds,
    sampleRate: EXPORT_RATE,
    played,
    phrase,
  };
  const { wav, renderMs, peak, notes } = await renderInWorker(request, onProgress);
  const save = (): void => downloadBlob(wav, fileName);
  if (peak < SILENT_PEAK) {
    return { message: ex.silent, action: { label: ex.saveAnyway, run: save } };
  }
  save();
  const done = t.exportDone(seconds, renderMs / 1000);
  const with_ = notes === "played" ? ex.withYourNotes : notes === "phrase" ? ex.withPhrase : "";
  return { message: with_ === "" ? done : `${done}. ${with_}` };
}
