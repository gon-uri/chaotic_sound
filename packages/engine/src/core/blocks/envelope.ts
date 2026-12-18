/**
 * Envelope box: attack, decay, sustain and release, started by a gate (spec §4.11). Mirrors
 * `lab/src/chaotic_sound/blocks/envelope.py`.
 *
 * Every knob is live. A change only moves a coefficient or the sustain level, which the
 * one-poles approach smoothly, so nothing clicks and no extra smoothing is needed.
 */

import {
  ENVELOPE_IDLE,
  envelopeAttackCoefficient,
  envelopeFallCoefficient,
  envelopeKernel,
} from "../dsp/playing.ts";
import { BLOCK_SPECS, defaultParam, type ParamValue, withDefaults } from "../patch.ts";
import type { ProbeBuffer, ProbeInfo } from "../probe.ts";
import type { BlockContext, BlockRuntime, PortSignal } from "./block.ts";

/** The knobs in `knobs` order (a constant, so setParam allocates nothing). */
const KNOBS: readonly string[] = ["attack", "decay", "sustain", "release"];

export class Envelope implements BlockRuntime {
  readonly type = "envelope" as const;
  readonly spec = BLOCK_SPECS.envelope;
  readonly outputs: readonly PortSignal[];
  readonly id: string;
  /** The four knobs: attack, decay, sustain, release (in [0, 1]). */
  private readonly knobs = new Float64Array(4);
  /** [a, d, r, sustain], as `envelopeKernel` reads them. */
  private readonly coef = new Float64Array(4);
  /** [y, stage, gate high on the previous sample]. */
  private readonly state = new Float64Array(3);
  private sampleRate = 48_000;
  private readonly out: Float64Array;
  private lastN = 0;
  /**
   * Probe (ADR 0017), at the end of the latest chunk: `out` (the level), `gate` (1 if the
   * gate input is high), `stage` (0 idle, 1 attack, 2 decay or sustain, 3 release).
   */
  readonly probeInfo: ProbeInfo = {
    names: ["out", "gate", "stage"],
    trailDim: 0,
    trailCapacity: 0,
  };

  constructor(id: string, given: Record<string, ParamValue>, ctx: BlockContext) {
    this.id = id;
    const params = withDefaults("envelope", given);
    this.knobs[0] = params.attack as number;
    this.knobs[1] = params.decay as number;
    this.knobs[2] = params.sustain as number;
    this.knobs[3] = params.release as number;
    this.out = new Float64Array(ctx.maxFrames);
    this.outputs = [[this.out]];
  }

  private updateCoefficients(): void {
    const fs = this.sampleRate;
    this.coef[0] = envelopeAttackCoefficient(this.knobs[0]!, fs);
    this.coef[1] = envelopeFallCoefficient(this.knobs[1]!, fs);
    this.coef[2] = envelopeFallCoefficient(this.knobs[3]!, fs);
    this.coef[3] = this.knobs[2]!;
  }

  reset(sampleRate: number): void {
    this.sampleRate = sampleRate;
    this.updateCoefficients();
    this.state[0] = 0;
    this.state[1] = ENVELOPE_IDLE;
    this.state[2] = 0;
    this.lastN = 0;
  }

  process(n: number, inputs: readonly (PortSignal | null)[]): void {
    if (n === 0) return;
    envelopeKernel(inputs[0]?.[0] ?? null, this.coef, this.state, this.out, n);
    this.lastN = n;
  }

  setProbing(_on: boolean): void {}

  readProbe(out: ProbeBuffer, offset: number): void {
    out[offset] = this.lastN > 0 ? this.state[0]! : Number.NaN;
    out[offset + 1] = this.lastN > 0 ? this.state[2]! : Number.NaN;
    out[offset + 2] = this.state[1]!;
  }

  setParam(name: string, value: ParamValue | undefined): boolean {
    const k = KNOBS.indexOf(name);
    if (k < 0) return false;
    this.knobs[k] = (value ?? defaultParam("envelope", name)) as number;
    this.updateCoefficients();
    return true;
  }

  diagnostics(): Record<string, number> {
    return {};
  }
}
