/**
 * The coupled pairs on stage (ADR 0031): every leader → follower pair of voices, a `sync`
 * cable into a `drive` input. Pure, tested in test/coupling.test.ts.
 */

import { type PatchDocument, splitRef } from "@chaotic-sound/engine";

const isVoice = (doc: PatchDocument, id: string): boolean =>
  doc.blocks.some((b) => b.id === id && b.type === "dynamical");

/** Every leader → follower pair of voices (a `sync` cable into a `drive` input). */
export function syncPairs(doc: PatchDocument): { leader: string; follower: string }[] {
  const out: { leader: string; follower: string }[] = [];
  for (const c of doc.cables) {
    const [to, toPort] = splitRef(c.to);
    const [from, fromPort] = splitRef(c.from);
    if (toPort !== "drive" || fromPort !== "sync") continue;
    if (!isVoice(doc, to) || !isVoice(doc, from)) continue;
    out.push({ leader: from, follower: to });
  }
  return out;
}
