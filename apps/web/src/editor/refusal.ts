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
 * after the engine's rules refused the cable. Returns "self", "feedback", "cycle" (a loop
 * into any other port: a box's output back into its own input, ADR 0041) or null.
 */
export function couplingLoop(
  doc: PatchDocument,
  from: string,
  to: string,
): "self" | "feedback" | "cycle" | null {
  const [fromBox] = splitRef(from);
  const [toBox, toPort] = splitRef(to);
  const drive = toPort === "drive";
  if (fromBox === toBox) return drive ? "self" : "cycle";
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
    if (id === fromBox) return drive ? "feedback" : "cycle";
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
  // A loop into another port, when the loop is the reason: without the cables that leave
  // the target box (which carry the loop back) the cable would be allowed. A self-loop has
  // no such test.
  if (loop === "cycle") {
    const [toBox] = splitRef(to);
    const alone = { ...doc, cables: doc.cables.filter((c) => splitRef(c.from)[0] !== toBox) };
    const self = splitRef(from)[0] === splitRef(to)[0];
    if (self || editsAreValid(alone, [{ op: "connect", from, to }])) return t.cableLoop;
  }
  return null;
}
