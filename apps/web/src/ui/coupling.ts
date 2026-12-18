/**
 * Who leads whom (spec §4.2 step 6, ADR 0026, ADR 0031): the box that feeds a voice's
 * `drive` input and the leader whose orbit a follower's screen draws as a ghost (the
 * coupling loops the editor refuses with words are in editor/refusal.ts). Pure functions on the patch, tested in
 * test/coupling.test.ts. The lock lamp's rules and the variable hints are in lock.ts.
 */

import { type PatchDocument, splitRef } from "@chaotic-sound/engine";

// -- Who leads whom ----------------------------------------------------------------------------

/** The box feeding `follower`'s drive input, or null (no cable). */
export function driveSource(
  doc: PatchDocument,
  follower: string,
): { box: string; port: string } | null {
  const cable = doc.cables.find((c) => c.to === `${follower}.drive`);
  if (cable === undefined) return null;
  const [box, port] = splitRef(cable.from);
  return { box, port };
}

/** A dynamical box's system (its default is Rössler, spec §4.2). */
function systemOf(doc: PatchDocument, id: string): string | null {
  const b = doc.blocks.find((x) => x.id === id);
  if (b === undefined || b.type !== "dynamical") return null;
  const s = b.params?.system;
  return typeof s === "string" ? s : "rossler";
}

/**
 * The leader whose orbit a follower's screen draws as a ghost: the voice whose `sync`
 * output feeds the follower's drive, when it runs the same system (so the two orbits share
 * one picture). Null otherwise.
 */
export function ghostLeader(doc: PatchDocument, follower: string): string | null {
  const src = driveSource(doc, follower);
  if (src === null || src.port !== "sync") return null;
  const mine = systemOf(doc, follower);
  return mine !== null && systemOf(doc, src.box) === mine ? src.box : null;
}
