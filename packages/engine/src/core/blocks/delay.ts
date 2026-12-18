/**
 * Delay box: a stereo echo with feedback and ping-pong (spec §4.8, ADR 0018). Mirrors
 * `lab/src/chaotic_sound/blocks/delay.py`.
 *
 * Every setting is live (spec §6): `feedback` and `mix` move through the knob smoother,
 * `time` through the tape slew (so the echoes bend in pitch instead of clicking), and a
 * `ping_pong` change cross-fades the two routings over 5 ms.
 */

import { DelayState, delayEcho } from "../dsp/effects.ts";
import { Glide, onePoleCoefficient } from "../dsp/filters.ts";
import { BLOCK_SPECS, defaultParam, type ParamValue, withDefaults } from "../patch.ts";
import type { BlockContext, BlockRuntime, PortSignal } from "./block.ts";
import { DECLICK_TIME_S } from "./dynamical.ts";
import { allFinite, SmoothedKnob } from "./effect.ts";

export class Delay implements BlockRuntime {
  readonly type = "delay" as const;
  readonly spec = BLOCK_SPECS.delay;
  readonly outputs: readonly PortSignal[];
  readonly id: string;
  private readonly time: SmoothedKnob;
  private readonly feedback: SmoothedKnob;
  private readonly mix: SmoothedKnob;
  /** Ping-pong blend p: 1 with ping-pong, 0 without; glides after a live change. */
  private readonly pingPong: Glide;
  private readonly pp: Float64Array;
  /** The lines (3 s each), allocated by reset() once the sample rate is known. */
  private st: DelayState | null = null;
  private readonly zeros: Float64Array;
  private readonly left: Float64Array;
  private readonly right: Float64Array;
  private sampleRate = 48_000;
  private alpha = 1;
  private resets = 0;

  constructor(id: string, given: Record<string, ParamValue>, ctx: BlockContext) {
    this.id = id;
    const params = withDefaults("delay", given);
    const m = ctx.maxFrames;
    this.time = new SmoothedKnob(params.time as number, m); // only its raw values are used
    this.feedback = new SmoothedKnob(params.feedback as number, m);
    this.mix = new SmoothedKnob(params.mix as number, m);
    this.pingPong = new Glide(params.ping_pong === true ? 1 : 0);
    this.pp = new Float64Array(m);
    this.zeros = new Float64Array(m);
    this.left = new Float64Array(m);
    this.right = new Float64Array(m);
    this.outputs = [[this.left, this.right]];
  }

  reset(sampleRate: number): void {
    if (this.st === null || this.sampleRate !== sampleRate) {
      this.st = new DelayState(sampleRate);
    } else {
      this.st.reset(sampleRate);
    }
    this.sampleRate = sampleRate;
    this.alpha = onePoleCoefficient(DECLICK_TIME_S, sampleRate);
    this.feedback.reset();
    this.mix.reset();
    this.pingPong.reset(DECLICK_TIME_S, sampleRate);
    this.resets = 0;
  }

  process(n: number, inputs: readonly (PortSignal | null)[]): void {
    const st = this.st!;
    const x = inputs[0];
    const u = this.time.rawValues(inputs[1]?.[0] ?? null, n); // the tape slew smooths it
    const fb = this.feedback.smooth(null, n, this.alpha);
    const mix = this.mix.smooth(inputs[2]?.[0] ?? null, n, this.alpha);
    this.pingPong.fill(this.pp, n);
    const xl = x ? x[0]! : this.zeros;
    const xr = x ? x[1]! : this.zeros;
    const bad = delayEcho(
      xl,
      xr,
      u,
      fb,
      mix,
      this.pp,
      this.sampleRate,
      st,
      this.left,
      this.right,
      n,
    );
    if (bad !== 0 || !allFinite(st.damp)) {
      st.clear(); // defense in depth (spec §4.6)
      this.resets++;
    }
  }

  setParam(name: string, value: ParamValue | undefined): boolean {
    const v = value ?? defaultParam("delay", name);
    switch (name) {
      case "time":
        this.time.value = v as number;
        return true;
      case "feedback":
        this.feedback.value = v as number;
        return true;
      case "mix":
        this.mix.value = v as number;
        return true;
      case "ping_pong":
        this.pingPong.target = v === true ? 1 : 0; // the routings cross-fade over 5 ms
        return true;
      default:
        return false;
    }
  }

  diagnostics(): Record<string, number> {
    return { safety_resets: this.resets };
  }
}
