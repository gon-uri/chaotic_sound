/**
 * Ring modulator box: out = g_a·a + g_p·(4·a·b) per channel (spec §4.16, ADR 0026). Mirrors
 * `lab/src/chaotic_sound/blocks/ringmod.py`. `mix` is a live knob.
 */

import { onePoleCoefficient } from "../dsp/filters.ts";
import { ringModulate } from "../dsp/noise.ts";
import { BLOCK_SPECS, defaultParam, type ParamValue, withDefaults } from "../patch.ts";
import { PeakMeter, type ProbeBuffer, type ProbeInfo } from "../probe.ts";
import type { BlockContext, BlockRuntime, PortSignal } from "./block.ts";
import { DECLICK_TIME_S } from "./dynamical.ts";
import { SmoothedKnob } from "./effect.ts";

export class RingMod implements BlockRuntime {
  readonly type = "ringmod" as const;
  readonly spec = BLOCK_SPECS.ringmod;
  readonly outputs: readonly PortSignal[];
  readonly id: string;
  private readonly mix: SmoothedKnob;
  /** [m_last, g_a, g_p]: the mix gains, recomputed when the smoothed mix changes. */
  private readonly gains = new Float64Array(3);
  private readonly zeros: Float64Array;
  private readonly left: Float64Array;
  private readonly right: Float64Array;
  private alpha = 1;
  /** Probe (ADR 0017): the smoothed `mix` and the peak of |out| since the last read. */
  readonly probeInfo: ProbeInfo = { names: ["mix", "level"], trailDim: 0, trailCapacity: 0 };
  private probing = false;
  private readonly meter = new PeakMeter(1);
  private lastN = 0;

  constructor(id: string, given: Record<string, ParamValue>, ctx: BlockContext) {
    this.id = id;
    const params = withDefaults("ringmod", given);
    const m = ctx.maxFrames;
    this.mix = new SmoothedKnob(params.mix as number, m);
    this.zeros = new Float64Array(m);
    this.left = new Float64Array(m);
    this.right = new Float64Array(m);
    this.outputs = [[this.left, this.right]];
  }

  reset(sampleRate: number): void {
    this.alpha = onePoleCoefficient(DECLICK_TIME_S, sampleRate);
    this.mix.reset();
    this.gains[0] = Number.NaN;
    this.lastN = 0;
    this.meter.clear();
  }

  process(n: number, inputs: readonly (PortSignal | null)[]): void {
    if (n === 0) return;
    const a = inputs[0];
    const b = inputs[1];
    const m = this.mix.smooth(inputs[2]?.[0] ?? null, n, this.alpha);
    const z = this.zeros;
    ringModulate(
      a ? a[0]! : z,
      a ? a[1]! : z,
      b ? b[0]! : z,
      b ? b[1]! : z,
      m,
      this.gains,
      this.left,
      this.right,
      n,
    );
    this.lastN = n;
    if (this.probing) {
      this.meter.add(0, this.left, n);
      this.meter.add(0, this.right, n);
    }
  }

  setProbing(on: boolean): void {
    if (on && !this.probing) this.meter.clear();
    this.probing = on;
  }

  readProbe(out: ProbeBuffer, offset: number): void {
    const k = this.lastN - 1;
    out[offset] = k >= 0 ? this.mix.out[k]! : Number.NaN;
    out[offset + 1] = this.meter.peak[0]!;
    this.meter.clear();
  }

  setParam(name: string, value: ParamValue | undefined): boolean {
    if (name !== "mix") return false;
    this.mix.value = (value ?? defaultParam("ringmod", name)) as number;
    return true;
  }

  diagnostics(): Record<string, number> {
    return {};
  }
}
