/**
 * Why a cable the engine refuses cannot be made, in words, for the refusals people meet
 * while coupling voices (ADR 0031): a voice driving itself, or two voices driving each
 * other. Pure, tested in test/coupling.test.ts. The editor loads it with the playing faces'
 * chunk (nodes/playingFaces.tsx) the first time a cable is refused, so it is not part of
 * the first load.
 */

import { type PatchDocument, splitRef } from "@chaotic-sound/engine";
import { t } from "../strings.ts";
import { editsAreValid } from "./cableRules.ts";

/**
 * Would a cable from `from` to `to` close a loop of drive cables (a voice driving itself, or
 * two voices driving each other)? The engine refuses every cycle; these two deserve their
 * own words, because coupling invites them. Returns "self", "mutual" or null.
 */
export function couplingLoop(
  doc: PatchDocument,
  from: string,
  to: string,
): "self" | "mutual" | null {
  const [fromBox] = splitRef(from);
  const [toBox, toPort] = splitRef(to);
  if (toPort !== "drive") return null;
  if (fromBox === toBox) return "self";
  // Does a path of cables already lead from the follower back to the would-be leader?
  const next = new Map<string, string[]>();
  for (const c of doc.cables) {
    const [a] = splitRef(c.from);
    const [b] = splitRef(c.to);
    next.set(a, [...(next.get(a) ?? []), b]);
  }
  const seen = new Set<string>();
  const stack = [toBox];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (id === fromBox) return "mutual";
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...(next.get(id) ?? []));
  }
  return null;
}

/**
 * Why a cable the engine refuses cannot be made, in words, for the refusals people meet
 * while coupling voices: a voice driving itself, or two voices driving each other (the
 * engine refuses every cycle, spec §4.2 step 6). Null for any other cable (the ports simply
 * do not light).
 */
export function refusal(doc: PatchDocument, from: string, to: string): string | null {
  if (editsAreValid(doc, [{ op: "connect", from, to }])) return null;
  const loop = couplingLoop(doc, from, to);
  if (loop === "self") return t.couplingLoopSelf;
  if (loop === "mutual") return t.couplingLoopMutual;
  return null;
}
