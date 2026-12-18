/**
 * Why a cable the engine refuses cannot be made, in words, for the refusals people meet
 * while coupling voices (ADR 0031, ADR 0039): a voice driving itself, or a drive cable
 * that closes a cycle through other boxes (voices may drive each other only sync → drive). Pure, tested in test/coupling.test.ts. The editor loads it with the playing faces'
 * chunk (nodes/playingFaces.tsx) the first time a cable is refused, so it is not part of
 * the first load.
 */

import { type PatchDocument, splitRef } from "@chaotic-sound/engine";
import { t } from "../strings.ts";
import { editsAreValid } from "./cableRules.ts";

/**
 * Would a cable from `from` to `to` close a cycle into a drive port (a voice driving itself,
 * or a path of cables back from the follower to the would-be leader)? Voices that drive each
 * other directly (sync → drive) are allowed (spec v0.9, ADR 0039), so `refusal` asks only
 * after the engine's rules refused the cable. Returns "self", "feedback" or null.
 */
export function couplingLoop(
  doc: PatchDocument,
  from: string,
  to: string,
): "self" | "feedback" | null {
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
    if (id === fromBox) return "feedback";
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...(next.get(id) ?? []));
  }
  return null;
}

/**
 * Why a cable the engine refuses cannot be made, in words, for the refusals people meet
 * while coupling voices: a voice driving itself, or a cycle that is not a drive loop (spec
 * §3, §4.2 step 6). Null for an allowed cable and for any other refusal (the ports simply
 * do not light).
 */
export function refusal(doc: PatchDocument, from: string, to: string): string | null {
  if (editsAreValid(doc, [{ op: "connect", from, to }])) return null;
  const loop = couplingLoop(doc, from, to);
  if (loop === "self") return t.couplingLoopSelf;
  if (loop === "feedback") return t.couplingLoopFeedback;
  return null;
}
