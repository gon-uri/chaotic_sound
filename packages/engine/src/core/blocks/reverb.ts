/**
 * Reverb box: input diffusion and an eight-line feedback delay network with a Hadamard
 * matrix and absorbent one-poles (spec §4.9, ADR 0018). Mirrors
 * `lab/src/chaotic_sound/blocks/reverb.py`.
 *
 * Every setting is live (spec §6): `decay`, `damping` and `mix` move through the knob
 * smoother; a `size` change computes new line lengths and cross-fades each line's read tap
 * to them over 50 ms, so the tail neither clicks nor bends in pitch.
 */

import { ReverbState, reverbFdn } from "../dsp/effects.ts";
import { onePoleCoefficient } from "../dsp/filters.ts";
import { BLOCK_SPECS, defaultParam, type ParamValue, withDefaults } from "../patch.ts";
import type { BlockContext, BlockRuntime, PortSignal } from "./block.ts";
import { DECLICK_TIME_S } from "./dynamical.ts";
import { allFinite, SmoothedKnob } from "./effect.ts";

export class Reverb implements BlockRuntime {
  readonly type = "reverb" as const;
  readonly spec = BLOCK_SPECS.reverb;
  readonly outputs: readonly PortSignal[];
  readonly id: string;
  private size: number;
  private readonly decay: SmoothedKnob;
  private readonly damping: SmoothedKnob;
  private readonly mix: SmoothedKnob;
  /** The lines, allocated by reset() once the sample rate is known. */
  private st: ReverbState | null = null;
  private readonly zeros: Float64Array;
  private readonly left: Float64Array;
  private readonly right: Float64Array;
  private sampleRate = 48_000;
  private alpha = 1;
  private resets = 0;

  constructor(id: string, given: Record<string, ParamValue>, ctx: BlockContext) {
    this.id = id;
    const params = withDefaults("reverb", given);
    const m = ctx.maxFrames;
    this.size = params.size as number;
    this.decay = new SmoothedKnob(params.decay as number, m);
    this.damping = new SmoothedKnob(params.damping as number, m);
    this.mix = new SmoothedKnob(params.mix as number, m);
    this.zeros = new Float64Array(m);
    this.left = new Float64Array(m);
    this.right = new Float64Array(m);
    this.outputs = [[this.left, this.right]];
  }

  reset(sampleRate: number): void {
    if (this.st === null || this.sampleRate !== sampleRate) {
      this.st = new ReverbState(sampleRate, this.size);
    } else {
      this.st.reset(sampleRate, this.size);
    }
    this.sampleRate = sampleRate;
    this.alpha = onePoleCoefficient(DECLICK_TIME_S, sampleRate);
    this.decay.reset();
    this.damping.reset();
    this.mix.reset();
    this.resets = 0;
  }

  process(n: number, inputs: readonly (PortSignal | null)[]): void {
    const st = this.st!;
    const x = inputs[0];
    const decay = this.decay.smooth(null, n, this.alpha);
    const damping = this.damping.smooth(null, n, this.alpha);
    const mix = this.mix.smooth(inputs[1]?.[0] ?? null, n, this.alpha);
    const xl = x ? x[0]! : this.zeros;
    const xr = x ? x[1]! : this.zeros;
    const bad = reverbFdn(
      xl,
      xr,
      decay,
      damping,
      mix,
      this.sampleRate,
      st,
      this.left,
      this.right,
      n,
    );
    if (bad !== 0 || !allFinite(st.lp)) {
      st.clear(); // defense in depth (spec §4.6)
      this.resets++;
    }
  }

  setParam(name: string, value: ParamValue | undefined): boolean {
    const v = (value ?? defaultParam("reverb", name)) as number;
    switch (name) {
      case "size":
        this.size = v;
        this.st?.requestSize(v, this.sampleRate); // `?.`: only if reset() has run
        return true;
      case "decay":
        this.decay.value = v;
        return true;
      case "damping":
        this.damping.value = v;
        return true;
      case "mix":
        this.mix.value = v;
        return true;
      default:
        return false;
    }
  }

  diagnostics(): Record<string, number> {
    return { safety_resets: this.resets };
  }
}
