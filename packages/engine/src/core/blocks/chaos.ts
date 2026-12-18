/**
 * Chaos box: a slow attractor as three modulators and a Poincaré-section clock (spec §4.12,
 * ADR 0021). Mirrors `lab/src/chaotic_sound/blocks/chaos.py` operation by operation.
 *
 * The ODE runs exactly as in a Dynamical box (the same specialized RK4 kernel, safety resets
 * and seeding), at the time scale k = P(u)/T, so one characteristic loop takes T = `period_s`
 * seconds whatever the parameter does. Each state variable becomes a control in [0, 1]
 * (0.5 is its mean); the gate is high while the `section` output is above `threshold`.
 */

import { type CatalogEntry, interpInto, type ObservableTable } from "../catalog.ts";
import { onePole } from "../dsp/filters.ts";
import { type TunedRenderer, tunedRenderer } from "../dsp/kernels.ts";
import { chaosSlewCoefficient, schmittGate } from "../dsp/playing.ts";
import { makeRk4Scratch, type TunedRenderArgs, TWO_PI } from "../dsp/rk4.ts";
import { stableSeed } from "../dsp/rng.ts";
import { getSystem, type SystemDef, servesBox } from "../dsp/systems.ts";
import { BLOCK_SPECS, defaultParam, type ParamValue, PatchError, withDefaults } from "../patch.ts";
import {
  type ProbeBuffer,
  type ProbeInfo,
  TRAIL_CAPACITY,
  TRAIL_POINTS_PER_PERIOD,
  Trail,
  trailStride,
} from "../probe.ts";
import type { BlockContext, BlockRuntime, PortSignal } from "./block.ts";
import { seededInitialState } from "./dynamical.ts";

/** The Chaos box's outputs, one per state variable (every v1 system has x, y and z). */
export const CHAOS_VARIABLES = ["x", "y", "z"] as const;

/**
 * A bursting system (catalog `period_method` "burst", ADR 0038) has two time scales: its
 * period is a whole burst of several fast spikes. Its probe trail (ADR 0042) is therefore
 * `BURST_TRAIL_DETAIL` times denser (256 points per `period_s`, about 30 per spike) and
 * `BURST_TRAIL_CAPACITY` long (4 bursts), so the editor can draw the spike train.
 */
export const BURST_TRAIL_DETAIL = 8;
/** Trail points per `period_s` of a bursting system (256). */
export const BURST_TRAIL_PER_PERIOD = BURST_TRAIL_DETAIL * TRAIL_POINTS_PER_PERIOD;
export const BURST_TRAIL_CAPACITY = 4 * BURST_TRAIL_PER_PERIOD;

function blockError(id: string, msg: string): PatchError {
  return new PatchError(`chaos '${id}': ${msg}`);
}

export class Chaos implements BlockRuntime {
  readonly type = "chaos" as const;
  readonly spec = BLOCK_SPECS.chaos;
  readonly outputs: readonly PortSignal[];
  readonly id: string;
  readonly system: SystemDef;
  readonly entry: CatalogEntry;
  readonly seed: number;
  private periodS: number;
  private knobParam: number;
  private sectionIndex: number;
  private readonly threshold = new Float64Array(1);
  /** Tables of x, y, z (null for a phase variable, which comes out as phase/2π). */
  private readonly tables: readonly (ObservableTable | null)[];

  // State (reset() restores it)
  private sampleRate = 48_000;
  private alpha = 0;
  private uInit = false;
  private resets = 0;
  private readonly x: Float64Array;
  private readonly xReset: Float64Array;
  private readonly p: Float64Array;
  private readonly uState = new Float64Array(1);
  private readonly gateState = new Float64Array(1);

  // Preallocated work buffers (length maxFrames)
  private readonly uRaw: Float64Array;
  private readonly u: Float64Array;
  private readonly periodU: Float64Array;
  private readonly mu: Float64Array;
  private readonly peak: Float64Array;
  private readonly pValues: Float64Array;
  private readonly dtau: Float64Array;
  private readonly traj: Float64Array;
  private readonly outs: readonly Float64Array[];
  private readonly gate: Float64Array;
  private readonly rk4: TunedRenderArgs;
  private readonly integrate: TunedRenderer;

  /**
   * Probe (ADR 0017), at the end of the latest chunk: `x`, `y`, `z`, `gate`, `param` (the
   * smoothed knob or cable in use) and `threshold`; then a trail of the ODE states (about
   * 32 points per `period_s`, 256 for a bursting system, starting at the initial state).
   */
  readonly probeInfo: ProbeInfo;
  private probing = false;
  private lastN = 0;
  private readonly trail: Trail;
  /** Trail points per `period_s` divided by 32: 1, or `BURST_TRAIL_DETAIL` for a burster. */
  private readonly trailDetail: number;

  constructor(id: string, given: Record<string, ParamValue>, ctx: BlockContext) {
    this.id = id;
    const params = withDefaults("chaos", given);
    let system: SystemDef;
    try {
      system = getSystem(params.system as string);
    } catch (e) {
      throw blockError(id, (e as Error).message);
    }
    if (!servesBox(system, "chaos")) {
      throw blockError(id, `${system.name} does not run in a Chaos box (its catalog \`boxes\`)`);
    }
    if (system.variables.join(",") !== CHAOS_VARIABLES.join(",")) {
      throw blockError(id, `${system.name} does not have variables x, y, z`);
    }
    this.system = system;
    let entry: CatalogEntry;
    try {
      entry = ctx.catalog.get(system.name);
      entry.checkAgainst(system);
    } catch (e) {
      throw blockError(id, (e as Error).message);
    }
    this.entry = entry;
    this.periodS = params.period_s as number;
    this.knobParam = params.param === undefined ? entry.uDefault : (params.param as number);
    this.sectionIndex = CHAOS_VARIABLES.indexOf(params.section as "x" | "y" | "z");
    this.threshold[0] = params.threshold as number;
    this.seed = params.seed === undefined ? stableSeed(id) : (params.seed as number);
    this.tables = CHAOS_VARIABLES.map((v, j) =>
      system.phaseIndices.includes(j) ? null : entry.tables(v),
    );

    const dim = system.variables.length;
    this.x = new Float64Array(dim);
    this.xReset = new Float64Array(dim);
    this.p = Float64Array.from(system.defaultParams);
    const m = ctx.maxFrames;
    this.uRaw = new Float64Array(m);
    this.u = new Float64Array(m);
    this.periodU = new Float64Array(m);
    this.mu = new Float64Array(m);
    this.peak = new Float64Array(m);
    this.pValues = new Float64Array(m);
    this.dtau = new Float64Array(m);
    this.traj = new Float64Array(m * dim);
    this.outs = CHAOS_VARIABLES.map(() => new Float64Array(m));
    this.gate = new Float64Array(m);
    this.outputs = [[this.outs[0]!], [this.outs[1]!], [this.outs[2]!], [this.gate]];
    this.rk4 = {
      rhs: system.rhs,
      x: this.x,
      p: this.p,
      modIndex: system.paramNames.indexOf(system.modulatedParam),
      pValues: this.pValues,
      dtau: this.dtau,
      hMax: entry.hMax,
      phaseIndices: system.phaseIndices,
      lo: entry.boundsLo,
      hi: entry.boundsHi,
      xReset: this.xReset,
      out: this.traj,
      scratch: makeRk4Scratch(dim),
    };
    this.integrate = tunedRenderer(system);
    const burst = entry.periodMethod === "burst";
    this.trailDetail = burst ? BURST_TRAIL_DETAIL : 1;
    const capacity = burst ? BURST_TRAIL_CAPACITY : TRAIL_CAPACITY;
    this.trail = new Trail(dim, capacity);
    this.probeInfo = {
      names: ["x", "y", "z", "gate", "param", "threshold"],
      trailDim: dim,
      trailCapacity: capacity,
    };
  }

  /** Catalog initial condition plus the seeded perturbation (spec §4.2 step 9). */
  initialState(): Float64Array {
    return seededInitialState(this.system, this.entry, this.seed);
  }

  reset(sampleRate: number): void {
    this.sampleRate = sampleRate;
    this.x.set(this.initialState());
    this.xReset.set(this.x);
    this.p.set(this.system.defaultParams);
    this.alpha = chaosSlewCoefficient(this.periodS, sampleRate);
    this.uInit = false; // the smoother starts at the first control value
    this.gateState[0] = 0;
    this.resets = 0;
    this.lastN = 0;
    this.trail.clear();
    if (this.probing) this.startTrail();
  }

  /** At t = 0 the trail starts at the initial state; the next point comes one stride later. */
  private startTrail(): void {
    this.trail.push(this.x, 0);
    this.trail.waitFor(trailStride(this.sampleRate, this.trailDetail / this.periodS) - 1);
  }

  process(n: number, inputs: readonly (PortSignal | null)[]): void {
    if (n === 0) return;
    const e = this.entry;
    const fs = this.sampleRate;

    // 1. Parameter smoothing (y[−1] = the first control value).
    const uIn = inputs[0]?.[0] ?? null;
    let uRaw = uIn;
    if (uRaw === null) {
      uRaw = this.uRaw;
      const k = this.knobParam;
      for (let i = 0; i < n; i++) uRaw[i] = k;
    }
    if (!this.uInit) {
      this.uState[0] = uRaw[0]!;
      this.uInit = true;
    }
    onePole(uRaw, this.uState, this.alpha, this.u, n);

    // 2. Parameter and time scale: p, then Δτ = (P(u_s)/T)/fs.
    interpInto(this.u, e.uGrid, e.periodTable, this.periodU, n);
    const pMin = e.pMin;
    const pSpan = e.pMax - e.pMin;
    const period = this.periodS;
    for (let i = 0; i < n; i++) {
      const u = this.u[i]!;
      this.pValues[i] = pMin + (u < 0 ? 0 : u > 1 ? 1 : u) * pSpan;
      this.dtau[i] = this.periodU[i]! / period / fs;
    }

    // 3. Integration (spec §4.2 steps 6, 8).
    this.resets += this.integrate(this.rk4, n);

    // 4. Outputs: chaosOutput / chaosPhaseOutput written out (no number-returning calls).
    const dim = 3;
    for (let j = 0; j < dim; j++) {
      const out = this.outs[j]!;
      const t = this.tables[j];
      if (t === null || t === undefined) {
        for (let i = 0; i < n; i++) {
          const o = this.traj[i * dim + j]! / TWO_PI;
          out[i] = o < 0 ? 0 : o > 1 ? 1 : o;
        }
      } else {
        interpInto(this.u, e.uGrid, t.mean, this.mu, n);
        interpInto(this.u, e.uGrid, t.peak, this.peak, n);
        for (let i = 0; i < n; i++) {
          const o = 0.5 + 0.5 * ((this.traj[i * dim + j]! - this.mu[i]!) / this.peak[i]!);
          out[i] = o < 0 ? 0 : o > 1 ? 1 : o;
        }
      }
    }

    // 5. Gate: the Poincaré section with hysteresis.
    schmittGate(this.outs[this.sectionIndex]!, this.threshold[0]!, this.gateState, this.gate, n);
    this.lastN = n;
    if (this.probing) this.trail.capture(this.traj, n, trailStride(fs, this.trailDetail / period));
  }

  setProbing(on: boolean): void {
    if (on && !this.probing) {
      this.trail.clear();
      if (this.lastN === 0) this.startTrail(); // nothing rendered since the reset: t = 0
    }
    this.probing = on;
  }

  readProbe(out: ProbeBuffer, offset: number): void {
    const k = this.lastN - 1;
    if (k >= 0) {
      out[offset] = this.outs[0]![k]!;
      out[offset + 1] = this.outs[1]![k]!;
      out[offset + 2] = this.outs[2]![k]!;
      out[offset + 3] = this.gate[k]!;
      out[offset + 4] = this.u[k]!;
    } else {
      for (let i = 0; i < 5; i++) out[offset + i] = Number.NaN;
    }
    out[offset + 5] = this.threshold[0]!;
    this.trail.write(out, offset + 6);
  }

  /**
   * Live: `period_s`, `param`, `section`, `threshold` (spec §6). `system` and `seed` need a
   * new block (false).
   */
  setParam(name: string, value: ParamValue | undefined): boolean {
    const v = value ?? defaultParam("chaos", name);
    switch (name) {
      case "period_s":
        this.periodS = v as number;
        this.alpha = chaosSlewCoefficient(this.periodS, this.sampleRate);
        return true;
      case "param":
        this.knobParam = v === undefined ? this.entry.uDefault : (v as number);
        return true;
      case "section":
        this.sectionIndex = CHAOS_VARIABLES.indexOf(v as "x" | "y" | "z");
        return true;
      case "threshold":
        this.threshold[0] = v as number;
        return true;
      default:
        return false;
    }
  }

  diagnostics(): Record<string, number> {
    return { safety_resets: this.resets };
  }
}
