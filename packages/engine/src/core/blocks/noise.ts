/**
 * Noise box: white to pink noise, and a new random value every sample (spec §4.15, ADR
 * 0026). Mirrors `lab/src/chaotic_sound/blocks/noise.py`.
 *
 * `color` and `amp` are live knobs (their smoothers glide); `seed` rebuilds the box.
 */

import { onePole, onePoleCoefficient } from "../dsp/filters.ts";
import { NOISE_RMS, NoiseState, noiseKernel } from "../dsp/noise.ts";
import { stableSeed } from "../dsp/rng.ts";
import { BLOCK_SPECS, defaultParam, type ParamValue, withDefaults } from "../patch.ts";
import { PeakMeter, type ProbeBuffer, type ProbeInfo } from "../probe.ts";
import type { BlockContext, BlockRuntime, PortSignal } from "./block.ts";
import { AMP_EXPONENT, DECLICK_TIME_S } from "./dynamical.ts";
import { SmoothedKnob } from "./effect.ts";

export class Noise implements BlockRuntime {
  readonly type = "noise" as const;
  readonly spec = BLOCK_SPECS.noise;
  readonly outputs: readonly PortSignal[];
  readonly id: string;
  readonly seed: number;
  private readonly color: SmoothedKnob;
  /** The amp knob; its smoother starts at 0 (the box fades in, like a voice). */
  knobAmp: number;
  private readonly aRaw: Float64Array;
  private readonly a: Float64Array;
  private readonly aState = new Float64Array(1);
  private readonly st = new NoiseState();
  private readonly mixed: Float64Array;
  private readonly out: Float64Array;
  private readonly rand: Float64Array;
  private alpha = 1;
  /** Probe (ADR 0017): the smoothed `color` and `amp`, and the peak of |out| since the last read. */
  readonly probeInfo: ProbeInfo = {
    names: ["color", "amp", "level"],
    trailDim: 0,
    trailCapacity: 0,
  };
  private probing = false;
  private readonly meter = new PeakMeter(1);
  private lastN = 0;

  constructor(id: string, given: Record<string, ParamValue>, ctx: BlockContext) {
    this.id = id;
    const params = withDefaults("noise", given);
    const m = ctx.maxFrames;
    this.seed = params.seed === undefined ? stableSeed(id) : (params.seed as number);
    this.color = new SmoothedKnob(params.color as number, m);
    this.knobAmp = params.amp as number;
    this.aRaw = new Float64Array(m);
    this.a = new Float64Array(m);
    this.mixed = new Float64Array(m);
    this.out = new Float64Array(m);
    this.rand = new Float64Array(m);
    // The same buffer on both channels: the noise is mono (spec §4.15).
    this.outputs = [[this.out, this.out], [this.rand]];
  }

  reset(sampleRate: number): void {
    this.alpha = onePoleCoefficient(DECLICK_TIME_S, sampleRate);
    this.color.reset();
    this.aState[0] = 0;
    this.st.reset(this.seed, sampleRate);
    this.lastN = 0;
    this.meter.clear();
  }

  process(n: number, inputs: readonly (PortSignal | null)[]): void {
    if (n === 0) return;
    const c = this.color.smooth(inputs[0]?.[0] ?? null, n, this.alpha);
    const aIn = inputs[1]?.[0] ?? null;
    let aRaw = this.aRaw;
    if (aIn === null) {
      const v = this.knobAmp;
      for (let i = 0; i < n; i++) aRaw[i] = v;
    } else {
      aRaw = aIn;
    }
    onePole(aRaw, this.aState, this.alpha, this.a, n);
    noiseKernel(c, this.st, this.mixed, this.rand, n);
    for (let i = 0; i < n; i++) {
      this.out[i] = this.a[i]! ** AMP_EXPONENT * (NOISE_RMS * this.mixed[i]!);
    }
    this.lastN = n;
    if (this.probing) this.meter.add(0, this.out, n);
  }

  setProbing(on: boolean): void {
    if (on && !this.probing) this.meter.clear();
    this.probing = on;
  }

  readProbe(out: ProbeBuffer, offset: number): void {
    const k = this.lastN - 1; // −1 before the first chunk: no value yet
    out[offset] = k >= 0 ? this.color.out[k]! : Number.NaN;
    out[offset + 1] = k >= 0 ? this.a[k]! : Number.NaN;
    out[offset + 2] = this.meter.peak[0]!;
    this.meter.clear();
  }

  setParam(name: string, value: ParamValue | undefined): boolean {
    const v = value ?? defaultParam("noise", name);
    switch (name) {
      case "color":
        this.color.value = v as number;
        return true;
      case "amp":
        this.knobAmp = v as number;
        return true;
      default:
        return false; // seed: a new box
    }
  }

  diagnostics(): Record<string, number> {
    return {};
  }
}
