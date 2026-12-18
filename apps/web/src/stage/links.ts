/**
 * The coupled pairs on stage (ADR 0031): every leader → follower pair of voices, a `sync`
 * cable into a `drive` input. Pure, tested in test/coupling.test.ts.
 */

import { type PatchDocument, splitRef } from "@chaotic-sound/engine";

const isVoice = (doc: PatchDocument, id: string): boolean =>
  doc.blocks.some((b) => b.id === id && b.type === "dynamical");

/**
 * Every leader → follower pair of voices (a `sync` cable into a `drive` input). Two voices
 * that pull each other (a drive loop, ADR 0039) make one link, marked `mutual`, so the Stage
 * draws one line both ways instead of two on top of each other (ADR 0041).
 */
export function syncPairs(
  doc: PatchDocument,
): { leader: string; follower: string; mutual?: true }[] {
  const out: { leader: string; follower: string; mutual?: true }[] = [];
  for (const c of doc.cables) {
    const [to, toPort] = splitRef(c.to);
    const [from, fromPort] = splitRef(c.from);
    if (toPort !== "drive" || fromPort !== "sync") continue;
    if (!isVoice(doc, to) || !isVoice(doc, from)) continue;
    const back = out.find((p) => p.leader === to && p.follower === from);
    if (back !== undefined) {
      back.mutual = true;
      continue;
    }
    out.push({ leader: from, follower: to });
  }
  return out;
}
