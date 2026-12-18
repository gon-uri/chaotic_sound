/**
 * Copy and paste as pure functions (ADR 0022). A *fragment* is some boxes and the cables
 * among them, as JSON text, so it travels through the system clipboard: into another tab,
 * or to a friend in a chat message. Pasting a whole patch document works too.
 *
 * Rules: pasted boxes get fresh ids; a patch has exactly one Output box, so an Output box is
 * never copied or pasted; every change goes through the store's validation as one undo step.
 */

import {
  type BlockJson,
  type BlockType,
  type CableJson,
  normalizePatch,
  type PatchDocument,
  type PatchEdit,
  splitRef,
} from "@chaotic-sound/engine";
import { freshId, layout, type Position, uiObject } from "../store/patchStore.ts";

export const FRAGMENT_FORMAT = "chaotic-sound-fragment";

export interface Fragment {
  format: typeof FRAGMENT_FORMAT;
  version: 0;
  /** The boxes, each with its position in `ui` (x, y). */
  blocks: BlockJson[];
  /** Cables between the fragment's boxes. */
  cables: CableJson[];
  /**
   * Outputs ("block.port") that were plugged into the Output box of a pasted patch. Pasting
   * plugs the first one into this patch's Output if its input is free. Optional.
   */
  toOutput?: string[];
}

/** How far a duplicate (or a paste without a pointer) lands from the original. */
export const PASTE_OFFSET = 40;

/**
 * The fragment for the boxes `ids` of `doc`: those boxes (never the Output box), with their
 * current positions, and the cables whose both ends are among them.
 */
export function copyFragment(doc: PatchDocument, ids: Iterable<string>): Fragment {
  const wanted = new Set(ids);
  const placed = layout(doc);
  const blocks = doc.blocks
    .filter((b) => wanted.has(b.id) && b.type !== "output")
    .map((b) => {
      const pos = placed.get(b.id) ?? { x: 0, y: 0 };
      return { ...structuredClone(b), ui: { ...uiObject(b.ui), x: pos.x, y: pos.y } };
    });
  const inside = new Set(blocks.map((b) => b.id));
  const cables = doc.cables
    .filter((c) => inside.has(splitRef(c.from)[0]) && inside.has(splitRef(c.to)[0]))
    .map((c) => ({ ...c }));
  return { format: FRAGMENT_FORMAT, version: 0, blocks, cables };
}

/**
 * Read clipboard text: a fragment, or a whole patch document (its Output box is left out;
 * what was plugged into it is remembered in `toOutput`). Returns null for anything else.
 * The shape is checked with the engine's own document rules.
 */
export function parseClipboard(text: string): Fragment | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (data === null || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  try {
    if (d.format === FRAGMENT_FORMAT) {
      // Check the boxes and cables like a patch (ids, types, params, cable shape).
      const asPatch = normalizePatch({
        format: "chaotic-sound-patch",
        version: 0,
        blocks: d.blocks,
        cables: d.cables,
      });
      const toOutput = Array.isArray(d.toOutput)
        ? d.toOutput.filter((r): r is string => typeof r === "string")
        : [];
      return { ...fromPatch(asPatch), toOutput };
    }
    if (d.format === "chaotic-sound-patch") return fromPatch(normalizePatch(d));
  } catch {
    return null;
  }
  return null;
}

/** A patch as a fragment: every box but the Output, with positions filled in. */
function fromPatch(doc: PatchDocument): Fragment {
  const out = doc.blocks.find((b) => b.type === "output")?.id;
  const frag = copyFragment(
    doc,
    doc.blocks.map((b) => b.id),
  );
  const toOutput = doc.cables.filter((c) => splitRef(c.to)[0] === out).map((c) => c.from);
  return { ...frag, toOutput };
}

/** Where pasted boxes go: moved by an offset, or with their top-left corner at a point. */
export type Placement =
  | { kind: "offset"; dx: number; dy: number }
  | { kind: "at"; x: number; y: number };

export interface PastePlan {
  /** The edits for `editMany`: add every box, then connect the cables. */
  edits: PatchEdit[];
  /** The new boxes' ids (to select them after pasting). */
  ids: string[];
}

/** The edits that paste `frag` into `doc` with fresh ids. */
export function pasteEdits(doc: PatchDocument, frag: Fragment, place: Placement): PastePlan {
  const blocks = frag.blocks.filter((b) => b.type !== "output");
  const positions = blocks.map((b) => {
    const ui = uiObject(b.ui);
    return {
      x: typeof ui.x === "number" ? ui.x : 0,
      y: typeof ui.y === "number" ? ui.y : 0,
    };
  });
  const minX = Math.min(...positions.map((p) => p.x));
  const minY = Math.min(...positions.map((p) => p.y));
  const moved = (p: Position): Position =>
    place.kind === "offset"
      ? { x: p.x + place.dx, y: p.y + place.dy }
      : { x: Math.round(p.x - minX + place.x), y: Math.round(p.y - minY + place.y) };

  // Fresh ids, chosen one after the other so two new boxes never get the same id.
  const rename = new Map<string, string>();
  const taken: BlockJson[] = [...doc.blocks];
  const edits: PatchEdit[] = [];
  blocks.forEach((b, i) => {
    const id = freshId({ ...doc, blocks: taken }, b.type as BlockType);
    rename.set(b.id, id);
    const block: BlockJson = {
      id,
      type: b.type,
      params: { ...(b.params ?? {}) },
      ui: { ...uiObject(b.ui), ...moved(positions[i]!) },
    };
    taken.push(block);
    edits.push({ op: "addBlock", block });
  });
  const mapRef = (ref: string): string | null => {
    const [blockId, port] = splitRef(ref);
    const id = rename.get(blockId);
    return id === undefined ? null : `${id}.${port}`;
  };
  for (const c of frag.cables) {
    const from = mapRef(c.from);
    const to = mapRef(c.to);
    if (from !== null && to !== null) edits.push({ op: "connect", from, to });
  }
  // A pasted patch: plug what went to its Output into ours, if our Output's input is free.
  const out = doc.blocks.find((b) => b.type === "output");
  const firstToOutput = frag.toOutput?.map(mapRef).find((r) => r !== null);
  if (out && firstToOutput && !doc.cables.some((c) => c.to === `${out.id}.in`)) {
    edits.push({ op: "connect", from: firstToOutput, to: `${out.id}.in` });
  }
  return { edits, ids: [...rename.values()] };
}

/**
 * The edits that delete the selection: its boxes (not the Output; their cables go with
 * them) and its cables (edge ids "from->to"). One undo step through `editMany`.
 */
export function deleteEdits(doc: PatchDocument, selection: ReadonlySet<string>): PatchEdit[] {
  const removed = new Set(
    doc.blocks.filter((b) => selection.has(b.id) && b.type !== "output").map((b) => b.id),
  );
  const edits: PatchEdit[] = [];
  for (const c of doc.cables) {
    const gone = removed.has(splitRef(c.from)[0]) || removed.has(splitRef(c.to)[0]);
    if (!gone && selection.has(cableId(c.from, c.to))) {
      edits.push({ op: "disconnect", from: c.from, to: c.to });
    }
  }
  for (const id of removed) edits.push({ op: "removeBlock", id });
  return edits;
}

/** The canvas's id for a cable (React Flow edge id). */
export function cableId(from: string, to: string): string {
  return `${from}->${to}`;
}

/** The fragment as clipboard text (indented, so it reads well in a message). */
export function fragmentText(frag: Fragment): string {
  return JSON.stringify(frag, null, 2);
}
