/**
 * Checking a step's condition (format.ts `Condition`). Pure functions: the rail takes a
 * snapshot of the app (`World`) about ten times a second and passes it to `tick`, which
 * returns the updated memory of the step (`Watch`) and whether the condition is met. Tests
 * drive these functions with made-up worlds, with no browser and no sound.
 */

import {
  type BlockJson,
  defaultParam,
  type ParamValue,
  type PatchDocument,
} from "@chaotic-sound/engine";
import { systemFacts } from "../store/catalog.ts";
import type { Condition } from "./format.ts";

/** What a condition can look at: the same stores the UI reads. */
export interface World {
  doc: PatchDocument;
  playing: boolean;
  /** A live probe value of a box (audio/probes.ts), or undefined. */
  probe: (box: string, name: string) => number | undefined;
  /** Notes played on Keyboard boxes since the page loaded (a running count). */
  keys: number;
  /**
   * Times the sound was started since the page loaded (a running count). Counted when it
   * happens, so a quick Stop and Play between two checks is not missed.
   */
  starts: number;
  /** A clock in milliseconds (performance.now in the app). */
  now: number;
}

/** What a step remembers between two ticks. Plain data, replaced (never mutated) by `tick`. */
export interface Watch {
  /** The patch value of each `param` condition when the step began. */
  startValue: ParamValue | undefined;
  last: number;
  playing: boolean;
  /** Milliseconds of sound since the step began. */
  playedMs: number;
  startsAtStart: number;
  keysAtStart: number;
  /** For `probe`: was the value above the level at the last tick, and how often it rose. */
  above: boolean;
  rises: number;
  /** For `probe` and `distance` with `for`: milliseconds of sound spent in range so far. */
  inRangeMs: number;
}

/** The value a box's parameter has, its default included (Param's default is the catalog's). */
export function paramValue(doc: PatchDocument, box: string, name: string): ParamValue | undefined {
  const block = doc.blocks.find((b) => b.id === box);
  if (block === undefined) return undefined;
  const given = block.params?.[name];
  if (given !== undefined && given !== null) return given;
  if (name === "param") return knobDefault(block);
  return defaultParam(block.type, name);
}

/** A dynamical or Chaos box's Param default: the catalog's u_default of its system. */
function knobDefault(block: BlockJson): number | undefined {
  const fallback = block.type === "chaos" ? "lorenz" : "rossler";
  const system = block.params?.system;
  try {
    return systemFacts(typeof system === "string" ? system : fallback).uDefault;
  } catch {
    return undefined;
  }
}

export function hasCable(doc: PatchDocument, from: string, to: string): boolean {
  return doc.cables.some((c) => c.from === from && c.to === to);
}

/** Start watching a condition when its step begins. */
export function startWatch(cond: Condition | undefined, world: World): Watch {
  const startValue =
    cond?.when === "param" ? paramValue(world.doc, cond.box, cond.name) : undefined;
  const level = cond?.when === "probe" ? world.probe(cond.box, cond.name) : undefined;
  return {
    startValue,
    last: world.now,
    playing: world.playing,
    playedMs: 0,
    startsAtStart: world.starts,
    keysAtStart: world.keys,
    // A value already above the level when the step begins does not count as a rise.
    above:
      cond?.when === "probe" &&
      level !== undefined &&
      cond.above !== undefined &&
      level > cond.above,
    rises: 0,
    inRangeMs: 0,
  };
}

/** Is `v` within the levels (`above` and/or `below`, both inclusive)? Undefined is not. */
export function inRange(v: number | undefined, above?: number, below?: number): boolean {
  if (v === undefined || !Number.isFinite(v)) return false;
  return (above === undefined || v >= above) && (below === undefined || v <= below);
}

/** The value a `probe` or `distance` condition watches now. */
function watched(cond: Condition, world: World): number | undefined {
  if (cond.when === "probe") return world.probe(cond.box, cond.name);
  if (cond.when === "distance") return probeDistance(world, cond.a, cond.b, cond.names);
  return undefined;
}

/** Is a `param` condition met by the value `v` (`start` is the value when the step began)? */
export function paramMet(
  cond: Extract<Condition, { when: "param" }>,
  v: ParamValue | undefined,
  start: ParamValue | undefined,
): boolean {
  if (v === undefined) return false;
  if (cond.is !== undefined) return v === cond.is;
  if (cond.changed) {
    if (typeof v === "number" && typeof start === "number") {
      // A tiny tolerance: 0.52 − 0.1 is 0.42000000000000004 in floating point.
      const moved = Math.abs(v - start);
      return cond.by === undefined ? moved > 1e-9 : moved >= cond.by - 1e-9;
    }
    return v !== start;
  }
  if (typeof v !== "number") return false;
  if (cond.above !== undefined && !(v >= cond.above)) return false;
  if (cond.below !== undefined && !(v <= cond.below)) return false;
  return cond.above !== undefined || cond.below !== undefined;
}

/** One tick: update the memory and say whether the condition is met now. */
export function tick(
  cond: Condition | undefined,
  watch: Watch,
  world: World,
): { watch: Watch; met: boolean } {
  const dt = Math.max(0, world.now - watch.last);
  const next: Watch = {
    ...watch,
    last: world.now,
    playing: world.playing,
    // Count the time since the last tick only if the sound was playing all along.
    playedMs: watch.playedMs + (world.playing && watch.playing ? dt : 0),
  };
  if (cond?.when === "probe" && cond.above !== undefined && cond.for === undefined) {
    const v = world.probe(cond.box, cond.name);
    const above = v !== undefined && v > cond.above;
    if (above && !watch.above) next.rises = watch.rises + 1;
    next.above = above;
  }
  if ((cond?.when === "probe" || cond?.when === "distance") && cond.for !== undefined) {
    // Time in range counts only while the sound plays; leaving the range starts it again.
    const ok = world.playing && inRange(watched(cond, world), cond.above, cond.below);
    next.inRangeMs = ok ? watch.inRangeMs + (watch.playing ? dt : 0) : 0;
  }
  return { watch: next, met: cond === undefined ? false : met(cond, next, world) };
}

/** The Euclidean distance between two boxes' probe values, or undefined (not playing). */
export function probeDistance(
  world: World,
  a: string,
  b: string,
  names: readonly string[] = ["x", "y", "z"],
): number | undefined {
  let sum = 0;
  for (const name of names) {
    const va = world.probe(a, name);
    const vb = world.probe(b, name);
    if (va === undefined || vb === undefined) return undefined;
    sum += (va - vb) ** 2;
  }
  return Math.sqrt(sum);
}

function met(cond: Condition, w: Watch, world: World): boolean {
  switch (cond.when) {
    case "playing":
      return world.playing;
    case "restarted":
      // Started since the step began: after a Stop, or from silence.
      return world.starts > w.startsAtStart && world.playing;
    case "played":
      return w.playedMs >= cond.seconds * 1000;
    case "param":
      return paramMet(cond, paramValue(world.doc, cond.box, cond.name), w.startValue);
    case "cable":
      return hasCable(world.doc, cond.from, cond.to);
    case "key":
      return world.keys - w.keysAtStart >= (cond.count ?? 1);
    case "probe":
      if (cond.for !== undefined) return w.inRangeMs >= cond.for * 1000;
      if (cond.above !== undefined) return w.rises >= (cond.times ?? 1);
      return inRange(world.probe(cond.box, cond.name), undefined, cond.below);
    case "distance": {
      if (cond.for !== undefined) return w.inRangeMs >= cond.for * 1000;
      return inRange(probeDistance(world, cond.a, cond.b, cond.names), cond.above, cond.below);
    }
    case "muted": {
      const block = world.doc.blocks.find((b) => b.id === cond.box);
      const ui = block?.ui as { muted?: unknown } | undefined;
      return ui?.muted === true;
    }
  }
}
