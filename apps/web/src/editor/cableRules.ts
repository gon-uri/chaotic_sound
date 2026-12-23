/**
 * Where can a cable go? Answers come from the engine's own rules (`applyEdit` and
 * `checkAndOrder`: signal types, one cable per control input, no cycles…), so the editor
 * never disagrees with the engine.
 */

import {
  applyEdit,
  BLOCK_SPECS,
  type BlockType,
  type CableJson,
  checkAndOrder,
  type PatchDocument,
  type PatchEdit,
  splitRef,
} from "@chaotic-sound/engine";
import { freshId } from "../store/patchStore.ts";
import type { CableStart } from "./editorStore.ts";

/** Would the patch still be valid after these edits? */
export function editsAreValid(doc: PatchDocument, edits: readonly PatchEdit[]): boolean {
  try {
    let d = doc;
    for (const e of edits) d = applyEdit(d, e);
    checkAndOrder(d);
    return true;
  } catch {
    return false;
  }
}

/** The cable from `start` to the port `ref` ("block.port"), oriented output → input. */
export function cableTo(start: CableStart, ref: string): { from: string; to: string } {
  return start.side === "source" ? { from: start.ref, to: ref } : { from: ref, to: start.ref };
}

/** Every port ("block.port") where a cable dragged from `start` may land. */
export function candidatePorts(doc: PatchDocument, start: CableStart): Set<string> {
  const out = new Set<string>();
  for (const b of doc.blocks) {
    const spec = BLOCK_SPECS[b.type];
    if (spec === undefined) continue;
    const ports = start.side === "source" ? spec.inputs : spec.outputs;
    for (const p of ports) {
      const ref = `${b.id}.${p.name}`;
      if (editsAreValid(doc, [{ op: "connect", ...cableTo(start, ref) }])) out.add(ref);
    }
  }
  return out;
}

/**
 * The first port of a new box of `type` that a cable from `start` could plug into (an input
 * when the cable comes from an output, and the other way round), or null if none fits.
 */
export function landingPort(doc: PatchDocument, start: CableStart, type: BlockType): string | null {
  const spec = BLOCK_SPECS[type];
  if (spec === undefined) return null;
  const id = freshId(doc, type);
  const add: PatchEdit = { op: "addBlock", block: { id, type, params: {} } };
  const ports = start.side === "source" ? spec.inputs : spec.outputs;
  for (const p of ports) {
    const connect: PatchEdit = { op: "connect", ...cableTo(start, `${id}.${p.name}`) };
    if (editsAreValid(doc, [add, connect])) return p.name;
  }
  return null;
}

/**
 * How a new box of `type` goes into `cable` (ADR 0049): its first input that takes the
 * cable's source and its first output that reaches the cable's target, with the two edits
 * that connect them. Null when the type does not fit, or the cable is gone.
 */
export function insertion(
  doc: PatchDocument,
  cable: CableJson,
  type: BlockType,
): { input: string; output: string; connect: PatchEdit[] } | null {
  if (!doc.cables.some((c) => c.from === cable.from && c.to === cable.to)) return null;
  const spec = BLOCK_SPECS[type];
  const id = freshId(doc, type);
  const cut: PatchEdit = { op: "disconnect", from: cable.from, to: cable.to };
  const add: PatchEdit = { op: "addBlock", block: { id, type, params: {} } };
  for (const input of spec?.inputs ?? []) {
    for (const output of spec?.outputs ?? []) {
      const connect: PatchEdit[] = [
        { op: "connect", from: cable.from, to: `${id}.${input.name}` },
        { op: "connect", from: `${id}.${output.name}`, to: cable.to },
      ];
      if (editsAreValid(doc, [cut, add, ...connect])) {
        return { input: input.name, output: output.name, connect };
      }
    }
  }
  return null;
}

/** What a cable from `start` does when it is dropped on the body of box `boxId`. */
export type BodyDrop =
  /** Its one free port that fits. */
  | { kind: "port"; ref: string }
  /** Several fit: the visitor chooses. */
  | { kind: "choose"; refs: string[] }
  | { kind: "none"; why: NoLanding };

/** Why no port of a box takes a cable. */
export type NoLanding =
  /** The cable's own box: letting go there gives the cable up. */
  "ownBox" | "noPorts" | "otherSignal" | "startTaken" | "taken" | "already" | "loop";

export function dropOnBox(doc: PatchDocument, start: CableStart, boxId: string): BodyDrop {
  const no = (why: NoLanding): BodyDrop => ({ kind: "none", why });
  const [startBox, startPort] = splitRef(start.ref);
  if (startBox === boxId) return no("ownBox");
  const typeOf = (id: string) => doc.blocks.find((b) => b.id === id)?.type;
  const spec = BLOCK_SPECS[typeOf(boxId) as BlockType];
  const own = BLOCK_SPECS[typeOf(startBox) as BlockType];
  const outward = start.side === "source";
  const ports = (outward ? spec?.inputs : spec?.outputs) ?? [];
  if (ports.length === 0) return no("noPorts");
  const from = (outward ? own?.outputs : own?.inputs)?.find((p) => p.name === startPort);
  const fitting = ports.filter((p) => p.type === from?.type);
  if (fitting.length === 0) return no("otherSignal");

  const refs = fitting
    .map((p) => `${boxId}.${p.name}`)
    .filter((ref) => editsAreValid(doc, [{ op: "connect", ...cableTo(start, ref) }]));
  if (refs.length === 1) return { kind: "port", ref: refs[0]! };
  if (refs.length > 1) return { kind: "choose", refs };

  // None: find the reason a person can act on.
  const plugged = (ref: string): boolean => doc.cables.some((c) => c.to === ref);
  if (!outward && !from?.multi && plugged(start.ref)) return no("startTaken");
  const cables = fitting.map((p) => cableTo(start, `${boxId}.${p.name}`));
  if (cables.some((x) => doc.cables.some((c) => c.from === x.from && c.to === x.to))) {
    return no("already");
  }
  if (outward && fitting.every((p) => !p.multi && plugged(`${boxId}.${p.name}`))) {
    return no("taken");
  }
  return no("loop");
}
