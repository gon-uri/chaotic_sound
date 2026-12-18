/**
 * A drive loop at run time (spec v0.9 §4.2 step 6 "Drive loops", ADR 0039): Dynamical boxes
 * that drive each other, processed as one unit. The graph builds one per loop and the engine
 * calls `process` once per chunk, when it reaches the loop's first member, after preparing
 * every member's inputs. The members' own steps then only apply their mutes.
 *
 * Per chunk: each member runs steps 1–5 and its coupling terms (`loopBegin`), the kernel
 * integrates all of them together sample by sample (`renderLoop`), each member writes its
 * `sync` (`loopSync`), and then each finishes step 7 (`loopEnd`).
 */

import { type LoopMember, type LoopScratch, makeLoopScratch, renderLoop } from "../dsp/loop.ts";
import type { PortSignal } from "./block.ts";
import type { Dynamical } from "./dynamical.ts";

export class DriveLoop {
  readonly members: readonly Dynamical[];
  /** src[m]: the member whose `sync` drives member m. */
  readonly src: Int32Array;
  /** Each member's prepared inputs (the engine fills them before `process`). */
  readonly inputs: readonly (PortSignal | null)[][];
  private readonly kernel: readonly LoopMember[];
  private readonly scratch: LoopScratch;

  constructor(
    members: readonly Dynamical[],
    src: readonly number[],
    inputs: readonly (PortSignal | null)[][],
  ) {
    this.members = members;
    this.src = Int32Array.from(src);
    this.inputs = inputs;
    this.kernel = members.map((m) => m.loopMember);
    this.scratch = makeLoopScratch(members.length);
  }

  process(n: number): void {
    if (n === 0) return;
    const members = this.members;
    const count = members.length;
    for (let m = 0; m < count; m++) members[m]!.loopBegin(n, this.inputs[m]!);
    renderLoop(this.kernel, this.src, this.scratch, n);
    const resets = this.scratch.resets;
    for (let m = 0; m < count; m++) members[m]!.loopSync(n, resets[m]!);
    for (let m = 0; m < count; m++) members[m]!.loopEnd(n, this.inputs[m]!);
  }
}
