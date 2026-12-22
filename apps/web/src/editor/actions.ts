/**
 * What the editor's shortcuts and buttons do (ADR 0022). Each action reads the stores, plans
 * its edits with the pure functions of this folder, and applies them as ONE store change (one
 * undo step). The keyboard handler (useEditorKeys.ts) only maps keys to these.
 */

import {
  applyEdit,
  type BlockJson,
  type BlockType,
  type CableJson,
  type PatchDocument,
  type PatchEdit,
  splitRef,
} from "@chaotic-sound/engine";
import { startParams } from "../store/newBox.ts";
import {
  blockSize,
  freeSpot,
  freshId,
  layout,
  type Position,
  usePatchStore,
  type ViewRect,
} from "../store/patchStore.ts";
import { useUiStore } from "../store/uiStore.ts";
import { t } from "../strings.ts";
import { cableTo, insertion, landingPort } from "./cableRules.ts";
import { type CableStart, useEditorStore } from "./editorStore.ts";
import {
  copyFragment,
  deleteEdits,
  type Fragment,
  fragmentText,
  PASTE_OFFSET,
  type Placement,
  parseClipboard,
  pasteEdits,
} from "./fragment.ts";
import { canMute, canSolo, isMutedInUi } from "./mutes.ts";

const patch = usePatchStore.getState;
const editor = useEditorStore.getState;

/** The selected boxes (block ids, not cables), in patch order. */
export function selectedBlocks(): string[] {
  const sel = editor().selection;
  return patch()
    .doc.blocks.filter((b) => sel.has(b.id))
    .map((b) => b.id);
}

/** The selection as clipboard text, or null when no box is selected. */
export function copySelection(): string | null {
  const ids = selectedBlocks();
  const frag = copyFragment(patch().doc, ids);
  if (frag.blocks.length === 0) return null;
  useUiStore.getState().notify(t.copied(frag.blocks.length));
  return fragmentText(frag);
}

/** Copy, then delete the selection (one undo step for the delete). */
export function cutSelection(): string | null {
  const text = copySelection();
  if (text !== null) deleteSelection();
  return text;
}

export function deleteSelection(): void {
  const edits = deleteEdits(patch().doc, editor().selection);
  if (edits.length > 0 && patch().editMany(edits)) editor().setSelection([]);
}

/** Paste a fragment (or a patch); select and flash the new boxes. */
export function pasteFragment(frag: Fragment, place: Placement): boolean {
  const plan = pasteEdits(patch().doc, frag, place);
  if (plan.ids.length === 0 || !patch().editMany(plan.edits)) return false;
  editor().setSelection(plan.ids);
  editor().flash(plan.ids);
  return true;
}

// Pasting the same text again moves each copy a little further, so copies never stack.
let lastPaste = { text: "", count: 0 };

/** Paste clipboard text at `at` (flow units), or offset from the originals without it. */
export function pasteText(text: string, at: Position | null): boolean {
  const frag = parseClipboard(text);
  if (frag === null) {
    if (text.trim() !== "") useUiStore.getState().notify(t.pasteNothing);
    return false;
  }
  lastPaste = text === lastPaste.text ? { text, count: lastPaste.count + 1 } : { text, count: 0 };
  const k = lastPaste.count;
  const place: Placement =
    at !== null
      ? { kind: "at", x: at.x + k * PASTE_OFFSET, y: at.y + k * PASTE_OFFSET }
      : { kind: "offset", dx: (k + 1) * PASTE_OFFSET, dy: (k + 1) * PASTE_OFFSET };
  return pasteFragment(frag, place);
}

export function duplicateSelection(): void {
  const frag = copyFragment(patch().doc, selectedBlocks());
  if (frag.blocks.length === 0) {
    useUiStore.getState().notify(t.selectionEmpty);
    return;
  }
  pasteFragment(frag, { kind: "offset", dx: PASTE_OFFSET, dy: PASTE_OFFSET });
}

export function selectAll(): void {
  const { doc } = patch();
  editor().setSelection([
    ...doc.blocks.map((b) => b.id),
    ...doc.cables.map((c) => `${c.from}->${c.to}`),
  ]);
}

/** Mute the selected boxes, or unmute them if every one is muted already. */
export function toggleMuteSelection(): void {
  const { doc, setBlockUi } = patch();
  const boxes = doc.blocks.filter((b) => editor().selection.has(b.id) && canMute(b));
  if (boxes.length === 0) {
    useUiStore.getState().notify(t.selectionEmpty);
    return;
  }
  const mute = !boxes.every(isMutedInUi);
  for (const b of boxes) setBlockUi(b.id, { muted: mute });
  editor().flash(boxes.map((b) => b.id));
}

/** Solo the selected voices, or un-solo them if every one is soloed already. */
export function toggleSoloSelection(): void {
  const { doc } = patch();
  const { selection, solo } = editor();
  const voices = doc.blocks.filter((b) => selection.has(b.id) && canSolo(b)).map((b) => b.id);
  if (voices.length === 0) {
    useUiStore.getState().notify(t.selectionEmpty);
    return;
  }
  const on = !voices.every((id) => solo.has(id));
  const next = new Set(solo);
  for (const id of voices) {
    if (on) next.add(id);
    else next.delete(id);
  }
  useEditorStore.setState({ solo: next });
  editor().flash(voices);
}

/** Move the selected boxes by (dx, dy) flow units (UI only, like dragging). */
export function nudgeSelection(dx: number, dy: number): boolean {
  const ids = selectedBlocks();
  if (ids.length === 0) return false;
  const placed = layout(patch().doc);
  const moved = new Map<string, Position>();
  for (const id of ids) {
    const p = placed.get(id);
    if (p) moved.set(id, { x: p.x + dx, y: p.y + dy });
  }
  patch().moveBlocks(moved);
  return true;
}

/** Where a box that goes into `cable` should stand: half way between the cable's two boxes. */
function cableMiddle(doc: PatchDocument, cable: CableJson): Position | null {
  const placed = layout(doc);
  const rect = (ref: string) => {
    const block = doc.blocks.find((b) => b.id === splitRef(ref)[0]);
    const at = block && placed.get(block.id);
    return at ? { ...at, ...blockSize(doc, block) } : null;
  };
  const a = rect(cable.from);
  const b = rect(cable.to);
  return a && b && { x: (a.x + a.width + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * Add a box of `type` from the palette near `flow`, on a spot where it covers no other box
 * (inside `view`, the part of the patch on screen, if it can). It is plugged into the dragged
 * cable `from`, or put into the cable `into`. One undo step. Returns the new box's id.
 */
export function addFromPalette(
  type: BlockType,
  flow: Position,
  from: CableStart | null,
  into: CableJson | null = null,
  view?: ViewRect,
): string | null {
  const { doc } = patch();
  const id = freshId(doc, type);
  const before: PatchEdit[] = [];
  const cables: PatchEdit[] = [];
  if (from !== null) {
    const port = landingPort(doc, from, type);
    if (port === null) return null;
    cables.push({ op: "connect", ...cableTo(from, `${id}.${port}`) });
  } else if (into !== null) {
    const plan = insertion(doc, into, type);
    if (plan === null) return null;
    // The old cable goes first: a control input takes only one.
    before.push({ op: "disconnect", from: into.from, to: into.to });
    cables.push(...plan.connect);
  }
  const block: BlockJson = { id, type, params: startParams(type) };
  // Some boxes open and grow when a cable lands on them (a voice's Drive), the new one or its
  // neighbour: measure every box as it will be.
  let after = doc;
  for (const e of [...before, { op: "addBlock", block } as const, ...cables]) {
    after = applyEdit(after, e);
  }
  const others = { ...after, blocks: doc.blocks };
  const size = blockSize(after, block);

  // Put the port the cable lands on near the drop point; a plain add centres the title.
  const middle = into && cableMiddle(doc, into);
  const wanted =
    middle !== null
      ? { x: middle.x - size.width / 2, y: middle.y }
      : from === null
        ? { x: flow.x - size.width / 2, y: flow.y - 16 }
        : from.side === "source"
          ? { x: flow.x + 12, y: flow.y - 60 }
          : { x: flow.x - size.width - 12, y: flow.y - 60 };
  const corner = { x: Math.round(wanted.x), y: Math.round(wanted.y) };
  const at = freeSpot(others, type, corner, view, size);
  const add: PatchEdit = { op: "addBlock", block: { ...block, ui: { x: at.x, y: at.y } } };
  const edits = [...before, add, ...cables];
  if (!patch().editMany(edits)) return null;
  editor().setSelection([id]);
  editor().flash([id]);
  return id;
}
