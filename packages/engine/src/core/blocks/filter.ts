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
import { PeakMeter, type ProbeBuffer, type ProbeInfo } from "../probe.ts";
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
  /**
   * Probe (ADR 0017): `cutoff` and `resonance` are the smoothed controls at the end of the
   * latest chunk (knob or cable, in [0, 1]); `level` is the peak of |out| since the last read.
   */
  readonly probeInfo: ProbeInfo = {
    names: ["cutoff", "resonance", "level"],
    trailDim: 0,
    trailCapacity: 0,
  };
  private probing = false;
  private readonly meter = new PeakMeter(1);
  /** Samples written by the latest process() call (0 after a reset): for the probe. */
  private lastN = 0;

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
    this.lastN = 0;
    this.meter.clear();
  }

  process(n: number, inputs: readonly (PortSignal | null)[]): void {
    const x = inputs[0];
    const u = this.cutoff.smooth(inputs[1]?.[0] ?? null, n, this.alpha);
    const r = this.resonance.smooth(inputs[2]?.[0] ?? null, n, this.alpha);
    for (let k = 0; k < 3; k++) this.weights[k]!.fill(this.wBuf[k]!, n);
    const xl = x ? x[0]! : this.zeros;
    const xr = x ? x[1]! : this.zeros;
    // Indexing, not `const [a, b, c] = …`: array destructuring runs the iterator protocol,
    // which V8 does not always optimize away (it allocated about 85 bytes per quantum).
    const wLp = this.wBuf[0]!;
    const wBp = this.wBuf[1]!;
    const wHp = this.wBuf[2]!;
    svfFilter(xl, xr, u, r, wLp, wBp, wHp, this.sampleRate, this.st, this.left, this.right, n);
    if (!allFinite(this.st.state)) {
      this.st.state.fill(0); // defense in depth (spec §4.6)
      this.resets++;
    }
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
    const k = this.lastN - 1; // −1 before the first chunk: no value yet
    out[offset] = k >= 0 ? this.cutoff.out[k]! : Number.NaN;
    out[offset + 1] = k >= 0 ? this.resonance.out[k]! : Number.NaN;
    out[offset + 2] = this.meter.peak[0]!;
    this.meter.clear();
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
