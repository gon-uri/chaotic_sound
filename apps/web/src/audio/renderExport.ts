/**
 * The offline render of an export, without the worker around it, so that a test can run it
 * in Node (test/exportNotes.test.ts). ADR 0051.
 *
 * An offline engine gets no keys, so a patch played by a Keyboard box would come out silent.
 * It is given notes, on exact frames as in the engine's `renderOffline` (spec §6):
 * - `played`: what the visitor played, if they did;
 * - else, only if the patch makes no sound by itself, `phrase`: a built-in one.
 */

import { type CatalogDocument, Engine, type PatchDocument } from "@chaotic-sound/engine";
import type { TakeKey } from "../play/take.ts";
import { pcm16Block } from "./wavChunks.ts";

export interface ExportRequest {
  patch: PatchDocument;
  catalog: CatalogDocument;
  seconds: number;
  sampleRate: number;
  /** What the visitor played (seconds from the first note); empty if nothing. */
  played: readonly TakeKey[];
  /** What to play if nobody played and the patch is silent without keys. */
  phrase: readonly TakeKey[];
}

export type NotesUsed = "none" | "played" | "phrase";

export interface RenderedExport {
  /** 16-bit stereo samples, in pieces. */
  blocks: Uint8Array<ArrayBuffer>[];
  /** The largest sample, 0 to 1. */
  peak: number;
  notes: NotesUsed;
}

/** -60 dBFS: a file whose peak is below this is silent to a listener. */
export const SILENT_PEAK = 0.001;
/** A patch silent for this long without keys is waiting for them (as in the audit). */
const PROBE_SECONDS = 2;
/** Frames per slice: a tenth of a second at 48 kHz. */
const SLICE = 4800;

const peakOf = (samples: Float64Array): number =>
  samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

function render(
  request: ExportRequest,
  seconds: number,
  keys: readonly TakeKey[],
  onSlice: (left: Float64Array, right: Float64Array, done: number) => void,
): void {
  const { sampleRate } = request;
  const engine = new Engine({ maxFrames: 512 }); // the same chunk size as renderOffline
  engine.load(request.patch, request.catalog, sampleRate);
  const frames = Math.round(seconds * sampleRate);
  const left = new Float64Array(SLICE);
  const right = new Float64Array(SLICE);
  let next = 0; // the next key to press or release
  const frameOf = (k: TakeKey): number => Math.round(k.at * sampleRate);
  for (let start = 0; start < frames; start += SLICE) {
    const size = Math.min(SLICE, frames - start);
    // Inside a slice, stop at each key: it applies exactly before its frame.
    for (let pos = 0; pos < size; ) {
      while (next < keys.length && frameOf(keys[next]!) <= start + pos) {
        const k = keys[next++]!;
        if (k.type === "noteOn") engine.noteOn(k.blockId, k.note);
        else engine.noteOff(k.blockId, k.note);
      }
      const end = next < keys.length ? Math.min(size, frameOf(keys[next]!) - start) : size;
      engine.process(end - pos, left.subarray(pos, end), right.subarray(pos, end));
      pos = end;
    }
    onSlice(left.subarray(0, size), right.subarray(0, size), (start + size) / frames);
  }
}

/** Does the patch make a sound in its first seconds with nobody at the keys? */
function soundsAlone(request: ExportRequest): boolean {
  let peak = 0;
  render(request, Math.min(PROBE_SECONDS, request.seconds), [], (l, r) => {
    peak = Math.max(peak, peakOf(l), peakOf(r));
  });
  return peak >= SILENT_PEAK;
}

export function renderExport(
  request: ExportRequest,
  onProgress: (done: number) => void = () => {},
): RenderedExport {
  let notes: NotesUsed = "none";
  if (request.played.length > 0) notes = "played";
  else if (request.phrase.length > 0 && !soundsAlone(request)) notes = "phrase";
  const keys = notes === "none" ? [] : request[notes];

  const blocks: Uint8Array<ArrayBuffer>[] = [];
  let peak = 0;
  render(request, request.seconds, keys, (left, right, done) => {
    peak = Math.max(peak, peakOf(left), peakOf(right));
    blocks.push(pcm16Block(left, right, request.sampleRate));
    onProgress(done);
  });
  return { blocks, peak, notes };
}
