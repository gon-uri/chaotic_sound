/**
 * Which voices does a gate play? (ADR 0047) From a box's `gate` output the cables are followed
 * through the boxes that turn a gate into a control: Envelope, Sample & hold, Quantizer and
 * Control sum. Every Dynamical box reached is a voice that gate plays. Pure, on the patch
 * document alone; tested in test/stageMotion.test.ts.
 */

import { type PatchDocument, splitRef } from "@chaotic-sound/engine";

export interface GateLink {
  /** The box whose gate it is (a Chaos box, or a Keyboard). */
  readonly from: string;
  /** The voice it plays. */
  readonly to: string;
}

/** Boxes that pass a gate on, as a control. */
const PASSES: ReadonlySet<string> = new Set([
  "envelope",
  "sample_hold",
  "quantizer",
  "control_sum",
]);

/** Every (gate, voice) pair of the patch, each once, in the order of the boxes. */
export function gateLinks(doc: PatchDocument): GateLink[] {
  const typeOf = new Map(doc.blocks.map((b) => [b.id, b.type as string]));
  // Which boxes does each output port feed?
  const feeds = new Map<string, string[]>();
  for (const c of doc.cables) {
    const list = feeds.get(c.from) ?? [];
    list.push(splitRef(c.to)[0]);
    feeds.set(c.from, list);
  }
  const links: GateLink[] = [];
  for (const { id } of doc.blocks) {
    // Breadth-first from this box's gate; `seen` also ends loops of cables.
    const seen = new Set<string>();
    const queue = [...(feeds.get(`${id}.gate`) ?? [])];
    for (let box = queue.shift(); box !== undefined; box = queue.shift()) {
      if (seen.has(box)) continue;
      seen.add(box);
      const type = typeOf.get(box) ?? "";
      if (type === "dynamical") links.push({ from: id, to: box });
      else if (PASSES.has(type)) queue.push(...(feeds.get(`${box}.out`) ?? []));
    }
  }
  return links;
}
