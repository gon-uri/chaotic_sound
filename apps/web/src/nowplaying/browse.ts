/**
 * Going from one preset to the next, and telling whether a loaded preset was changed since
 * (ADR 0050). Pure, tested in test/nowPlaying.test.ts.
 */

import { type PatchDocument, withoutDefaults } from "@chaotic-sound/engine";

export type Step = "previous" | "next" | "random";

/**
 * The index to go to from `at` (-1: not on a preset) in a list of `n`. The list is a ring:
 * after the last comes the first. `random` never gives the same one twice in a row.
 * `dice()` is a number in [0, 1), as Math.random.
 */
export function stepIndex(at: number, n: number, step: Step, dice: () => number): number {
  if (step === "next") return (at + 1) % n;
  if (step === "previous") return at <= 0 ? n - 1 : at - 1;
  if (at < 0 || n < 2) return Math.floor(dice() * n);
  const other = Math.floor(dice() * (n - 1)); // one of the n - 1 others…
  return other < at ? other : other + 1; // …counted past the present one
}

/**
 * What a patch sounds like, as text: its boxes, knobs and cables, without the editor's own
 * data (`ui`: positions, mutes) and without knobs that sit at their default. Two patches
 * with the same text make the same sound.
 */
export function soundText(doc: PatchDocument): string {
  const slim = withoutDefaults(doc);
  const byKey = ([a]: [string, unknown], [b]: [string, unknown]): number => (a < b ? -1 : 1);
  return JSON.stringify([
    slim.blocks.map((b) => [b.id, b.type, Object.entries(b.params ?? {}).sort(byKey)]),
    slim.cables.map((c) => `${c.from}>${c.to}`).sort(),
  ]);
}
