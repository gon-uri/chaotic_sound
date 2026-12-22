/**
 * Graph compiler (architecture layer 5): validates the cables of a normalized patch,
 * orders the blocks topologically and wires preallocated buffers between them (spec §3, §6).
 * Mirrors `lab/src/chaotic_sound/patch.py` (connect rules, Kahn ordering, fan-in).
 */

import { DriveLoop } from "./blocks/drive-loop.ts";
import type { Dynamical } from "./blocks/dynamical.ts";
import type { BlockRuntime, PortSignal } from "./blocks/index.ts";
import { BLOCK_SPECS, type PatchDocument, PatchError, splitRef } from "./patch.ts";

/** One input port at run time: where its signal comes from. */
export interface InputWiring {
  /** Source port signals, in cable order. */
  readonly sources: readonly PortSignal[];
  readonly control: boolean;
  /** Buffers the prepared input is written into (sanitized and/or summed). */
  readonly scratch: PortSignal;
  /**
   * Cable fades (spec §6, core/fades.ts): one state per source, or absent while every cable
   * of this input is at full gain (then nothing is multiplied).
   */
  readonly fades?: readonly CableFade[];
}

/**
 * The fade of one audio cable: [k, wanted], whole numbers between 0 and `FadeLength`. The
 * cable's gain is k / length; each sample moves k one step toward `wanted`. Counting in
 * whole samples makes a fade end on an exact sample, whatever the chunk sizes.
 */
export type CableFade = Int32Array;

/** One block in processing order, with its input wiring and a reusable inputs array. */
export interface GraphStep {
  readonly block: BlockRuntime;
  readonly wiring: readonly InputWiring[];
  /** Filled before each `process()` call (one entry per input port; no allocation). */
  readonly inputs: (PortSignal | null)[];
  /**
   * The drive loop this block belongs to (spec v0.9, ADR 0039), or null. The loop is
   * processed at its first member's step (`loopLead`); its other members' steps only mute.
   */
  readonly loop: LoopStep | null;
  readonly loopLead: boolean;
}

/** A drive loop in the compiled graph: the runtime loop and its members' steps. */
export interface LoopStep {
  readonly loop: DriveLoop;
  readonly steps: readonly GraphStep[];
}

/** A compiled patch: blocks in processing order with their inputs. */
export interface CompiledGraph {
  readonly steps: readonly GraphStep[];
  readonly sink: BlockRuntime;
}

/**
 * Check the cables of `doc` against the block specs and return the processing order
 * (Kahn's algorithm, ties broken by file order — same as the reference).
 */
export function checkAndOrder(doc: PatchDocument): string[] {
  const ids = new Set<string>();
  let sinks = 0;
  for (const b of doc.blocks) {
    if (ids.has(b.id)) throw new PatchError(`duplicate block id ${JSON.stringify(b.id)}`);
    ids.add(b.id);
    if (BLOCK_SPECS[b.type].sink === true) sinks++;
  }
  if (sinks !== 1) throw new PatchError(`a patch needs exactly one output block (found ${sinks})`);
  const typeOf = new Map(doc.blocks.map((b) => [b.id, b.type]));
  const seen = new Set<string>();
  const taken = new Set<string>();
  for (const c of doc.cables) {
    const [sb, sp] = splitRef(c.from);
    const [db, dp] = splitRef(c.to);
    const st = typeOf.get(sb);
    const dt = typeOf.get(db);
    if (st === undefined) throw new PatchError(`no block with id ${JSON.stringify(sb)}`);
    if (dt === undefined) throw new PatchError(`no block with id ${JSON.stringify(db)}`);
    const out = BLOCK_SPECS[st].outputs.find((p) => p.name === sp);
    if (out === undefined) throw new PatchError(`${st} has no output ${JSON.stringify(sp)}`);
    const inp = BLOCK_SPECS[dt].inputs.find((p) => p.name === dp);
    if (inp === undefined) throw new PatchError(`${dt} has no input ${JSON.stringify(dp)}`);
    if (out.type !== inp.type) {
      throw new PatchError(`cannot connect ${c.from} (${out.type}) to ${c.to} (${inp.type})`);
    }
    const key = `${c.from}→${c.to}`;
    if (seen.has(key)) throw new PatchError(`cable ${c.from} → ${c.to} already exists`);
    seen.add(key);
    if (taken.has(c.to) && !inp.multi) {
      const helper = inp.type === "control" ? "control_sum" : "sum";
      throw new PatchError(
        `input ${c.to} accepts only one cable (combine signals with a ${helper} block)`,
      );
    }
    taken.add(c.to);
  }
  return orderUnits(doc).flat();
}

/**
 * The processing order as units: one block id, or the members of a drive loop (spec v0.9
 * §3 and §4.2 step 6, ADR 0039). A drive loop is a cycle of dynamical boxes joined only by
 * `sync` → `drive` cables; it is one node of Kahn's algorithm, placed at its first member in
 * file order, and its members are listed in file order. Any other cycle, and a box driving
 * itself, throw PatchError. Without loops this is Kahn's order of the blocks (as in the
 * reference). Assumes the cables passed `checkAndOrder`'s port checks.
 */
export function orderUnits(doc: PatchDocument): string[][] {
  const ids = doc.blocks.map((b) => b.id);
  const typeOf = new Map(doc.blocks.map((b) => [b.id, b.type]));
  const comp = components(
    ids,
    doc.cables.map((c) => [splitRef(c.from)[0], splitRef(c.to)[0]] as const),
  );
  // Units in file order of their first member (a Map keeps insertion order).
  const units = new Map<number, string[]>();
  for (const id of ids) {
    const k = comp.get(id)!;
    const unit = units.get(k);
    if (unit === undefined) units.set(k, [id]);
    else unit.push(id);
  }
  for (const c of doc.cables) {
    const [sb, sp] = splitRef(c.from);
    const [db, dp] = splitRef(c.to);
    if (comp.get(sb) !== comp.get(db)) continue;
    const loopCable =
      sb !== db &&
      typeOf.get(sb) === "dynamical" &&
      typeOf.get(db) === "dynamical" &&
      sp === "sync" &&
      dp === "drive";
    if (loopCable) continue;
    const stuck = [...units.get(comp.get(db)!)!].sort();
    throw new PatchError(
      `cables form a cycle through ${stuck.join(", ")} (feedback is not supported; only ` +
        "dynamical boxes may drive each other, sync into drive)",
    );
  }
  // Kahn's algorithm on the units, with a FIFO queue; children in cable order.
  const indegree = new Map<number, number>();
  const children = new Map<number, number[]>();
  for (const k of units.keys()) {
    indegree.set(k, 0);
    children.set(k, []);
  }
  for (const c of doc.cables) {
    const a = comp.get(splitRef(c.from)[0])!;
    const b = comp.get(splitRef(c.to)[0])!;
    if (a === b) continue;
    indegree.set(b, indegree.get(b)! + 1);
    children.get(a)!.push(b);
  }
  const ready = [...units.keys()].filter((k) => indegree.get(k) === 0);
  const ordered: string[][] = [];
  while (ready.length > 0) {
    const k = ready.shift()!;
    ordered.push(units.get(k)!);
    for (const child of children.get(k)!) {
      const d = indegree.get(child)! - 1;
      indegree.set(child, d);
      if (d === 0) ready.push(child);
    }
  }
  return ordered;
}

/**
 * Strongly connected component of each block (Kosaraju's algorithm, without recursion):
 * blocks that can reach each other along cables share a number.
 */
function components(
  ids: readonly string[],
  edges: readonly (readonly [string, string])[],
): Map<string, number> {
  const next = new Map<string, string[]>(ids.map((id) => [id, []]));
  const prev = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const [a, b] of edges) {
    next.get(a)!.push(b);
    prev.get(b)!.push(a);
  }
  // 1. Finishing order of a depth-first search along the cables.
  const finished: string[] = [];
  const seen = new Set<string>();
  for (const root of ids) {
    if (seen.has(root)) continue;
    seen.add(root);
    const stack: [string, number][] = [[root, 0]]; // [block, index of its next child]
    while (stack.length > 0) {
      const top = stack[stack.length - 1]!;
      const kids = next.get(top[0])!;
      if (top[1] < kids.length) {
        const child = kids[top[1]++]!;
        if (!seen.has(child)) {
          seen.add(child);
          stack.push([child, 0]);
        }
      } else {
        stack.pop();
        finished.push(top[0]);
      }
    }
  }
  // 2. Against the cables, in reverse finishing order: each search is one component.
  const comp = new Map<string, number>();
  let count = 0;
  for (let i = finished.length - 1; i >= 0; i--) {
    const root = finished[i]!;
    if (comp.has(root)) continue;
    comp.set(root, count);
    const todo = [root];
    while (todo.length > 0) {
      for (const parent of prev.get(todo.pop()!)!) {
        if (!comp.has(parent)) {
          comp.set(parent, count);
          todo.push(parent);
        }
      }
    }
    count++;
  }
  return comp;
}

/** Wire `blocks` (by id) according to `doc`; `maxFrames` sizes the scratch buffers. */
export function compileGraph(
  doc: PatchDocument,
  blocks: ReadonlyMap<string, BlockRuntime>,
  maxFrames: number,
): CompiledGraph {
  checkAndOrder(doc); // the cable rules
  const units = orderUnits(doc);
  const order = units.flat().map((id) => blocks.get(id)!);
  const steps: GraphStep[] = [];
  for (const unit of units) {
    const unitSteps: GraphStep[] = [];
    for (const id of unit) {
      const block = blocks.get(id)!;
      const wiring = block.spec.inputs.map((port) => {
        const sources = doc.cables
          .filter((c) => c.to === `${block.id}.${port.name}`)
          .map((c) => {
            const [sb, sp] = splitRef(c.from);
            const src = blocks.get(sb)!;
            const index = src.spec.outputs.findIndex((p) => p.name === sp);
            return src.outputs[index]!;
          });
        const channels = port.type === "audio" ? 2 : 1;
        const scratch = Array.from({ length: channels }, () => new Float64Array(maxFrames));
        return { sources, control: port.type === "control", scratch };
      });
      unitSteps.push({
        block,
        wiring,
        inputs: wiring.map(() => null),
        loop: null,
        loopLead: false,
      });
    }
    if (unit.length === 1) {
      steps.push(unitSteps[0]!);
      continue;
    }
    // A drive loop: member m is driven by the member whose `sync` enters its `drive`.
    const src = unit.map((id) => {
      const cable = doc.cables.find((c) => c.to === `${id}.drive`)!;
      return unit.indexOf(splitRef(cable.from)[0]);
    });
    const members = unitSteps.map((st) => st.block as Dynamical); // only voices form loops
    const loop = new DriveLoop(
      members,
      src,
      unitSteps.map((st) => st.inputs),
    );
    // The members' steps and the loop point to each other: the array is filled after.
    const memberSteps: GraphStep[] = [];
    const loopStep: LoopStep = { loop, steps: memberSteps };
    for (let k = 0; k < unitSteps.length; k++) {
      memberSteps.push({ ...unitSteps[k]!, loop: loopStep, loopLead: k === 0 });
    }
    steps.push(...memberSteps);
  }
  const sink = order.find((b) => b.main !== undefined)!;
  return { steps, sink };
}

/**
 * Tell every voice whose `drive` comes from another voice's `sync` which clock to compare
 * its phase with (the phase probe, ADR 0039); every other voice gets null. Only the probe
 * reads it.
 */
export function linkLeaders(doc: PatchDocument, blocks: ReadonlyMap<string, BlockRuntime>): void {
  for (const b of doc.blocks) {
    if (b.type !== "dynamical") continue;
    const cable = doc.cables.find((c) => c.to === `${b.id}.drive`);
    const [sb, sp] = cable === undefined ? ["", ""] : splitRef(cable.from);
    const leader = blocks.get(sb);
    const clock =
      leader?.type === "dynamical" && sp === "sync" ? (leader as Dynamical).loopClock : null;
    (blocks.get(b.id) as Dynamical).setLeader(clock);
  }
}

/** Sanitize a control value: NaN → 0, +∞ → 1, −∞ → 0, then clip to [0, 1] (spec §3). */
export function sanitizeControl(v: number): number {
  if (Number.isNaN(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Prepare one input for `n` samples. Single-cable audio inputs are passed through without
 * copying; control cables are sanitized one by one, then summed (spec §3). `fadeFrames` is
 * the length of a cable fade in samples (spec §6); it matters only for a wiring with fades.
 */
export function prepareInput(w: InputWiring, n: number, fadeFrames = 1): PortSignal | null {
  const { sources, scratch, control } = w;
  if (sources.length === 0) return null;
  if (w.fades !== undefined) return fadedInput(w, w.fades, n, fadeFrames);
  if (!control && sources.length === 1) return sources[0]!;
  for (let ch = 0; ch < scratch.length; ch++) {
    const dst = scratch[ch]!;
    const first = sources[0]![ch]!;
    for (let i = 0; i < n; i++) dst[i] = control ? sanitizeControl(first[i]!) : first[i]!;
    for (let s = 1; s < sources.length; s++) {
      const src = sources[s]![ch]!;
      for (let i = 0; i < n; i++) dst[i] = dst[i]! + (control ? sanitizeControl(src[i]!) : src[i]!);
    }
  }
  return scratch;
}

/** The sum of an audio input's cables, each at the gain of its fade (spec §6). */
function fadedInput(
  w: InputWiring,
  fades: readonly CableFade[],
  n: number,
  length: number,
): PortSignal {
  const { sources, scratch } = w;
  for (let ch = 0; ch < scratch.length; ch++) {
    const dst = scratch[ch]!;
    for (let i = 0; i < n; i++) dst[i] = 0;
  }
  for (let s = 0; s < sources.length; s++) {
    const fade = fades[s]!;
    const start = fade[0]!;
    const wanted = fade[1]!;
    let k = start;
    for (let ch = 0; ch < scratch.length; ch++) {
      const src = sources[s]![ch]!;
      const dst = scratch[ch]!;
      k = start; // both channels follow the same ramp
      for (let i = 0; i < n; i++) {
        if (k < wanted) k++;
        else if (k > wanted) k--;
        // At full gain nothing is multiplied; at 0 the cable is gone (even if it carries NaN).
        if (k === length) dst[i] = dst[i]! + src[i]!;
        else if (k > 0) dst[i] = dst[i]! + src[i]! * (k / length);
      }
    }
    fade[0] = k;
  }
  return scratch;
}
