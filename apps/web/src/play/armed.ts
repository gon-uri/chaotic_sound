/**
 * Which Keyboard box the computer keys play (pure, tested in test/play.test.ts).
 *
 * The rules (ADR 0025):
 * - At most one Keyboard box is armed at a time. Arming one disarms the others.
 * - A Keyboard box the user adds (from the Add menu, the palette, a paste…) is armed at once.
 * - Loading a patch (a preset, a file, a share link, the saved patch at start-up) arms its
 *   Keyboard box if it has exactly one, and nothing otherwise (with two or more, the player
 *   chooses).
 * - Removing the armed box disarms.
 */

import type { PatchDocument } from "@chaotic-sound/engine";

/** The ids of the Keyboard boxes of a patch, in file order. */
export function keyboardIds(doc: PatchDocument): string[] {
  return doc.blocks.filter((b) => b.type === "keyboard").map((b) => b.id);
}

/** After a whole patch is loaded: its only Keyboard box, or nothing. */
export function armedAfterLoad(doc: PatchDocument): string | null {
  const ids = keyboardIds(doc);
  return ids.length === 1 ? ids[0]! : null;
}

/**
 * After an edit (not a load): a Keyboard box that appeared is armed (the last one, if a paste
 * brought several); an armed box that disappeared is disarmed; otherwise nothing changes.
 */
export function armedAfterEdit(
  before: PatchDocument,
  after: PatchDocument,
  armed: string | null,
): string | null {
  const old = new Set(keyboardIds(before));
  const added = keyboardIds(after).filter((id) => !old.has(id));
  if (added.length > 0) return added[added.length - 1]!;
  if (armed !== null && !after.blocks.some((b) => b.id === armed && b.type === "keyboard")) {
    return null;
  }
  return armed;
}
