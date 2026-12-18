/**
 * Dynamical block: a chaotic ODE tuned to a musical note (spec §4.2, ADR 0006, ADR 0013).
 * Mirrors `lab/src/chaotic_sound/blocks/dynamical.py` operation by operation.
 *
 * Per sample: smooth the controls, turn the pitch into a frequency f, map the knob u to the
 * system parameter, set the time scale k = P(u)·f, advance the ODE by k/fs with RK4
 * sub-steps, turn the heard variable into a level-normalized signal, make it more harmonic
 * by the tonality amount (harmonic resynthesis, ADR 0015), and apply the amp curve.
 *
 * Coupling (spec §4.2 step 6, ADR 0026): with a `drive` cable, the RK4 kernel adds
 * ε·(v★ − v) to the equation of the variable `couple`; the `sync` output always carries that
 * variable, level-normalized, so another box can follow this one.
 */

import { type CatalogEntry, interpInto, type ObservableTable, type RangeName } from "../catalog.ts";
import {
  dcBlock,
  dcBlockCoefficient,
  Glide,
  onePole,
  onePoleCoefficient,
  onePoleVarying,
} from "../dsp/filters.ts";
import { type TunedRenderer, tunedRenderer } from "../dsp/kernels.ts";
import type { LoopMember } from "../dsp/loop.ts";
import { midiToHz, NOTE_MAX, NOTE_MIN, noteToHz, noteToMidi } from "../dsp/pitch.ts";
import { makeRk4Scratch, type TunedRenderArgs } from "../dsp/rk4.ts";
import { Mulberry32, stableSeed } from "../dsp/rng.ts";
import { audioVariables, getSystem, type SystemDef, servesBox } from "../dsp/systems.ts";
import { TonalChannel, tonal } from "../dsp/tonal.ts";
import { BLOCK_SPECS, defaultParam, type ParamValue, PatchError, withDefaults } from "../patch.ts";
import { comparePhases, LoopClock, loopRate, PhaseScratch, trackLoops } from "../phase.ts";
import {
  PeakMeter,
  type ProbeBuffer,
  type ProbeInfo,
  TRAIL_CAPACITY,
  Trail,
  trailStride,
} from "../probe.ts";
import type { BlockContext, BlockRuntime, PortSignal } from "./block.ts";

/** RMS of a dynamical block at amp = 1 (≈ −12 dBFS). */
export const RMS_TARGET = 0.25;
/** Robust peak (99.9th percentile) a block may reach at amp = 1. */
export const PEAK_TARGET = 0.8;
export const DECLICK_TIME_S = 0.005;
/** The parameter smoother is at least this many oscillation periods slow. */
export const PARAM_SLEW_PERIODS = 2;
export const DC_BLOCK_HZ = 5;
export const IC_PERTURBATION = 1e-6;
/** Perceptual amp curve: g = a^(1/(2·log10 2)), so each halving of a is −10 dB. */
export const AMP_EXPONENT = 1 / (2 * Math.log10(2));
/** C of ε = C·c_s²/P(u_s): pulls per loop of the attractor at coupling 1 (spec §4.2 step 6). */
export const COUPLING_C = 20;
/** v★ is clipped to μ ± 1.2·π: a drive asks only for values the variable reaches itself. */
export const DRIVE_LIMIT = 1.2;

/** Strength κ = ε·P in pulls per loop for a smoothed coupling c (for readouts). */
export function couplingPullsPerLoop(c: number): number {
  return COUPLING_C * (c * c);
}

/** Set the first `n` values of `a` to `v` and return `a` (a plain loop: `fill` boxes `v`). */
/**
 * sync = s_v·(v − μ_v) of variable `j` after the advance (spec §4.2 step 7), with the tables
 * of v at u_s written to `sigma`, `peak` and `mu` (the probe reads them). A module function
 * that takes only arrays and integers: Dynamical.process stays small enough for V8 to inline
 * its other calls, and nothing here can box a number if V8 does not inline this one.
 */
function syncSignal(
  u: Float64Array,
  grid: Float64Array,
  t: ObservableTable,
  traj: Float64Array,
  dim: number,
  j: number,
  sigma: Float64Array,
  peak: Float64Array,
  mu: Float64Array,
  out: Float64Array,
  n: number,
): void {
  interpInto(u, grid, t.std, sigma, n);
  interpInto(u, grid, t.peak, peak, n);
  interpInto(u, grid, t.mean, mu, n);
  for (let i = 0; i < n; i++) {
    const scale = Math.min(RMS_TARGET / sigma[i]!, PEAK_TARGET / peak[i]!);
    out[i] = scale * (traj[i * dim + j]! - mu[i]!);
  }
}

/**
 * v★ of a loop member from its drive cable after the loop's chunk (for the probe only: the
 * kernel computed its own at every stage): δ = clip(0.5·(L + R)/s_v, ±B), v★ = μ_v + δ.
 */
function loopVstar(
  dl: Float64Array,
  dr: Float64Array,
  scale: Float64Array,
  bound: Float64Array,
  mu: Float64Array,
  vstar: Float64Array,
  n: number,
): void {
  for (let i = 0; i < n; i++) {
    let d = 0.5 * (dl[i]! + dr[i]!);
    if (Number.isNaN(d)) d = 0;
    const b = bound[i]!;
    let delta = d / scale[i]!;
    delta = delta < -b ? -b : delta > b ? b : delta;
    vstar[i] = mu[i]! + delta;
  }
}

function setAll(a: Float64Array, v: number, n: number): Float64Array {
  for (let i = 0; i < n; i++) a[i] = v;
  return a;
}

/** True if every value is finite (their sum is finite; cheap enough once per chunk). */
function finiteSum(a: Float64Array): boolean {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i]!;
  return Number.isFinite(s);
}

/** Documented default of a dynamical parameter (BLOCK_SPECS). */
const def = (name: string): ParamValue | undefined => defaultParam("dynamical", name);

function blockError(id: string, msg: string): PatchError {
  return new PatchError(`dynamical '${id}': ${msg}`);
}

/**
 * MIDI number of a note setting, restricted to C0 … C8 (spec §4.2). `where` names the
 * block in error messages, e.g. "keyboard 'kb'" (also used by the Keyboard and Quantizer).
 */
export function noteSetting(where: string, name: string, value: string): number {
  let m: number;
  try {
    m = noteToMidi(value);
  } catch (e) {
    throw new PatchError(`${where}: ${(e as Error).message}`);
  }
  if (m < NOTE_MIN || m > NOTE_MAX)
    throw new PatchError(`${where}: ${name} must be between C0 and C8, got ${value}`);
  return m;
}

function noteToMidiChecked(id: string, name: string, value: string): number {
  return noteSetting(`dynamical '${id}'`, name, value);
}

/**
 * Catalog initial condition plus the seeded perturbation (spec §4.2 step 9), shared by the
 * Dynamical and the Chaos boxes: x₀_j = IC_j + 10⁻⁶·σ_j(u_default)·z_j (σ = 1 for phases).
 */
export function seededInitialState(system: SystemDef, e: CatalogEntry, seed: number): Float64Array {
  const rng = new Mulberry32(seed);
  const x = Float64Array.from(e.initialCondition);
  for (let j = 0; j < system.variables.length; j++) {
    const name = system.variables[j]!;
    const scale = system.phaseIndices.includes(j) ? 1 : e.std(name, e.uDefault);
    x[j] = x[j]! + IC_PERTURBATION * scale * rng.normal();
  }
  return x;
}

export class Dynamical implements BlockRuntime {
  readonly type = "dynamical" as const;
  readonly spec = BLOCK_SPECS.dynamical;
  readonly outputs: readonly PortSignal[];
  readonly id: string;
  readonly system: SystemDef;
  readonly entry: CatalogEntry;
  readonly observable: string;
  readonly observableRight: string | null;
  /** The coupled variable (live: see setParam) and its index in the state. */
  couple: string;
  private coupleIndex: number;
  knobCoupling: number;
  private coupleTable: ObservableTable;
  // Live-editable settings (see setParam): knobs and pitch settings change without a reset.
  knobParam: number;
  knobAmp: number;
  knobTonality: number;
  frequencyHz: number;
  pitchLock: boolean;
  perceptual: boolean;
  private note: string;
  private cents: number;
  readonly seed: number;
  /** Gain law: 1 = perceptual, 0 = linear; glides after a live change (spec §6). */
  private readonly curve: Glide;
  /** Tables of the heard variables, looked up once (no map lookups per sample). */
  private readonly tableLeft: ObservableTable;
  private readonly tableRight: ObservableTable;
  private midiMin: number;
  private midiMax: number;
  private readonly obsIndex: number;
  private readonly rightIndex: number;
  private readonly modIndex: number;
  private readonly dim: number;

  // State (reset() restores it)
  private sampleRate = 48_000;
  private readonly x: Float64Array;
  private readonly xReset: Float64Array;
  private readonly p: Float64Array;
  private readonly uState = new Float64Array(1);
  private readonly qState = new Float64Array(1);
  private readonly aState = new Float64Array(1);
  private readonly tState = new Float64Array(1);
  /** Coupling smoother: 0 at reset and in every chunk without a drive cable (a fade-in). */
  private readonly cState = new Float64Array(1);
  private readonly tonalLeft = new TonalChannel();
  private readonly tonalRight = new TonalChannel();
  private readonly dcLeft = new Float64Array(2);
  private readonly dcRight = new Float64Array(2);
  private uInit = false;
  private qInit = false;
  private tInit = false;
  private tonalWasOn = false;
  private alpha = 0;
  private dcR = 0;
  private periodUnlocked = 0;
  private resets = 0;

  // Preallocated work buffers (length maxFrames)
  private readonly freq: Float64Array;
  private readonly qs: Float64Array;
  private readonly uRaw: Float64Array;
  private readonly u: Float64Array;
  private readonly alphaU: Float64Array;
  private readonly aRaw: Float64Array;
  private readonly a: Float64Array;
  /** Per-sample gain g(a) from the amp curve, and the curve's blend m (1 = perceptual). */
  private readonly g: Float64Array;
  private readonly curveMix: Float64Array;
  /** Table values per sample: P(u), σ(u), π(u), μ(u) (filled once per chunk). */
  private readonly periodU: Float64Array;
  private readonly sigma: Float64Array;
  private readonly peak: Float64Array;
  private readonly mu: Float64Array;
  private readonly tRaw: Float64Array;
  /** Smoothed tonality τ_s and the fundamental actually heard f_a, per sample. */
  private readonly tau: Float64Array;
  private readonly fA: Float64Array;
  /** Level-normalized signals r (step 7) before the tonality mix. */
  private readonly rLeft: Float64Array;
  private readonly rRight: Float64Array;
  private readonly pValues: Float64Array;
  private readonly dtau: Float64Array;
  private readonly traj: Float64Array;
  private readonly yLeft: Float64Array;
  private readonly yRight: Float64Array;
  private readonly left: Float64Array;
  private readonly right: Float64Array;
  /** Coupling: raw and smoothed c, the couple variable's tables at u_s, ε, v★ and `sync`. */
  private readonly cRaw: Float64Array;
  private readonly cs: Float64Array;
  private readonly cSigma: Float64Array;
  private readonly cPeak: Float64Array;
  private readonly cMu: Float64Array;
  private readonly eps: Float64Array;
  private readonly vstar: Float64Array;
  private readonly sync: Float64Array;
  /** Drive loops: s_v and B = 1.2·π_v of the couple variable per sample. */
  private readonly cScale: Float64Array;
  private readonly cBound: Float64Array;
  /** This member's arrays for the drive-loop kernel (dsp/loop.ts), built once. */
  readonly loopMember: LoopMember;
  /** [index of the coupled variable, or −1 when the term is skipped for this chunk]. */
  private readonly couple1 = new Int32Array(1);
  /** Whether the latest chunk had a drive cable (for the probe). */
  private driven = false;
  /** Arguments of the RK4 kernel, built once so process() allocates nothing. */
  private readonly rk4: TunedRenderArgs;
  /** The RK4 kernel: this system's specialized one (dsp/kernels.ts), same result as renderTuned. */
  private readonly integrate: TunedRenderer;

  // Live probe (ADR 0017). It only reads the signals: the sound is the same with it on or off.
  readonly probeInfo: ProbeInfo;
  private probing = false;
  /** Samples written by the latest process() call (0 after a reset). */
  private lastN = 0;
  private readonly meter = new PeakMeter(1);
  private readonly trail: Trail;
  /** Probe sums since the last read: [Σ|v★ − v|/π, samples with a drive, peak |d|]. */
  private readonly syncStats = new Float64Array(3);
  /**
   * The phase probe (ADR 0039, core/phase.ts): this voice's loop crossings, and the clock of
   * the voice whose `sync` drives it (set by the engine; null without one).
   */
  readonly loopClock = new LoopClock();
  private leaderClock: LoopClock | null = null;
  private readonly phaseScratch = new PhaseScratch();
  /** The loop variable (the catalog's period observable), its table and μ, σ per sample. */
  private readonly loopIndex: number;
  private readonly loopTable: ObservableTable;
  private readonly loopMu: Float64Array;
  private readonly loopSigma: Float64Array;

  constructor(id: string, given: Record<string, ParamValue>, ctx: BlockContext) {
    this.id = id;
    const params = withDefaults("dynamical", given); // documented defaults (spec §4.2)
    let system: SystemDef;
    try {
      system = getSystem(params.system as string);
    } catch (e) {
      throw blockError(id, (e as Error).message);
    }
    if (!servesBox(system, "dynamical")) {
      // spec v0.9 §7 `boxes` (ADR 0038): a bursting neuron has no pitch to tune a voice to
      throw blockError(id, `${system.name} runs only in a Chaos box (its catalog \`boxes\`)`);
    }
    this.system = system;
    let entry: CatalogEntry;
    try {
      const full = ctx.catalog.get(system.name);
      full.checkAgainst(system);
      // spec v0.9 §4.2 "Range": the route's tables, or the chaotic range's. A system without
      // a route plays its chaotic range for "route" (ADR 0033).
      entry = full.forRange(params.range as RangeName);
    } catch (e) {
      throw blockError(id, (e as Error).message);
    }
    this.entry = entry;
    const note = params.note as string;
    const pitchMin = params.pitch_min as string;
    const pitchMax = params.pitch_max as string;
    const midi = (name: string, value: string): number => noteToMidiChecked(id, name, value);
    midi("note", note);
    this.midiMin = midi("pitch_min", pitchMin);
    this.midiMax = midi("pitch_max", pitchMax);
    if (this.midiMin >= this.midiMax)
      throw blockError(id, "pitch_min must be lower than pitch_max");
    const audio = audioVariables(system);
    const obs = (params.observable ?? entry.defaultObservable) as string;
    const right = (params.observable_right ?? null) as string | null;
    for (const [name, v] of [
      ["observable", obs],
      ["observable_right", right],
    ] as const) {
      if (v !== null && !audio.includes(v)) {
        throw blockError(
          id,
          `${name} ${v} is not an audible variable of ${system.name}: ${audio.join(", ")}`,
        );
      }
    }
    const couple = (params.couple ?? entry.defaultCoupling) as string;
    if (!audio.includes(couple)) {
      throw blockError(
        id,
        `couple ${couple} is not an audible variable of ${system.name}: ${audio.join(", ")}`,
      );
    }
    this.couple = couple;
    this.coupleIndex = system.variables.indexOf(couple);
    this.coupleTable = entry.tables(couple);
    this.knobCoupling = params.coupling as number;
    this.observable = obs;
    this.observableRight = right;
    this.obsIndex = system.variables.indexOf(obs);
    this.rightIndex = right === null ? -1 : system.variables.indexOf(right);
    this.knobParam = params.param === undefined ? entry.uDefault : (params.param as number);
    this.knobAmp = params.amp as number;
    this.knobTonality = params.tonality as number;
    this.note = note;
    this.cents = params.cents as number;
    this.frequencyHz = noteToHz(note, this.cents);
    this.pitchLock = params.pitch_lock as boolean;
    this.perceptual = params.amp_curve === "perceptual";
    this.curve = new Glide(this.perceptual ? 1 : 0);
    this.tableLeft = entry.tables(obs);
    this.tableRight = right === null ? this.tableLeft : entry.tables(right);
    this.seed = params.seed === undefined ? stableSeed(id) : (params.seed as number);
    this.modIndex = system.paramNames.indexOf(system.modulatedParam);
    this.dim = system.variables.length;

    this.x = new Float64Array(this.dim);
    this.xReset = new Float64Array(this.dim);
    this.p = Float64Array.from(system.defaultParams);
    const m = ctx.maxFrames;
    this.freq = new Float64Array(m);
    this.qs = new Float64Array(m);
    this.uRaw = new Float64Array(m);
    this.u = new Float64Array(m);
    this.alphaU = new Float64Array(m);
    this.aRaw = new Float64Array(m);
    this.a = new Float64Array(m);
    this.g = new Float64Array(m);
    this.curveMix = new Float64Array(m);
    this.periodU = new Float64Array(m);
    this.sigma = new Float64Array(m);
    this.peak = new Float64Array(m);
    this.mu = new Float64Array(m);
    this.tRaw = new Float64Array(m);
    this.tau = new Float64Array(m);
    this.fA = new Float64Array(m);
    this.rLeft = new Float64Array(m);
    this.rRight = new Float64Array(m);
    this.pValues = new Float64Array(m);
    this.dtau = new Float64Array(m);
    this.traj = new Float64Array(m * this.dim);
    this.yLeft = new Float64Array(m);
    this.yRight = new Float64Array(m);
    this.left = new Float64Array(m);
    this.right = new Float64Array(m);
    this.cRaw = new Float64Array(m);
    this.cs = new Float64Array(m);
    this.cSigma = new Float64Array(m);
    this.cPeak = new Float64Array(m);
    this.cMu = new Float64Array(m);
    this.eps = new Float64Array(m);
    this.vstar = new Float64Array(m);
    this.sync = new Float64Array(m);
    this.cScale = new Float64Array(m);
    this.cBound = new Float64Array(m);
    // `sync` is one buffer on both channels (the same value left and right).
    this.outputs = [
      [this.left, this.right],
      [this.sync, this.sync],
    ];
    this.rk4 = {
      rhs: system.rhs,
      x: this.x,
      p: this.p,
      modIndex: this.modIndex,
      pValues: this.pValues,
      dtau: this.dtau,
      hMax: entry.hMax,
      phaseIndices: system.phaseIndices,
      lo: entry.boundsLo,
      hi: entry.boundsHi,
      xReset: this.xReset,
      out: this.traj,
      scratch: makeRk4Scratch(this.dim),
      couple: this.couple1,
      eps: this.eps,
      vstar: this.vstar,
    };
    this.integrate = tunedRenderer(system);
    const loopScratch = makeRk4Scratch(this.dim);
    this.loopMember = {
      rhs: system.rhs,
      x: this.x,
      xReset: this.xReset,
      p: this.p,
      modIndex: this.modIndex,
      pValues: this.pValues,
      dtau: this.dtau,
      hMax: entry.hMax,
      phaseIndices: system.phaseIndices,
      lo: entry.boundsLo,
      hi: entry.boundsHi,
      out: this.traj,
      couple: this.couple1,
      eps: this.eps,
      scale: this.cScale,
      mean: this.cMu,
      bound: this.cBound,
      ...loopScratch, // `...` copies the fields k1 … k4 and tmp into this object
    };
    this.trail = new Trail(this.dim, TRAIL_CAPACITY);
    this.loopIndex = system.variables.indexOf(entry.periodObservable);
    this.loopTable = entry.tables(entry.periodObservable);
    this.loopMu = new Float64Array(m);
    this.loopSigma = new Float64Array(m);
    this.probeInfo = {
      names: [
        "param",
        "amp",
        "tonality",
        "hz",
        "level",
        "coupling",
        "sync_error",
        "drive",
        "ratio",
        "coherence",
        "phase",
        "loop_hz",
      ],
      trailDim: this.dim,
      trailCapacity: TRAIL_CAPACITY,
    };
  }

  /** Catalog initial condition plus the seeded perturbation (spec §4.2 step 9). */
  initialState(): Float64Array {
    return seededInitialState(this.system, this.entry, this.seed);
  }

  reset(sampleRate: number): void {
    const highest = Math.max(this.frequencyHz, midiToHz(this.midiMax));
    if (!(highest < sampleRate / 2)) {
      throw new PatchError(
        `dynamical '${this.id}': ${highest.toFixed(1)} Hz is not below Nyquist (${sampleRate / 2} Hz)`,
      );
    }
    this.sampleRate = sampleRate;
    this.x.set(this.initialState());
    this.xReset.set(this.x);
    this.p.set(this.system.defaultParams);
    this.alpha = onePoleCoefficient(DECLICK_TIME_S, sampleRate);
    this.curve.reset(DECLICK_TIME_S, sampleRate);
    this.uInit = false;
    this.qInit = false;
    this.tInit = false;
    this.tonalWasOn = false;
    this.cState[0] = 0;
    this.couple1[0] = -1;
    this.driven = false;
    this.syncStats.fill(0);
    this.tonalLeft.reset();
    this.tonalRight.reset();
    this.aState[0] = 0; // amp starts at 0: every box fades in over a few ms
    this.dcR = dcBlockCoefficient(DC_BLOCK_HZ, sampleRate);
    this.dcLeft.fill(0);
    this.dcRight.fill(0);
    this.periodUnlocked = this.entry.period(this.entry.uDefault);
    this.resets = 0;
    this.lastN = 0;
    this.meter.clear();
    this.trail.clear();
    this.loopClock.clear(sampleRate);
    if (this.probing) this.startTrail();
  }

  /**
   * The clock of the voice whose `sync` drives this one, for the phase probe (the engine
   * calls this after every load and edit; null when the drive is not a voice's `sync`).
   */
  setLeader(clock: LoopClock | null): void {
    this.leaderClock = clock;
  }

  /** At t = 0 the trail starts at the initial state; the next point comes one stride later. */
  private startTrail(): void {
    this.trail.push(this.x, 0);
    this.trail.waitFor(trailStride(this.sampleRate, this.frequencyHz) - 1);
  }

  process(n: number, inputs: readonly (PortSignal | null)[]): void {
    if (n === 0) return;
    this.begin(n, inputs);
    // 6. Coupling (ε and v★ per sample, or the term skipped), then integrate.
    this.resets += this.advance(n, inputs[4] ?? null, inputs[5]?.[0] ?? null);
    this.finish(n, inputs[3]?.[0] ?? null);
  }

  /** Steps 1–5 of a chunk: frequency, smoothed controls, parameter and Δτ per sample. */
  private begin(n: number, inputs: readonly (PortSignal | null)[]): void {
    const e = this.entry;
    const fs = this.sampleRate;
    const uIn = inputs[0]?.[0] ?? null;
    const aIn = inputs[1]?.[0] ?? null;
    const qIn = inputs[2]?.[0] ?? null;

    // 1. Frequency: the note, or the smoothed pitch input mapped A1..A5 (spec §4.2 step 1).
    if (qIn === null) {
      setAll(this.freq, this.frequencyHz, n);
      this.qInit = false; // a pitch cable connected later starts from its own first value
    } else {
      if (!this.qInit) {
        this.qState[0] = qIn[0]!;
        this.qInit = true;
      }
      onePole(qIn, this.qState, this.alpha, this.qs, n);
      for (let i = 0; i < n; i++) {
        const midi = this.midiMin + this.qs[i]! * (this.midiMax - this.midiMin);
        this.freq[i] = 440 * 2 ** ((midi - 69) / 12);
      }
    }

    // 2. Controls: the parameter slew is at least 5 ms and 2 periods (ADR 0013).
    const uRaw = uIn ?? setAll(this.uRaw, this.knobParam, n);
    const aRaw = aIn ?? setAll(this.aRaw, this.knobAmp, n);
    if (!this.uInit) {
      this.uState[0] = uRaw[0]!;
      this.uInit = true;
    }
    if (qIn === null) {
      // Fixed pitch: the same coefficient for the whole chunk (bit-identical, one exp).
      const tau = Math.max(DECLICK_TIME_S, PARAM_SLEW_PERIODS / this.frequencyHz);
      setAll(this.alphaU, 1 - Math.exp(-1 / (tau * fs)), n);
    } else {
      for (let i = 0; i < n; i++) {
        const tau = Math.max(DECLICK_TIME_S, PARAM_SLEW_PERIODS / this.freq[i]!);
        this.alphaU[i] = 1 - Math.exp(-1 / (tau * fs));
      }
    }
    onePoleVarying(uRaw, this.uState, this.alphaU, this.u, n);
    onePole(aRaw, this.aState, this.alpha, this.a, n);
    this.gains(n);

    // 3–5. Parameter and time scale (p = p_min + clip(u)·(p_max − p_min), P(u) from the table).
    interpInto(this.u, e.uGrid, e.periodTable, this.periodU, n);
    const pMin = e.pMin;
    const pSpan = e.pMax - e.pMin;
    for (let i = 0; i < n; i++) {
      const u = this.u[i]!;
      this.pValues[i] = pMin + (u < 0 ? 0 : u > 1 ? 1 : u) * pSpan;
      const period = this.pitchLock ? this.periodU[i]! : this.periodUnlocked;
      this.dtau[i] = (period * this.freq[i]!) / fs;
    }
    // Route (spec v0.9 §4.2 step 4): p = interp(clip(u_s), u_grid, p table) instead.
    if (e.paramTable !== null) interpInto(this.u, e.uGrid, e.paramTable, this.pValues, n);
  }

  /** Step 7 of a chunk, from the trajectory: the level-normalized signals, tonality, amp, DC. */
  private finish(n: number, tIn: Float64Array | null): void {
    // 7. Level-normalized signal, tonality mix, amp curve, then the DC blocker.
    const tRaw = tIn ?? setAll(this.tRaw, this.knobTonality, n);
    if (!this.tInit) {
      this.tState[0] = tRaw[0]!;
      this.tInit = true;
    }
    // Skip the step only while the knob is 0, no cable is connected and τ_s is 0 (decided
    // at the chunk start, so a glide to 0 finishes before the step switches off).
    const tonalOn = tIn !== null || this.knobTonality > 0 || this.tState[0] !== 0;
    if (tonalOn && !this.tonalWasOn) {
      this.tonalLeft.reset(); // turning tonality on again starts from the reset value
      this.tonalRight.reset();
    }
    this.tonalWasOn = tonalOn;
    onePole(tRaw, this.tState, this.alpha, this.tau, n);
    if (tonalOn) {
      for (let i = 0; i < n; i++) {
        // The fundamental actually heard: f with pitch lock, f·P(u_default)/P(u) without.
        this.fA[i] = this.pitchLock
          ? this.freq[i]!
          : (this.freq[i]! * this.periodUnlocked) / this.periodU[i]!;
      }
    }
    this.normalized(this.tableLeft, this.obsIndex, this.rLeft, n);
    this.mix(this.rLeft, this.tonalLeft, tonalOn, this.yLeft, n);
    dcBlock(this.yLeft, this.dcLeft, this.dcR, this.left, n);
    if (this.observableRight === null) {
      dcBlock(this.yLeft, this.dcRight, this.dcR, this.right, n);
    } else {
      this.normalized(this.tableRight, this.rightIndex, this.rRight, n);
      this.mix(this.rRight, this.tonalRight, tonalOn, this.yRight, n);
      dcBlock(this.yRight, this.dcRight, this.dcR, this.right, n);
    }
    // Defense in depth: a non-finite sample would stay in the DC blocker's memory forever.
    const dc = this.dcLeft[0]! + this.dcLeft[1]! + this.dcRight[0]! + this.dcRight[1]!;
    if (!Number.isFinite(dc)) {
      this.dcLeft.fill(0);
      this.dcRight.fill(0);
      this.resets++;
    }
    // Same for each channel's tonal band statistics (spec §4.2 step 8).
    if (!finiteSum(this.tonalLeft.bands)) {
      this.tonalLeft.reset();
      this.resets++;
    }
    if (!finiteSum(this.tonalRight.bands)) {
      this.tonalRight.reset();
      this.resets++;
    }
    this.lastN = n;
    if (this.probing) this.probeChunk(n);
  }

  /**
   * Step 6 and the `sync` output: coupling, integration, then sync; returns the safety
   * resets. One call from process() (not three): V8 inlines a smaller process() more
   * fully, and an un-inlined call that takes a number field (`this.alpha`) can box it.
   */
  private advance(n: number, dIn: PortSignal | null, cIn: Float64Array | null): number {
    this.driven = dIn !== null;
    if (dIn === null) {
      this.cState[0] = 0; // a drive cable connected later fades in from 0
      this.couple1[0] = -1;
    } else {
      this.prepareDrive(n, dIn, cIn);
    }
    const resets = this.integrate(this.rk4, n);
    const t = this.coupleTable;
    syncSignal(
      this.u,
      this.entry.uGrid,
      t,
      this.traj,
      this.dim,
      this.coupleIndex,
      this.cSigma,
      this.cPeak,
      this.cMu,
      this.sync,
      n,
    );
    return resets;
  }

  /**
   * Coupling of a chunk with a drive cable (spec §4.2 step 6): fills ε and v★ and sets
   * `couple1[0]` to the coupled index, or to −1 when the term is skipped (knob 0, no
   * coupling cable and c_s = 0 at the chunk start).
   */
  private prepareDrive(n: number, dIn: PortSignal, cIn: Float64Array | null): void {
    const t = this.coupleTable;
    const grid = this.entry.uGrid;
    interpInto(this.u, grid, t.std, this.cSigma, n);
    interpInto(this.u, grid, t.peak, this.cPeak, n);
    interpInto(this.u, grid, t.mean, this.cMu, n);
    const on = cIn !== null || this.knobCoupling > 0 || this.cState[0] !== 0;
    const cRaw = cIn ?? setAll(this.cRaw, this.knobCoupling, n);
    onePole(cRaw, this.cState, this.alpha, this.cs, n);
    const dl = dIn[0]!;
    const dr = dIn[1]!;
    for (let i = 0; i < n; i++) {
      const scale = Math.min(RMS_TARGET / this.cSigma[i]!, PEAK_TARGET / this.cPeak[i]!);
      let d = 0.5 * (dl[i]! + dr[i]!);
      if (Number.isNaN(d)) d = 0;
      const bound = DRIVE_LIMIT * this.cPeak[i]!;
      let delta = d / scale;
      delta = delta < -bound ? -bound : delta > bound ? bound : delta;
      this.vstar[i] = this.cMu[i]! + delta;
      const c = this.cs[i]!;
      this.eps[i] = (COUPLING_C * (c * c)) / this.periodU[i]!;
    }
    this.couple1[0] = on ? this.coupleIndex : -1;
  }

  // -- Drive loops (spec v0.9 §4.2 step 6 "Drive loops", ADR 0039) -------------------
  // A DriveLoop calls, for every member: loopBegin; then renderLoop on all members; then
  // loopSync on every member; then loopEnd on every member (which may read the others'
  // fresh `sync` through its drive cable, for the probe).

  /** Steps 1–5 and the coupling terms of a chunk (the skip rule does not apply in a loop). */
  loopBegin(n: number, inputs: readonly (PortSignal | null)[]): void {
    this.begin(n, inputs);
    this.driven = true;
    this.loopTerms(n, inputs[5]?.[0] ?? null);
    this.couple1[0] = this.coupleIndex;
  }

  /**
   * ε, s_v, μ_v and B per sample for a loop member: as prepareDrive, but the smoother runs in
   * every chunk (a knob at 0 gives ε = 0) and v★ is left to the kernel, which computes it at
   * every RK4 stage from the source's state.
   */
  private loopTerms(n: number, cIn: Float64Array | null): void {
    const t = this.coupleTable;
    const grid = this.entry.uGrid;
    interpInto(this.u, grid, t.std, this.cSigma, n);
    interpInto(this.u, grid, t.peak, this.cPeak, n);
    interpInto(this.u, grid, t.mean, this.cMu, n);
    const cRaw = cIn ?? setAll(this.cRaw, this.knobCoupling, n);
    onePole(cRaw, this.cState, this.alpha, this.cs, n);
    for (let i = 0; i < n; i++) {
      this.cScale[i] = Math.min(RMS_TARGET / this.cSigma[i]!, PEAK_TARGET / this.cPeak[i]!);
      this.cBound[i] = DRIVE_LIMIT * this.cPeak[i]!;
      const c = this.cs[i]!;
      this.eps[i] = (COUPLING_C * (c * c)) / this.periodU[i]!;
    }
  }

  /** After the loop kernel: the safety resets of this member and its `sync` output. */
  loopSync(n: number, resets: number): void {
    this.resets += resets;
    for (let i = 0; i < n; i++) {
      this.sync[i] = this.cScale[i]! * (this.traj[i * this.dim + this.coupleIndex]! - this.cMu[i]!);
    }
  }

  /** Step 7 of a chunk in a loop; v★ for the probe is read from the (now fresh) drive cable. */
  loopEnd(n: number, inputs: readonly (PortSignal | null)[]): void {
    const dIn = inputs[4] ?? null;
    if (this.probing && dIn !== null) {
      loopVstar(dIn[0]!, dIn[1]!, this.cScale, this.cBound, this.cMu, this.vstar, n);
    }
    this.finish(n, inputs[3]?.[0] ?? null);
  }

  /** Probe work for the chunk just rendered (only while probing). */
  private probeChunk(n: number): void {
    if (this.driven) this.probeSync(n);
    this.meter.add(0, this.left, n);
    this.meter.add(0, this.right, n);
    // traj holds the state after each sample: keep about 32 per oscillation.
    const last = n - 1;
    const hz = this.pitchLock
      ? this.freq[last]!
      : (this.freq[last]! * this.periodUnlocked) / this.periodU[last]!;
    this.trail.capture(this.traj, n, trailStride(this.sampleRate, hz));
    const grid = this.entry.uGrid;
    interpInto(this.u, grid, this.loopTable.mean, this.loopMu, n);
    interpInto(this.u, grid, this.loopTable.std, this.loopSigma, n);
    trackLoops(this.loopClock, this.traj, this.dim, this.loopIndex, this.loopMu, this.loopSigma, n);
  }

  /** Sums for `sync_error` and `drive` (they only read the chunk's signals). */
  private probeSync(n: number): void {
    const s = this.syncStats;
    const dim = this.dim;
    const j = this.coupleIndex;
    let err = s[0]!;
    let peak = s[2]!;
    for (let i = 0; i < n; i++) {
      const diff = this.vstar[i]! - this.traj[i * dim + j]!;
      err += (diff < 0 ? -diff : diff) / this.cPeak[i]!;
      const scale = Math.min(RMS_TARGET / this.cSigma[i]!, PEAK_TARGET / this.cPeak[i]!);
      const d = (this.vstar[i]! - this.cMu[i]!) * scale; // the drive as read, after the clip
      const a = d < 0 ? -d : d;
      if (a > peak) peak = a;
    }
    s[0] = err;
    s[1] = s[1]! + n;
    s[2] = peak;
  }

  setProbing(on: boolean): void {
    if (on && !this.probing) {
      this.meter.clear();
      this.syncStats.fill(0);
      this.trail.clear();
      this.loopClock.clear(this.sampleRate);
      if (this.lastN === 0) this.startTrail(); // nothing rendered since the reset: t = 0
    }
    this.probing = on;
  }

  /**
   * Values at the end of the latest chunk: the smoothed `param`, `amp` and `tonality` in use,
   * `hz` (the fundamental heard: f with pitch lock, f·P(u_default)/P(u) without) and `level`
   * (peak of |out| since the last read); `coupling` (the smoothed coupling c_s in use, 0
   * without a drive cable), `sync_error` (the mean of |v★ − v|/π_v since the last read: about
   * 0.003–0.02 when locked, 0.3–1 when free; NaN when no drive cable was connected) and
   * `drive` (the peak of |d| since the last read, after the clip); `ratio`, `coherence` and
   * `phase` (the phase probe against the voice whose `sync` drives this one, over the last
   * 0.5 s, core/phase.ts; NaN without such a drive or with fewer than 3 loops of either);
   * `loop_hz` (the loop rate actually played over the same window, in Hz, NaN with fewer
   * than 3 loops: the note a pull has moved the voice to, ADR 0041); then the trail. NaN before the first chunk.
   */
  readProbe(out: ProbeBuffer, offset: number): void {
    const n = this.lastN;
    if (n > 0) {
      const last = n - 1;
      out[offset] = this.u[last]!;
      out[offset + 1] = this.a[last]!;
      out[offset + 2] = this.tau[last]!;
      out[offset + 3] = this.pitchLock
        ? this.freq[last]!
        : (this.freq[last]! * this.periodUnlocked) / this.periodU[last]!;
    } else {
      for (let k = 0; k < 4; k++) out[offset + k] = Number.NaN;
    }
    out[offset + 4] = this.meter.peak[0]!;
    this.meter.clear();
    // Coupling: the smoothed knob in use (0 without a drive cable), then the mean of
    // |v★ − v|/π_v and the peak of the drive since the last read (NaN and 0 without a drive).
    out[offset + 5] = n > 0 ? (this.driven ? this.cs[n - 1]! : 0) : Number.NaN;
    const s = this.syncStats;
    out[offset + 6] = s[1]! > 0 ? s[0]! / s[1]! : Number.NaN;
    out[offset + 7] = s[2]!;
    s.fill(0);
    // The phase probe: ratio, coherence and phase against the leader over the last 0.5 s.
    const lead = this.leaderClock;
    if (lead !== null && this.driven) {
      comparePhases(this.loopClock, lead, this.phaseScratch, out, offset + 8);
    } else {
      for (let k = 8; k < 11; k++) out[offset + k] = Number.NaN;
    }
    // The loop rate actually played (Hz) over the same window, driven or not (ADR 0041).
    out[offset + 11] = loopRate(this.loopClock, this.phaseScratch.own) * this.sampleRate;
    this.trail.write(out, offset + 12);
  }

  /** g(a) per sample: a^1.661 (perceptual), a (linear), or a blend while the law glides. */
  private gains(n: number): void {
    this.curve.fill(this.curveMix, n);
    for (let i = 0; i < n; i++) {
      const a = this.a[i]!;
      const m = this.curveMix[i]!;
      // One formula for every m: it is exactly a^1.661 at m = 1 and exactly a at m = 0
      // (0·x = 0 and x + 0 = x for finite x), so the glide path is the steady path.
      this.g[i] = m * a ** AMP_EXPONENT + (1 - m) * a;
    }
  }

  /** r = min(0.25/σ, 0.8/π) · (x_obs − μ) (spec §4.2 step 7). */
  private normalized(t: ObservableTable, index: number, r: Float64Array, n: number): void {
    const grid = this.entry.uGrid;
    interpInto(this.u, grid, t.std, this.sigma, n);
    interpInto(this.u, grid, t.peak, this.peak, n);
    interpInto(this.u, grid, t.mean, this.mu, n);
    const dim = this.dim;
    for (let i = 0; i < n; i++) {
      const scale = Math.min(RMS_TARGET / this.sigma[i]!, PEAK_TARGET / this.peak[i]!);
      r[i] = scale * (this.traj[i * dim + index]! - this.mu[i]!);
    }
  }

  /** y = g · m, with m the tonality mix of r (or r itself when tonality is off). */
  private mix(r: Float64Array, ch: TonalChannel, on: boolean, y: Float64Array, n: number): void {
    if (on) {
      tonal(r, this.fA, this.tau, this.sampleRate, ch, y, n); // y ← m
      for (let i = 0; i < n; i++) y[i] = this.g[i]! * y[i]!;
    } else {
      for (let i = 0; i < n; i++) y[i] = this.g[i]! * r[i]!;
    }
  }

  /**
   * Change a setting live, keeping the oscillator's state (the declick smoothers make the
   * change gentle). Returns false for settings that need a new block (system, observables,
   * seed). `value === undefined` restores the default. Throws PatchError on invalid values.
   */
  setParam(name: string, value: ParamValue | undefined): boolean {
    switch (name) {
      case "param":
        this.knobParam = value === undefined ? this.entry.uDefault : (value as number);
        return true;
      case "amp":
        this.knobAmp = (value ?? def("amp")) as number;
        return true;
      case "tonality":
        this.knobTonality = (value ?? def("tonality")) as number; // smoothed like amp
        return true;
      case "pitch_lock":
        this.pitchLock = (value ?? def("pitch_lock")) as boolean;
        return true;
      case "coupling":
        this.knobCoupling = (value ?? def("coupling")) as number; // smoothed (5 ms)
        return true;
      case "couple": {
        // Live: from the next chunk, sync sends and drive pulls the new variable.
        const v = (value ?? this.entry.defaultCoupling) as string;
        if (!audioVariables(this.system).includes(v))
          throw blockError(
            this.id,
            `couple ${v} is not an audible variable of ${this.system.name}`,
          );
        this.couple = v;
        this.coupleIndex = this.system.variables.indexOf(v);
        this.coupleTable = this.entry.tables(v);
        return true;
      }
      case "amp_curve":
        this.perceptual = (value ?? def("amp_curve")) === "perceptual";
        this.curve.target = this.perceptual ? 1 : 0; // glides over the declick time
        return true;
      case "note":
      case "cents": {
        const note = name === "note" ? ((value ?? def("note")) as string) : this.note;
        const cents = name === "cents" ? ((value ?? def("cents")) as number) : this.cents;
        noteToMidiChecked(this.id, "note", note); // validates the name and the C0–C8 range
        const f = noteToHz(note, cents);
        if (!(f < this.sampleRate / 2))
          throw blockError(this.id, `${f.toFixed(1)} Hz is not below Nyquist`);
        this.note = note;
        this.cents = cents;
        this.frequencyHz = f;
        return true;
      }
      case "pitch_min":
      case "pitch_max": {
        const lo =
          name === "pitch_min"
            ? noteToMidiChecked(this.id, name, (value ?? def("pitch_min")) as string)
            : this.midiMin;
        const hi =
          name === "pitch_max"
            ? noteToMidiChecked(this.id, name, (value ?? def("pitch_max")) as string)
            : this.midiMax;
        if (lo >= hi) throw blockError(this.id, "pitch_min must be lower than pitch_max");
        if (!(midiToHz(hi) < this.sampleRate / 2))
          throw blockError(this.id, "pitch_max is not below Nyquist");
        this.midiMin = lo;
        this.midiMax = hi;
        return true;
      }
      default:
        return false;
    }
  }

  diagnostics(): Record<string, number> {
    return { safety_resets: this.resets };
  }
}
