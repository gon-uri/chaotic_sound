/**
 * Filter box: a 12 dB/octave state-variable filter (spec §4.7, ADR 0018). Mirrors
 * `lab/src/chaotic_sound/blocks/filter.py`.
 *
 * Every setting is live (spec §6): `cutoff` and `resonance` move through the knob smoother,
 * and a `mode` change cross-fades the three responses over 5 ms (the mode weights glide).
 */

import { FILTER_MODES, FilterState, svfFilter } from "../dsp/effects.ts";
import { Glide, onePoleCoefficient } from "../dsp/filters.ts";
import { BLOCK_SPECS, defaultParam, type ParamValue, withDefaults } from "../patch.ts";
import type { BlockContext, BlockRuntime, PortSignal } from "./block.ts";
import { DECLICK_TIME_S } from "./dynamical.ts";
import { allFinite, SmoothedKnob } from "./effect.ts";

export class Filter implements BlockRuntime {
  readonly type = "filter" as const;
  readonly spec = BLOCK_SPECS.filter;
  readonly outputs: readonly PortSignal[];
  readonly id: string;
  private readonly cutoff: SmoothedKnob;
  private readonly resonance: SmoothedKnob;
  /** Weights of the low-pass, band-pass and high-pass responses (1 for the mode). */
  private readonly weights: readonly Glide[];
  private readonly wBuf: readonly Float64Array[];
  private readonly st = new FilterState();
  private readonly zeros: Float64Array;
  private readonly left: Float64Array;
  private readonly right: Float64Array;
  private sampleRate = 48_000;
  private alpha = 1;
  private resets = 0;

  constructor(id: string, given: Record<string, ParamValue>, ctx: BlockContext) {
    this.id = id;
    const params = withDefaults("filter", given);
    const m = ctx.maxFrames;
    this.cutoff = new SmoothedKnob(params.cutoff as number, m);
    this.resonance = new SmoothedKnob(params.resonance as number, m);
    const mode = params.mode as string;
    this.weights = FILTER_MODES.map((name) => new Glide(name === mode ? 1 : 0));
    this.wBuf = FILTER_MODES.map(() => new Float64Array(m));
    this.zeros = new Float64Array(m);
    this.left = new Float64Array(m);
    this.right = new Float64Array(m);
    this.outputs = [[this.left, this.right]];
  }

  reset(sampleRate: number): void {
    this.sampleRate = sampleRate;
    this.alpha = onePoleCoefficient(DECLICK_TIME_S, sampleRate);
    this.cutoff.reset();
    this.resonance.reset();
    for (const w of this.weights) w.reset(DECLICK_TIME_S, sampleRate);
    this.st.reset();
    this.resets = 0;
  }

  process(n: number, inputs: readonly (PortSignal | null)[]): void {
    const x = inputs[0];
    const u = this.cutoff.smooth(inputs[1]?.[0] ?? null, n, this.alpha);
    const r = this.resonance.smooth(inputs[2]?.[0] ?? null, n, this.alpha);
    for (let k = 0; k < 3; k++) this.weights[k]!.fill(this.wBuf[k]!, n);
    const xl = x ? x[0]! : this.zeros;
    const xr = x ? x[1]! : this.zeros;
    const [wLp, wBp, wHp] = this.wBuf as [Float64Array, Float64Array, Float64Array];
    svfFilter(xl, xr, u, r, wLp, wBp, wHp, this.sampleRate, this.st, this.left, this.right, n);
    if (!allFinite(this.st.state)) {
      this.st.state.fill(0); // defense in depth (spec §4.6)
      this.resets++;
    }
  }

  setParam(name: string, value: ParamValue | undefined): boolean {
    const v = value ?? defaultParam("filter", name);
    switch (name) {
      case "cutoff":
        this.cutoff.value = v as number;
        return true;
      case "resonance":
        this.resonance.value = v as number;
        return true;
      case "mode":
        FILTER_MODES.forEach((m, k) => {
          this.weights[k]!.target = m === v ? 1 : 0; // the responses cross-fade over 5 ms
        });
        return true;
      default:
        return false;
    }
  }

  diagnostics(): Record<string, number> {
    return { safety_resets: this.resets };
  }
}
