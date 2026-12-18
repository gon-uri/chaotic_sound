/**
 * What the editor's shortcuts and buttons do (ADR 0022). Each action reads the stores, plans
 * its edits with the pure functions of this folder, and applies them as ONE store change (one
 * undo step). The keyboard handler (useEditorKeys.ts) only maps keys to these.
 */

import type { BlockType } from "@chaotic-sound/engine";
import { boxSize, layout, type Position, usePatchStore } from "../store/patchStore.ts";
import { useUiStore } from "../store/uiStore.ts";
import { t } from "../strings.ts";
import { landingPort } from "./cableRules.ts";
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

/**
 * Add a box of `type` from the palette at `flow`, and plug the dragged cable into it if the
 * palette was opened by dropping one. One undo step. Returns the new box's id.
 */
export function addFromPalette(
  type: BlockType,
  flow: Position,
  from: CableStart | null,
): string | null {
  const { doc } = patch();
  const size = boxSize(type);
  // Put the port the cable lands on near the drop point; a plain add centres the title.
  const pos =
    from === null
      ? { x: flow.x - size.width / 2, y: flow.y - 16 }
      : from.side === "source"
        ? { x: flow.x + 12, y: flow.y - 60 }
        : { x: flow.x - size.width - 12, y: flow.y - 60 };
  const at = { x: Math.round(pos.x), y: Math.round(pos.y) };
  const port = from === null ? null : landingPort(doc, from, type);
  if (from !== null && port === null) return null;
  const plan = pasteEdits(
    doc,
    {
      format: "chaotic-sound-fragment",
      version: 0,
      blocks: [{ id: "new", type, params: {}, ui: at }],
      cables: [],
    },
    { kind: "at", x: at.x, y: at.y },
  );
  const id = plan.ids[0]!;
  const edits = [...plan.edits];
  if (from !== null && port !== null) {
    const ref = `${id}.${port}`;
    edits.push(
      from.side === "source"
        ? { op: "connect", from: from.ref, to: ref }
        : { op: "connect", from: ref, to: from.ref },
    );
  }
  if (!patch().editMany(edits)) return null;
  editor().setSelection([id]);
  editor().flash([id]);
  return id;
}
