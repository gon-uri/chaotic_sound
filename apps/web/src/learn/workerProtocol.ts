/**
 * Messages between the exhibit and its worker (exhibit.worker.ts), and the pure helpers both
 * sides share. A "discriminated union": every message has a `type` field, and TypeScript
 * narrows the rest of the shape from it (like a tagged union or a Python `match`).
 */

import type { CatalogDocument } from "@chaotic-sound/engine";

type EntryJson = CatalogDocument["systems"][string];

export type ToWorker =
  | {
      type: "diagram";
      token: number;
      system: string;
      entry: EntryJson;
      observable: string;
      /** Parameter values of the columns, increasing. */
      ps: number[];
    }
  | {
      type: "sound";
      id: number;
      system: string;
      entry: EntryJson;
      u: number;
      observable: string;
      /** The box's range (ADR 0033); omitted: "chaos". */
      range?: "chaos" | "route";
    }
  | { type: "stop" };

export type FromWorker =
  | { type: "column"; token: number; index: number; maxima: Float32Array; resets: number }
  | { type: "diagramDone"; token: number }
  | {
      type: "sound";
      id: number;
      /** The heard variable over 4 periods, 128 points per period. */
      wave: Float32Array;
      /** Power in dB relative to the strongest bin; bin k is harmonic k / binsPerHarmonic of 1/P. */
      spectrum: Float32Array;
      binsPerHarmonic: number;
      resets: number;
    };

/** Column indices in coarse-to-fine order: every 16th, then every 8th, … then all. */
export function coarseToFine(n: number): number[] {
  const seen = new Set<number>();
  const out: number[] = [];
  for (let stride = 16; stride >= 1; stride >>= 1) {
    for (let i = 0; i < n; i += stride) {
      if (!seen.has(i)) {
        seen.add(i);
        out.push(i);
      }
    }
  }
  return out;
}

/** The parameter values of an orbit diagram's columns, and where the knob's range sits. */
export interface DiagramGrid {
  ps: number[];
  /** Parameter range drawn: [lo, hi]. */
  lo: number;
  hi: number;
  /** Indices of the first and last column inside the knob's range. */
  first: number;
  last: number;
}

/**
 * `columns` columns across the knob's range [pMin, pMax], plus columns at the same spacing
 * up to `extend` × the range's width beyond each end, but never outside `explored` (the
 * range the lab swept when it chose the knob's range): beyond it nothing has been checked.
 */
export function diagramGrid(
  pMin: number,
  pMax: number,
  explored: readonly [number, number] | null,
  columns = 200,
  extend = 0.35,
): DiagramGrid {
  const w = pMax - pMin;
  const step = w / (columns - 1);
  const [eLo, eHi] = explored ?? [pMin, pMax];
  const below = Math.max(0, Math.floor(Math.min(extend * w, pMin - eLo) / step + 1e-9));
  const above = Math.max(0, Math.floor(Math.min(extend * w, eHi - pMax) / step + 1e-9));
  const ps: number[] = [];
  for (let i = -below; i < columns + above; i++) ps.push(pMin + i * step);
  return { ps, lo: ps[0]!, hi: ps[ps.length - 1]!, first: below, last: below + columns - 1 };
}

/**
 * Which columns may be drawn: inside the range all of them; outside it, only up to the first
 * column (going outwards) whose integration needed a safety reset, an escape or a blow-up.
 */
export function trustedColumns(grid: DiagramGrid, resets: readonly (number | null)[]): boolean[] {
  const ok = grid.ps.map((_, i) => i >= grid.first && i <= grid.last);
  for (let i = grid.last + 1; i < grid.ps.length; i++) {
    const r = resets[i];
    if (r === null || r === undefined) continue; // not computed yet: undecided, skip
    if (r > 0) break;
    ok[i] = true;
  }
  for (let i = grid.first - 1; i >= 0; i--) {
    const r = resets[i];
    if (r === null || r === undefined) continue;
    if (r > 0) break;
    ok[i] = true;
  }
  return ok;
}
