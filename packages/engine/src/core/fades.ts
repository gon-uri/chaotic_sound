/**
 * Cable fades (spec §6 "Cable fades", ADR 0046): rewiring a running patch does not click.
 *
 * An audio cable connected while the patch sounds fades in over 10 ms, and a removed one
 * fades out. A removed cable still needs its signal for those 10 ms, so it stays as a
 * **ghost**: a cable that is no longer in the patch but still feeds its input. If its box
 * was removed or rebuilt too, the old box runs on as a ghost with the inputs it had.
 *
 * How it fits the engine: every edit compiles the new patch as always (the *plain* graph).
 * If something has to fade, {@link fadingRoute} builds a second graph on top of it, with the
 * ghosts added. The engine plays that one until the last fade ends and then switches back to
 * the plain graph, whose path is exactly the one of a patch that was never edited.
 *
 * All of this runs at edit time. During `process()` only `prepareInput` (graph.ts) does work.
 */

import type { BlockRuntime } from "./blocks/index.ts";
import type { CableFade, GraphStep, InputWiring } from "./graph.ts";
import { type PatchDocument, splitRef } from "./patch.ts";

/** A cable fades in or out over this many seconds. */
export const CABLE_FADE_S = 0.01;

/** The length of a cable fade in samples (at least 1). */
export function cableFadeFrames(sampleRate: number): number {
  return Math.max(1, Math.floor(CABLE_FADE_S * sampleRate + 0.5));
}

/**
 * A cable between two *running* boxes. A rebuilt box is another object, so its cables are
 * other links than the old box's, even though the patch names them the same.
 */
export interface Link {
  readonly src: BlockRuntime;
  /** Index of the output port of `src`, and of the input port of `dst`. */
  readonly out: number;
  readonly dst: BlockRuntime;
  readonly in: number;
  /** Null for a cable that never fades (control cables, and any cable into `drive`). */
  readonly fade: CableFade | null;
}

/** What the engine plays: the boxes in order, their mutes, and the cables between them. */
export interface Route {
  readonly steps: readonly GraphStep[];
  /** `mutes[s]` is the mute state of `steps[s]`'s block, or null if it has none. */
  readonly mutes: readonly (Float64Array | null)[];
  /** The cables that enter each box, ghosts included. */
  readonly incoming: ReadonlyMap<BlockRuntime, readonly Link[]>;
}

/**
 * Does a cable into this input fade? Audio cables do, except into `drive`: a pull on an
 * orbit changes only its derivative, and `coupling` has its own smoother (spec §4.2).
 */
function fades(dst: BlockRuntime, input: number): boolean {
  const port = dst.spec.inputs[input]!;
  return port.type === "audio" && port.name !== "drive";
}

function sameLink(a: Link, b: Link): boolean {
  return a.src === b.src && a.out === b.out && a.dst === b.dst && a.in === b.in;
}

/**
 * The cables of `doc` as links between `blocks`, by receiving box, in cable order. A cable
 * that `old` already has keeps its fade (so one that is unplugged and plugged back within
 * 10 ms turns around where it is); a new one starts at 0 if `sounding`, else at full gain.
 */
export function liveLinks(
  doc: PatchDocument,
  blocks: ReadonlyMap<string, BlockRuntime>,
  old: Route | null,
  sounding: boolean,
  fadeFrames: number,
): Map<BlockRuntime, Link[]> {
  const incoming = new Map<BlockRuntime, Link[]>();
  for (const block of blocks.values()) incoming.set(block, []);
  for (const c of doc.cables) {
    const [sb, sp] = splitRef(c.from);
    const [db, dp] = splitRef(c.to);
    const src = blocks.get(sb)!;
    const dst = blocks.get(db)!;
    const out = src.spec.outputs.findIndex((p) => p.name === sp);
    const input = dst.spec.inputs.findIndex((p) => p.name === dp);
    const bare: Link = { src, out, dst, in: input, fade: null };
    if (!fades(dst, input)) {
      incoming.get(dst)!.push(bare);
      continue;
    }
    const known = old?.incoming.get(dst)?.find((l) => sameLink(l, bare));
    const fade = known?.fade ?? Int32Array.of(sounding ? 0 : fadeFrames, fadeFrames);
    incoming.get(dst)!.push({ ...bare, fade });
  }
  return incoming;
}

/** The result of an edit: the graph with ghosts, and how long it is needed. */
export interface FadingRoute {
  readonly route: Route;
  /** Samples until every fade into a box of the patch has ended. */
  readonly frames: number;
}

/**
 * The route to play right after an edit, or null when nothing has to fade. `plain` is the
 * route of the new patch, `old` the one that was playing. Sets the direction of the fades,
 * so call it only when the edit can no longer fail.
 */
export function fadingRoute(
  plain: Route,
  old: Route,
  maxFrames: number,
  fadeFrames: number,
): FadingRoute | null {
  // 1. The cables that are no longer in the patch but still sound: the ghosts.
  const incoming = new Map<BlockRuntime, readonly Link[]>(plain.incoming);
  const oldStep = new Map(old.steps.map((step, s) => [step.block, s]));
  for (const [dst, links] of old.incoming) {
    const live = plain.incoming.get(dst);
    if (live === undefined) continue; // the box is gone: its inputs matter only to its ghost
    for (const link of links) {
      if (link.fade === null || link.fade[0] === 0) continue;
      if (live.some((l) => sameLink(l, link))) continue;
      const upstream = new Map<BlockRuntime, readonly Link[]>();
      // A new cable may already lead from `dst` back to the ghost's source. That would be a
      // feedback loop, which the engine cannot play: end this ghost at once (spec §6).
      if (!collectUpstream(link.src, dst, incoming, old, oldStep, upstream)) continue;
      for (const [block, itsLinks] of upstream) incoming.set(block, itsLinks);
      incoming.set(dst, [...incoming.get(dst)!, link]);
      link.fade[1] = 0;
    }
  }
  // 2. The direction of the patch's own cables, and the time until everything is settled.
  let frames = 0;
  for (const [dst, live] of plain.incoming) {
    for (const link of live) {
      if (link.fade !== null) link.fade[1] = fadeFrames;
    }
    for (const link of incoming.get(dst)!) {
      if (link.fade !== null) frames = Math.max(frames, Math.abs(link.fade[1]! - link.fade[0]!));
    }
  }
  if (frames === 0) return null;
  // 3. The steps: every box after the ones that feed it (a depth-first walk upstream).
  const plainStep = new Map(plain.steps.map((step, s) => [step.block, s]));
  const steps: GraphStep[] = [];
  const mutes: (Float64Array | null)[] = [];
  const placed = new Set<BlockRuntime>();
  const place = (block: BlockRuntime): void => {
    if (placed.has(block)) return;
    const s = plainStep.get(block);
    if (s === undefined) {
      // A ghost box keeps the wiring it had, and its mute (a copy: the box that replaces it
      // may use the same state).
      placed.add(block);
      for (const link of incoming.get(block)!) place(link.src);
      const k = oldStep.get(block)!;
      const mute = old.mutes[k]!;
      steps.push(released(old.steps[k]!));
      mutes.push(mute === null ? null : Float64Array.from(mute));
      return;
    }
    const step = plain.steps[s]!;
    // The members of a drive loop stay together: they are processed at the first one's step.
    const unit = step.loop === null ? [step] : step.loop.steps;
    for (const member of unit) placed.add(member.block);
    for (const member of unit) for (const link of incoming.get(member.block)!) place(link.src);
    for (const member of unit) {
      steps.push(withFades(member, incoming.get(member.block)!, maxFrames));
      mutes.push(plain.mutes[plainStep.get(member.block)!]!);
    }
  };
  for (const step of plain.steps) place(step.block);
  return { route: { steps, mutes, incoming }, frames };
}

/**
 * Collect into `found` the ghost boxes that `block` needs in order to keep running: itself
 * if it left the patch, and every such box upstream, each with the cables it had. Returns
 * false if the way upstream meets `dst`, which the ghost cable is about to feed.
 */
function collectUpstream(
  block: BlockRuntime,
  dst: BlockRuntime,
  incoming: ReadonlyMap<BlockRuntime, readonly Link[]>,
  old: Route,
  oldStep: ReadonlyMap<BlockRuntime, number>,
  found: Map<BlockRuntime, readonly Link[]>,
): boolean {
  const seen = new Set<BlockRuntime>([block]);
  const todo = [block];
  while (todo.length > 0) {
    const b = todo.pop()!;
    if (b === dst) return false;
    let links = incoming.get(b);
    if (links === undefined) {
      links = old.incoming.get(b)!;
      // Out of its drive loop (see `released`): nothing drives it any more.
      if (old.steps[oldStep.get(b)!]!.loop !== null) links = links.filter((l) => !isDrive(l));
      found.set(b, links);
    }
    for (const link of links) {
      if (seen.has(link.src)) continue;
      seen.add(link.src);
      todo.push(link.src);
    }
  }
  return true;
}

function isDrive(link: Link): boolean {
  return link.dst.spec.inputs[link.in]!.name === "drive";
}

/**
 * The step of a ghost box. One that was in a drive loop runs on alone without its drive (the
 * loop it belonged to no longer exists); its orbit goes on from where it is.
 */
function released(step: GraphStep): GraphStep {
  if (step.loop === null) return step;
  const wiring = step.wiring.map((w, j) =>
    step.block.spec.inputs[j]!.name === "drive" ? { ...w, sources: [] } : w,
  );
  return { ...step, wiring, loop: null, loopLead: false };
}

/** `step` with the fades (and ghosts) of `links` in its audio inputs. */
function withFades(step: GraphStep, links: readonly Link[], maxFrames: number): GraphStep {
  if (step.loop !== null) return step; // a voice's only audio input is `drive`: no fades
  let changed = false;
  const wiring = step.wiring.map((w, j): InputWiring => {
    const mine = links.filter((l) => l.in === j && l.fade !== null);
    if (mine.every((l) => l.fade![0] === l.fade![1])) return w; // all settled, no ghosts
    changed = true;
    return {
      sources: mine.map((l) => l.src.outputs[l.out]!),
      fades: mine.map((l) => l.fade!),
      control: false,
      scratch: w.scratch.map(() => new Float64Array(maxFrames)),
    };
  });
  return changed ? { ...step, wiring } : step;
}
