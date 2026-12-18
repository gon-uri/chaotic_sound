/**
 * Sample & hold box: takes its input at each rise of a gate and keeps it (spec §4.13).
 * Mirrors `lab/src/chaotic_sound/blocks/sample_hold.py`. It has no settings.
 */

import { sampleHoldKernel } from "../dsp/playing.ts";
import { BLOCK_SPECS, type ParamValue } from "../patch.ts";
import type { ProbeBuffer, ProbeInfo } from "../probe.ts";
import type { BlockContext, BlockRuntime, PortSignal } from "./block.ts";

export class SampleHold implements BlockRuntime {
  readonly type = "sample_hold" as const;
  readonly spec = BLOCK_SPECS.sample_hold;
  readonly outputs: readonly PortSignal[];
  readonly id: string;
  /** [h, gate high on the previous sample, started]. */
  private readonly state = new Float64Array(3);
  /** [in, gate] of the last sample (for the probe). */
  private readonly last = new Float64Array(2);
  private readonly out: Float64Array;
  private lastN = 0;
  /** Probe (ADR 0017): `in`, `out` and `gate` (the gate input's value) at the end of a chunk. */
  readonly probeInfo: ProbeInfo = { names: ["in", "out", "gate"], trailDim: 0, trailCapacity: 0 };

  constructor(id: string, _params: Record<string, ParamValue>, ctx: BlockContext) {
    this.id = id;
    this.out = new Float64Array(ctx.maxFrames);
    this.outputs = [[this.out]];
  }

  reset(_sampleRate: number): void {
    this.state.fill(0);
    this.lastN = 0;
  }

  process(n: number, inputs: readonly (PortSignal | null)[]): void {
    if (n === 0) return;
    const x = inputs[0]?.[0] ?? null;
    const g = inputs[1]?.[0] ?? null;
    sampleHoldKernel(x, g, this.state, this.out, n);
    this.last[0] = x === null ? 0 : x[n - 1]!;
    this.last[1] = g === null ? 0 : g[n - 1]!;
    this.lastN = n;
  }

  setProbing(_on: boolean): void {}

  readProbe(out: ProbeBuffer, offset: number): void {
    const ok = this.lastN > 0;
    out[offset] = ok ? this.last[0]! : Number.NaN;
    out[offset + 1] = ok ? this.out[this.lastN - 1]! : Number.NaN;
    out[offset + 2] = ok ? this.last[1]! : Number.NaN;
  }

  diagnostics(): Record<string, number> {
    return {};
  }
}
