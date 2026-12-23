/**
 * Mute and solo (ADR 0022), as pure functions.
 *
 * - **Mute** is saved with the patch, in the block's `ui` object (`ui.muted: true`). The
 *   engine ignores `ui`, so the sound of the patch *document* does not change; the editor
 *   tells the running engine with `setMuted` (spec §6, "Performance state").
 * - **Solo** is a transient choice of the player (not saved): a set of voice ids.
 *
 * The rule: a box is silent when it is muted, or when at least one voice is soloed and it is
 * a voice that is not soloed. Only boxes with an audio output can be muted (not the Output
 * box); only voices (dynamical boxes) can be soloed.
 */

import {
  BLOCK_SPECS,
  type BlockJson,
  defaultParam,
  type PatchDocument,
  splitRef,
} from "@chaotic-sound/engine";
import { uiObject } from "../store/patchStore.ts";

/** Can this box be muted? Boxes with an audio output, except the Output box. */
export function canMute(block: Pick<BlockJson, "type">): boolean {
  const spec = BLOCK_SPECS[block.type];
  return spec !== undefined && !spec.sink && spec.outputs.some((p) => p.type === "audio");
}

/** Can this box be soloed? Only voices (dynamical boxes). */
export function canSolo(block: Pick<BlockJson, "type">): boolean {
  return block.type === "dynamical";
}

/** Is the mute switch of this box on (saved in its `ui`)? */
export function isMutedInUi(block: BlockJson): boolean {
  return canMute(block) && uiObject(block.ui).muted === true;
}

/** The ids of the boxes that must be silent, by the rule in the header. */
export function effectiveMutes(doc: PatchDocument, solo: ReadonlySet<string>): ReadonlySet<string> {
  const soloed = doc.blocks.filter((b) => canSolo(b) && solo.has(b.id));
  const out = new Set<string>();
  for (const b of doc.blocks) {
    if (!canMute(b)) continue;
    const silencedBySolo = soloed.length > 0 && canSolo(b) && !solo.has(b.id);
    if (isMutedInUi(b) || silencedBySolo) out.add(b.id);
  }
  return out;
}

/** Same members? (To send mute messages only when the set really changed.) */
export function sameSet(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size !== b.size) return false;
  for (const x of a) if (!b.has(x)) return false;
  return true;
}

/**
 * A copy of the patch that sounds like the patch with `muted` boxes silent, for the offline
 * render (WAV export), whose engine knows no mutes. A muted box's steady output is silence,
 * so we unplug the cables that leave its audio outputs. The box itself stays (its control
 * outputs, if any, keep working), and so do the cables from its `sync`: that is a voice's orbit,
 * not a sound, and muting a leader must not free its followers (spec §6).
 */
export function exportCopy(doc: PatchDocument, muted: ReadonlySet<string>): PatchDocument {
  if (muted.size === 0) return doc;
  const cables = doc.cables.filter((c) => {
    const [blockId, port] = splitRef(c.from);
    if (!muted.has(blockId)) return true;
    const block = doc.blocks.find((b) => b.id === blockId);
    const spec = block ? BLOCK_SPECS[block.type].outputs.find((p) => p.name === port) : undefined;
    return spec?.type !== "audio" || port === "sync";
  });
  const count = (list: typeof cables, id: string) => list.filter((c) => c.to === `${id}.in`).length;
  // A Sum whose `law` is "even" divides by √(its cables) (spec §4.3), muted ones included.
  // The copy has fewer, so lower its gain by as much: the file is as loud as what is heard.
  const isThinned = (b: BlockJson): boolean =>
    b.type === "sum" && b.params?.law === "even" && count(cables, b.id) < count(doc.cables, b.id);
  if (!doc.blocks.some(isThinned)) return { ...doc, cables };
  const blocks = doc.blocks.map((b) => {
    if (!isThinned(b)) return b;
    const gain = (b.params?.gain ?? defaultParam("sum", "gain")) as number;
    const ratio = Math.max(1, count(cables, b.id)) / count(doc.cables, b.id);
    return { ...b, params: { ...b.params, gain: gain * Math.sqrt(ratio) } };
  });
  return { ...doc, blocks, cables };
}

/** A typed export length in seconds, rounded and clamped to [1, max]; null if not a number. */
export function parseLength(text: string, max: number): number | null {
  const v = Number(text.replace(",", ".").replace(/\s*s$/, ""));
  if (!Number.isFinite(v) || v <= 0) return null;
  return Math.min(max, Math.max(1, Math.round(v)));
}
