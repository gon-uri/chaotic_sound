/**
 * Making cables without dragging (ADR 0028). Two ways share these rules:
 *
 * - **Tap to connect** (touch, and a click with a mouse): tap a port, the ports it can
 *   connect to light up; tap one of them and the cable is made. Tap the first port again,
 *   or the bare canvas, to give up. Tapping a port that does not light starts over from it.
 * - **Connect to…** (keyboard and screen readers): Enter on a focused port opens a menu that
 *   lists the same ports, and the cables already plugged in, to disconnect them.
 *
 * Which ports light is the engine's answer (`candidatePorts` in editor/cableRules.ts), so
 * a tap never makes a cable a drag could not.
 */

import { BLOCK_SPECS, type PatchDocument, splitRef } from "@chaotic-sound/engine";
import { cableTo } from "../editor/cableRules.ts";
import type { CableStart } from "../editor/editorStore.ts";

/** What a tap on a port does, given the port tapped before it (if any). */
export type TapOutcome =
  | { kind: "start"; start: CableStart }
  | { kind: "connect"; from: string; to: string }
  | { kind: "cancel" };

/**
 * The tap-to-connect rule. `pending` is the port tapped first (null when none);
 * `candidates` are the ports a cable from it can land on.
 */
export function tapPort(
  pending: CableStart | null,
  tapped: CableStart,
  candidates: ReadonlySet<string>,
): TapOutcome {
  if (pending === null) return { kind: "start", start: tapped };
  if (pending.ref === tapped.ref) return { kind: "cancel" };
  if (candidates.has(tapped.ref)) return { kind: "connect", ...cableTo(pending, tapped.ref) };
  return { kind: "start", start: tapped };
}

/** One line of the "Connect to…" menu. */
export interface PortChoice {
  /** "block.port" of the other end. */
  ref: string;
  /** The cable this line makes or removes, oriented output → input. */
  from: string;
  to: string;
  /** Is the cable already there (the line disconnects it)? */
  connected: boolean;
}

/** The cables already plugged into the port `start` (as the other end's choices). */
export function cablesAt(doc: PatchDocument, start: CableStart): PortChoice[] {
  const key = start.side === "source" ? "from" : "to";
  return doc.cables
    .filter((c) => c[key] === start.ref)
    .map((c) => ({
      ref: start.side === "source" ? c.to : c.from,
      from: c.from,
      to: c.to,
      connected: true,
    }));
}

/** The "Connect to…" menu of a port: its cables first, then every port it can connect to. */
export function portChoices(
  doc: PatchDocument,
  start: CableStart,
  candidates: ReadonlySet<string>,
): PortChoice[] {
  const plugged = cablesAt(doc, start);
  const taken = new Set(plugged.map((c) => c.ref));
  const fresh = [...candidates]
    .filter((ref) => !taken.has(ref))
    .map((ref) => ({ ...cableTo(start, ref), ref, connected: false }));
  return [...plugged, ...fresh];
}

/** The signal type of a port ("audio" or "control"), from the engine's port specs. */
export function portSignal(
  doc: PatchDocument,
  ref: string,
  side: CableStart["side"],
): "audio" | "control" | null {
  const [blockId, port] = splitRef(ref);
  const block = doc.blocks.find((b) => b.id === blockId);
  const spec = block ? BLOCK_SPECS[block.type] : undefined;
  const ports = side === "source" ? spec?.outputs : spec?.inputs;
  return ports?.find((p) => p.name === port)?.type ?? null;
}
