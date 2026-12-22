/**
 * The runtime interface of a block (architecture layer 4) and the context it receives.
 *
 * Buffers: every block owns preallocated output buffers of length `maxFrames`; a call to
 * `process(n, inputs)` writes the first `n` samples. A control port is one Float64Array; an
 * audio port is a pair [left, right]. Inputs arrive already prepared by the graph (one
 * cable's signal, or the sum of a multi-cable input, control values sanitized).
 */

import type { Catalog } from "../catalog.ts";
import type { BlockSpec, BlockType, ParamValue } from "../patch.ts";
import type { ProbeBuffer, ProbeInfo } from "../probe.ts";

/** What a block may receive from outside (the catalog is data, not a file). */
export interface BlockContext {
  readonly catalog: Catalog;
  /** Largest chunk the engine will ask for; buffers are sized to it. */
  readonly maxFrames: number;
}

/** A signal on one port: [buffer] for control, [left, right] for audio. */
export type PortSignal = readonly Float64Array[];

export interface BlockRuntime {
  readonly id: string;
  readonly type: BlockType;
  readonly spec: BlockSpec;
  /** One entry per output port (in spec order). */
  readonly outputs: readonly PortSignal[];
  /** The sink's result ([left, right]); only the Output block has it. */
  readonly main?: PortSignal;
  /** Prepare to render from t = 0 at `sampleRate`; clears all state. */
  reset(sampleRate: number): void;
  /** Produce the next `n` samples; `inputs[i]` is input port i's signal or null. */
  process(n: number, inputs: readonly (PortSignal | null)[]): void;
  /** Counters reported after a render (e.g. safety resets). */
  diagnostics(): Record<string, number>;
  /**
   * Apply a (validated) parameter change live, keeping state. Returns false if the block
   * must be recreated instead. Optional: blocks without live settings omit it.
   */
  setParam?(name: string, value: ParamValue | undefined): boolean;

  /**
   * How many cables of the patch enter the block's input (cable fades do not count). The
   * engine calls it after `reset`, before the first `process`, and again after every edit
   * with `live` true: then a change must glide. Optional: only the Sum needs it (`law`).
   */
  setCables?(count: number, live: boolean): void;

  // Performance events (spec §6, ADR 0021). Optional: only blocks with keys (the Keyboard)
  // have them; the engine ignores key events for other blocks. Called between chunks.
  /** A key is pressed (`note`: a MIDI number; invalid numbers are ignored). */
  noteOn?(note: number): void;
  /** A key is released. */
  noteOff?(note: number): void;

  // Live probe (ADR 0017). Optional: a block without `probeInfo` is left out of probe frames.
  // A block that has `probeInfo` also has `setProbing` and `readProbe`.
  /** Names of the block's scalar values and the shape of its trail (fixed for its lifetime). */
  readonly probeInfo?: ProbeInfo;
  /**
   * Switch probing on or off. While off, process() does nothing extra. Switching it on
   * starts from empty peaks and an empty trail.
   */
  setProbing?(on: boolean): void;
  /**
   * Write this block's probe at `out[offset]` onward (layout: `probeSize(probeInfo)`
   * floats, see `core/probe.ts`) and restart the peaks. Never called inside process().
   */
  readProbe?(out: ProbeBuffer, offset: number): void;
}
