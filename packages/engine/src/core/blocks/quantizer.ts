/**
 * Quantizer box: rounds a pitch control to the nearest note of a scale (spec §4.14).
 * Mirrors `lab/src/chaotic_sound/blocks/quantizer.py`. Every setting is live: it changes
 * which note comes out, and the voice reading the pitch smooths the jump.
 */

import { type NoteName, quantizeKernel, quantizerTables, type ScaleName } from "../dsp/playing.ts";
import { BLOCK_SPECS, defaultParam, type ParamValue, PatchError, withDefaults } from "../patch.ts";
import type { ProbeBuffer, ProbeInfo } from "../probe.ts";
import type { BlockContext, BlockRuntime, PortSignal } from "./block.ts";
import { noteSetting } from "./dynamical.ts";

export class Quantizer implements BlockRuntime {
  readonly type = "quantizer" as const;
  readonly spec = BLOCK_SPECS.quantizer;
  readonly outputs: readonly PortSignal[];
  readonly id: string;
  private scale: ScaleName;
  private root: NoteName;
  private low: number;
  private high: number;
  private midiMin: number;
  private midiMax: number;
  private lower: Float64Array;
  private upper: Float64Array;
  private readonly out: Float64Array;
  /** The MIDI note chosen for each sample of the chunk. */
  private readonly notes: Float64Array;
  private readonly lastIn = new Float64Array(1);
  private lastN = 0;
  /** Probe (ADR 0017): `in`, `out` and `note` (the MIDI note chosen) at the end of a chunk. */
  readonly probeInfo: ProbeInfo = { names: ["in", "out", "note"], trailDim: 0, trailCapacity: 0 };

  constructor(id: string, given: Record<string, ParamValue>, ctx: BlockContext) {
    this.id = id;
    const params = withDefaults("quantizer", given);
    this.scale = params.scale as ScaleName;
    this.root = params.root as NoteName;
    this.low = params.low as number;
    this.high = params.high as number;
    const where = `quantizer '${id}'`;
    this.midiMin = noteSetting(where, "pitch_min", params.pitch_min as string);
    this.midiMax = noteSetting(where, "pitch_max", params.pitch_max as string);
    if (this.midiMin >= this.midiMax)
      throw new PatchError(`${where}: pitch_min must be lower than pitch_max`);
    ({ lower: this.lower, upper: this.upper } = this.tables());
    this.out = new Float64Array(ctx.maxFrames);
    this.notes = new Float64Array(ctx.maxFrames);
    this.outputs = [[this.out]];
  }

  private tables(): { lower: Float64Array; upper: Float64Array } {
    return quantizerTables(this.scale, this.root, this.midiMin, this.midiMax);
  }

  reset(_sampleRate: number): void {
    this.lastN = 0;
  }

  process(n: number, inputs: readonly (PortSignal | null)[]): void {
    if (n === 0) return;
    const x = inputs[0]?.[0] ?? null;
    const { lower, upper } = this; // destructuring: two locals from fields (no allocation)
    quantizeKernel(x, this.low, this.high, this.midiMin, this.midiMax, lower, upper, this.out,
      this.notes, n); // biome-ignore format: keep the argument list compact
    this.lastIn[0] = x === null ? 0 : x[n - 1]!;
    this.lastN = n;
  }

  setProbing(_on: boolean): void {}

  readProbe(out: ProbeBuffer, offset: number): void {
    const k = this.lastN - 1;
    out[offset] = k >= 0 ? this.lastIn[0]! : Number.NaN;
    out[offset + 1] = k >= 0 ? this.out[k]! : Number.NaN;
    out[offset + 2] = k >= 0 ? this.notes[k]! : Number.NaN;
  }

  /** Every setting is live; the note tables are rebuilt outside process(). */
  setParam(name: string, value: ParamValue | undefined): boolean {
    const v = value ?? defaultParam("quantizer", name)!;
    const where = `quantizer '${this.id}'`;
    switch (name) {
      case "low":
        this.low = v as number;
        return true;
      case "high":
        this.high = v as number;
        return true;
      case "scale":
        this.scale = v as ScaleName;
        break;
      case "root":
        this.root = v as NoteName;
        break;
      case "pitch_min":
      case "pitch_max": {
        const lo = name === "pitch_min" ? noteSetting(where, name, v as string) : this.midiMin;
        const hi = name === "pitch_max" ? noteSetting(where, name, v as string) : this.midiMax;
        if (lo >= hi) throw new PatchError(`${where}: pitch_min must be lower than pitch_max`);
        this.midiMin = lo;
        this.midiMax = hi;
        break;
      }
      default:
        return false;
    }
    ({ lower: this.lower, upper: this.upper } = this.tables());
    return true;
  }

  diagnostics(): Record<string, number> {
    return {};
  }
}
