/**
 * Offline rendering (driving adapter): runs the engine for a fixed length. Pure, so it works
 * in Node and in a Web Worker (WAV export).
 */

import type { CatalogDocument } from "../core/catalog.ts";
import { Engine } from "../core/engine.ts";
import { roundHalfEven } from "../core/numeric.ts";
import type { PatchDocument } from "../core/patch.ts";
import type { Diagnostics } from "../ports.ts";

export interface OfflineOptions {
  readonly sampleRate?: number;
  /** Render length: give `seconds` or `frames`. */
  readonly seconds?: number;
  readonly frames?: number;
  /** Chunk size; the output does not depend on it (spec §6). */
  readonly blockSize?: number;
  /**
   * Key events on exact frames (spec §6): the render splits its chunks there and applies
   * the events of a frame, in their order, before rendering it. Events at or after the end
   * are ignored.
   */
  readonly events?: readonly KeyEvent[];
  /** Output ports ("block.port") whose whole signal is returned in `taps` (tests, golden). */
  readonly taps?: readonly string[];
}

/** A scripted key event: as in the golden files (`{frame, type, blockId, note}`). */
export interface KeyEvent {
  readonly frame: number;
  readonly type: "noteOn" | "noteOff";
  readonly blockId: string;
  readonly note: number;
}

export interface OfflineResult {
  readonly left: Float64Array;
  readonly right: Float64Array;
  readonly sampleRate: number;
  readonly diagnostics: Diagnostics;
  /** The signals of `options.taps`, by "block.port". */
  readonly taps: ReadonlyMap<string, Float64Array>;
}

export function renderOffline(
  patch: PatchDocument,
  catalog: CatalogDocument,
  options: OfflineOptions = {},
): OfflineResult {
  const sampleRate = options.sampleRate ?? 48_000;
  // Same rounding as the reference (Python's round(): ties to even).
  const frames = options.frames ?? roundHalfEven((options.seconds ?? 10) * sampleRate);
  if (!(Number.isInteger(frames) && frames >= 0)) {
    throw new RangeError(`render length must be a whole number of frames ≥ 0, got ${frames}`);
  }
  const blockSize = options.blockSize ?? 512;
  const engine = new Engine({ maxFrames: blockSize });
  engine.load(patch, catalog, sampleRate);
  const left = new Float64Array(frames);
  const right = new Float64Array(frames);
  const events = [...(options.events ?? [])].sort((a, b) => a.frame - b.frame); // stable
  const tapRefs = options.taps ?? [];
  if (events.length === 0 && tapRefs.length === 0) {
    engine.process(frames, left, right);
    return { left, right, sampleRate, diagnostics: engine.diagnostics(), taps: new Map() };
  }
  const taps = new Map<string, Float64Array>();
  const sources = tapRefs.map((ref) => {
    const buffer = engine.outputBuffer(ref);
    if (buffer === null) throw new RangeError(`no output ${ref}`);
    taps.set(ref, new Float64Array(frames));
    return buffer;
  });
  let next = 0;
  let pos = 0;
  while (pos < frames) {
    while (next < events.length && events[next]!.frame <= pos) {
      const e = events[next++]!;
      if (e.type === "noteOn") engine.noteOn(e.blockId, e.note);
      else engine.noteOff(e.blockId, e.note);
    }
    let n = Math.min(blockSize, frames - pos);
    if (next < events.length) n = Math.min(n, events[next]!.frame - pos);
    engine.process(n, left.subarray(pos, pos + n), right.subarray(pos, pos + n));
    for (let k = 0; k < tapRefs.length; k++) {
      taps.get(tapRefs[k]!)!.set(sources[k]!.subarray(0, n), pos);
    }
    pos += n;
  }
  return { left, right, sampleRate, diagnostics: engine.diagnostics(), taps };
}
