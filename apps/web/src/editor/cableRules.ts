/**
 * Where can a cable go? Answers come from the engine's own rules (`applyEdit` and
 * `checkAndOrder`: signal types, one cable per control input, no cycles…), so the editor
 * never disagrees with the engine.
 */

import {
  applyEdit,
  BLOCK_SPECS,
  type BlockType,
  checkAndOrder,
  type PatchDocument,
  type PatchEdit,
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
