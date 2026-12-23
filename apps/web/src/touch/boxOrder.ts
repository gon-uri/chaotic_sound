/**
 * The boxes of a patch in the order the signal meets them (ADR 0050): for the strip of chips
 * on a phone, and for the box a patch opens on. Pure, tested in test/openings.test.ts.
 */

import type { PatchDocument } from "@chaotic-sound/engine";
import { inDriveLoop } from "../store/patchStore.ts";

const boxOf = (ref: string): string => ref.slice(0, ref.indexOf("."));

/**
 * Block ids, sources first and the Output last. A box comes after everything that feeds it:
 * its rank is the longest path of cables that leads to it (as the columns of the automatic
 * layout). Boxes of one rank keep the patch file's order.
 */
export function signalOrder(doc: PatchDocument): string[] {
  const parents = new Map<string, string[]>(doc.blocks.map((b) => [b.id, []]));
  for (const c of doc.cables) {
    // Voices that pull each other feed each other: neither comes first.
    if (!inDriveLoop(doc, c)) parents.get(boxOf(c.to))?.push(boxOf(c.from));
  }
  const rank = new Map<string, number>();
  const rankOf = (id: string, above: ReadonlySet<string>): number => {
    const known = rank.get(id);
    if (known !== undefined) return known;
    if (above.has(id)) return 0; // the engine refuses other cycles; never loop forever
    const inside = new Set([...above, id]);
    const r = Math.max(-1, ...(parents.get(id) ?? []).map((p) => rankOf(p, inside))) + 1;
    rank.set(id, r);
    return r;
  };
  for (const b of doc.blocks) rankOf(b.id, new Set());
  const last = (id: string): number =>
    doc.blocks.find((b) => b.id === id)?.type === "output" ? Number.POSITIVE_INFINITY : 0;
  // `sort` is stable: equal ranks stay in file order.
  return doc.blocks
    .map((b) => b.id)
    .sort((a, b) => Math.max(rank.get(a)!, last(a)) - Math.max(rank.get(b)!, last(b)) || 0);
}

/** The box a patch opens on when one box fills the screen: the piano, else the first voice. */
export function openingBox(doc: PatchDocument): string | null {
  const order = signalOrder(doc);
  const first = (type: string): string | undefined =>
    order.find((id) => doc.blocks.find((b) => b.id === id)?.type === type);
  return first("keyboard") ?? first("dynamical") ?? order[0] ?? null;
}
