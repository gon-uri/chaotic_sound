/**
 * Ports of the engine core (hexagonal architecture, ADR 0011).
 *
 * `EnginePort` is the *driving* port: what adapters (AudioWorklet, offline renderer, CLI,
 * tests) call. Everything crossing it is plain data or a flat float buffer, so a future
 * C++/WebAssembly core can implement the same interface.
 *
 * The core needs nothing from outside except data passed to `load()` (the catalog arrives as
 * a parsed document; reading the file is an adapter's job), so there are no driven ports.
 * Adapters poll `diagnostics()` (the worklet does it every 250 ms).
 */

import type { CatalogDocument } from "./core/catalog.ts";
import type { ParamValue, PatchDocument, PatchEdit } from "./core/patch.ts";

/** Per-block diagnostics, e.g. `{ lorenz: { safety_resets: 0 } }`. */
export type Diagnostics = Record<string, Record<string, number>>;

/**
 * Where one block's probe sits in a probe frame (ADR 0017). A frame is a flat float buffer:
 * - `values[k]` = frame[`offset` + k], named `names[k]`;
 * - with a trail (`trailDim` > 0): frame[`trailOffset`] = the number of points `count`,
 *   then `count` points of `trailDim` numbers from frame[`trailOffset` + 1], oldest first.
 *   The slots after them (up to `trailCapacity` points) hold stale numbers.
 */
export interface ProbeSlot {
  readonly id: string;
  readonly type: string;
  readonly names: readonly string[];
  readonly offset: number;
  readonly trailDim: number;
  readonly trailCapacity: number;
  /** −1 without a trail. */
  readonly trailOffset: number;
}

/** The layout of probe frames: plain data (it survives JSON and `postMessage`). */
export interface ProbeLayout {
  /** Changes whenever the layout does; `readProbes` returns the version a frame follows. */
  readonly version: number;
  /** Floats per frame. */
  readonly length: number;
  /** Blocks that report a probe, in patch order. */
  readonly blocks: readonly ProbeSlot[];
}

export interface EnginePort {
  /**
   * Validate and compile a patch; resets every block to t = 0. Atomic: on an error
   * (PatchError, CatalogError, RangeError) the previous patch keeps playing unchanged.
   */
  load(patch: PatchDocument, catalog: CatalogDocument, sampleRate: number): void;
  /**
   * Hand more catalog systems to a loaded engine (ADR 0034). `part` is a catalog document
   * (same format and version) that holds only the new systems. Each new entry is checked
   * against its system, as a block would check it; a system the engine already knows is
   * ignored (blocks rebuilt later keep using the entry they were built from). Nothing else
   * changes: every block keeps its state and the sound is sample-for-sample what it would
   * have been. Call it between `process` calls, then send the edit that uses the system.
   * Atomic: on an error (CatalogError; RangeError for a system without a kernel; PatchError
   * when no patch is loaded) nothing changes.
   * The next `load` replaces the catalog, added systems included.
   */
  addSystems(part: CatalogDocument): void;
  /**
   * Apply an edit; blocks it does not touch keep their state. A `setParams` edit of live
   * settings (knobs, pitch settings; spec §6) updates the running block. Atomic, like load.
   */
  edit(e: PatchEdit): void;
  /** Same as `edit({ op: "setParams", id: blockId, params: { [name]: value } })`. */
  setParam(blockId: string, name: string, value: ParamValue | null): void;
  /** Render the next `frames` samples into `left` and `right` (any length ≥ frames). */
  process(
    frames: number,
    left: Float32Array | Float64Array,
    right: Float32Array | Float64Array,
  ): void;
  /** Restart every block at t = 0. */
  reset(): void;
  /** Counters per block (safety resets, …). */
  diagnostics(): Diagnostics;
  /**
   * Mute or unmute a block (spec §6, "Performance state"). A muted block keeps running; its
   * audio outputs fade to silence in 5 ms and fade back when it is unmuted. This is not part
   * of the patch: `load` forgets every mute, `edit` and `reset` keep them. An unknown id, the
   * Output block and blocks without an audio output are ignored.
   */
  setMuted(blockId: string, muted: boolean): void;
  /**
   * Key events for a Keyboard box (spec §4.10 and §6, ADR 0021): a key with MIDI number
   * `note` (an integer in 0 … 127) is pressed or released. Performance state, not part of
   * the patch: it applies from the next sample rendered, and `reset`, `load` and an edit
   * that rebuilds the box forget the held keys. An unknown id, a box without keys and an
   * invalid note are ignored.
   */
  noteOn(blockId: string, note: number): void;
  noteOff(blockId: string, note: number): void;
  /**
   * Switch the live probes on or off (ADR 0017). Off by default; while off they cost
   * nothing. The sound is bit-identical either way. Survives `load`, `edit` and `reset`.
   */
  setProbing(on: boolean): void;
  /** The layout of the frames `readProbes` writes (it changes only on `load` and `edit`). */
  probeLayout(): ProbeLayout;
  /**
   * Write the current probe frame into `out` (length ≥ `probeLayout().length`) and restart
   * the peak meters. Returns the layout version the frame follows. Call it between
   * `process` calls; it allocates nothing.
   */
  readProbes(out: Float32Array | Float64Array): number;
}
