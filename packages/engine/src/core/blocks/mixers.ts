/**
 * Sum (audio), Control Sum and Output blocks (spec §4.3–4.5).
 *
 * Their knob (gain, volume) can change live (spec §6). A change glides over the declick time
 * so it does not click; while the knob is steady its value multiplies exactly, as in the
 * reference engine.
 */

import { Glide, softClip } from "../dsp/filters.ts";
import { BLOCK_SPECS, defaultParam, type ParamValue } from "../patch.ts";
import { PeakMeter, type ProbeBuffer, type ProbeInfo } from "../probe.ts";
import type { BlockContext, BlockRuntime, PortSignal } from "./block.ts";
import { AMP_EXPONENT, DECLICK_TIME_S } from "./dynamical.ts";

/** A block's single knob as a gliding setting (`undefined` → its documented default). */
function knob(type: "sum" | "control_sum" | "output", name: string, value: ParamValue | undefined) {
  return (value ?? defaultParam(type, name)) as number;
}

/**
 * Audio mixer: out = g · Σ inputs (the graph already added the cables). With `law` "sum" g is
 * the gain knob; with "even" it is gain/√(max(1, cables)), so voices that move independently
 * keep about the same level however many there are (spec §4.3).
 */
export class Sum implements BlockRuntime {
  readonly type = "sum" as const;
  readonly spec = BLOCK_SPECS.sum;
  readonly outputs: readonly PortSignal[];
  readonly id: string;
  /** g as a gliding value; the knob, the law and the number of cables set its target. */
  private readonly gain: Glide;
  private knobGain: number;
  private even: boolean;
  private cables = 0;
  /** The gain per sample (filled from the glide once per chunk). */
  private readonly g: Float64Array;
  private readonly left: Float64Array;
  private readonly right: Float64Array;
  /** Probe (ADR 0017): `level`, the peak of |out| over both channels since the last read. */
  readonly probeInfo: ProbeInfo = { names: ["level"], trailDim: 0, trailCapacity: 0 };
  private probing = false;
  private readonly meter = new PeakMeter(1);

  constructor(id: string, params: Record<string, ParamValue>, ctx: BlockContext) {
    this.id = id;
    this.knobGain = knob("sum", "gain", params.gain);
    this.even = (params.law ?? defaultParam("sum", "law")) === "even";
    this.gain = new Glide(this.target());
    this.g = new Float64Array(ctx.maxFrames);
    this.left = new Float64Array(ctx.maxFrames);
    this.right = new Float64Array(ctx.maxFrames);
    this.outputs = [[this.left, this.right]];
  }

  setParam(name: string, value: ParamValue | undefined): boolean {
    if (name === "gain") this.knobGain = knob("sum", "gain", value);
    else if (name === "law") this.even = (value ?? defaultParam("sum", "law")) === "even";
    else return false;
    this.gain.target = this.target();
    return true;
  }

  private target(): number {
    return this.even ? this.knobGain / Math.sqrt(Math.max(1, this.cables)) : this.knobGain;
  }

  setCables(count: number, live: boolean): void {
    this.cables = count;
    this.gain.target = this.target();
    if (!live) this.gain.snap();
  }

  reset(sampleRate: number): void {
    this.gain.reset(DECLICK_TIME_S, sampleRate);
    this.meter.clear();
  }

  process(n: number, inputs: readonly (PortSignal | null)[]): void {
    this.gain.fill(this.g, n); // glides even with nothing connected
    const x = inputs[0];
    if (!x) {
      for (let i = 0; i < n; i++) this.left[i] = this.right[i] = 0;
      return;
    }
    const xl = x[0]!;
    const xr = x[1]!;
    for (let i = 0; i < n; i++) {
      const g = this.g[i]!;
      this.left[i] = g * xl[i]!;
      this.right[i] = g * xr[i]!;
    }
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
    out[offset] = this.meter.peak[0]!;
    this.meter.clear();
  }

  diagnostics(): Record<string, number> {
    return {};
  }
}

/** out = clip(gain · Σ inputs, 0, 1); 0 with nothing connected. */
export class ControlSum implements BlockRuntime {
  readonly type = "control_sum" as const;
  readonly spec = BLOCK_SPECS.control_sum;
  readonly outputs: readonly PortSignal[];
  readonly id: string;
  private readonly gain: Glide;
  private readonly g: Float64Array;
  private readonly out: Float64Array;
  /** Samples written by the latest process() call (0 after a reset): for the probe. */
  private lastN = 0;
  /** Probe (ADR 0017): `out`, the value at the end of the latest chunk. */
  readonly probeInfo: ProbeInfo = { names: ["out"], trailDim: 0, trailCapacity: 0 };

  constructor(id: string, params: Record<string, ParamValue>, ctx: BlockContext) {
    this.id = id;
    this.gain = new Glide(knob("control_sum", "gain", params.gain));
    this.g = new Float64Array(ctx.maxFrames);
    this.out = new Float64Array(ctx.maxFrames);
    this.outputs = [[this.out]];
  }

  setParam(name: string, value: ParamValue | undefined): boolean {
    if (name !== "gain") return false;
    this.gain.target = knob("control_sum", "gain", value);
    return true;
  }

  reset(sampleRate: number): void {
    this.gain.reset(DECLICK_TIME_S, sampleRate);
    this.lastN = 0;
  }

  process(n: number, inputs: readonly (PortSignal | null)[]): void {
    this.gain.fill(this.g, n); // glides even with nothing connected
    this.lastN = n;
    const x = inputs[0];
    if (!x) {
      for (let i = 0; i < n; i++) this.out[i] = 0;
      return;
    }
    const xs = x[0]!;
    for (let i = 0; i < n; i++) {
      const v = this.g[i]! * xs[i]!;
      this.out[i] = v < 0 ? 0 : v > 1 ? 1 : v;
    }
  }

  /** Nothing to switch: the value is read from the output buffer. */
  setProbing(_on: boolean): void {}

  readProbe(out: ProbeBuffer, offset: number): void {
    out[offset] = this.lastN > 0 ? this.out[this.lastN - 1]! : Number.NaN;
  }

  diagnostics(): Record<string, number> {
    return {};
  }
}

/**
 * The sink: main = softclip(volume^1.661 · in), the perceptual curve of the amp knob
 * (halving the volume is −10 dB); silence with nothing connected. A NaN sample (a broken
 * box) becomes 0 so it never reaches the speakers (spec §4.4).
 */
export class Output implements BlockRuntime {
  readonly type = "output" as const;
  readonly spec = BLOCK_SPECS.output;
  readonly outputs: readonly PortSignal[] = [];
  readonly main: PortSignal;
  readonly id: string;
  private readonly volume: Glide;
  private readonly knobValues: Float64Array;
  private readonly left: Float64Array;
  private readonly right: Float64Array;
  /** Probe (ADR 0017): peaks of |main| per channel since the last read. */
  readonly probeInfo: ProbeInfo = { names: ["level_l", "level_r"], trailDim: 0, trailCapacity: 0 };
  private probing = false;
  private readonly meter = new PeakMeter(2);

  constructor(id: string, params: Record<string, ParamValue>, ctx: BlockContext) {
    this.id = id;
    this.volume = new Glide(knob("output", "volume", params.volume));
    this.knobValues = new Float64Array(ctx.maxFrames);
    this.left = new Float64Array(ctx.maxFrames);
    this.right = new Float64Array(ctx.maxFrames);
    this.main = [this.left, this.right];
  }

  setParam(name: string, value: ParamValue | undefined): boolean {
    if (name !== "volume") return false;
    this.volume.target = knob("output", "volume", value);
    return true;
  }

  reset(sampleRate: number): void {
    this.volume.reset(DECLICK_TIME_S, sampleRate);
    this.meter.clear();
  }

  setProbing(on: boolean): void {
    if (on && !this.probing) this.meter.clear();
    this.probing = on;
  }

  readProbe(out: ProbeBuffer, offset: number): void {
    out[offset] = this.meter.peak[0]!;
    out[offset + 1] = this.meter.peak[1]!;
    this.meter.clear();
  }

  process(n: number, inputs: readonly (PortSignal | null)[]): void {
    this.volume.fill(this.knobValues, n); // glides even with nothing connected
    const x = inputs[0];
    if (!x) {
      for (let i = 0; i < n; i++) this.left[i] = this.right[i] = 0;
      return;
    }
    const xl = x[0]!;
    const xr = x[1]!;
    for (let i = 0; i < n; i++) {
      const v = this.knobValues[i]! ** AMP_EXPONENT; // the perceptual curve (spec §4.4)
      const l = softClip(v * xl[i]!);
      const r = softClip(v * xr[i]!);
      this.left[i] = Number.isNaN(l) ? 0 : l;
      this.right[i] = Number.isNaN(r) ? 0 : r;
    }
    if (this.probing) {
      this.meter.add(0, this.left, n);
      this.meter.add(1, this.right, n);
    }
  }

  diagnostics(): Record<string, number> {
    return {};
  }
}
