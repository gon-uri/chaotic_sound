/**
 * The drive-loop kernel (spec v0.9 §4.2 step 6 "Drive loops", ADR 0039), mirroring
 * `render_loop` / `rk4_step_loop` in `lab/src/chaotic_sound/integrate.py` operation by
 * operation.
 *
 * The members of a drive loop (voices that drive each other) are integrated together: per
 * sample, N = the largest of the members' sub-step counts, and N **joint** RK4 steps in
 * which every stage first evaluates all right-hand sides, then adds to each member's coupled
 * component ε·(v★ − point), with v★ read from its source member's point of the same stage.
 * This is classical RK4 of the joint system in real time: the exchange has no delay, so it
 * does not depend on the chunk size (a chunk of delay in a loop would, and would destroy the
 * effect at high notes, where a chunk is longer than a loop).
 *
 * The kernel is generic (it calls each member's `rhs`), not one hand-written kernel per pair
 * of systems: a loop costs about twice a specialized voice per member (docs/studies/cost.md
 * measured the generic RK4 1.5–2.7× slower), which `bench/kernels.ts` measures.
 */

import { MAX_SUBSTEPS, TWO_PI } from "./rk4.ts";
import type { Rhs } from "./systems.ts";

/**
 * One member's arrays, all owned by its Dynamical block and preallocated (n ≤ maxFrames).
 * The kernel reads the per-sample arrays and writes the state, the trajectory and nothing
 * else.
 */
export interface LoopMember {
  readonly rhs: Rhs;
  /** ODE state (updated in place) and the state a safety reset returns to. */
  readonly x: Float64Array;
  readonly xReset: Float64Array;
  /** Parameter vector; entry `modIndex` is set every sample from `pValues`. */
  readonly p: Float64Array;
  readonly modIndex: number;
  readonly pValues: Float64Array;
  /** System time per sample, k/fs. */
  readonly dtau: Float64Array;
  readonly hMax: number;
  readonly phaseIndices: readonly number[];
  readonly lo: Float64Array;
  readonly hi: Float64Array;
  /** State after each sample, row-major (n × dim). */
  readonly out: Float64Array;
  /** [index of the coupled variable] (a one-element array: `couple` is live). */
  readonly couple: Int32Array;
  /** Per sample: ε (1/system time), and the coupled variable's s_v, μ_v and B = 1.2·π_v. */
  readonly eps: Float64Array;
  readonly scale: Float64Array;
  readonly mean: Float64Array;
  readonly bound: Float64Array;
  /** RK4 stages and the stage point (length dim). */
  readonly k1: Float64Array;
  readonly k2: Float64Array;
  readonly k3: Float64Array;
  readonly k4: Float64Array;
  readonly tmp: Float64Array;
}

/** Per-loop scratch, sized to the number of members (allocate once). */
export interface LoopScratch {
  /** Step size of each member for the current sample (0 for a member that holds). */
  readonly h: Float64Array;
  /** 1 if the member's Δτ is valid this sample. */
  readonly ok: Uint8Array;
  /** Safety resets of each member during the latest call. */
  readonly resets: Int32Array;
}

export function makeLoopScratch(members: number): LoopScratch {
  return {
    h: new Float64Array(members),
    ok: new Uint8Array(members),
    resets: new Int32Array(members),
  };
}

/**
 * v★ of member `m` at sample `i`, from its source's point of the current stage (`stage1`:
 * the state x; otherwise `tmp`): d = s_src·(point_src[j_src] − μ_src) (the source's `sync`
 * there; NaN → 0), δ = clip(d/s_m, ±B_m), v★ = μ_m + δ (spec §4.2 step 6, items 2–3).
 */
function drive(
  members: readonly LoopMember[],
  src: Int32Array,
  m: number,
  i: number,
  stage1: boolean,
): number {
  const me = members[m]!;
  const s = members[src[m]!]!;
  const pt = stage1 ? s.x : s.tmp;
  let d = s.scale[i]! * (pt[s.couple[0]!]! - s.mean[i]!);
  if (Number.isNaN(d)) d = 0;
  let delta = d / me.scale[i]!;
  const b = me.bound[i]!;
  if (delta < -b) delta = -b;
  else if (delta > b) delta = b;
  return me.mean[i]! + delta;
}

/** Add the coupling term of every member to its stage `k` (q = 1 … 4) at sample `i`. */
function coupleStage(members: readonly LoopMember[], src: Int32Array, q: number, i: number): void {
  const nm = members.length;
  for (let m = 0; m < nm; m++) {
    const me = members[m]!;
    const c = me.couple[0]!;
    const k = q === 1 ? me.k1 : q === 2 ? me.k2 : q === 3 ? me.k3 : me.k4;
    const pt = q === 1 ? me.x : me.tmp;
    k[c] = k[c]! + me.eps[i]! * (drive(members, src, m, i, q === 1) - pt[c]!);
  }
}

/** One joint RK4 step of all members at sample `i` (step sizes in `h`). */
function loopStep(
  members: readonly LoopMember[],
  src: Int32Array,
  h: Float64Array,
  i: number,
): void {
  const nm = members.length;
  for (let m = 0; m < nm; m++) {
    const me = members[m]!;
    me.rhs(me.x, me.p, me.k1);
  }
  coupleStage(members, src, 1, i);
  for (let m = 0; m < nm; m++) {
    const { x, k1, tmp } = members[m]!;
    const hm = h[m]!;
    for (let j = 0; j < x.length; j++) tmp[j] = x[j]! + 0.5 * hm * k1[j]!;
  }
  for (let m = 0; m < nm; m++) {
    const me = members[m]!;
    me.rhs(me.tmp, me.p, me.k2);
  }
  coupleStage(members, src, 2, i);
  for (let m = 0; m < nm; m++) {
    const { x, k2, tmp } = members[m]!;
    const hm = h[m]!;
    for (let j = 0; j < x.length; j++) tmp[j] = x[j]! + 0.5 * hm * k2[j]!;
  }
  for (let m = 0; m < nm; m++) {
    const me = members[m]!;
    me.rhs(me.tmp, me.p, me.k3);
  }
  coupleStage(members, src, 3, i);
  for (let m = 0; m < nm; m++) {
    const { x, k3, tmp } = members[m]!;
    const hm = h[m]!;
    for (let j = 0; j < x.length; j++) tmp[j] = x[j]! + hm * k3[j]!;
  }
  for (let m = 0; m < nm; m++) {
    const me = members[m]!;
    me.rhs(me.tmp, me.p, me.k4);
  }
  coupleStage(members, src, 4, i);
  for (let m = 0; m < nm; m++) {
    const { x, k1, k2, k3, k4 } = members[m]!;
    const h6 = h[m]! / 6;
    for (let j = 0; j < x.length; j++) {
      x[j]! += h6 * (k1[j]! + 2 * k2[j]! + 2 * k3[j]! + k4[j]!);
    }
  }
}

/**
 * Integrate `n` samples of a drive loop: `members[m]` is driven by the `sync` of
 * `members[src[m]]`. Writes every member's state and trajectory; the safety resets of each
 * member go to `scratch.resets` (overwritten).
 */
export function renderLoop(
  members: readonly LoopMember[],
  src: Int32Array,
  scratch: LoopScratch,
  n: number,
): void {
  const nm = members.length;
  const { h, ok, resets } = scratch;
  for (let m = 0; m < nm; m++) resets[m] = 0;
  for (let i = 0; i < n; i++) {
    let nSub = 1;
    for (let m = 0; m < nm; m++) {
      const me = members[m]!;
      me.p[me.modIndex] = me.pValues[i]!;
      const d = me.dtau[i]!;
      const good = Number.isFinite(d) && d >= 0;
      ok[m] = good ? 1 : 0;
      if (good) {
        const q = d / me.hMax;
        if (q > 1) {
          const k = q >= MAX_SUBSTEPS ? MAX_SUBSTEPS : Math.ceil(q);
          if (k > nSub) nSub = k;
        }
      }
    }
    for (let m = 0; m < nm; m++) h[m] = ok[m] === 1 ? members[m]!.dtau[i]! / nSub : 0;
    for (let s = 0; s < nSub; s++) loopStep(members, src, h, i);
    for (let m = 0; m < nm; m++) {
      const { x, lo, hi, xReset, out, phaseIndices } = members[m]!;
      let good = ok[m] === 1;
      if (good) {
        for (const j of phaseIndices) {
          const r = x[j]! % TWO_PI;
          x[j] = r < 0 ? r + TWO_PI : r + 0; // as wrapPhases (Python's %)
        }
      }
      const dim = x.length;
      for (let j = 0; j < dim; j++) {
        const v = x[j]!;
        if (!Number.isFinite(v) || v < lo[j]! || v > hi[j]!) good = false;
      }
      if (!good) {
        x.set(xReset);
        resets[m] = resets[m]! + 1;
      }
      out.set(x, i * dim);
    }
  }
}
